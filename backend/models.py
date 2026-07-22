from typing import Literal

from pydantic import BaseModel, Field


StrategyOperator = Literal[
    "<",
    "<=",
    ">",
    ">=",
    "==",
    "crossesAbove",
    "crossesBelow",
]


class StrategyCondition(BaseModel):
    id: str
    indicator: str
    period: int = Field(gt=0)
    operator: StrategyOperator
    targetValue: float


class ScanRequest(BaseModel):
    userId: str = Field(min_length=1)
    strategyId: str = Field(min_length=1)
    strategyName: str = Field(min_length=1)
    conditions: list[StrategyCondition]


class IndicatorMatch(BaseModel):
    indicator: str
    matched: bool
    currentValue: float
    targetValue: float
    description: str


class ScanResult(BaseModel):
    symbol: str
    company: str
    score: int = Field(ge=0, le=100)
    backtestScore: int = Field(ge=0, le=100)
    winRate: float = Field(ge=0, le=100)
    signalCount: int = Field(ge=0)
    risk: Literal["Düşük", "Orta", "Yüksek"]
    matchedIndicators: list[str]
    indicatorMatches: list[IndicatorMatch]


class ScanResponse(BaseModel):
    strategyId: str
    strategyName: str
    scannedStockCount: int
    matchedStockCount: int
    backtestPeriod: str
    results: list[ScanResult]