"""OpenAI-compatible provider — future implementation for vLLM, LiteLLM, LocalAI."""

from .base import TokenProvider, UsageRecord


class OpenAICompatProvider(TokenProvider):
    name = "openai-compat"

    def __init__(self, endpoint: str = "", api_key: str = ""):
        self.endpoint = endpoint
        self.api_key = api_key

    async def health_check(self) -> bool:
        if not self.endpoint:
            return False
        try:
            import urllib.request
            req = urllib.request.Request(f"{self.endpoint}/v1/models", method="GET")
            if self.api_key:
                req.add_header("Authorization", f"Bearer {self.api_key}")
            with urllib.request.urlopen(req, timeout=3) as resp:
                return resp.status == 200
        except Exception:
            return False

    async def collect(self) -> list[UsageRecord]:
        # Future: read usage from OpenAI-compatible API
        return []
