from __future__ import annotations

import json
import os
from typing import Any

from models import ExplainRequest, ExplainResponse, RiskLabel


def _build_explanation_heuristic(payload: ExplainRequest) -> ExplainResponse:
    aaoifi = payload.screening.aaoifi
    sp = payload.screening.sp

    ethical_flags = []
    for f in payload.flags:
        if f and f not in ethical_flags:
            ethical_flags.append(f)

    if aaoifi == RiskLabel.halal and sp == RiskLabel.halal:
        confidence = "high"
        posture = "likely permissible under these simplified rules"
    elif RiskLabel.risky in (aaoifi, sp):
        confidence = "medium" if (aaoifi != RiskLabel.risky and sp != RiskLabel.risky) else "low"
        posture = "highly questionable under at least one framework"
    else:
        confidence = "medium"
        posture = "uncertain / borderline under these simplified rules"

    summary = (
        f"{payload.ticker} is classified as AAOIFI={aaoifi.value}, SP={sp.value}. "
        f"Based on provided financials (debt_ratio={payload.financials.debt_ratio}, "
        f"interest_income={payload.financials.interest_income}) and industry '{payload.industry}', "
        f"the overall posture is {posture}. "
        f"Noted flags: {', '.join(payload.flags) if payload.flags else 'none'}."
    )

    return ExplainResponse(summary=summary, confidence=confidence, ethical_flags=ethical_flags)


def _try_build_explanation_ollama(payload: ExplainRequest) -> ExplainResponse | None:
    """
    Free/local option: use Ollama running on the user's machine.
    Enable by setting OLLAMA_MODEL (e.g., "llama3.1") and ensuring Ollama is running.
    """
    model = os.environ.get("OLLAMA_MODEL")
    if not model:
        return None

    base_url = os.environ.get("OLLAMA_BASE_URL", "http://127.0.0.1:11434").rstrip("/")

    try:
        import httpx  # type: ignore
    except Exception:
        return None

    system = (
        "You are a sharia screening assistant for a demo app. "
        "Return ONLY valid JSON with keys: summary, confidence, ethical_flags. "
        "summary must be 2-4 simple sentences, non-technical, and avoid giving financial advice. "
        "confidence must be one of: high, medium, low. "
        "ethical_flags must be an array of strings (subset of provided flags, or [])."
    )

    user_obj: dict[str, Any] = {
        "ticker": payload.ticker,
        "industry": payload.industry,
        "financials": {
            "debt_ratio": payload.financials.debt_ratio,
            "interest_income": payload.financials.interest_income,
        },
        "screening": {
            "aaoifi": payload.screening.aaoifi.value,
            "sp": payload.screening.sp.value,
        },
        "flags": payload.flags,
        "output_schema": {
            "summary": "string",
            "confidence": "high|medium|low",
            "ethical_flags": ["string"],
        },
    }

    try:
        with httpx.Client(timeout=20.0) as client:
            res = client.post(
                f"{base_url}/api/chat",
                json={
                    "model": model,
                    "stream": False,
                    "messages": [
                        {"role": "system", "content": system},
                        {"role": "user", "content": json.dumps(user_obj)},
                    ],
                },
            )
            res.raise_for_status()
            data = res.json()
            text = (data.get("message") or {}).get("content") or ""
            parsed = json.loads(text)

        summary = str(parsed.get("summary", "")).strip()
        confidence = str(parsed.get("confidence", "")).strip()
        ethical_flags_raw = parsed.get("ethical_flags", [])

        if confidence not in ("high", "medium", "low"):
            return None

        ethical_flags: list[str] = []
        if isinstance(ethical_flags_raw, list):
            for f in ethical_flags_raw:
                s = str(f).strip()
                if s:
                    ethical_flags.append(s)

        if not summary:
            return None

        return ExplainResponse(summary=summary, confidence=confidence, ethical_flags=ethical_flags)
    except Exception:
        return None


def _try_build_explanation_anthropic(payload: ExplainRequest) -> ExplainResponse | None:
    """
    If ANTHROPIC_API_KEY is set, use Claude to generate a short non-technical explanation.
    Falls back to heuristic explanation if anything fails (missing key, import error, JSON parse).
    """
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if not api_key:
        return None

    try:
        from anthropic import Anthropic  # type: ignore
    except Exception:
        return None

    client = Anthropic(api_key=api_key)

    system = (
        "You are a sharia screening assistant for a demo app. "
        "Return ONLY valid JSON with keys: summary, confidence, ethical_flags. "
        "summary must be 2-4 simple sentences, non-technical, and avoid giving financial advice. "
        "confidence must be one of: high, medium, low. "
        "ethical_flags must be an array of strings (subset of provided flags, or [])."
    )

    # Keep the prompt compact and structured to maximize JSON compliance.
    user_obj: dict[str, Any] = {
        "ticker": payload.ticker,
        "industry": payload.industry,
        "financials": {
            "debt_ratio": payload.financials.debt_ratio,
            "interest_income": payload.financials.interest_income,
        },
        "screening": {
            "aaoifi": payload.screening.aaoifi.value,
            "sp": payload.screening.sp.value,
        },
        "flags": payload.flags,
        "output_schema": {
            "summary": "string",
            "confidence": "high|medium|low",
            "ethical_flags": ["string"],
        },
    }

    msg = client.messages.create(
        model=os.environ.get("ANTHROPIC_MODEL", "claude-3-5-sonnet-latest"),
        max_tokens=300,
        temperature=0.2,
        system=system,
        messages=[{"role": "user", "content": json.dumps(user_obj)}],
    )

    text = ""
    try:
        # SDK returns a list of content blocks; first is typically TextBlock.
        text = msg.content[0].text  # type: ignore[attr-defined]
        data = json.loads(text)
        summary = str(data.get("summary", "")).strip()
        confidence = str(data.get("confidence", "")).strip()
        ethical_flags_raw = data.get("ethical_flags", [])

        if confidence not in ("high", "medium", "low"):
            raise ValueError("confidence out of range")

        ethical_flags: list[str] = []
        if isinstance(ethical_flags_raw, list):
            for f in ethical_flags_raw:
                s = str(f).strip()
                if s:
                    ethical_flags.append(s)

        if not summary:
            raise ValueError("empty summary")

        return ExplainResponse(summary=summary, confidence=confidence, ethical_flags=ethical_flags)
    except Exception:
        # Any parse/validation failure -> fallback to heuristic.
        return None


def build_explanation(payload: ExplainRequest) -> ExplainResponse:
    # Prefer free/local Ollama if configured.
    ollama = _try_build_explanation_ollama(payload)
    if ollama is not None:
        return ollama

    llm = _try_build_explanation_anthropic(payload)
    if llm is not None:
        return llm
    return _build_explanation_heuristic(payload)

