from pydantic import BaseModel
from typing import Optional


class ModelUsage(BaseModel):
    model: str
    input_tokens: int = 0
    output_tokens: int = 0
    cache_read_tokens: int = 0
    cache_creation_tokens: int = 0
    total_tokens: int = 0
    cost_usd: float = 0.0


class DailyUsage(BaseModel):
    date: str
    total_tokens: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    cache_read_tokens: int = 0
    cache_creation_tokens: int = 0
    message_count: int = 0
    session_count: int = 0
    tool_call_count: int = 0
    cost_usd: float = 0.0
    models: dict[str, int] = {}


class SessionInfo(BaseModel):
    session_id: str
    date: str
    duration_ms: int = 0
    message_count: int = 0
    model: str = ""
    tokens: int = 0
    cost_usd: float = 0.0
    tool_call_count: int = 0
    project: str = ""


class DashboardSummary(BaseModel):
    today_tokens: int = 0
    today_cost: float = 0.0
    today_sessions: int = 0
    week_tokens: int = 0
    week_cost: float = 0.0
    month_tokens: int = 0
    month_cost: float = 0.0
    total_sessions: int = 0
    total_messages: int = 0
    active_models: int = 0
    first_session_date: str = ""
    models: list[ModelUsage] = []
    recent_daily: list[DailyUsage] = []


class HourlyData(BaseModel):
    hour: int
    count: int


class ProviderInfo(BaseModel):
    name: str
    type: str
    enabled: bool = True
    status: str = "unknown"
    endpoint: str = ""
    last_sync: Optional[str] = None


class CostData(BaseModel):
    date: str
    cost_usd: float
    cumulative_cost: float = 0.0
    by_model: dict[str, float] = {}
