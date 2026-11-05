import os
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch
from threading import Event
import httpx
import json

from fastapi import FastAPI
from fastapi.testclient import TestClient

from api_observability import install_observability
from backtest_api import router
from portfolio_services import PortfolioServices, get_services
from retrieval import RuleSearch
from snapshot_store import AzureObjectStore, SnapshotRepository, SqliteObjectStore, PublicationConflict
from workspaces import WorkspaceIndex

HEADER = {'X-Portfolio-Request': '1'}
FIRST = 'date,symbol,open,close\n2024-01-08,TEST,10,12\n'
SECOND = FIRST + '2024-01-09,TEST,12,15\n'
THIRD = SECOND + '2024-01-10,TEST,15,18\n'
SCENARIO = {'initial_cash': 100, 'start_date': '2024-01-08', 'target_bps': {'TEST': 10000}}


class SnapshotWorkflowTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.path = Path(self.directory.name)
        store = SqliteObjectStore(self.path / 'objects.sqlite3')
        self.repository = SnapshotRepository(store)
        self.services = PortfolioServices(store, self.repository,
            WorkspaceIndex(self.path / 'workspaces.sqlite3'), RuleSearch(self.path))
        app = FastAPI()
        app.include_router(router)
        install_observability(app)
        app.dependency_overrides[get_services] = lambda: self.services
        self.client = TestClient(app, headers=HEADER)
        self.other = TestClient(app, headers=HEADER)
        self.addCleanup(self.client.close)
        self.addCleanup(self.other.close)
        self.assertEqual(self.client.post('/api/workspace').status_code, 200)
        self.assertEqual(self.other.post('/api/workspace').status_code, 200)

    def publish(self, source, revision=1):
        return self.client.post('/api/datasets/prices', json={'csv_text': source, 'revision': revision})

    def test_bad_refresh_preserves_the_previous_dataset(self):
        published = self.publish(FIRST)
        self.assertEqual(published.status_code, 200, published.text)
        self.assertFalse(published.json()['duplicate'])
        bad = self.publish('date,symbol,open,close\n2024-01-09,TEST,-10,15')
        self.assertEqual(bad.status_code, 422)
        current = self.client.get('/api/datasets/prices').json()
        self.assertEqual(current['snapshot_id'], published.json()['snapshot_id'])
        result = self.client.post('/api/backtests', json=SCENARIO | {'dataset_name': 'prices'})
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(result.json()['result']['ending_value'], 120)
        self.assertEqual(result.json()['result']['as_of'], '2024-01-08')

    def test_repeat_import_is_idempotent_and_older_import_cannot_win(self):
        first = self.publish(FIRST).json()
        self.assertTrue(self.publish(FIRST).json()['duplicate'])
        self.assertEqual(self.publish(SECOND).status_code, 200)
        self.assertEqual(self.publish(FIRST).status_code, 409)
        self.assertNotEqual(self.client.get('/api/datasets/prices').json()['snapshot_id'], first['snapshot_id'])

    def test_correction_requires_revision_and_refresh_preserves_sessions(self):
        self.publish(THIRD)
        correction = THIRD.replace('15,18', '15,19')
        self.assertEqual(self.publish(correction).status_code, 409)
        self.assertEqual(self.publish(correction, revision=2).status_code, 200)
        owner = self.services.workspaces.owner(self.client.cookies.get('fundlabs_workspace'))
        pointer = self.client.get('/api/datasets/prices').json()
        immutable = self.repository.get(f'{owner}/datasets/prices', pointer['snapshot_id'])
        self.assertEqual(pointer['revision'], 2)
        self.assertNotIn('revision', immutable['metadata'])
        missing_middle = FIRST + '2024-01-10,TEST,15,20\n'
        self.assertEqual(self.publish(missing_middle, revision=3).status_code, 409)

    def test_saved_run_replays_original_input_after_refresh_and_restart(self):
        first = self.publish(FIRST).json()
        saved = self.client.post('/api/backtests', json=SCENARIO | {'dataset_name': 'prices', 'save_run': True})
        self.assertEqual(saved.status_code, 200, saved.text)
        run_id = saved.json()['run_id']
        self.publish(SECOND)
        # Recreate both repositories, as a new server process would.
        store = SqliteObjectStore(self.path / 'objects.sqlite3')
        self.services.objects = store
        self.services.snapshots = SnapshotRepository(store)
        replay = self.client.post(f'/api/runs/{run_id}/replay')
        self.assertEqual(replay.status_code, 200, replay.text)
        self.assertEqual(replay.json()['snapshot_id'], first['snapshot_id'])
        self.assertEqual(replay.json()['result'], saved.json()['result'])
        current = self.client.post('/api/backtests', json=SCENARIO | {'dataset_name': 'prices'})
        self.assertEqual(current.json()['result']['ending_value'], 150)

    def test_another_workspace_cannot_read_dataset_run_or_explanation(self):
        self.publish(FIRST)
        run = self.client.post('/api/backtests', json=SCENARIO | {'csv_text': FIRST, 'save_run': True}).json()
        run_id = run['run_id']
        self.assertEqual(self.other.get('/api/datasets/prices').status_code, 404)
        self.assertEqual(self.other.get(f'/api/runs/{run_id}').status_code, 404)
        self.assertEqual(self.other.post(f'/api/runs/{run_id}/replay').status_code, 404)
        self.assertEqual(self.other.post(f'/api/runs/{run_id}/explanation', json={'question': 'Why cash?'}).status_code, 404)
        self.assertEqual(self.other.get('/api/runs').json()['items'], [])
        self.assertEqual(self.client.post('/api/backtests', headers={'X-Portfolio-Request': ''},
                        json=SCENARIO | {'save_run': True}).status_code, 403)

    def test_private_history_has_stable_pages(self):
        for _ in range(3):
            response = self.client.post('/api/backtests', json=SCENARIO | {'csv_text': FIRST, 'save_run': True})
            self.assertEqual(response.status_code, 200, response.text)
        first = self.client.get('/api/runs?limit=2').json()
        # A new run arrives between the page requests.
        self.client.post('/api/backtests', json=SCENARIO | {'csv_text': FIRST, 'save_run': True})
        second = self.client.get('/api/runs', params={'limit': 2, 'cursor': first['next_cursor']}).json()
        self.assertEqual(len(first['items']), 2)
        self.assertIsNotNone(first['next_cursor'])
        self.assertEqual(len(second['items']), 1)
        self.assertIsNone(second['next_cursor'])
        self.assertFalse({row['id'] for row in first['items']} & {row['id'] for row in second['items']})

    def test_retrieval_cites_engine_rule_and_exact_run_values_without_a_model(self):
        saved = self.client.post('/api/backtests', json=SCENARIO | {'csv_text': FIRST, 'save_run': True}).json()
        with patch.dict(os.environ, {'RAG_BASE_URL': '', 'RAG_MODEL': ''}):
            response = self.client.post(f'/api/runs/{saved["run_id"]}/explanation',
                                       json={'question': 'Why is there residual cash for whole shares?'})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()['mode'], 'sources_only')
        identifiers = {source['id'] for source in response.json()['sources']}
        self.assertIn('rules.rounding', identifiers)
        self.assertIn('trade.1', identifiers)

    def test_compare_and_swap_rejects_a_stale_writer(self):
        store = self.services.objects
        store.create('pointer', b'old')
        prior = store.read('pointer')
        self.assertTrue(store.replace('pointer', b'new', prior.etag))
        self.assertFalse(store.replace('pointer', b'late', prior.etag))
        self.assertEqual(store.read('pointer').content, b'new')

    def test_a_run_in_progress_keeps_its_snapshot_during_publication(self):
        old = self.publish(FIRST).json()
        entered, release = Event(), Event()
        backing = self.services.objects
        class PausingStore:
            def read(self, key):
                if key.endswith(f'/snapshots/{old["snapshot_id"]}.json'):
                    entered.set()
                    if not release.wait(5):
                        raise RuntimeError('Test publication did not complete.')
                return backing.read(key)
        self.services.snapshots = SnapshotRepository(PausingStore())
        with ThreadPoolExecutor(max_workers=1) as pool:
            future = pool.submit(self.client.post, '/api/backtests', json=SCENARIO | {'dataset_name': 'prices'})
            try:
                self.assertTrue(entered.wait(5))
                owner = self.services.workspaces.owner(self.client.cookies.get('fundlabs_workspace'))
                self.repository.publish(f'{owner}/datasets/prices', SECOND)
            finally:
                release.set()
            response = future.result(timeout=5)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()['snapshot_id'], old['snapshot_id'])
        self.assertEqual(response.json()['result']['ending_value'], 120)

    def test_generation_accepts_exact_quotes_and_rejects_changed_facts(self):
        saved = self.client.post('/api/backtests', json=SCENARIO | {'csv_text': FIRST, 'save_run': True}).json()
        real_client = httpx.Client
        source_quote = 'The simulator holds whole shares.'
        run_quote = 'Uninvested ending cash in INR: 0.'
        valid_quotes = json.dumps([{'source_id': 'rules.rounding', 'quote': source_quote},
                                   {'source_id': 'run.summary', 'quote': run_quote}])
        for answer, expected in (
            (valid_quotes, 'verified_quotes'),
            ('```json\n' + valid_quotes + '\n```', 'verified_quotes'),
            (None, 'sources_only'),
            (json.dumps([{'source_id': 'made-up', 'quote': source_quote},
                         {'source_id': 'run.summary', 'quote': run_quote}]), 'verified_quotes'),
            (json.dumps([{'source_id': 'rules.rounding', 'quote': source_quote},
                         {'source_id': 'run.summary', 'quote': 'Uninvested ending cash in INR: 500000.'}]), 'sources_only'),
        ):
            transport = httpx.MockTransport(lambda request: httpx.Response(200, json={
                'choices': [{'message': {'content': answer}}],
            }))
            def local_client(**kwargs):
                return real_client(transport=transport, **kwargs)
            with patch.dict(os.environ, {'RAG_BASE_URL': 'http://127.0.0.1:9999/v1', 'RAG_MODEL': 'test'}):
                with patch('run_explainer.httpx.Client', side_effect=local_client):
                    response = self.client.post(f'/api/runs/{saved["run_id"]}/explanation',
                                               json={'question': 'Why do whole shares leave cash?'})
            self.assertEqual(response.status_code, 200, response.text)
            self.assertEqual(response.json()['mode'], expected)
            self.assertNotIn('[made-up]', response.json()['answer'] or '')

    def test_concurrent_refreshes_leave_the_newest_usable_snapshot(self):
        self.repository.publish('market', FIRST)
        def publish(source):
            try:
                return self.repository.publish('market', source)
            except PublicationConflict:
                return None
        with ThreadPoolExecutor(max_workers=2) as pool:
            list(pool.map(publish, (SECOND, THIRD)))
        latest = self.repository.latest('market')
        self.assertEqual(latest['as_of'], '2024-01-10')
        self.assertEqual(self.repository.get('market', latest['snapshot_id'])['csv_text'], THIRD)

    def test_validation_does_not_echo_the_uploaded_csv(self):
        response = self.client.post('/api/backtests', json=SCENARIO | {'csv_text': 'secret' * 200000})
        self.assertEqual(response.status_code, 422)
        self.assertNotIn('secret', response.text)
        self.assertIn('X-Request-ID', response.headers)

    def test_missing_embedding_index_falls_back_to_keyword_evidence(self):
        method, sources = RuleSearch(self.path, use_embeddings=True).search('Why do whole shares leave cash?')
        self.assertIn('unavailable', method)
        self.assertIn('rules.rounding', {source['id'] for source in sources})


@unittest.skipUnless(os.getenv('AZURITE_TEST_CONNECTION_STRING'), 'Set AZURITE_TEST_CONNECTION_STRING to run real Blob integration tests.')
class AzureContractTests(unittest.TestCase):
    def test_blob_conditional_updates_and_snapshot_publication(self):
        from uuid import uuid4
        from azure.storage.blob import BlobServiceClient

        connection = os.environ['AZURITE_TEST_CONNECTION_STRING']
        name = 'test-' + uuid4().hex
        client = BlobServiceClient.from_connection_string(connection)
        client.create_container(name)
        self.addCleanup(lambda: client.delete_container(name))
        store = AzureObjectStore(connection, name)
        self.assertTrue(store.create('pointer', b'initial'))
        self.assertFalse(store.create('pointer', b'other'))
        original = store.read('pointer')
        self.assertTrue(store.replace('pointer', b'new', original.etag))
        self.assertFalse(store.replace('pointer', b'old', original.etag))
        repository = SnapshotRepository(store)
        first = repository.publish('data', FIRST)
        repository.publish('data', SECOND)
        self.assertEqual(repository.get('data', first['snapshot_id'])['csv_text'], FIRST)
        self.assertEqual(repository.latest('data')['as_of'], '2024-01-09')
