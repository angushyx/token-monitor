"""SQLite database for persisting usage history."""

import aiosqlite
import os

DB_PATH = os.environ.get("DB_PATH", "/data/db/monitor.db")


async def get_db() -> aiosqlite.Connection:
    db = await aiosqlite.connect(DB_PATH)
    db.row_factory = aiosqlite.Row
    return db


async def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    db = await get_db()
    await db.executescript("""
        CREATE TABLE IF NOT EXISTS usage_records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT NOT NULL,
            model TEXT NOT NULL,
            provider TEXT NOT NULL DEFAULT 'claude-cli',
            input_tokens INTEGER DEFAULT 0,
            output_tokens INTEGER DEFAULT 0,
            cache_read_tokens INTEGER DEFAULT 0,
            cache_creation_tokens INTEGER DEFAULT 0,
            message_count INTEGER DEFAULT 0,
            session_count INTEGER DEFAULT 0,
            tool_call_count INTEGER DEFAULT 0,
            cost_usd REAL DEFAULT 0.0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(date, model, provider)
        );

        CREATE TABLE IF NOT EXISTS providers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            type TEXT NOT NULL,
            enabled INTEGER DEFAULT 1,
            endpoint TEXT DEFAULT '',
            config TEXT DEFAULT '{}',
            last_sync TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE INDEX IF NOT EXISTS idx_usage_date ON usage_records(date);
        CREATE INDEX IF NOT EXISTS idx_usage_model ON usage_records(model);
        CREATE INDEX IF NOT EXISTS idx_usage_provider ON usage_records(provider);
    """)
    await db.commit()
    await db.close()


async def upsert_usage(records: list[dict]):
    db = await get_db()
    for r in records:
        await db.execute("""
            INSERT INTO usage_records (date, model, provider, input_tokens, output_tokens,
                cache_read_tokens, cache_creation_tokens, message_count, session_count,
                tool_call_count, cost_usd)
            VALUES (:date, :model, :provider, :input_tokens, :output_tokens,
                :cache_read_tokens, :cache_creation_tokens, :message_count, :session_count,
                :tool_call_count, :cost_usd)
            ON CONFLICT(date, model, provider) DO UPDATE SET
                input_tokens = :input_tokens,
                output_tokens = :output_tokens,
                cache_read_tokens = :cache_read_tokens,
                cache_creation_tokens = :cache_creation_tokens,
                message_count = :message_count,
                session_count = :session_count,
                tool_call_count = :tool_call_count,
                cost_usd = :cost_usd
        """, r)
    await db.commit()
    await db.close()


async def query_daily(days: int = 30) -> list[dict]:
    db = await get_db()
    cursor = await db.execute("""
        SELECT date,
            SUM(input_tokens) as input_tokens,
            SUM(output_tokens) as output_tokens,
            SUM(cache_read_tokens) as cache_read_tokens,
            SUM(cache_creation_tokens) as cache_creation_tokens,
            SUM(message_count) as message_count,
            SUM(session_count) as session_count,
            SUM(tool_call_count) as tool_call_count,
            SUM(cost_usd) as cost_usd
        FROM usage_records
        WHERE date >= date('now', ?)
        GROUP BY date
        ORDER BY date
    """, (f"-{days} days",))
    rows = await cursor.fetchall()
    await db.close()
    return [dict(r) for r in rows]


async def query_models() -> list[dict]:
    db = await get_db()
    cursor = await db.execute("""
        SELECT model,
            SUM(input_tokens) as input_tokens,
            SUM(output_tokens) as output_tokens,
            SUM(cache_read_tokens) as cache_read_tokens,
            SUM(cache_creation_tokens) as cache_creation_tokens,
            SUM(cost_usd) as cost_usd
        FROM usage_records
        GROUP BY model
        ORDER BY SUM(output_tokens) DESC
    """)
    rows = await cursor.fetchall()
    await db.close()
    return [dict(r) for r in rows]


async def query_cost(days: int = 30) -> list[dict]:
    db = await get_db()
    cursor = await db.execute("""
        SELECT date, model, cost_usd
        FROM usage_records
        WHERE date >= date('now', ?)
        ORDER BY date
    """, (f"-{days} days",))
    rows = await cursor.fetchall()
    await db.close()
    return [dict(r) for r in rows]
