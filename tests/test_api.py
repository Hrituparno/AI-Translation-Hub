"""Tests for the HTTP API."""

import threading
import time

import api.main as api
from core.model_manager import ModelManager

IS_INSTALLED = ModelManager._is_installed


def test_translate(client):
    r = client.post("/translate", json={"text": "नमस्ते", "target_lang": "en"})
    assert r.status_code == 200
    assert r.json()["source_lang"] == "hi"


def test_bad_input_is_a_client_error(client):
    """These used to come back as 500."""
    for body in ({"text": "   "}, {"text": "Hi", "target_lang": "xx"}):
        assert client.post("/translate", json=body).status_code == 400
    assert client.post("/translate", json={"text": "a" * 5001}).status_code == 422


def test_batch_limits(client):
    def status(texts):
        body = {"texts": texts, "source_lang": "en", "target_lang": "hi"}
        return client.post("/batch-translate", json=body).status_code

    assert status(["a", "b"]) == 200
    assert status([]) == 422
    assert status(["a"] * 51) == 422
    assert status(["a" * 5001]) == 422


def test_too_little_memory_is_503_not_a_crash(client, monkeypatch):
    monkeypatch.setattr("core.model_manager.get_memory_limit_mb", lambda: 512)
    r = client.post("/translate", json={"text": "Hi", "target_lang": "hi"})
    assert r.status_code == 503
    assert "memory" in r.json()["detail"]
    health = client.get("/health").json()
    assert health["translator_available"] is False


def test_install_without_pytorch(client, monkeypatch):
    monkeypatch.setattr("core.model_manager.importlib.util.find_spec", lambda name: None)
    monkeypatch.setattr(
        "core.model_manager.ModelManager._is_installed", staticmethod(IS_INSTALLED)
    )
    r = client.post("/translate", json={"text": "Hi", "target_lang": "hi"})
    assert r.status_code == 503
    assert client.get("/health").json()["translator_available"] is False


def test_health_never_runs_a_model(client, engine, monkeypatch):
    monkeypatch.setattr(engine.model_manager, "translate", None)
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["status"] == "healthy"


def test_slow_translation_does_not_block_other_requests(client, engine, monkeypatch):
    started = threading.Event()

    def slow(text, s, t):
        started.set()
        time.sleep(1.5)
        return text

    monkeypatch.setattr(engine.model_manager, "_translate_with_nllb", slow)
    body = {"text": "Hi", "source_lang": "en", "target_lang": "hi"}
    worker = threading.Thread(target=lambda: client.post("/translate", json=body))
    worker.start()
    assert started.wait(5)
    before = time.monotonic()
    assert client.get("/health").status_code == 200
    assert time.monotonic() - before < 1
    worker.join()


def test_rate_limit(client, monkeypatch):
    monkeypatch.setattr(api, "API_RATE_LIMIT", 2)
    body = {"text": "Hi", "source_lang": "en", "target_lang": "hi"}
    codes = [client.post("/translate", json=body).status_code for _ in range(3)]
    assert codes == [200, 200, 429]
    assert client.get("/languages").status_code == 200


def test_rate_limit_is_per_client_behind_a_proxy(client, monkeypatch):
    monkeypatch.setattr(api, "API_RATE_LIMIT", 1)
    monkeypatch.setattr(api, "TRUST_PROXY_HEADERS", True)
    body = {"text": "Hi", "source_lang": "en", "target_lang": "hi"}
    for ip in ("1.1.1.1", "2.2.2.2"):
        r = client.post("/translate", json=body, headers={"X-Forwarded-For": ip})
        assert r.status_code == 200


def test_idle_clients_are_forgotten(monkeypatch):
    monkeypatch.setattr(api, "MAX_TRACKED_CLIENTS", 3)
    api.rate_limit_store.clear()
    for i in range(3):
        api.is_rate_limited(f"old{i}", now=0)
    api.is_rate_limited("new", now=1000)
    assert list(api.rate_limit_store) == ["new"]
    api.rate_limit_store.clear()


def test_web_app_is_served(client):
    r = client.get("/")
    assert r.status_code == 200 and "text/html" in r.headers["content-type"]
