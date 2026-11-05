"""Explicit model setup and a local Foundry HTTP service for the explainer."""

import argparse
import os
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from retrieval import RuleSearch


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['embeddings', 'models', 'download', 'serve'])
    parser.add_argument('--model', default='qwen2.5-1.5b')
    options = parser.parse_args()
    root = Path(os.getenv('FUNDLABS_DATA_DIR', Path(__file__).resolve().parents[1] / '.local')).resolve()
    root.mkdir(parents=True, exist_ok=True)
    # All model and library cache files stay in the device-only data directory.
    os.environ.setdefault('HF_HOME', str(root / 'models' / 'huggingface'))
    if options.action == 'embeddings':
        RuleSearch(root).prepare_embeddings()
        print(f'Embedding index ready in {root}')
        return

    from foundry_local_sdk import Configuration, FoundryLocalManager
    config = Configuration(app_name='FundLabs', app_data_dir=str(root / 'foundry'),
                           model_cache_dir=str(root / 'models' / 'foundry'))
    FoundryLocalManager.initialize(config)
    manager = FoundryLocalManager.instance
    if options.action == 'models':
        for model in manager.catalog.list_models():
            print(model.alias)
        return
    model = manager.catalog.get_model(options.model)
    if options.action == 'download':
        model.download(lambda percent: print(f'\rDownloading {percent:.0f}%', end='', flush=True))
        print(f'\nModel ready in {root / "models" / "foundry"}')
        return
    if not model.is_cached:
        raise SystemExit('Download the model explicitly with the download command before serving.')
    model.load()
    manager.start_web_service()
    print(f'Foundry Local URLs: {manager.urls}', flush=True)
    print(f'Model ID: {model.id}', flush=True)
    print('Set RAG_BASE_URL to the local /v1 URL and RAG_MODEL to this model ID, then start the API.', flush=True)
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        pass
    finally:
        manager.stop_web_service()
        model.unload()


if __name__ == '__main__':
    main()
