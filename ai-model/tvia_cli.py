#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""T-Via: простой терминальный ввод интересов и ответ Qwen 2.5 1.5B."""

from __future__ import annotations

import argparse
import re
import sys

from tvia_engine import MODEL, TViaEngine

# Параметры промпта подобраны на пилоте: без антипримеров (1.5B копирует
# плохие фразы), один пример из 1000, кандидаты идут последними.
INCLUDE_NEGATIVES = False
EXAMPLE_K = 1
CANDIDATES_LAST = True


def normalize_interests(raw: str) -> str:
    interests = re.sub(r"(?i)^\s*(интересы|интерес)\s*[:\-—]\s*", "", raw)
    interests = re.sub(r"\s*,\s*", ", ", interests).strip(" ,;")
    return interests


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if hasattr(sys.stdin, "reconfigure"):
        sys.stdin.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser(description="T-Via: подбор направлений по интересам")
    parser.add_argument(
        "--clear-cache",
        action="store_true",
        help="очистить кэш ответов перед запуском",
    )
    args = parser.parse_args()

    engine = TViaEngine(
        use_cache=True,
        include_negatives=INCLUDE_NEGATIVES,
        example_k=EXAMPLE_K,
        candidates_last=CANDIDATES_LAST,
    )
    try:
        engine.connect()
    except RuntimeError as exc:
        print(exc)
        print("Проверьте, что Ollama запущена: ollama serve")
        return 1

    if args.clear_cache:
        engine.clear_cache()
        print("Кэш очищен.")
        print()

    print("T-VIA · подбор направлений по интересам")
    print(f"Модель: Qwen 2.5 1.5B · {MODEL}")
    print(f"Кэш: {engine.cache_count()} ответов")
    print()
    print("Введите интересы пользователя через запятую.")
    print("Например: рыбалка, кулинария на костре")
    print("Enter без текста или слово exit — выход.")
    print("Первый ответ может занять несколько секунд: модель загружается.")
    print()

    while True:
        try:
            raw = input("Интересы: ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break

        if not raw or raw.lower() in ("exit", "quit", "q", "выход"):
            break

        interests = normalize_interests(raw)
        if not re.search(r"[A-Za-zА-Яа-яЁё]", interests):
            print("Похоже, это не интересы. Например: рыбалка, кулинария.")
            print()
            continue
        if len(interests) > 200:
            print("Слишком длинно. Сократите список до 200 символов.")
            print()
            continue

        print("Генерирую ответ…")
        try:
            result = engine.answer(interests)
        except KeyboardInterrupt:
            print("Генерация прервана.")
            print()
            continue
        except Exception as exc:  # noqa: BLE001 - CLI должен показать ошибку и продолжить
            print(f"Ошибка: {exc}")
            print("Проверьте, что Ollama запущена: ollama serve")
            print()
            continue

        notes: list[str] = []
        if result.from_cache:
            notes.append("из кэша")
        if result.retry_reason:
            notes.append(f"retry: {result.retry_reason}")
        suffix = " · " + ", ".join(notes) if notes else ""
        print(f"Ответ ({result.elapsed:.2f} с{suffix}): {result.answer}")
        if result.issues:
            print("Проверка: " + ", ".join(result.issues))
        print()

    engine.close()
    print("До встречи!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
