"""Cost calculation for various LLM models."""

# Pricing per million tokens (USD)
MODEL_PRICING: dict[str, dict[str, float]] = {
    # Claude Opus 4.5
    "claude-opus-4-5-20251101": {
        "input": 15.0,
        "output": 75.0,
        "cache_read": 1.5,
        "cache_creation": 18.75,
    },
    # Claude Opus 4.6
    "claude-opus-4-6": {
        "input": 15.0,
        "output": 75.0,
        "cache_read": 1.5,
        "cache_creation": 18.75,
    },
    # Claude Sonnet 4.6
    "claude-sonnet-4-6": {
        "input": 3.0,
        "output": 15.0,
        "cache_read": 0.3,
        "cache_creation": 3.75,
    },
    # Claude Sonnet 4.5
    "claude-sonnet-4-5-20250929": {
        "input": 3.0,
        "output": 15.0,
        "cache_read": 0.3,
        "cache_creation": 3.75,
    },
    # Claude Sonnet 4
    "claude-sonnet-4-20250514": {
        "input": 3.0,
        "output": 15.0,
        "cache_read": 0.3,
        "cache_creation": 3.75,
    },
    # Claude Haiku 4.5
    "claude-haiku-4-5-20251001": {
        "input": 0.80,
        "output": 4.0,
        "cache_read": 0.08,
        "cache_creation": 1.0,
    },
}

# Fallback pricing for unknown models
DEFAULT_PRICING = {
    "input": 3.0,
    "output": 15.0,
    "cache_read": 0.3,
    "cache_creation": 3.75,
}


def get_pricing(model: str) -> dict[str, float]:
    """Get pricing for a model, with fallback to default."""
    return MODEL_PRICING.get(model, DEFAULT_PRICING)


def calculate_cost(
    model: str,
    input_tokens: int = 0,
    output_tokens: int = 0,
    cache_read_tokens: int = 0,
    cache_creation_tokens: int = 0,
) -> float:
    """Calculate cost in USD for given token usage."""
    pricing = get_pricing(model)
    cost = (
        input_tokens * pricing["input"] / 1_000_000
        + output_tokens * pricing["output"] / 1_000_000
        + cache_read_tokens * pricing["cache_read"] / 1_000_000
        + cache_creation_tokens * pricing["cache_creation"] / 1_000_000
    )
    return round(cost, 6)


def short_model_name(model: str) -> str:
    """Convert full model ID to a short display name."""
    mapping = {
        "claude-opus-4-5-20251101": "Opus 4.5",
        "claude-opus-4-6": "Opus 4.6",
        "claude-sonnet-4-6": "Sonnet 4.6",
        "claude-sonnet-4-5-20250929": "Sonnet 4.5",
        "claude-sonnet-4-20250514": "Sonnet 4",
        "claude-haiku-4-5-20251001": "Haiku 4.5",
    }
    return mapping.get(model, model)
