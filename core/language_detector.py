"""
Language detection for Indian languages, based on writing system.

Most of the supported languages have a script of their own. The exceptions are
Hindi, Marathi and Sanskrit (all Devanagari) and Bengali and Assamese, which are
told apart by letters and common words that only one of them uses.
"""

import logging
import re
from typing import Dict, Optional

logger = logging.getLogger(__name__)

# Letters and signs only. Digits and the danda (।) are left out because several
# languages share them.
SCRIPT_PATTERNS = {
    "devanagari": re.compile(r"[\u0900-\u0963\u0970-\u097F]"),
    "bengali": re.compile(r"[\u0980-\u09E3\u09F0-\u09FE]"),
    "gurmukhi": re.compile(r"[\u0A01-\u0A65\u0A70-\u0A76]"),
    "gujarati": re.compile(r"[\u0A81-\u0AE3\u0AF9-\u0AFF]"),
    "odia": re.compile(r"[\u0B01-\u0B63\u0B71-\u0B77]"),
    "tamil": re.compile(r"[\u0B82-\u0BE5]"),
    "telugu": re.compile(r"[\u0C00-\u0C63]"),
    "kannada": re.compile(r"[\u0C80-\u0CE3\u0CF1-\u0CF3]"),
    "malayalam": re.compile(r"[\u0D00-\u0D63\u0D7A-\u0D7F]"),
    "arabic": re.compile(r"[\u0620-\u065F\u066E-\u06D3\u06D5-\u06EF\u06FA-\u06FF]"),
}
LATIN = re.compile(r"[A-Za-z]")

SCRIPT_LANGUAGE = {
    "gurmukhi": "pa",
    "gujarati": "gu",
    "odia": "or",
    "tamil": "ta",
    "telugu": "te",
    "kannada": "kn",
    "malayalam": "ml",
    "arabic": "ur",
}

# An English sentence that quotes one Hindi word is still English, but a mixed
# sentence such as Hinglish needs far fewer Indic letters than half.
MIN_INDIC_SHARE = 0.3

ASSAMESE_LETTERS = re.compile(r"[ৰৱ]")

HINDI_WORDS = set(
    "है हैं हूँ हूं था थे थी का की के को में से और यह वह नहीं क्या मैं हम आप मेरा मेरी "
    "मेरे मुझे रहा रही रहे कर एक पर भी तो कहाँ कैसे".split()
)
MARATHI_WORDS = set(
    "आहे आहेत आहात आहेस होता होती होते आणि मी मला माझे माझा माझी तुम्ही तुमचे तुझे आम्ही "
    "नाही काय कुठे कसे कसा कशी हे ते पाहिजे खूप झाले करा आवडते".split()
)
SANSKRIT_WORDS = set(
    "अस्ति सन्ति अस्मि भवति भवान् भवती अहम् अहं त्वम् त्वं मम तव किम् किं कुत्र कथम् कथं "
    "च एव इति अपि सः सा तत् एषः एषा यत्र तत्र नमः वयम्".split()
)


class LanguageDetector:
    """Detect the language of a text among the supported ones."""

    def _count_scripts(self, text: str) -> Dict[str, int]:
        counts = {name: len(p.findall(text)) for name, p in SCRIPT_PATTERNS.items()}
        return {name: n for name, n in counts.items() if n}

    def _devanagari_language(self, text: str) -> str:
        words = re.findall(r"[\u0900-\u0963\u0970-\u097F]+", text)
        scores = {
            "hi": sum(w in HINDI_WORDS for w in words),
            "mr": sum(w in MARATHI_WORDS for w in words)
            + sum("ळ" in w for w in words),
            "sa": sum(w in SANSKRIT_WORDS for w in words)
            + sum(w.endswith(("ः", "म्")) for w in words),
        }
        best = max(scores, key=scores.get)  # Hindi wins ties, as the most common
        return best if scores[best] > scores["hi"] else "hi"

    def detect_by_script(self, text: str) -> Optional[str]:
        """Return the language of the main Indic script, or None if there is none."""
        counts = self._count_scripts(text)
        if not counts:
            return None

        latin = len(LATIN.findall(text))
        indic = sum(counts.values())
        if indic / (indic + latin) < MIN_INDIC_SHARE:
            return None

        script = max(counts, key=counts.get)
        if script == "devanagari":
            return self._devanagari_language(text)
        if script == "bengali":
            return "as" if ASSAMESE_LETTERS.search(text) else "bn"
        return SCRIPT_LANGUAGE[script]

    def detect_hinglish(self, text: str) -> bool:
        """True if the text mixes Hindi in Devanagari with Latin-script words."""
        return bool(LATIN.search(text)) and self.detect_by_script(text) == "hi"

    def detect(self, text: str, default: str = "en") -> str:
        """Return a supported language code, or ``default`` if nothing matches."""
        if not text or not text.strip():
            return default
        detected = self.detect_by_script(text)
        if detected:
            return detected
        return "en" if LATIN.search(text) else default

    def get_language_info(self, text: str) -> dict:
        """Get detailed language detection information."""
        return {
            "detected_language": self.detect(text),
            "is_hinglish": self.detect_hinglish(text),
            "confidence": "high" if self.detect_by_script(text) else "medium",
        }


# Global detector instance
language_detector = LanguageDetector()
