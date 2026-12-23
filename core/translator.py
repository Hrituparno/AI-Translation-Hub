"""
Main translation engine: detects the language, picks a route and caches results.
"""

import logging
import threading
from collections import OrderedDict
from typing import Any, Dict, List, Optional

from core.config import (
    MODEL_MAPPINGS,
    NLLB_LANG_CODES,
    SUPPORTED_LANGUAGES,
    TRANSLATION_CACHE_SIZE,
)
from core.language_detector import language_detector
from core.model_manager import ModelUnavailableError, Translation, model_manager

logger = logging.getLogger(__name__)


class TranslationEngine:
    """Translates directly where a model allows it, and through English otherwise."""

    def __init__(self):
        self.model_manager = model_manager
        self.language_detector = language_detector
        self._cache: "OrderedDict[tuple, Translation]" = OrderedDict()
        self._cache_lock = threading.Lock()

    def translate(
        self,
        text: str,
        source_lang: Optional[str] = None,
        target_lang: str = "en",
        auto_detect: bool = True,
    ) -> Dict[str, Any]:
        """
        Translate text.

        Args:
            text: Input text
            source_lang: Source language code (auto-detected if None)
            target_lang: Target language code
            auto_detect: Detect the source language when it isn't given

        Returns:
            Dictionary with ``success``, ``translated_text``, ``source_lang``,
            ``target_lang``, ``method`` and, on failure, ``error`` and
            ``error_code``: "invalid_input", "unsupported_pair" or "unavailable".
        """
        result = {
            "success": False,
            "translated_text": None,
            "source_lang": source_lang,
            "target_lang": target_lang,
            "method": None,
        }

        if not text or not text.strip():
            return {**result, "error": "Enter some text to translate.",
                    "error_code": "invalid_input"}
        for code in (source_lang, target_lang):
            if code and code not in SUPPORTED_LANGUAGES:
                return {**result, "error": f"Unsupported language code: {code}",
                        "error_code": "invalid_input"}

        if not source_lang:
            source_lang = self.language_detector.detect(text) if auto_detect else "en"
            result["source_lang"] = source_lang

        if source_lang == target_lang:
            return {**result, "success": True, "translated_text": text,
                    "method": "no_translation_needed"}

        try:
            translation = self._translate_cached(text, source_lang, target_lang)
        except ModelUnavailableError as e:
            return {**result, "error": str(e), "error_code": "unavailable"}

        if translation is None or not translation.text:
            return {
                **result,
                "error": f"No translation for {source_lang} -> {target_lang}",
                "error_code": "unsupported_pair",
            }
        return {**result, "success": True, "translated_text": translation.text,
                "method": translation.method}

    def _translate_cached(
        self, text: str, source_lang: str, target_lang: str
    ) -> Optional[Translation]:
        key = (text, source_lang, target_lang)
        with self._cache_lock:
            if key in self._cache:
                self._cache.move_to_end(key)
                return self._cache[key]

        translation = self._translate_routed(text, source_lang, target_lang)

        if translation and translation.text:
            with self._cache_lock:
                self._cache[key] = translation
                while len(self._cache) > TRANSLATION_CACHE_SIZE:
                    self._cache.popitem(last=False)
        return translation

    def _translate_routed(
        self, text: str, source_lang: str, target_lang: str
    ) -> Optional[Translation]:
        direct = self.model_manager.translate(text, source_lang, target_lang)
        if direct or "en" in (source_lang, target_lang):
            return direct

        # MarianMT only pairs each language with English
        logger.info("Translating %s -> en -> %s", source_lang, target_lang)
        english = self.model_manager.translate(text, source_lang, "en")
        if not english or not english.text:
            return None
        final = self.model_manager.translate(english.text, "en", target_lang)
        return final and Translation(final.text, "english_bridge")

    def batch_translate(
        self,
        texts: List[str],
        source_lang: Optional[str] = None,
        target_lang: str = "en",
    ) -> List[Dict[str, Any]]:
        """Translate several texts. One failure doesn't affect the others."""
        return [self.translate(text, source_lang, target_lang) for text in texts]

    def get_supported_pairs(self) -> List[Dict[str, Any]]:
        """
        List every pair that can be translated.

        ``model`` is the MarianMT model for the pair, or None if MarianMT goes
        through English. NLLB covers all of them directly.
        """
        return [
            {"source": s, "target": t, "model": MODEL_MAPPINGS.get((s, t))}
            for s in NLLB_LANG_CODES
            for t in NLLB_LANG_CODES
            if s != t
        ]

    def health_check(self) -> Dict[str, Any]:
        """Report readiness without loading or running a model."""
        stats = self.model_manager.get_memory_stats()
        available = self.model_manager.is_available()
        return {
            "status": "healthy" if available else "degraded",
            "translator_available": available,
            "models_loaded": stats["loaded_models"],
            "memory_stats": stats,
        }


# Global translation engine instance
translation_engine = TranslationEngine()
