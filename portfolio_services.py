"""One dependency boundary for local persistence, Blob storage, and retrieval."""

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from fastapi import Depends, HTTPException, Request

from retrieval import RuleSearch
from snapshot_store import ObjectStore, SnapshotRepository, configured_store
from workspaces import WorkspaceIndex

COOKIE_NAME = 'fundlabs_workspace'


@dataclass
class PortfolioServices:
    objects: ObjectStore
    snapshots: SnapshotRepository
    workspaces: WorkspaceIndex
    search: RuleSearch


@lru_cache(maxsize=1)
def get_services():
    data_dir = Path(os.getenv('FUNDLABS_DATA_DIR', Path(__file__).parent / '.local')).resolve()
    data_dir.mkdir(parents=True, exist_ok=True)
    objects = configured_store(data_dir)
    return PortfolioServices(
        objects, SnapshotRepository(objects), WorkspaceIndex(data_dir / 'workspace.sqlite3'),
        RuleSearch(data_dir, use_embeddings=os.getenv('RAG_RETRIEVAL') == 'embeddings'),
    )


def workspace(request: Request, services: PortfolioServices = Depends(get_services)):
    if request.headers.get('X-Portfolio-Request') != '1':
        raise HTTPException(status_code=403, detail='Use the portfolio client request header.')
    owner = services.workspaces.owner(request.cookies.get(COOKIE_NAME))
    if owner is None:
        raise HTTPException(status_code=401, detail='Open a workspace session before saving or reading data.')
    return owner
