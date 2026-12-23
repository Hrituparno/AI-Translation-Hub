"""
Loads the translation models on first use and runs them.

PyTorch and Transformers are imported only when a model is needed, so the web
app starts quickly and stays small on servers that never translate.
"""

import gc
import importlib.util
import logging
import threading
import time
from typing import NamedTuple, Optional

from core.config import (
    CHECK_MEMORY_BEFORE_LOADING,
    EARLY_STOPPING,
    ENABLE_QUANTIZATION,
    LENGTH_PENALTY,
    MARIAN_MULTI_TARGET_MODELS,
    MARIAN_REQUIRED_MB,
    MARIAN_TARGET_TOKENS,
    MAX_INPUT_LENGTH,
    MAX_MODELS_IN_MEMORY,
    MODEL_MAPPINGS,
    NLLB_LANG_CODES,
    NLLB_MODEL_NAME,
    NLLB_REQUIRED_MB,
    NLLB_RETRY_SECONDS,
    NO_REPEAT_NGRAM_SIZE,
    NUM_BEAMS,
    USE_NLLB_MODEL,
)
from core.text_splitter import translate_in_pieces
from utils.memory import get_memory_limit_mb

logger = logging.getLogger(__name__)


class ModelUnavailableError(RuntimeError):
    """The model cannot run right now. The message is safe to show to users."""


class Translation(NamedTuple):
    text: str
    method: str  # "nllb" or "marian"


class ModelManager:
    """Loads, caches and runs translation models. Safe to call from threads."""

    def __init__(self):
        self.loaded_models = {}  # {model_name: (model, tokenizer)}, oldest first
        self.device = "cpu"
        self.use_nllb = USE_NLLB_MODEL
        self.nllb_model = None
        self.nllb_tokenizer = None
        self._nllb_retry_at = 0.0
        # A tokenizer's source language is shared state, so one request at a time
        self._lock = threading.RLock()

    # ---- What can run here ------------------------------------------------

    def get_model_name(self, source_lang: str, target_lang: str) -> Optional[str]:
        """Get the MarianMT model name for a language pair."""
        return MODEL_MAPPINGS.get((source_lang, target_lang))

    def _fits_in_memory(self, required_mb: int) -> bool:
        if not CHECK_MEMORY_BEFORE_LOADING:
            return True
        return get_memory_limit_mb() >= required_mb

    @staticmethod
    def _is_installed() -> bool:
        """False on lessons-only installs, which leave PyTorch out."""
        return all(importlib.util.find_spec(m) for m in ("torch", "transformers"))

    def is_available(self) -> bool:
        """Whether this server can run at least one of the engines."""
        if not self._is_installed():
            return False
        return (self.use_nllb and self._fits_in_memory(NLLB_REQUIRED_MB)) or (
            self._fits_in_memory(MARIAN_REQUIRED_MB)
        )

    # ---- Loading ----------------------------------------------------------

    def _load(self, model_name: str):
        import torch
        from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

        logger.info("Loading model: %s", model_name)
        tokenizer = AutoTokenizer.from_pretrained(model_name)
        model = AutoModelForSeq2SeqLM.from_pretrained(
            model_name, dtype=torch.float32, low_cpu_mem_usage=True
        )
        model.to(self.device).eval()

        if ENABLE_QUANTIZATION:
            try:
                from torch.ao.quantization import quantize_dynamic

                # In place: a copy would briefly need twice the memory
                quantize_dynamic(
                    model, {torch.nn.Linear}, dtype=torch.qint8, inplace=True
                )
            except Exception as e:
                logger.warning("Quantization skipped for %s: %s", model_name, e)
        gc.collect()
        logger.info("Loaded model: %s", model_name)
        return model, tokenizer

    def _load_nllb_model(self):
        if self.nllb_model is None:
            self.nllb_model, self.nllb_tokenizer = self._load(NLLB_MODEL_NAME)
        return self.nllb_model, self.nllb_tokenizer

    def load_model(self, model_name: str):
        """Return (model, tokenizer), unloading the least recently used if full."""
        if model_name in self.loaded_models:
            entry = self.loaded_models.pop(model_name)
        else:
            while len(self.loaded_models) >= MAX_MODELS_IN_MEMORY:
                oldest = next(iter(self.loaded_models))
                logger.info("Unloading model: %s", oldest)
                del self.loaded_models[oldest]
                gc.collect()
            entry = self._load(model_name)
        self.loaded_models[model_name] = entry
        return entry

    # ---- Translating ------------------------------------------------------

    def translate(
        self, text: str, source_lang: str, target_lang: str
    ) -> Optional[Translation]:
        """
        Translate with NLLB if it is enabled and fits, otherwise with MarianMT.

        Returns None if no model covers the pair. Raises ModelUnavailableError
        if a model covers it but can't be run here.
        """
        if not self._is_installed():
            raise ModelUnavailableError("This server doesn't include the AI translator.")

        with self._lock:
            if self.use_nllb and time.monotonic() >= self._nllb_retry_at:
                if self._fits_in_memory(NLLB_REQUIRED_MB):
                    try:
                        text_out = self._translate_with_nllb(
                            text, source_lang, target_lang
                        )
                        return Translation(text_out, "nllb")
                    except Exception:
                        # Often a dropped download, so try again later
                        logger.exception("NLLB failed, using MarianMT for now")
                        self._nllb_retry_at = time.monotonic() + NLLB_RETRY_SECONDS
                else:
                    logger.warning("Not enough memory for NLLB, using MarianMT")

            if not self.get_model_name(source_lang, target_lang):
                return None
            if not self._fits_in_memory(MARIAN_REQUIRED_MB):
                raise ModelUnavailableError(
                    "This server doesn't have enough memory to run the "
                    "translation model."
                )
            try:
                text_out = self._translate_with_marian(text, source_lang, target_lang)
            except Exception as e:
                logger.exception("MarianMT failed")
                raise ModelUnavailableError(
                    "The translation model couldn't be loaded. Try again in a minute."
                ) from e
            return Translation(text_out, "marian")

    def _generate(self, model, tokenizer, text: str, **options) -> str:
        import torch

        inputs = tokenizer(
            text, return_tensors="pt", truncation=True, max_length=MAX_INPUT_LENGTH
        ).to(self.device)
        with torch.no_grad():
            outputs = model.generate(
                **inputs,
                max_length=MAX_INPUT_LENGTH,
                num_beams=NUM_BEAMS,
                length_penalty=LENGTH_PENALTY,
                no_repeat_ngram_size=NO_REPEAT_NGRAM_SIZE,
                early_stopping=EARLY_STOPPING,
                **options,
            )
        return tokenizer.decode(outputs[0], skip_special_tokens=True)

    def _translate_with_nllb(self, text: str, source_lang: str, target_lang: str) -> str:
        model, tokenizer = self._load_nllb_model()
        tokenizer.src_lang = NLLB_LANG_CODES[source_lang]
        # tokenizer.lang_code_to_id no longer exists in current Transformers
        target_id = tokenizer.convert_tokens_to_ids(NLLB_LANG_CODES[target_lang])
        return translate_in_pieces(
            text,
            lambda s: self._generate(model, tokenizer, s, forced_bos_token_id=target_id),
            lambda s: len(tokenizer(s).input_ids),
            MAX_INPUT_LENGTH,
        )

    def _translate_with_marian(
        self, text: str, source_lang: str, target_lang: str
    ) -> str:
        model_name = self.get_model_name(source_lang, target_lang)
        model, tokenizer = self.load_model(model_name)
        prefix = ""
        if model_name in MARIAN_MULTI_TARGET_MODELS:
            prefix = MARIAN_TARGET_TOKENS[target_lang] + " "
        return translate_in_pieces(
            text,
            lambda s: self._generate(model, tokenizer, prefix + s),
            lambda s: len(tokenizer(prefix + s).input_ids),
            MAX_INPUT_LENGTH,
        )

    # ---- Housekeeping -----------------------------------------------------

    def unload_all_models(self):
        """Unload all models to free memory."""
        with self._lock:
            self.loaded_models.clear()
            self.nllb_model = None
            self.nllb_tokenizer = None
            gc.collect()

    def get_memory_stats(self) -> dict:
        """List the models in memory, NLLB included."""
        names = list(self.loaded_models)
        if self.nllb_model is not None:
            names.insert(0, NLLB_MODEL_NAME)
        return {
            "loaded_models": len(names),
            "model_names": names,
            "max_models": MAX_MODELS_IN_MEMORY,
        }


# Global model manager instance
model_manager = ModelManager()
