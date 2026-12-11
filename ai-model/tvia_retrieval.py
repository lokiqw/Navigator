# -*- coding: utf-8 -*-
"""Поиск по каталогу и банку из 1000 хороших примеров.

Никаких эмбеддингов и тяжёлых зависимостей: пересечение слов и стемов.
Для 20 кластеров и 1000 примеров этого достаточно, а работает мгновенно.
"""

from __future__ import annotations

import json
import re
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

from tvia_catalog import CLUSTERS, directions_for_clusters
from tvia_quality import (
    content_stems,
    extract_directions,
    is_tautology,
    normalize,
    split_interests,
    stem,
)

BASE_DIR = Path(__file__).resolve().parent
EXAMPLES_PATH = BASE_DIR / "examples_1000.jsonl"
NEGATIVES_PATH = BASE_DIR / "negative_examples_100.jsonl"

TOKEN_RE = re.compile(r"[A-Za-zА-Яа-яЁё0-9]+")
STOPWORDS = {
    "на", "по", "в", "с", "и", "или", "за", "для", "от", "до", "из", "к",
    "о", "об", "при", "над", "под", "без", "через", "это", "как",
}

CLUSTER_ALIASES = {
    "it": "IT и разработка",
    "айти": "IT и разработка",
    "программирование": "IT и разработка",
    "код": "IT и разработка",
    "искусственный интеллект": "Данные и ИИ",
    "ии": "Данные и ИИ",
    "нейросети": "Данные и ИИ",
}


@dataclass
class Example:
    id: int
    cluster: str
    interests: str
    directions: list[str]
    answer: str
    stems: set[str]


def _rough_stems(text: str) -> set[str]:
    return {
        stem(token)
        for token in TOKEN_RE.findall(text or "")
        if token.casefold().replace("ё", "е") not in STOPWORDS
    }


def _load_examples() -> list[Example]:
    result: list[Example] = []
    with EXAMPLES_PATH.open(encoding="utf-8") as handle:
        for line in handle:
            if not line.strip():
                continue
            item = json.loads(line)
            result.append(
                Example(
                    id=int(item["id"]),
                    cluster=item["cluster"],
                    interests=item["interests"],
                    directions=list(item.get("directions", [])),
                    answer=item["answer"],
                    stems=content_stems(item["interests"]) or _rough_stems(item["interests"]),
                )
            )
    return result


class RetrievalIndex:
    def __init__(self) -> None:
        self.examples = _load_examples()
        self.catalog: list[tuple[str, str, set[str]]] = []
        for cluster, data in CLUSTERS.items():
            for interest in data["interests"]:
                self.catalog.append(
                    (
                        interest,
                        cluster,
                        content_stems(interest) or _rough_stems(interest),
                    )
                )

    def detect_clusters(self, interests: str, limit: int = 3) -> list[str]:
        items = split_interests(interests)
        scores: dict[str, float] = defaultdict(float)
        for item in items:
            item_norm = normalize(item)
            if not item_norm:
                continue
            alias = CLUSTER_ALIASES.get(item_norm)
            if alias:
                scores[alias] += 1.0
                continue
            item_stems = content_stems(item) or _rough_stems(item)
            if not item_stems:
                continue
            best_score = 0.0
            best_cluster = ""
            for catalog_interest, cluster, catalog_stems in self.catalog:
                catalog_norm = normalize(catalog_interest)
                if item_norm == catalog_norm:
                    score = 1.0
                elif item_norm in catalog_norm or catalog_norm in item_norm:
                    score = 0.9
                else:
                    score = len(item_stems & catalog_stems) / max(1, len(item_stems))
                if score > best_score:
                    best_score = score
                    best_cluster = cluster
            if best_score >= 0.5 and best_cluster:
                scores[best_cluster] += best_score
        return [
            cluster
            for cluster, _ in sorted(scores.items(), key=lambda pair: pair[1], reverse=True)[:limit]
        ]

    def retrieve_examples(
        self,
        interests: str,
        k: int = 3,
        clusters: list[str] | None = None,
        avoid_tautology: bool = True,
    ) -> list[Example]:
        clusters = clusters if clusters is not None else self.detect_clusters(interests)
        profile_stems = content_stems(interests) or _rough_stems(interests)
        scored: list[tuple[float, bool, Example]] = []
        for example in self.examples:
            intersection = len(profile_stems & example.stems)
            if intersection == 0 and example.cluster not in clusters:
                continue
            union = len(profile_stems | example.stems) or 1
            overlap = intersection / max(1, len(profile_stems))
            jaccard = intersection / union
            cluster_bonus = 0.25 if example.cluster in clusters else 0.0
            unsafe = sum(
                1 for direction in example.directions if is_tautology(direction, interests)
            )
            score = 0.6 * overlap + 0.2 * jaccard + cluster_bonus - 0.35 * unsafe
            scored.append((score, unsafe > 0, example))
        scored.sort(key=lambda pair: (-pair[0], pair[1], pair[2].id))
        safe = [item for item in scored if not item[1]]
        unsafe_items = [item for item in scored if item[1]]
        ordered = safe if len(safe) >= k else safe + unsafe_items
        chosen: list[Example] = []
        seen_interests: set[str] = set()
        for _, _, example in ordered:
            key = normalize(example.interests)
            if key in seen_interests:
                continue
            seen_interests.add(key)
            chosen.append(example)
            if len(chosen) >= k:
                break
        return chosen

    def build_candidates(
        self,
        interests: str,
        examples: list[Example] | None = None,
        clusters: list[str] | None = None,
        limit: int = 12,
    ) -> list[str]:
        clusters = clusters if clusters is not None else self.detect_clusters(interests)
        examples = examples if examples is not None else self.retrieve_examples(
            interests, clusters=clusters
        )
        result: list[str] = []
        seen: set[str] = set()

        def push(direction: str) -> None:
            direction = direction.strip()
            key = normalize(direction)
            if not key or key in seen:
                return
            if is_tautology(direction, interests):
                return
            seen.add(key)
            result.append(direction)

        for example in examples:
            for direction in example.directions:
                push(direction)

        for direction in directions_for_clusters(clusters):
            push(direction)

        if len(result) < 2:
            for cluster in clusters:
                for direction in CLUSTERS[cluster]["directions"]:
                    push(direction)
                    if len(result) >= limit:
                        break
                if len(result) >= limit:
                    break

        return result[:limit]


def negative_prompt_block(compact: bool = True) -> str:
    """Антипримеры из банка 100: 4 главных в промпте, остальные — для тестов."""
    negatives: dict[str, dict] = {}
    with NEGATIVES_PATH.open(encoding="utf-8") as handle:
        for line in handle:
            if not line.strip():
                continue
            item = json.loads(line)
            negatives.setdefault(item["reason"], item)

    priority = (
        ("тавтология", "общая фраза", "выдуманное направление", "латиница", "грамматика")
        if compact
        else (
            "тавтология",
            "общая фраза",
            "выдуманное направление",
            "латиница",
            "грамматика",
            "неверный шаблон",
        )
    )
    lines: list[str] = []
    for reason in priority:
        item = negatives.get(reason)
        if not item:
            continue
        directions = extract_directions(item["bad_answer"])
        if directions:
            body = " или ".join(directions)
        else:
            body = re.sub(r"\s+", " ", item["bad_answer"]).strip()[:90]
        lines.append(f"Плохо ({reason}): {body}.")
    return "\n".join(lines)


def examples_prompt_block(examples: list[Example]) -> str:
    lines: list[str] = []
    for example in examples:
        lines.append(f"Интересы: {example.interests}")
        lines.append(f"Ответ: {example.answer}")
    return "\n".join(lines)
