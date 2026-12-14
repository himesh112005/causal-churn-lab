from typing import Any, Dict, List, Literal, Optional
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


class RetentionBriefRequest(BaseModel):
    customer: Dict[str, Any]
    current_churn_prob: float = Field(..., ge=0.0, le=1.0)
    counterfactuals: List[Dict[str, Any]] = Field(default_factory=list)
    context: Literal["shop", "simulator"]
    complaint_note: Optional[str] = Field(default=None, max_length=300)


class RetentionBriefResponse(BaseModel):
    recommended_option_index: int
    merchant_brief: str
    shopper_message: str
    action_label: str
    agent_source: str


class ParseWhatIfRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=500)
    current_customer: Dict[str, Any]


class ParseWhatIfResponse(BaseModel):
    parsed_levers: Dict[str, Any]
    prediction: Dict[str, Any]
    agent_source: str
    summary: str


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=2000)


class AgentChatRequest(BaseModel):
    messages: List[ChatMessage] = Field(..., min_length=1)
    page_context: Optional[str] = Field(default="/", max_length=120)
    live_metrics: Optional[Dict[str, Any]] = None


class AgentChatResponse(BaseModel):
    reply: str
    agent_source: str
