"""Browser workspace sessions and a small index of saved run objects."""

import hashlib
import secrets
import sqlite3
import time
from contextlib import closing


class WorkspaceIndex:
    def __init__(self, path):
        self.path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        with closing(self.connect()) as connection, connection:
            connection.executescript("""
                CREATE TABLE IF NOT EXISTS sessions (
                    owner TEXT PRIMARY KEY, expires_at INTEGER NOT NULL
                );
                CREATE TABLE IF NOT EXISTS runs (
                    id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES sessions(owner),
                    created_at INTEGER NOT NULL, strategy TEXT NOT NULL, snapshot_id TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS runs_by_owner ON runs(owner, created_at DESC, id DESC);
            """)

    def connect(self):
        connection = sqlite3.connect(self.path, timeout=5)
        connection.execute('PRAGMA foreign_keys = ON')
        return connection

    def new_session(self):
        token = secrets.token_urlsafe(32)
        owner = hashlib.sha256(token.encode()).hexdigest()
        with closing(self.connect()) as connection, connection:
            connection.execute('INSERT INTO sessions VALUES (?, ?)', (owner, int(time.time()) + 30 * 86400))
        return token

    def owner(self, token):
        if not token or len(token) > 128:
            return None
        owner = hashlib.sha256(token.encode()).hexdigest()
        with closing(self.connect()) as connection:
            row = connection.execute('SELECT expires_at FROM sessions WHERE owner = ?', (owner,)).fetchone()
        return owner if row and row[0] > time.time() else None

    def record(self, owner, run_id, response):
        with closing(self.connect()) as connection, connection:
            connection.execute('INSERT INTO runs VALUES (?, ?, ?, ?, ?)', (
                run_id, owner, time.time_ns(), response['settings']['strategy'], response['snapshot_id'],
            ))

    def list_runs(self, owner, limit, cursor=None):
        parameters = [owner]
        cursor_condition = ''
        if cursor is not None:
            timestamp, identifier = cursor.split(':')
            timestamp = int(timestamp)
            if not 0 <= timestamp <= 2**63 - 1:
                raise ValueError('Invalid run-history cursor.')
            cursor_condition = ' AND (created_at, id) < (?, ?)'
            parameters.extend((timestamp, identifier))
        parameters.append(limit + 1)
        with closing(self.connect()) as connection:
            connection.row_factory = sqlite3.Row
            rows = connection.execute(
                'SELECT id, created_at, strategy, snapshot_id FROM runs WHERE owner = ?'
                + cursor_condition + ' ORDER BY created_at DESC, id DESC LIMIT ?', parameters,
            ).fetchall()
        return {
            'items': [dict(row) for row in rows[:limit]],
            'next_cursor': f'{rows[limit - 1]["created_at"]}:{rows[limit - 1]["id"]}' if len(rows) > limit else None,
        }

    def owns_run(self, owner, run_id):
        with closing(self.connect()) as connection:
            return connection.execute('SELECT 1 FROM runs WHERE owner = ? AND id = ?', (owner, run_id)).fetchone() is not None
