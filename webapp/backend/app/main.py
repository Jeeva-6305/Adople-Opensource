"""FastAPI entrypoint for Scrapling Studio."""

import time
from collections import defaultdict
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.models.db import init_db
from app.routes.api import router

app = FastAPI(
    title="Scrapling Studio API",
    description="Web UI backend wrapping the Scrapling Python framework",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_RATE_BUCKET: dict[str, list[float]] = defaultdict(list)
RATE_LIMIT_PER_MIN = 120


@app.middleware("http")
async def rate_limit_middleware(request: Request, call_next):
    client_ip = request.client.host if request.client else "unknown"
    now = time.time()
    window = [t for t in _RATE_BUCKET[client_ip] if now - t < 60]
    if len(window) >= RATE_LIMIT_PER_MIN:
        return JSONResponse(status_code=429, content={"detail": "Rate limit exceeded. Try again shortly."})
    window.append(now)
    _RATE_BUCKET[client_ip] = window
    return await call_next(request)


@app.on_event("startup")
def on_startup():
    init_db()


app.include_router(router)
