"""Request timing, safe validation errors, and storage failure responses."""

import json
import logging
import sqlite3
import time
from uuid import uuid4

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from snapshot_store import StorageUnavailable

logger = logging.getLogger('fundlabs.requests')


def install_observability(app):
    @app.middleware('http')
    async def request_timing(request: Request, call_next):
        request.state.request_id = uuid4().hex
        start = time.perf_counter()
        status = 500
        try:
            response = await call_next(request)
            status = response.status_code
            response.headers['X-Request-ID'] = request.state.request_id
            if request.url.path.startswith('/api/'):
                response.headers['Cache-Control'] = 'no-store'
            return response
        finally:
            logger.info(json.dumps({
                'event': 'http_request', 'request_id': request.state.request_id,
                'method': request.method, 'path': request.url.path, 'status': status,
                'duration_ms': round((time.perf_counter() - start) * 1000, 2),
            }))

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc):
        # Avoid echoing uploaded CSV text, secrets, or non-serializable validators.
        details = [{key: error[key] for key in ('loc', 'msg', 'type')} for error in exc.errors()]
        return JSONResponse(status_code=422, content={
            'code': 'invalid_request', 'detail': details,
            'request_id': request.state.request_id,
        })

    @app.exception_handler(HTTPException)
    async def http_error(request: Request, exc):
        return JSONResponse(status_code=exc.status_code, headers=exc.headers, content={
            'code': f'http_{exc.status_code}', 'detail': exc.detail,
            'request_id': request.state.request_id,
        })

    @app.exception_handler(StorageUnavailable)
    @app.exception_handler(sqlite3.Error)
    async def storage_error(request: Request, exc):
        return JSONResponse(status_code=503, headers={'Retry-After': '5'}, content={
            'code': 'storage_unavailable', 'detail': 'Storage is temporarily unavailable. Retry shortly.',
            'request_id': request.state.request_id,
        })
