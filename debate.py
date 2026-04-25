from __future__ import annotations

from models import DebateRequest, DebateResponse, RiskLabel


def build_debate(payload: DebateRequest) -> DebateResponse:
    pro = []
    concerns = []

    if payload.screening.aaoifi == RiskLabel.halal:
        pro.append("Meets demo AAOIFI-style financial thresholds (debt and interest income).")
    elif payload.screening.aaoifi == RiskLabel.doubtful:
        concerns.append("Borderline on demo AAOIFI-style thresholds (debt and/or interest income).")
    else:
        concerns.append("Fails demo AAOIFI-style thresholds (debt and/or interest income).")

    if payload.screening.sp == RiskLabel.halal:
        pro.append("Meets alternate stricter leverage thresholds in the simple framework.")
    elif payload.screening.sp == RiskLabel.doubtful:
        concerns.append("Borderline on alternate stricter leverage thresholds.")
    else:
        concerns.append("Fails alternate stricter leverage thresholds.")

    if payload.flags:
        concerns.append(f"Non-financial/ethical flags present: {', '.join(payload.flags)}.")
        if any("surveillance" in (f or "").lower() for f in payload.flags):
            concerns.append("Surveillance-related exposure can imply rights/ethics concerns beyond ratios.")

    pro.append("If the core business and revenue are predominantly permissible, some scholars allow investment with purification for incidental interest (not modeled here).")
    concerns.append("These are simplified heuristics; real screening usually needs business activity breakdown, cash+receivables ratios, and more precise definitions.")

    return DebateResponse(pro_halal=pro, concerns=concerns)

