"""Base provider interface for token usage data sources."""

from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass
class UsageRecord:
    date: str
    model: str
    input_tokens: int = 0
    output_tokens: int = 0
    cache_read_tokens: int = 0
    cache_creation_tokens: int = 0
    message_count: int = 0
    session_count: int = 0
    tool_call_count: int = 0
    provider: str = ""


@dataclass
class ModelPricing:
    input_per_m: float
    output_per_m: float
    cache_read_per_m: float = 0.0
    cache_creation_per_m: float = 0.0


class TokenProvider(ABC):
    name: str = "base"

    @abstractmethod
    async def collect(self) -> list[UsageRecord]:
        """Collect usage records from this provider."""
        ...

    @abstractmethod
    async def health_check(self) -> bool:
        """Check if this provider is accessible."""
        ...

    def get_pricing(self) -> dict[str, ModelPricing]:
        """Return pricing info for models from this provider."""
        return {}
