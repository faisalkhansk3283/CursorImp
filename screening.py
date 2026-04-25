from __future__ import annotations

from typing import Iterable

from models import Financials, RiskLabel


_ORDER = {
    RiskLabel.halal: 0,
    RiskLabel.doubtful: 1,
    RiskLabel.risky: 2,
}


def _worst_of(labels: Iterable[RiskLabel]) -> RiskLabel:
    return max(labels, key=lambda l: _ORDER[l])


def _downgrade_one_level(label: RiskLabel) -> RiskLabel:
    if label == RiskLabel.halal:
        return RiskLabel.doubtful
    if label == RiskLabel.doubtful:
        return RiskLabel.risky
    return RiskLabel.risky


def aaoifi_style_screen(financials: Financials) -> RiskLabel:
    """
    Demo AAOIFI-style heuristics:
    - debt_ratio: <=30 halal, 30-35 doubtful, >35 risky
    - interest_income: <=5 halal, 5-10 doubtful, >10 risky
    - final label: worst-of the two.
    """
    if financials.debt_ratio <= 30:
        debt = RiskLabel.halal
    elif financials.debt_ratio <= 35:
        debt = RiskLabel.doubtful
    else:
        debt = RiskLabel.risky

    if financials.interest_income <= 5:
        interest = RiskLabel.halal
    elif financials.interest_income <= 10:
        interest = RiskLabel.doubtful
    else:
        interest = RiskLabel.risky

    return _worst_of([debt, interest])


def alternate_framework_screen(financials: Financials, flags: list[str]) -> RiskLabel:
    """
    Alternate framework:
    - debt_ratio: <=25 halal, 25-33 doubtful, >33 risky
    - interest_income: uses same buckets as AAOIFI-style (demo)
    - final label: worst-of
    - downgrade one level if any flag mentions surveillance (case-insensitive).
    """
    if financials.debt_ratio <= 25:
        debt = RiskLabel.halal
    elif financials.debt_ratio <= 33:
        debt = RiskLabel.doubtful
    else:
        debt = RiskLabel.risky

    if financials.interest_income <= 5:
        interest = RiskLabel.halal
    elif financials.interest_income <= 10:
        interest = RiskLabel.doubtful
    else:
        interest = RiskLabel.risky

    label = _worst_of([debt, interest])

    if any("surveillance" in (f or "").lower() for f in flags):
        label = _downgrade_one_level(label)

    return label

