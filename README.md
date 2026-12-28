# IndiaTranslate

[![Tests](https://github.com/Hrituparno/AI-Translation-Hub/actions/workflows/tests.yml/badge.svg)](https://github.com/Hrituparno/AI-Translation-Hub/actions/workflows/tests.yml)

Learn and translate 13 Indian languages. Short, game-like lessons follow a railway line
from station to station, and an AI translator turns what you look up into cards you can
practise.

**[Try it live](https://ai-translation-hub.onrender.com).** The free server sleeps when idle, so the
first visit can take about a minute. It is too small for the translation models, so there the
translator knows only the lesson phrases. Run it yourself for free-text translation.

![Hindi lessons as stops on a railway line](docs/lessons.jpg)

**Languages:** Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam,
Punjabi, Urdu, Odia, Assamese and Sanskrit, all from English.

## What it does

- **Lessons.** Six stations of three stops for each language. You tap answers, match
  pairs, build sentences from tiles, type meanings and, where the device has a voice for
  the language, listen. Missed questions come back until you get them right.
- **Progress.** XP, a daily goal, streaks, stars, and practice built from the words you
  get wrong most. It is kept in the browser, with no account.
- **Translator.** Any pair among the 14 languages, with automatic detection. Lesson
  phrases are answered at once, without the server.
- **Saved phrases.** Save a translation and practise it as a card.
- **REST API** with batch translation, rate limiting and generated docs at `/docs`.

## Run it

```bash
pip install -r requirements.txt
uvicorn api.main:app --port 8000
```

Open http://localhost:8000. The first translation downloads the model, about 2.5 GB for
NLLB. For the lessons alone, `pip install fastapi "uvicorn[standard]" pydantic psutil` is enough.

[DEPLOYMENT.md](DEPLOYMENT.md) covers hosting, memory needs and settings.

## How it works

```
web/                     The app: plain HTML, CSS and JavaScript, no build step
  js/courses.js          Lesson content for the 13 languages
  js/engine.js           Lesson rules, answer checking, streaks (no page code)
  js/ui.js               Saved state, drawings, sound, speech
  js/lesson.js           Runs a lesson
  js/screens.js          Map, translator, saved phrases, profile
api/main.py              FastAPI endpoints; also serves web/
core/translator.py       Routing, the English bridge, result cache
core/model_manager.py    Loads and runs NLLB-200 or MarianMT
core/text_splitter.py    Splits text into sentences and rejoins it
core/language_detector.py
ui/app.py                The same web app inside Streamlit
```

- **NLLB-200** (600M, distilled) translates any pair directly. If it can't load, or doesn't
  fit, the lighter **MarianMT** models take over, going through English where needed.
- Text is translated sentence by sentence, so long texts aren't cut off at the models'
  512-token limit, and line breaks survive.
- Hindi, Marathi and Sanskrit share a script, as do Bengali and Assamese. The detector
  separates them by letters and common words.

## API

```python
import requests

r = requests.post("http://localhost:8000/translate", json={
    "text": "नमस्ते दुनिया",
    "target_lang": "en",       # source_lang is detected if left out
})
print(r.json()["translated_text"])
```

Errors have a `detail` message: 400 for a bad request, 429 over the rate limit, 503 when
the model can't run on this server.

## Tests

```bash
pytest                               # engine and API, no downloads
pytest -m integration                # with the real models
node --test "tests/web/*.test.js"    # lessons and course content
```

## Good to know

- The lesson content hasn't been reviewed by native speakers of every language yet.
  Corrections to `web/js/courses.js` are welcome.
- NLLB-200 is licensed for non-commercial use only (CC-BY-NC 4.0).

## Licence

The code is MIT, see [LICENSE](LICENSE). The Baloo 2 fonts are under the SIL Open Font
License, see `web/fonts/OFL.txt`.
