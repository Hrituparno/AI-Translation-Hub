"""
Configuration for translation models and language mappings.

Every setting below that calls an ``_env`` helper can be overridden with an
environment variable of the same name, which is how render.yaml configures it.
"""

import os


def _env_bool(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None or not value.strip():
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _env_int(name: str, default: int) -> int:
    value = os.getenv(name)
    try:
        return int(value) if value and value.strip() else default
    except ValueError:
        return default


# Language code mappings
LANGUAGE_CODES = {
    "english": "en",
    "hindi": "hi",
    "bengali": "bn",
    "tamil": "ta",
    "telugu": "te",
    "marathi": "mr",
    "gujarati": "gu",
    "kannada": "kn",
    "malayalam": "ml",
    "punjabi": "pa",
    "urdu": "ur",
    "odia": "or",
    "assamese": "as",
    "sanskrit": "sa"
}

LANGUAGE_NAMES = {v: k.title() for k, v in LANGUAGE_CODES.items()}

# Translation model configuration
# Using Facebook's NLLB-200 distilled model for better quality
# This is a 600M parameter model that supports 200+ languages including all Indian languages
DEFAULT_USE_NLLB = True  # Changed by toggle_model.py
USE_NLLB_MODEL = _env_bool("USE_NLLB_MODEL", DEFAULT_USE_NLLB)

# NLLB language codes (different from ISO codes)
NLLB_LANG_CODES = {
    "en": "eng_Latn",
    "hi": "hin_Deva",
    "bn": "ben_Beng",
    "ta": "tam_Taml",
    "te": "tel_Telu",
    "mr": "mar_Deva",
    "gu": "guj_Gujr",
    "kn": "kan_Knda",
    "ml": "mal_Mlym",
    "pa": "pan_Guru",
    "ur": "urd_Arab",
    "or": "ory_Orya",
    "as": "asm_Beng",
    "sa": "san_Deva"
}

# NLLB model (better quality, supports all languages directly)
NLLB_MODEL_NAME = "facebook/nllb-200-distilled-600M"

# Lightweight MarianMT models from Helsinki-NLP.
# Not every language has its own model: Tamil, Telugu and Kannada share the
# Dravidian (dra) models, and several others share the Indic (inc) ones.
MODEL_MAPPINGS = {
    ("hi", "en"): "Helsinki-NLP/opus-mt-hi-en",
    ("bn", "en"): "Helsinki-NLP/opus-mt-bn-en",
    ("mr", "en"): "Helsinki-NLP/opus-mt-mr-en",
    ("ur", "en"): "Helsinki-NLP/opus-mt-ur-en",
    ("pa", "en"): "Helsinki-NLP/opus-mt-pa-en",
    ("ml", "en"): "Helsinki-NLP/opus-mt-ml-en",
    ("ta", "en"): "Helsinki-NLP/opus-mt-dra-en",
    ("te", "en"): "Helsinki-NLP/opus-mt-dra-en",
    ("kn", "en"): "Helsinki-NLP/opus-mt-dra-en",
    ("gu", "en"): "Helsinki-NLP/opus-mt-inc-en",
    ("or", "en"): "Helsinki-NLP/opus-mt-inc-en",
    ("as", "en"): "Helsinki-NLP/opus-mt-inc-en",
    ("sa", "en"): "Helsinki-NLP/opus-mt-inc-en",

    ("en", "hi"): "Helsinki-NLP/opus-mt-en-hi",
    ("en", "mr"): "Helsinki-NLP/opus-mt-en-mr",
    ("en", "ur"): "Helsinki-NLP/opus-mt-en-ur",
    ("en", "ta"): "Helsinki-NLP/opus-mt-en-dra",
    ("en", "te"): "Helsinki-NLP/opus-mt-en-dra",
    ("en", "kn"): "Helsinki-NLP/opus-mt-en-dra",
    ("en", "ml"): "Helsinki-NLP/opus-mt-en-dra",
    ("en", "bn"): "Helsinki-NLP/opus-mt-en-inc",
    ("en", "gu"): "Helsinki-NLP/opus-mt-en-inc",
    ("en", "pa"): "Helsinki-NLP/opus-mt-en-inc",
    ("en", "or"): "Helsinki-NLP/opus-mt-en-inc",
    ("en", "as"): "Helsinki-NLP/opus-mt-en-inc",
    ("en", "sa"): "Helsinki-NLP/opus-mt-en-inc",
}

# Models with several target languages must be told which one to write, by
# starting the input with a token such as ">>tam<<".
MARIAN_MULTI_TARGET_MODELS = {
    "Helsinki-NLP/opus-mt-en-dra",
    "Helsinki-NLP/opus-mt-en-inc",
}
MARIAN_TARGET_TOKENS = {
    "ta": ">>tam<<",
    "te": ">>tel<<",
    "kn": ">>kan<<",
    "ml": ">>mal<<",
    "bn": ">>ben<<",
    "gu": ">>guj<<",
    "pa": ">>pan_Guru<<",
    "or": ">>ori<<",
    "as": ">>asm<<",
    "sa": ">>san_Deva<<",
}

# Memory settings
MAX_MODELS_IN_MEMORY = max(1, _env_int("MAX_MODELS_IN_MEMORY", 1))
MAX_INPUT_LENGTH = 512  # Tokens per chunk; longer text is split, not cut off
ENABLE_QUANTIZATION = _env_bool("ENABLE_QUANTIZATION", True)  # 8-bit weights

# Refuse to load a model that would get the server killed for running out of
# memory. Peak use while loading, in MB, including PyTorch itself.
CHECK_MEMORY_BEFORE_LOADING = _env_bool("CHECK_MEMORY_BEFORE_LOADING", True)
NLLB_REQUIRED_MB = 1900
MARIAN_REQUIRED_MB = 700

# If NLLB fails to load, wait this long before trying it again
NLLB_RETRY_SECONDS = 60

# Generation settings
NUM_BEAMS = max(1, _env_int("NUM_BEAMS", 5))  # Higher = better, slower
LENGTH_PENALTY = 1.0
NO_REPEAT_NGRAM_SIZE = 3
EARLY_STOPPING = True
TRANSLATION_CACHE_SIZE = 256  # Recent results kept in memory

# Logging
LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").upper()
LOG_FORMAT = "%(asctime)s - %(name)s - %(levelname)s - %(message)s"

# API settings
API_RATE_LIMIT = _env_int("API_RATE_LIMIT", 100)  # Translations per minute per client
MAX_TEXT_LENGTH = 5000  # Characters per text
MAX_BATCH_SIZE = 50
ALLOWED_ORIGINS = [
    o.strip() for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()
]
# Behind a proxy every request seems to come from the proxy, so the client's
# address has to be read from X-Forwarded-For. Render sets RENDER=true.
TRUST_PROXY_HEADERS = _env_bool("TRUST_PROXY_HEADERS", _env_bool("RENDER", False))

# Supported languages list
SUPPORTED_LANGUAGES = list(LANGUAGE_CODES.values())
