# -*- coding: utf-8 -*-
"""Простой SQLite-кэш ответов T-Via."""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime
from pathlib import Path


class AnswerCache:
    def __init__(self, path: str | Path) -> None:
        self.path = Path(path)
        self.connection = sqlite3.connect(self.path, check_same_thread=False)
        self.connection.execute("PRAGMA journal_mode=WAL")
        self.connection.execute(
            """
            CREATE TABLE IF NOT EXISTS answers (
                key TEXT PRIMARY KEY,
                answer TEXT NOT NULL,
                meta TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        self.connection.commit()

    def get(self, key: str) -> dict | None:
        row = self.connection.execute(
            "SELECT answer, meta FROM answers WHERE key = ?", (key,)
        ).fetchone()
        if row is None:
            return None
        return {"answer": row[0], **json.loads(row[1])}

    def put(self, key: str, answer: str, meta: dict) -> None:
        self.connection.execute(
            "INSERT OR REPLACE INTO answers(key, answer, meta, created_at) "
            "VALUES (?, ?, ?, ?)",
            (
                key,
                answer,
                json.dumps(meta, ensure_ascii=False),
                datetime.now().isoformat(timespec="seconds"),
            ),
        )
        self.connection.commit()

    def clear(self) -> None:
        self.connection.execute("DELETE FROM answers")
        self.connection.commit()

    def count(self) -> int:
        return int(
            self.connection.execute("SELECT COUNT(*) FROM answers").fetchone()[0]
        )

    def close(self) -> None:
        self.connection.close()
