# -*- coding: utf-8 -*-
"""HTTP-сервис T-Via AI для страницы рекомендаций.

Запуск:
    python -X utf8 ai_service.py
Порт по умолчанию — 8010, только loopback.
"""

from __future__ import annotations

import json
import os
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from tvia_engine import TViaEngine  # noqa: E402

HOST = os.environ.get("TVIA_AI_HOST", "127.0.0.1")
PORT = int(os.environ.get("TVIA_AI_PORT", "8010"))
MAX_INTERESTS = 600

_engine: TViaEngine | None = None
_engine_error: str | None = None
_init_lock = threading.Lock()
_generate_lock = threading.Lock()


def get_engine() -> TViaEngine:
    """Ленивая инициализация движка: каталог, примеры, кэш и Ollama."""
    global _engine, _engine_error
    if _engine is not None:
        return _engine
    with _init_lock:
        if _engine is None:
            engine = TViaEngine()
            engine.connect()
            _engine = engine
            _engine_error = None
    return _engine


def warm_up() -> None:
    """Прогревает модель в фоне, чтобы первый запрос со страницы был быстрым."""
    global _engine_error
    try:
        engine = get_engine()
        started = time.perf_counter()
        with _generate_lock:
            engine.warm_up()
        print(f"[ai] warm-up: {time.perf_counter() - started:.2f} s", flush=True)
    except Exception as exc:  # noqa: BLE001 - сервис должен сообщить причину
        _engine_error = str(exc)
        print(f"[ai] warm-up failed: {exc}", flush=True)


class AiHandler(BaseHTTPRequestHandler):
    server_version = "TViaAI/1.0"

    def _send(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:  # noqa: N802 - имя задано http.server
        self._send(204, {})

    def do_GET(self) -> None:  # noqa: N802
        path = self.path.rstrip("/")
        if path in ("", "/health", "/api/health"):
            self._send(
                200,
                {
                    "status": "ok",
                    "service": "t-via-ai",
                    "engine_ready": _engine is not None,
                    "error": _engine_error,
                },
            )
            return
        self._send(404, {"error": "not found"})

    def do_POST(self) -> None:  # noqa: N802
        if self.path.rstrip("/") not in ("/recommend", "/api/recommend"):
            self._send(404, {"error": "not found"})
            return
        try:
            length = int(self.headers.get("Content-Length") or 0)
            raw = self.rfile.read(length) if length else b"{}"
            payload = json.loads(raw.decode("utf-8") or "{}")
            interests = str(payload.get("interests") or "").strip()

            profile = payload.get("profile")
            if not isinstance(profile, dict):
                profile = None
            if not interests and profile:
                raw_interests = profile.get("interests")
                if isinstance(raw_interests, list):
                    interests = ", ".join(
                        str(item).strip() for item in raw_interests if str(item).strip()
                    )

            recommendations = payload.get("recommendations")
            if not isinstance(recommendations, list):
                recommendations = []
            recommendations = [
                item
                for item in recommendations[:8]
                if isinstance(item, dict) and item.get("title")
            ]

            if not interests and not recommendations:
                self._send(400, {"error": "interests or recommendations is required"})
                return
            if len(interests) > MAX_INTERESTS:
                interests = interests[:MAX_INTERESTS]
            use_cache = bool(payload.get("use_cache", True))

            engine = get_engine()
            with _generate_lock:
                result = engine.answer(
                    interests,
                    use_cache=use_cache,
                    profile=profile,
                    recommendations=recommendations,
                )

            self._send(
                200,
                {
                    "text": result.answer,
                    "cached": result.from_cache,
                    "elapsed_ms": round(result.elapsed * 1000),
                    "issues": result.issues,
                    "candidates": result.candidates,
                    "clusters": result.clusters,
                    "mode": result.mode,
                    "top_score": result.top_score,
                    "fallback_used": result.fallback_used,
                },
            )
        except Exception as exc:  # noqa: BLE001 - возвращаем ошибку клиенту
            print(f"[ai] error: {exc}", flush=True)
            self._send(500, {"error": str(exc)})

    def log_message(self, fmt: str, *args) -> None:
        print(f"[ai] {self.address_string()} {fmt % args}", flush=True)


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")

    print(f"[ai] T-Via AI listening on http://{HOST}:{PORT}", flush=True)
    threading.Thread(target=warm_up, daemon=True).start()
    server = ThreadingHTTPServer((HOST, PORT), AiHandler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
