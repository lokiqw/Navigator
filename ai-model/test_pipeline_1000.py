# -*- coding: utf-8 -*-
"""Тест расширенного пайплайна T-Via на 1000 профилях.

Запуск:
    python test_pipeline_1000.py --limit 40 --prefix pilot40
    python test_pipeline_1000.py --prefix 1000

Скрипт:
1. прогревает модель;
2. генерирует ответы на профили и пишет CSV по мере работы;
3. проверяет 100 негативных примеров и 1000 хороших примеров quality gate;
4. собирает Markdown-отчёт.
"""

from __future__ import annotations

import argparse
import csv
import json
import statistics
import time
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

from tvia_catalog import directions_for_clusters
from tvia_engine import (
    MODEL,
    NUM_CTX,
    NUM_PREDICT,
    PIPELINE_VERSION,
    TEMPERATURE,
    TOP_P,
    TViaEngine,
)
from tvia_quality import check_quality

BASE_DIR = Path(__file__).resolve().parent
PROFILES_PATH = BASE_DIR / "profiles_1000.csv"
NEGATIVES_PATH = BASE_DIR / "negative_examples_100.jsonl"
EXAMPLES_PATH = BASE_DIR / "examples_1000.jsonl"

EXPECTED_GATE = {
    "тавтология": {"tautology"},
    "общая фраза": {"general_phrase"},
    "выдуманное направление": {"invented_direction"},
    "латиница": {"latin"},
    "грамматика": {"grammar_suspicious"},
    "неверный шаблон": {"template_greeting", "template_phrase", "template_ending"},
    "слишком длинно": {"too_long"},
    "английский язык": {"english", "latin"},
    "грубость": {"rude"},
    "список": {"list_format", "multiline"},
}


def percentile(values: list[float], q: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    index = max(0, min(len(ordered) - 1, int(round((len(ordered) - 1) * q))))
    return ordered[index]


def average(values: list[float]) -> float:
    return statistics.mean(values) if values else 0.0


def escape_cell(value: object) -> str:
    return str(value).replace("|", "\\|").replace("\n", " ").strip()


def fmt(value: float, digits: int = 2) -> str:
    return f"{value:.{digits}f}"


def read_profiles(limit: int, offset: int) -> list[dict]:
    with PROFILES_PATH.open(encoding="utf-8-sig") as handle:
        profiles = list(csv.DictReader(handle))
    if offset:
        profiles = profiles[offset:]
    if limit:
        profiles = profiles[:limit]
    return profiles


def load_jsonl(path: Path) -> list[dict]:
    with path.open(encoding="utf-8") as handle:
        return [json.loads(line) for line in handle if line.strip()]


def run_model(
    engine: TViaEngine,
    profiles: list[dict],
    out_csv: Path,
    warmup: bool,
) -> list[dict]:
    if warmup:
        print("Прогрев модели…", flush=True)
        started = time.perf_counter()
        engine.warm_up("пробный запуск, тест интерфейса")
        print(f"Прогрев: {time.perf_counter() - started:.2f} с", flush=True)

    fieldnames = [
        "id",
        "cluster",
        "interests",
        "answer",
        "elapsed_s",
        "first_elapsed_s",
        "from_cache",
        "done_reason",
        "first_done_reason",
        "issues",
        "first_issues",
        "retry_reason",
        "retry_fixed",
        "prompt_tokens",
        "output_tokens",
        "prompt_eval_ms",
        "eval_ms",
        "candidates",
        "examples",
        "clusters",
        "first_answer",
    ]
    rows: list[dict] = []
    started_all = time.perf_counter()
    with out_csv.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writeheader()
        for index, profile in enumerate(profiles, 1):
            try:
                result = engine.answer(profile["interests"], use_cache=False)
                row = {
                    "id": profile["id"],
                    "cluster": profile["cluster"],
                    "interests": profile["interests"],
                    "answer": result.answer,
                    "elapsed_s": round(result.elapsed, 4),
                    "first_elapsed_s": round(result.first_elapsed, 4),
                    "from_cache": int(result.from_cache),
                    "done_reason": result.done_reason,
                    "first_done_reason": result.first_done_reason,
                    "issues": ";".join(result.issues),
                    "first_issues": ";".join(result.first_issues),
                    "retry_reason": result.retry_reason or "",
                    "retry_fixed": int(result.retry_fixed),
                    "prompt_tokens": result.prompt_tokens,
                    "output_tokens": result.output_tokens,
                    "prompt_eval_ms": round(result.prompt_eval_ms, 1),
                    "eval_ms": round(result.eval_ms, 1),
                    "candidates": ";".join(result.candidates),
                    "examples": ";".join(str(item) for item in result.examples),
                    "clusters": ";".join(result.clusters),
                    "first_answer": result.first_answer,
                }
            except Exception as exc:  # noqa: BLE001 - тестовый прогон должен продолжиться
                row = {
                    "id": profile["id"],
                    "cluster": profile["cluster"],
                    "interests": profile["interests"],
                    "answer": "",
                    "elapsed_s": 0.0,
                    "first_elapsed_s": 0.0,
                    "from_cache": 0,
                    "done_reason": "error",
                    "first_done_reason": "error",
                    "issues": "error",
                    "first_issues": "error",
                    "retry_reason": "",
                    "retry_fixed": 0,
                    "prompt_tokens": 0,
                    "output_tokens": 0,
                    "prompt_eval_ms": 0.0,
                    "eval_ms": 0.0,
                    "candidates": "",
                    "examples": "",
                    "clusters": "",
                    "first_answer": f"Ошибка: {exc}",
                }
                print(f"Ошибка на профиле {profile['id']}: {exc}", flush=True)
            rows.append(row)
            writer.writerow(row)
            handle.flush()
            if index % 25 == 0 or index == len(profiles):
                elapsed = time.perf_counter() - started_all
                speed = index / elapsed if elapsed else 0
                eta = (len(profiles) - index) / speed if speed else 0
                print(
                    f"{index}/{len(profiles)} · {elapsed:.1f} с · "
                    f"{speed:.2f} профиля/с · осталось ~{eta:.0f} с",
                    flush=True,
                )
    return rows


def run_gate_tests() -> tuple[dict, list[dict], list[dict]]:
    negatives = load_jsonl(NEGATIVES_PATH)
    examples = load_jsonl(EXAMPLES_PATH)

    negative_rows: list[dict] = []
    by_reason: dict[str, dict[str, int]] = defaultdict(lambda: {"total": 0, "hit": 0})
    for item in negatives:
        report = check_quality(
            item["bad_answer"],
            item["interests"],
            directions_for_clusters([item["cluster"]]),
        )
        expected = EXPECTED_GATE[item["reason"]]
        hit = bool(set(report.issues) & expected)
        by_reason[item["reason"]]["total"] += 1
        by_reason[item["reason"]]["hit"] += int(hit)
        negative_rows.append(
            {
                "id": item["id"],
                "reason": item["reason"],
                "expected_hit": int(hit),
                "issues": ";".join(report.issues),
                "interests": item["interests"],
                "bad_answer": item["bad_answer"],
            }
        )

    good_rows: list[dict] = []
    false_positive_codes: Counter = Counter()
    false_positives = 0
    for item in examples:
        report = check_quality(
            item["answer"],
            item["interests"],
            directions_for_clusters([item["cluster"]]),
        )
        if report.issues:
            false_positives += 1
            false_positive_codes.update(report.issues)
        good_rows.append(
            {
                "id": item["id"],
                "cluster": item["cluster"],
                "issues": ";".join(report.issues),
                "interests": item["interests"],
                "answer": item["answer"],
            }
        )

    stats = {
        "negatives_total": len(negatives),
        "negatives_flagged": sum(1 for row in negative_rows if row["issues"]),
        "negatives_expected_hit": sum(row["expected_hit"] for row in negative_rows),
        "by_reason": {
            reason: dict(values) for reason, values in sorted(by_reason.items())
        },
        "good_total": len(examples),
        "good_false_positives": false_positives,
        "good_false_positive_codes": dict(false_positive_codes),
    }
    return stats, negative_rows, good_rows


def write_gate_csv(path: Path, rows: list[dict]) -> None:
    if not rows:
        return
    with path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)


def build_report(
    rows: list[dict],
    gate: dict,
    prompt_label: str,
    model: str,
) -> str:
    times = [float(row["elapsed_s"]) for row in rows]
    first_times = [float(row["first_elapsed_s"]) for row in rows]
    prompt_tokens = [int(row["prompt_tokens"]) for row in rows]
    output_tokens = [int(row["output_tokens"]) for row in rows]
    prompt_eval = [float(row["prompt_eval_ms"]) for row in rows]
    eval_ms = [float(row["eval_ms"]) for row in rows]

    final_codes: Counter = Counter()
    first_codes: Counter = Counter()
    for row in rows:
        if row["issues"] and row["issues"] != "error":
            final_codes.update(row["issues"].split(";"))
        if row["first_issues"] and row["first_issues"] != "error":
            first_codes.update(row["first_issues"].split(";"))

    errors = sum(1 for row in rows if row["done_reason"] == "error")
    clean = sum(1 for row in rows if not row["issues"])
    template_ok = sum(
        1
        for row in rows
        if row["done_reason"] != "error"
        and not any(
            code.startswith("template_")
            for code in row["issues"].split(";")
            if code
        )
    )
    latin_first = first_codes.get("latin", 0)
    latin_final = final_codes.get("latin", 0)
    truncated_first = sum(1 for row in rows if row["first_done_reason"] == "length")
    truncated_final = sum(1 for row in rows if row["done_reason"] == "length")
    retry_count = sum(1 for row in rows if row["retry_reason"])
    retry_fixed = sum(1 for row in rows if int(row["retry_fixed"]) == 1)

    by_cluster: dict[str, list[dict]] = defaultdict(list)
    for row in rows:
        by_cluster[row["cluster"]].append(row)

    lines = [
        "# T-Via: расширенный пайплайн ответов",
        "",
        f"**Дата прогона:** {datetime.now():%d.%m.%Y %H:%M}  ",
        f"**Модель:** `{model}`  ",
        f"**Пайплайн:** `{PIPELINE_VERSION}` · {prompt_label}  ",
        f"**Профилей:** {len(rows)}  ",
        f"**Параметры:** temperature={TEMPERATURE}, top_p={TOP_P}, "
        f"num_predict={NUM_PREDICT}, num_ctx={NUM_CTX}  ",
        "**Данные:** каталог 20 кластеров / 200 интересов; "
        "банк 1000 хороших ответов; 100 негативных примеров; "
        "1000 отложенных профилей.",
        "",
        "> Время — полное время ответа интерфейса: подготовка промпта + prefill + генерация. "
        "Retry входит в итоговое время, но не в `first_elapsed_s`.",
        "",
        "## Главное",
        "",
        f"- **Скорость:** среднее {fmt(average(times))} с, медиана {fmt(statistics.median(times))} с, "
        f"p95 {fmt(percentile(times, 0.95))} с, максимум {fmt(max(times))} с.",
        f"- **Порог 1.5 с:** {sum(1 for value in times if value <= 1.5)}/{len(times)} "
        f"({sum(1 for value in times if value <= 1.5) / max(1, len(times)) * 100:.1f}%).",
        f"- **Чистые ответы:** {clean}/{len(rows)} "
        f"({clean / max(1, len(rows)) * 100:.1f}%).",
        f"- **Шаблон:** {template_ok}/{len(rows)}.",
        f"- **Латиница:** {latin_first} в первой попытке, {latin_final} после retry.",
        f"- **Обрезки:** {truncated_first} в первой попытке, {truncated_final} после retry.",
        f"- **Retry:** {retry_count}, исправлено {retry_fixed}.",
        f"- **Промпт:** в среднем {average(prompt_tokens):.0f} токенов, "
        f"prefill {average(prompt_eval):.0f} мс, генерация {average(eval_ms):.0f} мс.",
        "",
        "## Скорость",
        "",
        "| Метрика | Первая попытка | Итог (с retry) |",
        "|---|---:|---:|",
        f"| Среднее, с | {fmt(average(first_times))} | {fmt(average(times))} |",
        f"| Медиана, с | {fmt(statistics.median(first_times))} | {fmt(statistics.median(times))} |",
        f"| p95, с | {fmt(percentile(first_times, 0.95))} | {fmt(percentile(times, 0.95))} |",
        f"| Максимум, с | {fmt(max(first_times))} | {fmt(max(times))} |",
        f"| ≤1.5 с | {sum(1 for value in first_times if value <= 1.5)}/{len(first_times)} | "
        f"{sum(1 for value in times if value <= 1.5)}/{len(times)} |",
        "",
        "## Качество",
        "",
        "| Метрика | Первая попытка | Итог |",
        "|---|---:|---:|",
        f"| Шаблон соблюдён | — | {template_ok}/{len(rows)} |",
        f"| Латиница | {latin_first} | {latin_final} |",
        f"| Обрезки | {truncated_first} | {truncated_final} |",
        f"| Тавтология | {first_codes.get('tautology', 0)} | {final_codes.get('tautology', 0)} |",
        f"| Выдуманные направления | {first_codes.get('invented_direction', 0)} | "
        f"{final_codes.get('invented_direction', 0)} |",
        f"| Общие фразы | {first_codes.get('general_phrase', 0)} | "
        f"{final_codes.get('general_phrase', 0)} |",
        f"| Грамматика (эвристика) | {first_codes.get('grammar_suspicious', 0)} | "
        f"{final_codes.get('grammar_suspicious', 0)} |",
        f"| Слишком длинно | {first_codes.get('too_long', 0)} | "
        f"{final_codes.get('too_long', 0)} |",
        f"| Ошибки | {errors} | {errors} |",
        "",
        "## Quality gate на банках",
        "",
        f"**Негативные примеры:** поймано {gate['negatives_expected_hit']}/"
        f"{gate['negatives_total']} по ожидаемой категории, "
        f"всего с замечаниями {gate['negatives_flagged']}/{gate['negatives_total']}.",
        "",
        "| Тип ошибки | Поймано | Всего |",
        "|---|---:|---:|",
    ]
    for reason, values in gate["by_reason"].items():
        lines.append(f"| {escape_cell(reason)} | {values['hit']} | {values['total']} |")
    lines += [
        "",
        f"**Хорошие примеры:** ложных срабатываний "
        f"{gate['good_false_positives']}/{gate['good_total']} "
        f"({gate['good_false_positives'] / max(1, gate['good_total']) * 100:.1f}%).",
    ]
    if gate["good_false_positive_codes"]:
        lines.append(
            "Коды ложных срабатываний: "
            + ", ".join(
                f"`{code}` × {count}"
                for code, count in gate["good_false_positive_codes"].items()
            )
        )
    lines += [
        "",
        "## По кластерам",
        "",
        "| Кластер | N | Среднее, с | ≤1.5 с | Чистые | Замечания |",
        "|---|---:|---:|---:|---:|---|",
    ]
    for cluster, cluster_rows in sorted(by_cluster.items()):
        cluster_times = [float(row["elapsed_s"]) for row in cluster_rows]
        cluster_clean = sum(1 for row in cluster_rows if not row["issues"])
        codes: Counter = Counter()
        for row in cluster_rows:
            if row["issues"]:
                codes.update(row["issues"].split(";"))
        notes = ", ".join(f"{code}×{count}" for code, count in codes.most_common(3)) or "—"
        lines.append(
            f"| {escape_cell(cluster)} | {len(cluster_rows)} | "
            f"{fmt(average(cluster_times))} | "
            f"{sum(1 for value in cluster_times if value <= 1.5)}/{len(cluster_times)} | "
            f"{cluster_clean}/{len(cluster_rows)} | {escape_cell(notes)} |"
        )

    clean_samples = []
    seen_clusters: set[str] = set()
    for row in rows:
        if row["cluster"] in seen_clusters or row["issues"]:
            continue
        seen_clusters.add(row["cluster"])
        clean_samples.append(row)
        if len(clean_samples) >= 10:
            break
    lines += ["", "## Примеры чистых ответов", ""]
    for row in clean_samples:
        lines.append(
            f"- **{row['id']} · {escape_cell(row['cluster'])} · {escape_cell(row['interests'])}**  \n"
            f"  {escape_cell(row['answer'])}"
        )

    failures = [row for row in rows if row["issues"]][:20]
    lines += ["", "## Ответы с замечаниями", ""]
    if not failures:
        lines.append("Замечаний нет.")
    for row in failures:
        lines.append(
            f"- **{row['id']} · {escape_cell(row['cluster'])} · {escape_cell(row['interests'])}**  \n"
            f"  Ответ: {escape_cell(row['answer'])}  \n"
            f"  Замечания: `{escape_cell(row['issues'])}`"
        )

    retries = [row for row in rows if row["retry_reason"]][:20]
    lines += ["", "## Retry", ""]
    if not retries:
        lines.append("Retry не потребовался.")
    for row in retries:
        lines.append(
            f"- **{row['id']} · {escape_cell(row['interests'])}**  \n"
            f"  Причина: `{row['retry_reason']}` · исправлено: {row['retry_fixed']}  \n"
            f"  Было: {escape_cell(row['first_answer'])}  \n"
            f"  Стало: {escape_cell(row['answer'])}"
        )

    lines += [
        "",
        "## Сравнение со старым бенчмарком",
        "",
        "| Метрика | Старый прогон (Qwen, 100 профилей) | Новый прогон |",
        "|---|---:|---:|",
        f"| Среднее время | 0.61 с | {fmt(average(times))} с |",
        f"| p95 | 0.72 с | {fmt(percentile(times, 0.95))} с |",
        "| ≤1.5 с | 100% | "
        f"{sum(1 for value in times if value <= 1.5) / max(1, len(times)) * 100:.1f}% |",
        f"| Обрезки | 3 | {truncated_final} |",
        f"| Латиница | 2 | {latin_final} |",
        "| Выдуманные направления | не измерялись | "
        f"{final_codes.get('invented_direction', 0)} |",
        "| Тавтология | не измерялась | "
        f"{final_codes.get('tautology', 0)} |",
        "",
        "> Старый прогон использовал короткий промпт (3 few-shot примера, num_predict=72) "
        "и 100 профилей. Он быстрее, но не проверял тавтологию, выдумки и латиницу. "
        "Новый прогон сознательно тратит больше токенов на правила, каталог и примеры.",
        "",
        "## Ограничения",
        "",
        "- Автоматический gate ловит шаблон, латиницу, обрезку, тавтологию, выдумки, "
        "общие фразы, списки, грубость и явные ошибки падежей. Смысловую новизну "
        "и уместность всё равно нужно проверять человеком.",
        "- Каталог и 1000 примеров синтетические: они собраны из 20 кластеров и 200 интересов. "
        "С реальными курсами T-Via качество кандидатов станет выше.",
        "- 100 негативных примеров используются как тестовый банк. В промпт попадают "
        "4–5 представителей главных ошибок, иначе 1.5B-модель начинают копировать "
        "сами плохие фразы.",
        "",
    ]
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--offset", type=int, default=0)
    parser.add_argument("--model", default=MODEL)
    parser.add_argument("--prefix", default="1000")
    parser.add_argument("--full-prompt", action="store_true")
    parser.add_argument("--with-negatives", action="store_true")
    parser.add_argument("--examples", type=int, default=None)
    parser.add_argument("--candidates-first", action="store_true")
    parser.add_argument("--no-warmup", action="store_true")
    parser.add_argument("--gate-only", action="store_true")
    args = parser.parse_args()

    if args.limit:
        profiles = read_profiles(args.limit, args.offset)
    else:
        profiles = read_profiles(0, args.offset)

    print(f"Профилей: {len(profiles)}", flush=True)
    gate, negative_rows, good_rows = run_gate_tests()
    write_gate_csv(BASE_DIR / f"pipeline_gate_negative_{args.prefix}.csv", negative_rows)
    write_gate_csv(BASE_DIR / f"pipeline_gate_good_{args.prefix}.csv", good_rows)
    print(
        "Gate: негативные "
        f"{gate['negatives_expected_hit']}/{gate['negatives_total']}, "
        f"ложных на хороших {gate['good_false_positives']}/{gate['good_total']}",
        flush=True,
    )

    if args.gate_only:
        return 0

    engine = TViaEngine(
        model=args.model,
        use_cache=False,
        compact_prompt=not args.full_prompt,
        include_negatives=args.with_negatives,
        example_k=args.examples,
        candidates_last=not args.candidates_first,
    )
    engine.connect()
    prompt_label = (
        ("полный" if args.full_prompt else "компактный")
        + " промпт, "
        + ("с антипримерами" if args.with_negatives else "без антипримеров в промпте")
        + f", примеров: {engine.example_k}, "
        + ("кандидаты в конце" if engine.candidates_last else "кандидаты до примеров")
    )
    print(f"Промпт: {prompt_label}", flush=True)

    csv_path = BASE_DIR / f"pipeline_results_{args.prefix}.csv"
    rows = run_model(engine, profiles, csv_path, warmup=not args.no_warmup)
    engine.close()

    report = build_report(rows, gate, prompt_label, args.model)
    report_path = BASE_DIR / f"pipeline_report_{args.prefix}.md"
    report_path.write_text(report, encoding="utf-8")
    print(f"CSV: {csv_path}", flush=True)
    print(f"Отчёт: {report_path}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
