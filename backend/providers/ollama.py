"""Ollama provider — future implementation."""

from .base import TokenProvider, UsageRecord


class OllamaProvider(TokenProvider):
    name = "ollama"

    def __init__(self, host: str = "http://localhost:11434"):
        self.host = host

    async def health_check(self) -> bool:
        try:
            import urllib.request
            req = urllib.request.Request(f"{self.host}/api/tags", method="GET")
            with urllib.request.urlopen(req, timeout=3) as resp:
                return resp.status == 200
        except Exception:
            return False

    async def collect(self) -> list[UsageRecord]:
        # Future: parse Ollama API responses for token counts
        return []
