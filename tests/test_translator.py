"""Tests for detection, routing and text splitting. No model downloads needed."""

import importlib

import pytest

from core import config
from core.language_detector import language_detector
from core.model_manager import ModelManager
from core.text_splitter import split_sentences, translate_in_pieces


class TestLanguageDetector:
    @pytest.mark.parametrize(
        "text, expected",
        [
            ("नमस्ते दुनिया", "hi"),
            ("मुझे पानी चाहिए", "hi"),
            ("मला मराठी आवडते आणि मी पुण्यात राहतो", "mr"),
            ("स्टेशन कुठे आहे?", "mr"),
            ("संस्कृतम् एका प्राचीना भाषा अस्ति", "sa"),
            ("হ্যালো বিশ্ব", "bn"),
            ("মই অসমীয়া ভাষা শিকি আছোঁ, মোৰ নাম আশা", "as"),
            ("வணக்கம் உலகம்", "ta"),
            ("నమస్కారం", "te"),
            ("નમસ્તે", "gu"),
            ("ನಮಸ್ಕಾರ", "kn"),
            ("നമസ്കാരം", "ml"),
            ("ਸਤ ਸ੍ਰੀ ਅਕਾਲ", "pa"),
            ("آپ کیسے ہیں؟", "ur"),
            ("ନମସ୍କାର", "or"),
            ("Hello world", "en"),
            ("What does नमस्ते mean in English please?", "en"),
            ("Aaj main market जा रहा हूं", "hi"),
            ("", "en"),
            ("123 !?", "en"),
        ],
    )
    def test_detect(self, text, expected):
        assert language_detector.detect(text) == expected

    def test_hinglish(self):
        assert language_detector.detect_hinglish("Aaj main market जा रहा हूं")
        assert not language_detector.detect_hinglish("नमस्ते दुनिया")
        assert not language_detector.detect_hinglish("Hello world")


class TestConfig:
    def test_environment_overrides(self, monkeypatch):
        """render.yaml sets these; they used to be ignored."""
        monkeypatch.setenv("USE_NLLB_MODEL", "false")
        monkeypatch.setenv("ENABLE_QUANTIZATION", "false")
        monkeypatch.setenv("MAX_MODELS_IN_MEMORY", "2")
        try:
            importlib.reload(config)
            assert config.USE_NLLB_MODEL is False
            assert config.ENABLE_QUANTIZATION is False
            assert config.MAX_MODELS_IN_MEMORY == 2
        finally:
            monkeypatch.undo()
            importlib.reload(config)

    def test_every_language_pairs_with_english(self):
        for code in config.SUPPORTED_LANGUAGES:
            assert code in config.NLLB_LANG_CODES
            if code != "en":
                assert (code, "en") in config.MODEL_MAPPINGS
                assert ("en", code) in config.MODEL_MAPPINGS

    def test_shared_models_know_their_target(self):
        for (_, target), model in config.MODEL_MAPPINGS.items():
            if model in config.MARIAN_MULTI_TARGET_MODELS:
                assert target in config.MARIAN_TARGET_TOKENS


class TestTextSplitter:
    def test_sentences(self):
        assert split_sentences("Hi. How are you? Fine!") == ["Hi.", "How are you?", "Fine!"]
        assert split_sentences("मैं ठीक हूँ। आप कैसे हैं?") == ["मैं ठीक हूँ।", "आप कैसे हैं?"]
        assert split_sentences("Dr. Rao met A. P. J. Kalam. He left.") == [
            "Dr. Rao met A. P. J. Kalam.",
            "He left.",
        ]
        assert split_sentences("Pi is 3.14 today") == ["Pi is 3.14 today"]

    def test_line_breaks_are_kept(self):
        out = translate_in_pieces("One. Two.\n\nThree.", str.upper, len, 100)
        assert out == "ONE. TWO.\n\nTHREE."

    def test_long_text_is_not_cut_off(self):
        words = [f"w{i}" for i in range(500)]
        out = translate_in_pieces(
            " ".join(words), lambda s: s, lambda s: len(s.split()), 40
        )
        assert out.split() == words

    def test_one_very_long_word(self):
        out = translate_in_pieces("x" * 1000, lambda s: s, len, 64)
        assert out.replace(" ", "") == "x" * 1000


class TestModelManager:
    def test_failed_nllb_is_retried_later(self, manager, monkeypatch):
        calls = []

        def broken(*args):
            calls.append(args)
            raise OSError("network blip")

        working = manager._translate_with_nllb
        monkeypatch.setattr(manager, "_translate_with_nllb", broken)
        assert manager.translate("hi", "en", "hi").method == "marian"
        assert manager.translate("hi", "en", "hi").method == "marian"
        assert len(calls) == 1  # Not hammered during the wait

        monkeypatch.setattr(manager, "_translate_with_nllb", working)
        manager._nllb_retry_at = 0
        assert manager.translate("hi", "en", "hi").method == "nllb"

    def test_small_server_uses_marian(self, manager, monkeypatch):
        monkeypatch.setattr("core.model_manager.get_memory_limit_mb", lambda: 1024)
        assert manager.translate("hi", "en", "hi").method == "marian"

    def test_shared_model_gets_target_token(self, monkeypatch):
        m = ModelManager()
        seen = []

        class Tokenizer:
            def __call__(self, text):
                return type("Encoded", (), {"input_ids": text.split()})

        monkeypatch.setattr(m, "load_model", lambda name: (None, Tokenizer()))
        monkeypatch.setattr(m, "_generate", lambda mo, tok, s: seen.append(s) or s)
        m._translate_with_marian("Hello", "en", "ta")
        m._translate_with_marian("Hello", "en", "hi")
        assert seen == [">>tam<< Hello", "Hello"]

    def test_least_recently_used_model_is_unloaded(self, monkeypatch):
        monkeypatch.setattr("core.model_manager.MAX_MODELS_IN_MEMORY", 2)
        m = ModelManager()
        monkeypatch.setattr(m, "_load", lambda name: (name, None))
        for name in ("a", "b", "a", "c"):
            m.load_model(name)
        assert m.get_memory_stats()["model_names"] == ["a", "c"]


class TestTranslationEngine:
    def test_same_language(self, engine):
        result = engine.translate("Hello", "en", "en")
        assert result["success"] and result["translated_text"] == "Hello"
        assert result["method"] == "no_translation_needed"

    def test_empty_text(self, engine):
        assert engine.translate("  ", "en", "hi")["error_code"] == "invalid_input"

    def test_auto_detect(self, engine):
        result = engine.translate("नमस्ते", None, "en")
        assert result["success"] and result["source_lang"] == "hi"

    def test_unknown_language(self, engine):
        assert engine.translate("Hello", "en", "xx")["error_code"] == "invalid_input"

    def test_goes_through_english_without_nllb(self, engine):
        engine.model_manager.use_nllb = False
        result = engine.translate("x", "bn", "ta")
        assert result["translated_text"] == "marian:en>ta:marian:bn>en:x"
        assert result["method"] == "english_bridge"

    def test_reports_the_engine_that_ran(self, engine):
        assert engine.translate("a", "en", "hi")["method"] == "nllb"
        engine.model_manager.use_nllb = False
        assert engine.translate("b", "en", "hi")["method"] == "marian"

    def test_repeat_is_cached(self, engine, monkeypatch):
        first = engine.translate("Hello", "en", "hi")
        monkeypatch.setattr(engine.model_manager, "translate", None)
        assert engine.translate("Hello", "en", "hi") == first

    def test_batch(self, engine):
        results = engine.batch_translate(["Hello", " "], "en", "hi")
        assert [r["success"] for r in results] == [True, False]
        assert engine.batch_translate([], "en", "hi") == []

    def test_all_pairs_are_listed(self, engine):
        assert len(engine.get_supported_pairs()) == 14 * 13


@pytest.mark.integration
class TestIntegration:
    """These download the real models."""

    @pytest.mark.parametrize("source, target", [("en", "hi"), ("hi", "en"), ("bn", "ta")])
    def test_translate(self, source, target):
        from core.translator import translation_engine

        text = {"en": "Hello", "hi": "नमस्ते", "bn": "আমার নাম আশা"}[source]
        result = translation_engine.translate(text, source, target)
        assert result["success"], result
        assert language_detector.detect(result["translated_text"]) == target
