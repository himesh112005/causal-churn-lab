from typing import List, Optional
from pydantic import BaseModel, Field


class PredictRequest(BaseModel):
    Complain: int = Field(..., ge=0, le=1)
    CashbackAmount: float = Field(..., ge=0.0)
    DaySinceLastOrder: float = Field(..., ge=0.0)
    Tenure: float = Field(..., ge=0.0)
    SatisfactionScore: int = Field(..., ge=1, le=5)
    WarehouseToHome: float = Field(..., ge=0.0)
    PreferedOrderCat: int = Field(..., ge=0)
    MaritalStatus: int = Field(..., ge=0)


class CounterfactualRequest(BaseModel):
    customer: PredictRequest
    total_cfs: int = Field(default=3, ge=1, le=5)
    desired_class: int = Field(default=0, ge=0, le=1)


class CounterfactualOption(BaseModel):
    Complain: int
    CashbackAmount: float
    DaySinceLastOrder: float
    New_Churn_Prob: float
    Risk_Reduction: float
    source: str


class CounterfactualResponse(BaseModel):
    base_churn_prob: float
    options: List[CounterfactualOption]
    note: Optional[str] = None
