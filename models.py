from __future__ import annotations

from enum import Enum
from typing import Any, List, Optional

from pydantic import BaseModel, Field


class RiskLabel(str, Enum):
    halal = "halal"
    doubtful = "doubtful"
    risky = "risky"


class Financials(BaseModel):
    debt_ratio: float = Field(..., description="Debt as % of market cap/assets (demo).")
    interest_income: float = Field(..., description="Interest income as % (demo).")


class AnalyzeResponse(BaseModel):
    ticker: str
    financials: Financials
    industry: str
    flags: List[str]


class ScreenResponse(BaseModel):
    aaoifi: RiskLabel
    sp: RiskLabel


class ExplainRequest(BaseModel):
    ticker: str
    financials: Financials
    industry: str
    screening: ScreenResponse
    flags: List[str] = []


class ExplainResponse(BaseModel):
    summary: str
    confidence: str = Field(..., pattern="^(high|medium|low)$")
    ethical_flags: List[str]


class DebateRequest(ExplainRequest):
    pass


class DebateResponse(BaseModel):
    pro_halal: List[str]
    concerns: List[str]

