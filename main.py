from __future__ import annotations

from fastapi import FastAPI, Query

from debate import build_debate
from explain import build_explanation
from models import (
    AnalyzeResponse,
    DebateRequest,
    DebateResponse,
    ExplainRequest,
    ExplainResponse,
    Financials,
    ScreenResponse,
)
from screening import aaoifi_style_screen, alternate_framework_screen

app = FastAPI(title="Sharia Screening Demo API", version="0.1.0")


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.get("/analyze", response_model=AnalyzeResponse)
def analyze(ticker: str = Query(..., min_length=1, max_length=12)) -> AnalyzeResponse:
    t = ticker.upper()

    # Demo: mock data. Swap for real provider later.
    if t == "TSLA":
        financials = Financials(debt_ratio=28, interest_income=2)
        industry = "Automotive + AI"
        flags = ["AI surveillance risk", "high volatility"]
    else:
        financials = Financials(debt_ratio=32, interest_income=6)
        industry = "Unknown"
        flags = ["limited data (mock)"]

    return AnalyzeResponse(ticker=t, financials=financials, industry=industry, flags=flags)


@app.get("/screen", response_model=ScreenResponse)
def screen(ticker: str = Query(..., min_length=1, max_length=12)) -> ScreenResponse:
    # For now, derive screening from the same mock analyze data.
    analysis = analyze(ticker)
    aaoifi = aaoifi_style_screen(analysis.financials)
    sp = alternate_framework_screen(analysis.financials, analysis.flags)
    return ScreenResponse(aaoifi=aaoifi, sp=sp)


@app.post("/explain", response_model=ExplainResponse)
def explain(payload: ExplainRequest) -> ExplainResponse:
    return build_explanation(payload)


@app.post("/debate", response_model=DebateResponse)
def debate(payload: DebateRequest) -> DebateResponse:
    return build_debate(payload)

