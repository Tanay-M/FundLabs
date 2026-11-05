# Local storage, RAG, and verification

Keep the checkout, environments, caches, and data outside OneDrive. `.local` stores generated state by default. Set `FUNDLABS_DATA_DIR` to another absolute device path if needed. `.env.example` lists supported settings.

## Publish and reuse market snapshots

In Market datasets, enter a name and upload a complete CSV. All symbols need aligned sessions and valid prices. A refresh preserves existing sessions and advances the data-through date. A same-date correction requires a higher revision. Failed imports preserve the previous publication. Backtests read the latest pointer once and then use that immutable snapshot.

The default object store uses local SQLite. To test the Azure Blob integration without cloud charges, start Azurite in one terminal:

```powershell
npm install --prefix .tools azurite --no-audit --no-fund
$env:AZURITE_ACCOUNTS='fundlabs:ZnVuZGxhYnMtbG9jYWwtZGV2ZWxvcG1lbnQta2V5'
.\.tools\node_modules\.bin\azurite-blob.cmd --blobHost 127.0.0.1 --location .local/azurite --skipApiVersionCheck
```

In the API terminal:

```powershell
$env:AZURE_STORAGE_CONNECTION_STRING='DefaultEndpointsProtocol=http;AccountName=fundlabs;AccountKey=ZnVuZGxhYnMtbG9jYWwtZGV2ZWxvcG1lbnQta2V5;BlobEndpoint=http://127.0.0.1:10000/fundlabs;'
.\.venv\Scripts\python tools/init_storage.py
.\.venv\Scripts\python -m uvicorn main:app --reload
```

The account key above is a local emulator credential. Snapshots and run files are Blob objects. A local SQLite index stores workspace sessions and run history. Immutable objects use create-if-absent. The latest pointer uses ETag compare-and-swap with bounded retries. Azure requests have timeouts. An import failure preserves valid data while storage is reachable. A storage outage returns HTTP 503.

## Browser workspace

Portfolio Lab creates a random HttpOnly session cookie with a 30-day expiry. Stored sessions contain a token hash. Dataset and run routes check ownership on the backend, including replay and explanations. This local browser workspace is separate from legacy Google profile sign-in. Losing or expiring the cookie loses access. Files stay on disk until manually removed.

Saved runs retain their exact input and engine version. Replay rejects mismatched engine versions or an input integrity failure. History uses cursor pagination anchored to the last timestamp and ID, so new runs do not shift later pages. The API, workspace index, and local model form a single-machine deployment.

## Local RAG

The corpus is `knowledge/backtesting-v1.md`. Headings define chunks with stable source IDs and an engine version. The explainer retrieves rules and combines them with actual recorded run values and selected trades. The engine supplies the numerical facts.

Keyword retrieval works with base dependencies. For embeddings and generation, explicitly install and prepare the optional local models:

```powershell
.\.venv\Scripts\python -m pip install -r requirements-local-ai.txt
.\.venv\Scripts\python tools/local_ai.py embeddings
.\.venv\Scripts\python tools/local_ai.py download --model qwen2.5-1.5b
.\.venv\Scripts\python tools/local_ai.py serve --model qwen2.5-1.5b
```

Use the URL and exact model ID printed by the service in the API terminal:

```powershell
$env:RAG_BASE_URL='http://127.0.0.1:PORT/v1'
$env:RAG_MODEL='MODEL-ID'
$env:RAG_RETRIEVAL='embeddings'
.\.venv\Scripts\python -m uvicorn main:app --reload
```

Embeddings use FastEmbed with BGE Small. Queries combine cosine-similarity and keyword ranks over a small exact vector index. Regenerate the index if rules or the embedding model change. A missing or unusable local index falls back to keyword retrieval with an explicit label. Generation uses Microsoft Foundry Local. All model files stay under `.local/models`; web requests never initiate model downloads.

Only loopback model URLs are accepted. Generation has a timeout, an output-token limit, and one inference slot. To fit an 8 GB laptop, this implementation uses constrained extractive RAG. The local model selects relevant quotes from calculation rules and recorded run facts. The API matches every quote to the original evidence and derives its citation from that match. Unmatched, ambiguous, or altered quotes fall back to the retrieved evidence. Relevance still needs evaluation, even when a quote is accurate. Without a configured model, the UI explicitly labels retrieved evidence.

## Tests and measurements

```powershell
$env:AZURITE_TEST_CONNECTION_STRING=$env:AZURE_STORAGE_CONNECTION_STRING
.\.venv\Scripts\python -m unittest discover -s tests -v
.\.venv\Scripts\python tools/evaluate_retrieval.py
.\.venv\Scripts\python tools/evaluate_retrieval.py --embeddings
.\.venv\Scripts\python tools/measure_api.py --url http://127.0.0.1:8000 --requests 40 --concurrency 4
```

The tests cover bad refreshes, duplicate and stale publication, concurrent imports, publication during a run, replay after restart, ownership isolation, citations, and actual Blob conditional writes when Azurite is configured. Retrieval evaluation uses eight fixed questions and expected source sections. It measures retrieval separately from generated-answer factuality.

The load script reports p95 latency, throughput, and failures for synthetic 2024 data with two assets and quarterly rebalancing. It excludes AI generation and saved-run writes. A development run on this device with 40 requests and four callers measured 70.90 ms p95, 70.55 requests/second, and zero failures. These numbers describe that workload and machine.

`GET /health` checks snapshot storage. Structured request logs contain status, duration, and an X-Request-ID, with no request bodies or cookies. Validation errors omit uploaded input. CORS defaults to localhost and 127.0.0.1 on port 5173. Keep frontend and API on the same hostname. Set COOKIE_SECURE=1 when using HTTPS.

New workspace endpoints are POST /api/workspace, POST and GET /api/datasets/{name}, GET /api/runs, GET /api/runs/{id}, POST /api/runs/{id}/replay, and POST /api/runs/{id}/explanation. Workspace operations require the cookie and X-Portfolio-Request: 1. Existing calculation routes remain compatible.
