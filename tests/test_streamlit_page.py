"""The Streamlit page must carry the whole web app, since it can't load files."""

import re

import pytest

pytest.importorskip("streamlit")

from ui.app import build_page  # noqa: E402


def test_page_is_self_contained():
    page = build_page("https://api.example.com")
    assert 'window.API_URL = "https://api.example.com"' in page
    assert not re.search(r'<script src=|<link rel="stylesheet"', page)
    assert not re.search(r"url\((?!https://cdn\.jsdelivr\.net/)[\w-]+\.woff2", page)
    assert page.count("baloo-da-2@5.3.1/files/baloo-da-2-bengali") == 1


def test_api_url_cannot_inject_markup():
    assert "</script><img" not in build_page("</script><img src=x>")
