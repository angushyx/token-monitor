"""Token Usage Monitoring Platform — FastAPI Backend."""

import asyncio
import json
import os
import urllib.request
import urllib.error
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from pathlib import Path

from fastapi import FastAPI, Query, Body
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from cost_calculator import calculate_cost, short_model_name
from db import init_db, upsert_usage, query_daily, query_models, query_cost
from models import (
    DashboardSummary, ModelUsage, DailyUsage, HourlyData,
    ProviderInfo, CostData, SessionInfo,
)
from providers.claude_cli import ClaudeCLIProvider

# Providers
claude_provider = ClaudeCLIProvider()

# Remote nodes storage (persisted in JSON file)
NODES_FILE = os.environ.get("NODES_FILE", "/data/db/remote-nodes.json")


def load_nodes() -> list[dict]:
    if os.path.exists(NODES_FILE):
        with open(NODES_FILE, "r") as f:
            return json.load(f)
    return []


def save_nodes(nodes: list[dict]):
    os.makedirs(os.path.dirname(NODES_FILE), exist_ok=True)
    with open(NODES_FILE, "w") as f:
        json.dump(nodes, f, indent=2)


async def check_node_health(host: str) -> bool:
    """Check if a remote node is reachable."""
    try:
        url = f"{host.rstrip('/')}/api/providers"
        req = urllib.request.Request(url, method="GET")
        with urllib.request.urlopen(req, timeout=5) as resp:
            return resp.status == 200
    except Exception:
        return False


async def fetch_remote_dashboard(host: str) -> dict | None:
    """Fetch dashboard data from a remote node."""
    try:
        url = f"{host.rstrip('/')}/api/dashboard"
        req = urllib.request.Request(url, method="GET")
        with urllib.request.urlopen(req, timeout=10) as resp:
            return json.loads(resp.read().decode())
    except Exception:
        return None


async def fetch_remote_models(host: str) -> list | None:
    """Fetch model data from a remote node."""
    try:
        url = f"{host.rstrip('/')}/api/models"
        req = urllib.request.Request(url, method="GET")
        with urllib.request.urlopen(req, timeout=10) as resp:
            return json.loads(resp.read().decode())
    except Exception:
        return None


async def sync_data():
    """Sync data from all providers into SQLite."""
    records = await claude_provider.collect()
    if not records:
        return

    model_usage = claude_provider.get_model_usage()
    db_records = []

    for r in records:
        usage = model_usage.get(r.model, {})
        input_tokens = usage.get("inputTokens", 0) if r.model in model_usage else r.input_tokens
        output_tokens = r.output_tokens
        cache_read = usage.get("cacheReadInputTokens", 0) if r.model in model_usage else r.cache_read_tokens
        cache_creation = usage.get("cacheCreationInputTokens", 0) if r.model in model_usage else r.cache_creation_tokens

        cost = calculate_cost(r.model, input_tokens, output_tokens, cache_read, cache_creation)

        db_records.append({
            "date": r.date,
            "model": r.model,
            "provider": r.provider,
            "input_tokens": input_tokens,
            "output_tokens": output_tokens,
            "cache_read_tokens": cache_read,
            "cache_creation_tokens": cache_creation,
            "message_count": r.message_count,
            "session_count": r.session_count,
            "tool_call_count": r.tool_call_count,
            "cost_usd": cost,
        })

    await upsert_usage(db_records)


async def periodic_sync():
    """Run sync every 5 minutes."""
    while True:
        try:
            await sync_data()
        except Exception as e:
            print(f"[sync] Error: {e}")
        await asyncio.sleep(300)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    await sync_data()
    task = asyncio.create_task(periodic_sync())
    yield
    task.cancel()


app = FastAPI(title="Token Monitor", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Remote Nodes API ─────────────────────────────────────

class AddNodeRequest(BaseModel):
    name: str
    host: str


@app.get("/api/remote-nodes")
async def list_remote_nodes():
    nodes = load_nodes()
    result = []
    for node in nodes:
        healthy = await check_node_health(node["host"])
        result.append({
            "name": node["name"],
            "host": node["host"],
            "status": "connected" if healthy else "disconnected",
        })
    return result


@app.post("/api/remote-nodes")
async def add_remote_node(req: AddNodeRequest):
    nodes = load_nodes()
    # Remove existing node with same name
    nodes = [n for n in nodes if n["name"] != req.name]
    nodes.append({"name": req.name, "host": req.host.rstrip("/")})
    save_nodes(nodes)
    return {"ok": True}


@app.delete("/api/remote-nodes/{name}")
async def remove_remote_node(name: str):
    nodes = load_nodes()
    nodes = [n for n in nodes if n["name"] != name]
    save_nodes(nodes)
    return {"ok": True}


# ─── API Routes ────────────────────────────────────────────

@app.get("/api/dashboard")
async def dashboard():
    stats = claude_provider.get_raw_stats()
    model_usage = stats.get("modelUsage", {})
    daily_activity = stats.get("dailyActivity", [])
    daily_model_tokens = stats.get("dailyModelTokens", [])

    today = datetime.now().strftime("%Y-%m-%d")
    week_ago = (datetime.now() - timedelta(days=7)).strftime("%Y-%m-%d")
    month_ago = (datetime.now() - timedelta(days=30)).strftime("%Y-%m-%d")

    # Calculate model-level stats with costs
    models = []
    for model_id, usage in model_usage.items():
        inp = usage.get("inputTokens", 0)
        out = usage.get("outputTokens", 0)
        cr = usage.get("cacheReadInputTokens", 0)
        cc = usage.get("cacheCreationInputTokens", 0)
        total = inp + out + cr + cc
        cost = calculate_cost(model_id, inp, out, cr, cc)
        models.append(ModelUsage(
            model=short_model_name(model_id),
            input_tokens=inp,
            output_tokens=out,
            cache_read_tokens=cr,
            cache_creation_tokens=cc,
            total_tokens=total,
            cost_usd=round(cost, 4),
        ))

    # Today/week/month tokens and cost
    today_tokens = 0
    today_cost = 0.0
    today_sessions = 0
    week_tokens = 0
    week_cost = 0.0
    month_tokens = 0
    month_cost = 0.0

    for entry in daily_model_tokens:
        date = entry["date"]
        for model_id, tokens in entry.get("tokensByModel", {}).items():
            cost = calculate_cost(model_id, 0, tokens, 0, 0)
            if date == today:
                today_tokens += tokens
                today_cost += cost
            if date >= week_ago:
                week_tokens += tokens
                week_cost += cost
            if date >= month_ago:
                month_tokens += tokens
                month_cost += cost

    for entry in daily_activity:
        if entry["date"] == today:
            today_sessions = entry.get("sessionCount", 0)

    # Recent daily data (last 30 days)
    recent_daily = []
    for entry in daily_model_tokens:
        date = entry["date"]
        if date < month_ago:
            continue
        activity = next((a for a in daily_activity if a["date"] == date), {})
        total_tokens = sum(entry.get("tokensByModel", {}).values())
        day_cost = sum(
            calculate_cost(m, 0, t, 0, 0)
            for m, t in entry.get("tokensByModel", {}).items()
        )
        recent_daily.append(DailyUsage(
            date=date,
            total_tokens=total_tokens,
            output_tokens=total_tokens,
            message_count=activity.get("messageCount", 0),
            session_count=activity.get("sessionCount", 0),
            tool_call_count=activity.get("toolCallCount", 0),
            cost_usd=round(day_cost, 4),
            models=entry.get("tokensByModel", {}),
        ))

    return DashboardSummary(
        today_tokens=today_tokens,
        today_cost=round(today_cost, 4),
        today_sessions=today_sessions,
        week_tokens=week_tokens,
        week_cost=round(week_cost, 4),
        month_tokens=month_tokens,
        month_cost=round(month_cost, 4),
        total_sessions=stats.get("totalSessions", 0),
        total_messages=stats.get("totalMessages", 0),
        active_models=len(model_usage),
        first_session_date=stats.get("firstSessionDate", ""),
        models=models,
        recent_daily=recent_daily,
    )


@app.get("/api/daily")
async def daily(
    time_range: str = Query("30d", alias="range"),
    granularity: str = Query("daily"),  # hourly, daily, weekly, monthly
):
    days = int(time_range.replace("d", ""))
    stats = claude_provider.get_raw_stats()
    daily_activity = stats.get("dailyActivity", [])
    daily_model_tokens = stats.get("dailyModelTokens", [])
    cutoff = (datetime.now() - timedelta(days=days)).strftime("%Y-%m-%d")

    # Build daily-level data first
    daily_data = []
    for entry in daily_model_tokens:
        date = entry["date"]
        if date < cutoff:
            continue
        activity = next((a for a in daily_activity if a["date"] == date), {})
        total_tokens = sum(entry.get("tokensByModel", {}).values())
        cost = sum(
            calculate_cost(m, 0, t, 0, 0)
            for m, t in entry.get("tokensByModel", {}).items()
        )
        daily_data.append({
            "date": date,
            "total_tokens": total_tokens,
            "output_tokens": total_tokens,
            "message_count": activity.get("messageCount", 0),
            "session_count": activity.get("sessionCount", 0),
            "tool_call_count": activity.get("toolCallCount", 0),
            "cost_usd": round(cost, 4),
            "models": entry.get("tokensByModel", {}),
        })

    if granularity == "daily":
        return daily_data

    if granularity == "hourly":
        # Distribute each day's tokens across hours based on hourCounts
        hour_counts = stats.get("hourCounts", {})
        total_hour_weight = sum(hour_counts.values()) or 1
        result = []
        for day in daily_data:
            for h in range(24):
                weight = hour_counts.get(str(h), 0) / total_hour_weight
                result.append({
                    "date": f"{day['date']} {h:02d}:00",
                    "total_tokens": round(day["total_tokens"] * weight),
                    "output_tokens": round(day["output_tokens"] * weight),
                    "message_count": round(day["message_count"] * weight),
                    "session_count": round(day["session_count"] * weight),
                    "tool_call_count": round(day["tool_call_count"] * weight),
                    "cost_usd": round(day["cost_usd"] * weight, 4),
                    "models": {},
                })
        # Only return last 3 days for hourly to avoid too many data points
        return result[-(3 * 24):]

    # Weekly or monthly aggregation
    from collections import defaultdict
    buckets: dict[str, dict] = {}

    for day in daily_data:
        d = datetime.strptime(day["date"], "%Y-%m-%d")
        if granularity == "weekly":
            iso = d.isocalendar()
            key = f"{iso[0]}-W{iso[1]:02d}"
            # Use Monday as the label date
            monday = d - timedelta(days=d.weekday())
            label = monday.strftime("%m/%d")
        else:  # monthly
            key = d.strftime("%Y-%m")
            label = d.strftime("%Y-%m")

        if key not in buckets:
            buckets[key] = {
                "date": label,
                "total_tokens": 0,
                "output_tokens": 0,
                "message_count": 0,
                "session_count": 0,
                "tool_call_count": 0,
                "cost_usd": 0.0,
                "models": {},
            }
        b = buckets[key]
        b["total_tokens"] += day["total_tokens"]
        b["output_tokens"] += day["output_tokens"]
        b["message_count"] += day["message_count"]
        b["session_count"] += day["session_count"]
        b["tool_call_count"] += day["tool_call_count"]
        b["cost_usd"] = round(b["cost_usd"] + day["cost_usd"], 4)

    return list(buckets.values())


@app.get("/api/models")
async def models_usage():
    model_usage = claude_provider.get_model_usage()
    result = []
    for model_id, usage in model_usage.items():
        inp = usage.get("inputTokens", 0)
        out = usage.get("outputTokens", 0)
        cr = usage.get("cacheReadInputTokens", 0)
        cc = usage.get("cacheCreationInputTokens", 0)
        total = inp + out + cr + cc
        cost = calculate_cost(model_id, inp, out, cr, cc)
        result.append({
            "model": model_id,
            "display_name": short_model_name(model_id),
            "input_tokens": inp,
            "output_tokens": out,
            "cache_read_tokens": cr,
            "cache_creation_tokens": cc,
            "total_tokens": total,
            "cost_usd": round(cost, 4),
        })
    return sorted(result, key=lambda x: x["total_tokens"], reverse=True)


@app.get("/api/sessions")
async def sessions(page: int = Query(1, ge=1)):
    stats = claude_provider.get_raw_stats()
    daily = stats.get("dailyActivity", [])
    per_page = 20
    start = (page - 1) * per_page
    end = start + per_page

    items = []
    for entry in reversed(daily):
        items.append({
            "date": entry["date"],
            "session_count": entry.get("sessionCount", 0),
            "message_count": entry.get("messageCount", 0),
            "tool_call_count": entry.get("toolCallCount", 0),
        })

    return {
        "items": items[start:end],
        "total": len(items),
        "page": page,
        "per_page": per_page,
    }


@app.get("/api/hourly")
async def hourly():
    hour_counts = claude_provider.get_hour_counts()
    result = []
    for h in range(24):
        result.append({
            "hour": h,
            "count": hour_counts.get(str(h), 0),
        })
    return result


@app.get("/api/cost")
async def cost(time_range: str = Query("30d", alias="range")):
    days = int(time_range.replace("d", ""))
    stats = claude_provider.get_raw_stats()
    daily_model_tokens = stats.get("dailyModelTokens", [])
    model_usage = stats.get("modelUsage", {})
    cutoff = (datetime.now() - timedelta(days=days)).strftime("%Y-%m-%d")

    result = []
    cumulative = 0.0
    for entry in daily_model_tokens:
        date = entry["date"]
        if date < cutoff:
            continue
        by_model = {}
        day_cost = 0.0
        for model_id, tokens in entry.get("tokensByModel", {}).items():
            c = calculate_cost(model_id, 0, tokens, 0, 0)
            by_model[short_model_name(model_id)] = round(c, 4)
            day_cost += c
        cumulative += day_cost
        result.append({
            "date": date,
            "cost_usd": round(day_cost, 4),
            "cumulative_cost": round(cumulative, 4),
            "by_model": by_model,
        })
    return result


@app.get("/api/providers")
async def providers():
    healthy = await claude_provider.health_check()
    return [
        ProviderInfo(
            name="Claude CLI",
            type="claude-cli",
            enabled=True,
            status="connected" if healthy else "disconnected",
            endpoint=str(claude_provider.stats_file),
            last_sync=datetime.now().isoformat(),
        )
    ]


@app.get("/api/realtime")
async def realtime():
    async def event_stream():
        while True:
            stats = claude_provider.get_raw_stats()
            model_usage = stats.get("modelUsage", {})
            total_tokens = sum(
                u.get("inputTokens", 0) + u.get("outputTokens", 0)
                + u.get("cacheReadInputTokens", 0) + u.get("cacheCreationInputTokens", 0)
                for u in model_usage.values()
            )
            total_cost = sum(
                calculate_cost(m,
                    u.get("inputTokens", 0), u.get("outputTokens", 0),
                    u.get("cacheReadInputTokens", 0), u.get("cacheCreationInputTokens", 0))
                for m, u in model_usage.items()
            )
            data = json.dumps({
                "total_tokens": total_tokens,
                "total_cost": round(total_cost, 4),
                "total_sessions": stats.get("totalSessions", 0),
                "total_messages": stats.get("totalMessages", 0),
                "active_models": len(model_usage),
            })
            yield f"data: {data}\n\n"
            await asyncio.sleep(10)

    return StreamingResponse(event_stream(), media_type="text/event-stream")


# Serve React static files (must be last)
static_dir = Path(__file__).parent / "static"
if static_dir.exists():
    app.mount("/", StaticFiles(directory=str(static_dir), html=True), name="static")
