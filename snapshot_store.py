"""Immutable market snapshots with an optimistic update of the latest pointer."""

import json
import csv
import io
import os
import sqlite3
from contextlib import closing
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

from backtesting import SYMBOL, read_bars, snapshot_id


class StorageUnavailable(RuntimeError):
    pass


class PublicationConflict(ValueError):
    pass


@dataclass(frozen=True)
class StoredObject:
    content: bytes
    etag: str


class ObjectStore(Protocol):
    def read(self, key: str) -> StoredObject | None: ...
    def create(self, key: str, content: bytes) -> bool: ...
    def replace(self, key: str, content: bytes, etag: str) -> bool: ...


class SqliteObjectStore:
    """Local object store. SQL compare-and-swap also works across processes."""

    def __init__(self, path: Path):
        self.path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        with closing(self.connect()) as connection, connection:
            connection.execute('CREATE TABLE IF NOT EXISTS objects (key TEXT PRIMARY KEY, content BLOB NOT NULL, version INTEGER NOT NULL)')

    def connect(self):
        return sqlite3.connect(self.path, timeout=5)

    def read(self, key):
        try:
            with closing(self.connect()) as connection:
                row = connection.execute('SELECT content, version FROM objects WHERE key = ?', (key,)).fetchone()
            return StoredObject(row[0], str(row[1])) if row else None
        except sqlite3.Error as exc:
            raise StorageUnavailable('Local snapshot storage is unavailable.') from exc

    def create(self, key, content):
        try:
            with closing(self.connect()) as connection, connection:
                return connection.execute(
                    'INSERT OR IGNORE INTO objects VALUES (?, ?, 1)', (key, content),
                ).rowcount == 1
        except sqlite3.Error as exc:
            raise StorageUnavailable('Local snapshot storage is unavailable.') from exc

    def replace(self, key, content, etag):
        try:
            with closing(self.connect()) as connection, connection:
                return connection.execute(
                    'UPDATE objects SET content = ?, version = version + 1 WHERE key = ? AND version = ?',
                    (content, key, int(etag)),
                ).rowcount == 1
        except sqlite3.Error as exc:
            raise StorageUnavailable('Local snapshot storage is unavailable.') from exc


class AzureObjectStore:
    """The same storage operations using Azure Blob or local Azurite."""

    def __init__(self, connection_string: str, container: str):
        from azure.storage.blob import BlobServiceClient

        self.container = BlobServiceClient.from_connection_string(
            connection_string, connection_timeout=3, read_timeout=5, retry_total=2,
        ).get_container_client(container)

    def read(self, key):
        from azure.core.exceptions import AzureError, ResourceNotFoundError

        try:
            download = self.container.download_blob(key)
            return StoredObject(download.readall(), download.properties.etag)
        except ResourceNotFoundError:
            return None
        except AzureError as exc:
            raise StorageUnavailable('Azure snapshot storage is unavailable.') from exc

    def create(self, key, content):
        from azure.core.exceptions import AzureError, ResourceExistsError

        try:
            self.container.upload_blob(key, content, overwrite=False)
            return True
        except ResourceExistsError:
            return False
        except AzureError as exc:
            raise StorageUnavailable('Azure snapshot storage is unavailable.') from exc

    def replace(self, key, content, etag):
        from azure.core import MatchConditions
        from azure.core.exceptions import AzureError, ResourceModifiedError, ResourceNotFoundError

        try:
            self.container.upload_blob(key, content, overwrite=True, etag=etag,
                                       match_condition=MatchConditions.IfNotModified)
            return True
        except (ResourceModifiedError, ResourceNotFoundError):
            return False
        except AzureError as exc:
            raise StorageUnavailable('Azure snapshot storage is unavailable.') from exc


def json_bytes(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':')).encode()


class SnapshotRepository:
    def __init__(self, store: ObjectStore):
        self.store = store

    def latest(self, collection):
        pointer = self.store.read(f'{collection}/latest.json')
        return json.loads(pointer.content) if pointer else None

    def get(self, collection, version):
        snapshot = self.store.read(f'{collection}/snapshots/{version}.json')
        if snapshot is None:
            raise KeyError('Snapshot was not found.')
        payload = json.loads(snapshot.content)
        if snapshot_id(payload['csv_text']) != version:
            raise StorageUnavailable('Snapshot integrity check failed.')
        return payload

    def publish(self, collection, source, revision=1, label='uploaded CSV'):
        # Validate all rows, rather than silently ignoring unknown symbols.
        reader = csv.DictReader(io.StringIO(source.lstrip('\ufeff')), strict=True)
        try:
            symbols = sorted({(row.get('symbol') or '').strip().upper() for row in reader})
        except csv.Error as exc:
            raise ValueError('Malformed CSV.') from exc
        if not 1 <= len(symbols) <= 12 or any(not SYMBOL.fullmatch(symbol) for symbol in symbols):
            raise ValueError('Provide between 1 and 12 valid symbols.')
        history = read_bars(source, symbols)
        calendar = set(history[symbols[0]])
        if any(set(bars) != calendar for bars in history.values()):
            raise ValueError('All symbols must have the same trading sessions.')
        identifier = snapshot_id(source)
        intrinsic_metadata = {
            'snapshot_id': identifier,
            'symbols': symbols, 'first_session': min(calendar).isoformat(),
            'as_of': max(calendar).isoformat(), 'sessions': len(calendar),
        }
        # Revision and label describe a publication, rather than the CSV bytes.
        metadata = dict(intrinsic_metadata, revision=revision, label=label)
        snapshot = json_bytes({'csv_text': source, 'metadata': intrinsic_metadata})
        self.store.create(f'{collection}/snapshots/{identifier}.json', snapshot)
        pointer_key = f'{collection}/latest.json'
        for _ in range(4):
            previous = self.store.read(pointer_key)
            current = json.loads(previous.content) if previous else None
            if current and current['snapshot_id'] == identifier:
                return dict(current, duplicate=True)
            if current:
                if metadata['symbols'] != current['symbols']:
                    raise PublicationConflict('Use a new dataset name for a different set of symbols.')
                if metadata['first_session'] > current['first_session']:
                    raise PublicationConflict('A refresh cannot discard the beginning of the dataset.')
                old_snapshot = self.get(collection, current['snapshot_id'])
                old_history = read_bars(old_snapshot['csv_text'], current['symbols'])
                if not set(old_history[symbols[0]]) <= calendar:
                    raise PublicationConflict('A refresh cannot discard previously published sessions.')
                if (metadata['as_of'], metadata['revision']) <= (current['as_of'], current['revision']):
                    raise PublicationConflict('A newer snapshot is already published. Increase the revision for a correction.')
            content = json_bytes(metadata)
            updated = (self.store.replace(pointer_key, content, previous.etag) if previous
                       else self.store.create(pointer_key, content))
            if updated:
                return dict(metadata, duplicate=False)
        raise PublicationConflict('Another import changed the dataset. Retry the publication.')


def configured_store(data_dir):
    connection = os.getenv('AZURE_STORAGE_CONNECTION_STRING')
    if connection:
        return AzureObjectStore(connection, os.getenv('AZURE_STORAGE_CONTAINER', 'fundlabs'))
    return SqliteObjectStore(data_dir / 'objects.sqlite3')
