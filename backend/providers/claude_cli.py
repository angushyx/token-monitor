"""Claude CLI provider — reads session JSONL files + stats-cache.json."""

import glob
import json
import os
from collections import defaultdict
from pathlib import Path

from .base import TokenProvider, UsageRecord, ModelPricing


class ClaudeCLIProvider(TokenProvider):
    name = "claude-cli"

    def __init__(self, data_dir: str | None = None):
        self.data_dir = Path(data_dir or os.environ.get("CLAUDE_DATA_DIR", str(Path.home() / ".claude")))
        self.stats_file = self.data_dir / "stats-cache.json"
        self.projects_dir = self.data_dir / "projects"
        self._live_cache: dict | None = None
        self._live_cache_mtime: float = 0

    async def health_check(self) -> bool:
        return self.stats_file.exists() or self.projects_dir.exists()

    async def collect(self) -> list[UsageRecord]:
        return []

    def _scan_sessions(self) -> dict:
        """Scan all session JSONL files and aggregate usage by date+model."""
        # Check if we need to rescan (every call rescans for freshness)
        daily_models: dict[str, dict[str, dict]] = defaultdict(
            lambda: defaultdict(lambda: {
                "input_tokens": 0,
                "output_tokens": 0,
                "cache_read_tokens": 0,
                "cache_creation_tokens": 0,
                "messages": 0,
            })
        )
        hour_counts: dict[str, int] = defaultdict(int)
        total_sessions = set()
        total_messages = 0

        if not self.projects_dir.exists():
            return {"daily_models": {}, "hour_counts": {}, "total_sessions": 0, "total_messages": 0}

        for jsonl_path in glob.glob(str(self.projects_dir / "**" / "*.jsonl"), recursive=True):
            session_id = Path(jsonl_path).stem
            session_seen = False
            try:
                with open(jsonl_path, "r") as f:
                    for line in f:
                        try:
                            obj = json.loads(line)
                        except (json.JSONDecodeError, UnicodeDecodeError):
                            continue
                        if obj.get("type") != "assistant":
                            continue
                        msg = obj.get("message", {})
                        if not isinstance(msg, dict) or "usage" not in msg:
                            continue
                        usage = msg["usage"]
                        ts = obj.get("timestamp", "")
                        if not ts:
                            continue
                        model = msg.get("model", "unknown")
                        if model == "<synthetic>":
                            continue
                        date = ts[:10]
                        hour = ts[11:13] if len(ts) > 13 else "0"

                        d = daily_models[date][model]
                        d["input_tokens"] += usage.get("input_tokens", 0)
                        d["output_tokens"] += usage.get("output_tokens", 0)
                        d["cache_read_tokens"] += usage.get("cache_read_input_tokens", 0)
                        d["cache_creation_tokens"] += usage.get("cache_creation_input_tokens", 0)
                        d["messages"] += 1
                        total_messages += 1

                        try:
                            hour_counts[str(int(hour))] += 1
                        except ValueError:
                            pass

                        if not session_seen:
                            total_sessions.add(session_id)
                            session_seen = True
            except (OSError, IOError):
                continue

        return {
            "daily_models": dict(daily_models),
            "hour_counts": dict(hour_counts),
            "total_sessions": len(total_sessions),
            "total_messages": total_messages,
        }

    def get_live_stats(self) -> dict:
        """Get comprehensive stats from scanning session files.
        Caches result for 30 seconds to avoid re-scanning on every API call."""
        import time
        now = time.time()
        if self._live_cache and (now - self._live_cache_mtime) < 30:
            return self._live_cache

        scan = self._scan_sessions()
        daily_models = scan["daily_models"]

        # Build modelUsage (aggregate across all dates)
        model_usage: dict[str, dict] = defaultdict(lambda: {
            "inputTokens": 0, "outputTokens": 0,
            "cacheReadInputTokens": 0, "cacheCreationInputTokens": 0,
        })
        daily_activity = []
        daily_model_tokens = []

        for date in sorted(daily_models.keys()):
            models_data = daily_models[date]
            tokens_by_model = {}
            day_messages = 0
            day_sessions = 0
            day_tool_calls = 0

            for model, u in models_data.items():
                mu = model_usage[model]
                mu["inputTokens"] += u["input_tokens"]
                mu["outputTokens"] += u["output_tokens"]
                mu["cacheReadInputTokens"] += u["cache_read_tokens"]
                mu["cacheCreationInputTokens"] += u["cache_creation_tokens"]

                total = u["input_tokens"] + u["output_tokens"] + u["cache_read_tokens"] + u["cache_creation_tokens"]
                tokens_by_model[model] = total
                day_messages += u["messages"]

            daily_activity.append({
                "date": date,
                "messageCount": day_messages,
                "sessionCount": len(models_data),
                "toolCallCount": 0,
            })
            daily_model_tokens.append({
                "date": date,
                "tokensByModel": tokens_by_model,
            })

        result = {
            "version": 2,
            "dailyActivity": daily_activity,
            "dailyModelTokens": daily_model_tokens,
            "modelUsage": dict(model_usage),
            "totalSessions": scan["total_sessions"],
            "totalMessages": scan["total_messages"],
            "hourCounts": scan["hour_counts"],
            "firstSessionDate": sorted(daily_models.keys())[0] if daily_models else "",
        }
        self._live_cache = result
        self._live_cache_mtime = now
        return result

    def get_raw_stats(self) -> dict:
        """Return live-scanned stats (replaces stats-cache.json)."""
        return self.get_live_stats()

    def get_model_usage(self) -> dict:
        """Return the modelUsage section with full token breakdown."""
        stats = self.get_live_stats()
        return stats.get("modelUsage", {})

    def get_hour_counts(self) -> dict[str, int]:
        """Return hourly session counts."""
        stats = self.get_live_stats()
        return stats.get("hourCounts", {})

    def get_pricing(self) -> dict[str, ModelPricing]:
        return {
            "claude-opus-4-5-20251101": ModelPricing(15.0, 75.0, 1.5, 18.75),
            "claude-opus-4-6": ModelPricing(15.0, 75.0, 1.5, 18.75),
            "claude-sonnet-4-6": ModelPricing(3.0, 15.0, 0.3, 3.75),
            "claude-sonnet-4-5-20250929": ModelPricing(3.0, 15.0, 0.3, 3.75),
            "claude-sonnet-4-20250514": ModelPricing(3.0, 15.0, 0.3, 3.75),
            "claude-haiku-4-5-20251001": ModelPricing(0.80, 4.0, 0.08, 1.0),
        }
