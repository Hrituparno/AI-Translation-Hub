"""
Centralized logging configuration.
"""

import logging
import sys

from core.config import LOG_FORMAT, LOG_LEVEL


def setup_logger(name: str = None) -> logging.Logger:
    """
    Configure logging once, on the root logger, and return the named logger.

    Handlers on both the root and a named logger would print each line twice.
    """
    root = logging.getLogger()
    if not root.handlers:
        handler = logging.StreamHandler(sys.stdout)
        handler.setFormatter(logging.Formatter(LOG_FORMAT))
        root.addHandler(handler)
    level = getattr(logging, LOG_LEVEL, None)
    root.setLevel(level if isinstance(level, int) else logging.INFO)
    return logging.getLogger(name)
