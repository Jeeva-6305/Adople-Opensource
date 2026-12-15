"""SQLite persistence for Scrapling Studio jobs, results, and settings."""

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

DB_PATH = Path(__file__).resolve().parents[2] / "scrapling_studio.db"


def init_db() -> None:
    """Initialize SQLite tables if they do not exist."""
    with get_conn() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS jobs (
                id TEXT PRIMARY KEY,
                job_type TEXT NOT NULL,
                url TEXT NOT NULL,
                method TEXT NOT NULL,
                status TEXT NOT NULL,
                created_at TEXT NOT NULL,
                started_at TEXT,
                completed_at TEXT,
                records_count INTEGER DEFAULT 0,
                error TEXT,
                config_json TEXT,
                results_json TEXT,
                page_html TEXT DEFAULT ''
            )
            """
        )
        try:
            conn.execute("ALTER TABLE jobs ADD COLUMN page_html TEXT DEFAULT ''")
        except sqlite3.OperationalError:
            pass
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            )
            """
        )
        defaults = {
            "default_timeout": "30",
            "default_browser_mode": "headless",
            "default_concurrency": "4",
            "max_pages": "20",
            "output_format": "json",
        }
        for k, v in defaults.items():
            conn.execute("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", (k, v))
        conn.commit()


@contextmanager
def get_conn():
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def create_job(job_id: str, job_type: str, url: str, method: str, config: Dict[str, Any]) -> None:
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO jobs (id, job_type, url, method, status, created_at, started_at, config_json, results_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (job_id, job_type, url, method, "running", now_iso(), now_iso(), json.dumps(config), "[]"),
        )
        conn.commit()


def update_job_success(job_id: str, results: List[Dict[str, Any]], page_html: str = "") -> None:
    with get_conn() as conn:
        conn.execute(
            """
            UPDATE jobs
            SET status = ?, completed_at = ?, records_count = ?, results_json = ?, page_html = ?
            WHERE id = ?
            """,
            ("completed", now_iso(), len(results), json.dumps(results), page_html[:500_000], job_id),
        )
        conn.commit()


def update_job_failed(job_id: str, error: str) -> None:
    with get_conn() as conn:
        conn.execute(
            """
            UPDATE jobs SET status = ?, completed_at = ?, error = ? WHERE id = ?
            """,
            ("failed", now_iso(), error, job_id),
        )
        conn.commit()


def cancel_job(job_id: str) -> bool:
    with get_conn() as conn:
        cur = conn.execute(
            "UPDATE jobs SET status = ?, completed_at = ? WHERE id = ? AND status = 'running'",
            ("cancelled", now_iso(), job_id),
        )
        conn.commit()
        return cur.rowcount > 0


def list_jobs(limit: int = 100) -> List[Dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT id, job_type, url, method, status, created_at, started_at, completed_at, records_count, error FROM jobs ORDER BY created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
        return [dict(r) for r in rows]


def get_job(job_id: str) -> Optional[Dict[str, Any]]:
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
        if not row:
            return None
        data = dict(row)
        data["config"] = json.loads(data.pop("config_json") or "{}")
        data["results"] = json.loads(data.pop("results_json") or "[]")
        return data


def get_settings() -> Dict[str, str]:
    with get_conn() as conn:
        rows = conn.execute("SELECT key, value FROM settings").fetchall()
        return {r["key"]: r["value"] for r in rows}


def update_settings(updates: Dict[str, Any]) -> Dict[str, str]:
    with get_conn() as conn:
        for k, v in updates.items():
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (k, str(v)))
        conn.commit()
    return get_settings()
