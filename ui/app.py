"""
Streamlit version of IndiaTranslate.

Shows the same web app as the API server does, packed into a single page. Set
API_URL (environment variable or Streamlit secret) to the address of the API as
the visitor's browser sees it.
"""

import json
import os
import re
from pathlib import Path

import streamlit as st

WEB_DIR = Path(__file__).resolve().parent.parent / "web"
FONT_CDN = "https://cdn.jsdelivr.net/npm/@fontsource-variable/{package}@5.3.1/files/{file}"


def _font_url(match: re.Match) -> str:
    file = match[1]
    package = re.match(r"(baloo(?:-[a-z]+)?-2)-", file)[1]
    return f"url({FONT_CDN.format(package=package, file=file)})"


def build_page(api_url: str) -> str:
    """Return the web app as one HTML document with nothing left to load but fonts."""

    def read(path: str) -> str:
        return (WEB_DIR / path).read_text(encoding="utf-8")

    def inline_css(match: re.Match) -> str:
        css = read(match[1])
        if match[1].startswith("fonts/"):
            css = re.sub(r"url\(([\w-]+\.woff2)\)", _font_url, css)
        return f"<style>{css}</style>"

    page = read("index.html")
    page = re.sub(r'<link rel="stylesheet" href="([^"]+)">', inline_css, page)
    page = re.sub(
        r'<script src="([^"]+)"></script>',
        lambda m: f"<script>{read(m[1])}</script>",
        page,
    )
    # "<" is escaped so that no value can close the script element
    setting = json.dumps(api_url).replace("<", "\\u003c")
    return page.replace("<body>", f"<body><script>window.API_URL = {setting};</script>", 1)


def get_api_url() -> str:
    if os.getenv("API_URL"):
        return os.environ["API_URL"]
    try:
        return st.secrets["API_URL"]
    except Exception:  # No secrets file, or no such secret
        return "http://localhost:8000"


def main():
    st.set_page_config(page_title="IndiaTranslate", page_icon="🚂", layout="wide")
    st.markdown(
        """<style>
        header[data-testid="stHeader"], footer { display: none; }
        .block-container { padding: 0 !important; max-width: none !important; }
        .stApp iframe { display: block; width: 100%; height: 100dvh; border: 0; }
        </style>""",
        unsafe_allow_html=True,
    )
    page = build_page(get_api_url())
    if hasattr(st, "iframe"):  # Replaces components.html in newer versions
        st.iframe(page, height=800)
    else:
        import streamlit.components.v1 as components

        components.html(page, height=800, scrolling=True)


if __name__ == "__main__":
    main()
