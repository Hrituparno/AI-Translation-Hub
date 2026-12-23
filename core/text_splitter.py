"""
Split text into sentences and put the translations back together.

The models are trained on single sentences. Given a paragraph they drop
sentences, and anything past the token limit is lost, so each sentence is
translated by itself and the original line breaks are kept.
"""

import re
from typing import Callable, List

# । and ॥ end sentences in most Indic scripts, ؟ and ۔ in Urdu
_SENTENCE_END = re.compile(r"(?<=[.!?।॥؟۔])[\"'”’)]*\s+")
_ABBREVIATION = re.compile(
    r"(?:\b(?:Mr|Mrs|Ms|Dr|Prof|St|Sr|Jr|vs|No|Rs|approx)|\b[A-Z]|डॉ|श्री)\.$"
)


def split_sentences(line: str) -> List[str]:
    """Split one line into sentences, keeping 'Dr. Rao' and 'A. P. J.' whole."""
    pieces, start = [], 0
    for match in _SENTENCE_END.finditer(line):
        piece = line[start:match.end()].strip()
        if _ABBREVIATION.search(piece):
            continue
        pieces.append(piece)
        start = match.end()
    pieces.append(line[start:].strip())
    return [p for p in pieces if p]


def split_long_sentence(
    sentence: str, count_tokens: Callable[[str], int], limit: int
) -> List[str]:
    """Break a sentence that is over the token limit at word boundaries."""
    if count_tokens(sentence) <= limit:
        return [sentence]

    words = sentence.split()
    if len(words) == 1:  # One enormous "word": cut it in half until it fits
        middle = len(sentence) // 2
        if middle == 0:
            return [sentence]
        halves = [sentence[:middle], sentence[middle:]]
    else:
        middle = len(words) // 2
        halves = [" ".join(words[:middle]), " ".join(words[middle:])]
    return [
        part
        for half in halves
        for part in split_long_sentence(half, count_tokens, limit)
    ]


def translate_in_pieces(
    text: str,
    translate_one: Callable[[str], str],
    count_tokens: Callable[[str], int],
    limit: int,
) -> str:
    """Translate every sentence of ``text`` and keep its line breaks."""
    lines = []
    for line in text.splitlines():
        pieces = [
            part
            for sentence in split_sentences(line)
            for part in split_long_sentence(sentence, count_tokens, limit)
        ]
        lines.append(" ".join(translate_one(piece) for piece in pieces))
    return "\n".join(lines).strip()
