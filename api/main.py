"""
FastAPI backend: the translation API, and the web app served from /.
"""

import logging
import time
from collections import deque
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Deque, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, StringConstraints

from core.config import (
    ALLOWED_ORIGINS,
    API_RATE_LIMIT,
    LANGUAGE_NAMES,
    MAX_BATCH_SIZE,
    MAX_TEXT_LENGTH,
    SUPPORTED_LANGUAGES,
    TRUST_PROXY_HEADERS,
)
from core.translator import translation_engine
from utils.logger import setup_logger
from utils.memory import get_memory_usage, log_memory_usage

setup_logger()
logger = logging.getLogger(__name__)

VERSION = "2.0.0"
WEB_DIR = Path(__file__).resolve().parent.parent / "web"


@asynccontextmanager
async def lifespan(_: FastAPI):
    log_memory_usage("[STARTUP]")
    yield
    translation_engine.model_manager.unload_all_models()


app = FastAPI(
    title="IndiaTranslate API",
    description="AI translation API for Indian languages",
    version=VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


# ---- Rate limiting -------------------------------------------------------

RATE_LIMITED_PATHS = {"/translate", "/batch-translate"}
RATE_WINDOW_SECONDS = 60
MAX_TRACKED_CLIENTS = 10_000
rate_limit_store: Dict[str, Deque[float]] = {}


def client_address(request: Request) -> str:
    if TRUST_PROXY_HEADERS:
        forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
        if forwarded:
            return forwarded
    return request.client.host if request.client else "unknown"


def is_rate_limited(client: str, now: float) -> bool:
    """Record one request and say whether the client is over the limit."""
    if client not in rate_limit_store and len(rate_limit_store) >= MAX_TRACKED_CLIENTS:
        for known, times in list(rate_limit_store.items()):
            if not times or now - times[-1] >= RATE_WINDOW_SECONDS:
                del rate_limit_store[known]

    times = rate_limit_store.setdefault(client, deque())
    while times and now - times[0] >= RATE_WINDOW_SECONDS:
        times.popleft()
    if len(times) >= API_RATE_LIMIT:
        return True
    times.append(now)
    return False


@app.middleware("http")
async def rate_limit_middleware(request: Request, call_next):
    if request.method == "POST" and request.url.path in RATE_LIMITED_PATHS:
        if is_rate_limited(client_address(request), time.monotonic()):
            return JSONResponse(
                status_code=429,
                content={"detail": "Too many translations. Wait a minute and try again."},
                headers={
                    "Retry-After": str(RATE_WINDOW_SECONDS),
                    # This response skips the CORS middleware
                    "Access-Control-Allow-Origin": "*",
                },
            )
    return await call_next(request)


# ---- Models --------------------------------------------------------------

Text = Annotated[str, StringConstraints(min_length=1, max_length=MAX_TEXT_LENGTH)]


class TranslationRequest(BaseModel):
    text: Text = Field(..., description="Text to translate")
    source_lang: Optional[str] = Field(None, description="Source language code (auto-detect if None)")
    target_lang: str = Field("en", description="Target language code")
    auto_detect: bool = Field(True, description="Detect the source language when it isn't given")


class TranslationResponse(BaseModel):
    success: bool
    translated_text: Optional[str]
    source_lang: Optional[str]
    target_lang: str
    method: Optional[str]
    error: Optional[str] = None


class BatchTranslationRequest(BaseModel):
    texts: List[Text] = Field(..., min_length=1, max_length=MAX_BATCH_SIZE)
    source_lang: Optional[str] = None
    target_lang: str = "en"


class BatchTranslationResponse(BaseModel):
    results: List[TranslationResponse]
    count: int


class HealthResponse(BaseModel):
    status: str
    translator_available: bool
    models_loaded: int
    memory_usage_mb: float
    supported_languages: int


ERROR_STATUS = {"invalid_input": 400, "unsupported_pair": 400, "unavailable": 503}


# ---- Endpoints -----------------------------------------------------------
# The translate endpoints are plain functions, not async ones, so that FastAPI
# runs them in a thread and a slow translation doesn't freeze every other request.


@app.get("/api", tags=["Information"])
def api_info():
    """List the main endpoints."""
    return {
        "name": "IndiaTranslate API",
        "version": VERSION,
        "endpoints": {
            "translate": "/translate",
            "batch": "/batch-translate",
            "languages": "/languages",
            "health": "/health",
            "docs": "/docs",
        },
    }


@app.post("/translate", response_model=TranslationResponse, tags=["Translation"])
def translate(request: TranslationRequest):
    """Translate one text. Leave out ``source_lang`` to detect the language."""
    result = translation_engine.translate(
        text=request.text,
        source_lang=request.source_lang,
        target_lang=request.target_lang,
        auto_detect=request.auto_detect,
    )
    if not result["success"]:
        raise HTTPException(
            status_code=ERROR_STATUS[result["error_code"]], detail=result["error"]
        )
    return result


@app.post("/batch-translate", response_model=BatchTranslationResponse, tags=["Translation"])
def batch_translate(request: BatchTranslationRequest):
    """Translate up to 50 texts. Each result says whether it succeeded."""
    results = translation_engine.batch_translate(
        texts=request.texts,
        source_lang=request.source_lang,
        target_lang=request.target_lang,
    )
    return {"results": results, "count": len(results)}


@app.get("/languages", tags=["Information"])
def get_languages():
    """List the supported languages."""
    languages = [{"code": c, "name": LANGUAGE_NAMES[c]} for c in SUPPORTED_LANGUAGES]
    return {"languages": languages, "count": len(languages)}


@app.get("/translation-pairs", tags=["Information"])
def get_translation_pairs():
    """List the supported translation pairs."""
    pairs = translation_engine.get_supported_pairs()
    return {"pairs": pairs, "count": len(pairs)}


@app.get("/health", response_model=HealthResponse, tags=["Monitoring"])
def health_check():
    """Answer quickly and without loading a model, so hosts can poll it."""
    health = translation_engine.health_check()
    return HealthResponse(
        status=health["status"],
        translator_available=health["translator_available"],
        models_loaded=health["models_loaded"],
        memory_usage_mb=round(get_memory_usage()["rss_mb"], 2),
        supported_languages=len(SUPPORTED_LANGUAGES),
    )


@app.get("/memory", tags=["Monitoring"])
def get_memory_stats():
    """Get detailed memory statistics."""
    return {
        "memory": get_memory_usage(),
        "models": translation_engine.model_manager.get_memory_stats(),
    }


# The web app. Mounted last so that it doesn't hide the endpoints above.
app.mount("/", StaticFiles(directory=WEB_DIR, html=True), name="web")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
