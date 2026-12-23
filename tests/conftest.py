import pytest

import api.main as api
from core.model_manager import ModelManager
from core.translator import TranslationEngine


@pytest.fixture
def manager(monkeypatch):
    """A model manager on a big enough server, with no real models."""
    monkeypatch.setattr("core.model_manager.get_memory_limit_mb", lambda: 8192)
    monkeypatch.setattr(ModelManager, "_is_installed", staticmethod(lambda: True))
    m = ModelManager()
    m.use_nllb = True
    monkeypatch.setattr(
        m, "_translate_with_nllb", lambda text, s, t: f"nllb:{s}>{t}:{text}"
    )
    monkeypatch.setattr(
        m, "_translate_with_marian", lambda text, s, t: f"marian:{s}>{t}:{text}"
    )
    return m


@pytest.fixture
def engine(manager):
    e = TranslationEngine()
    e.model_manager = manager
    return e


@pytest.fixture
def client(engine, monkeypatch):
    from fastapi.testclient import TestClient

    monkeypatch.setattr(api, "translation_engine", engine)
    api.rate_limit_store.clear()
    with TestClient(api.app) as c:
        yield c
    api.rate_limit_store.clear()
