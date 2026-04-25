# FastAPI Sharia Screening Demo API

## Run locally

```bash
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

Open:
- `http://127.0.0.1:8000/docs`

## AI explanation (Anthropic Claude)

The `POST /explain` endpoint will use **Anthropic Claude** if you set `ANTHROPIC_API_KEY`.
If the key is not set (or JSON parsing fails), it falls back to a simple heuristic explanation.

Windows PowerShell:

```powershell
$env:ANTHROPIC_API_KEY="your_key"
# Optional: override model
$env:ANTHROPIC_MODEL="claude-3-5-sonnet-latest"
```

## AI explanation (Free / local via Ollama)

If you want a **free** model (no API key), you can run Ollama locally and set `OLLAMA_MODEL`.
When `OLLAMA_MODEL` is set, `/explain` will prefer Ollama over Anthropic.

1) Install Ollama and start it.\n
2) Pull a model (example):\n
```bash
ollama pull llama3.1
```\n
3) Set env vars (PowerShell):\n
```powershell
$env:OLLAMA_MODEL="llama3.1"
# optional (default is http://127.0.0.1:11434)
$env:OLLAMA_BASE_URL="http://127.0.0.1:11434"
```\n

## Endpoints

- `GET /analyze?ticker=TSLA`
- `GET /screen?ticker=TSLA`
- `POST /explain`
- `POST /debate`

## “Training” note (practical path)

This repo does **not** fine-tune a model. If you want fine-tuning later, first collect a dataset of inputs/outputs:
- Inputs: `ticker`, `industry`, `financials`, `screening`, `flags`
- Outputs: `summary`, `confidence`, `ethical_flags` (and optionally debate bullets)

Start by logging anonymized request/response pairs from `/explain` and manually editing them into high-quality “gold” examples.
Once you have enough examples, you can explore fine-tuning or prompt distillation.

