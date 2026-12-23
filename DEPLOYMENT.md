# Deployment

One server runs everything: `uvicorn api.main:app` serves the web app at `/` and the API beside it.

## Which plan

Peak memory while loading a model and translating with it, measured on full-size
copies of the two model architectures with random weights (CPU, 8-bit quantization):

| Setup | Memory needed | What works |
|---|---|---|
| Lessons only (`render-free.yaml`) | about 60 MB | Lessons, saved phrases, translating the lesson phrases |
| MarianMT | about 570 MB, so allow 1 GB | All of the above and free-text translation, in lower quality |
| NLLB-200 (`render.yaml`) | about 1.6 GB, so allow 2 GB | All of the above and the best translations |

A 512 MB server can't run either model. The app checks this before loading one: the
translator answers with a clear message (HTTP 503) instead of being killed for using
too much memory, and everything else keeps working.

## Render

Create a Blueprint from `render.yaml` or `render-free.yaml`. For an existing service,
copy the build command, start command and environment variables from the file.

Set the health check path to `/health`. It answers without loading a model.

On the free plan the server sleeps when idle, so the first visit takes a while. Models
are downloaded again after every restart, so the first translation is slow too.

## Streamlit Cloud

Point it at `streamlit_app.py`. It shows the same web app, and needs an `API_URL` secret
with the address of the API server for free-text translation.

## Settings

All are environment variables.

| Name | Default | Meaning |
|---|---|---|
| `USE_NLLB_MODEL` | `true` | `false` uses MarianMT only |
| `ENABLE_QUANTIZATION` | `true` | 8-bit weights, for less memory |
| `MAX_MODELS_IN_MEMORY` | `1` | MarianMT models to keep loaded |
| `CHECK_MEMORY_BEFORE_LOADING` | `true` | Refuse to load a model that won't fit |
| `NUM_BEAMS` | `5` | Lower is faster and less accurate |
| `API_RATE_LIMIT` | `100` | Translation requests per minute per visitor |
| `ALLOWED_ORIGINS` | `*` | Sites that may call the API, separated by commas |
| `TRUST_PROXY_HEADERS` | on for Render | Read visitors' addresses from `X-Forwarded-For` |
| `LOG_LEVEL` | `INFO` | |

## Licence of the models

NLLB-200 is published under CC-BY-NC 4.0, which doesn't allow commercial use. For a
commercial product, set `USE_NLLB_MODEL=false`.
