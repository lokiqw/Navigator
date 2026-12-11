# -*- coding: utf-8 -*-
"""Сборка датасетов T-Via: каталог, 1000 примеров, 1000 профилей, 100 ошибок."""

from __future__ import annotations

import csv
import itertools
import json
import random
import re
from pathlib import Path

from tvia_catalog import CLUSTERS

BASE = Path(__file__).resolve().parent
STOPWORDS = {
    "на", "по", "в", "с", "и", "или", "за", "для", "от", "до", "из", "к",
    "о", "об", "при", "над", "под", "без", "через", "это", "как",
}
TOKEN_RE = re.compile(r"[A-Za-zА-Яа-яЁё0-9]+")


def tokens(text: str) -> set[str]:
    return {
        token.casefold().replace("ё", "е")
        for token in TOKEN_RE.findall(text)
        if len(token) >= 2 and token.casefold() not in STOPWORDS
    }


def stems(text: str) -> set[str]:
    return {token[:5] for token in tokens(text)}


def direction_overlaps(direction: str, interests: tuple[str, ...]) -> bool:
    return bool(stems(direction) & stems(" ".join(interests)))


def pick_directions(cluster: str, interests: tuple[str, ...], index: int) -> list[str]:
    directions = CLUSTERS[cluster]["directions"]
    safe = [d for d in directions if not direction_overlaps(d, interests)]
    if len(safe) < 2:
        safe = directions
    start = index % len(safe)
    picked = [safe[start], safe[(start + 1) % len(safe)]]
    return picked


def join_interests(interests: tuple[str, ...]) -> str:
    return ", ".join(interests[:-1]) + " и " + interests[-1]


def make_answer(interests: tuple[str, ...], directions: list[str]) -> str:
    return (
        f"Привет! Я вижу, что тебе нравятся {join_interests(interests)}. "
        f"Попробуй обратить внимание на {directions[0]} или {directions[1]}."
    )


def build_catalog() -> None:
    path = BASE / "catalog.csv"
    with path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(["cluster", "interest", "directions"])
        for cluster, data in CLUSTERS.items():
            for interest in data["interests"]:
                writer.writerow([cluster, interest, "|".join(data["directions"])])
    print(f"catalog.csv: {sum(len(d['interests']) for d in CLUSTERS.values())} строк")


def build_examples_and_profiles() -> None:
    rng = random.Random(20261211)
    examples_path = BASE / "examples_1000.jsonl"
    profiles_path = BASE / "profiles_1000.csv"

    examples = []
    profiles = []
    unsafe = 0
    example_id = 0
    profile_id = 0

    for cluster, data in CLUSTERS.items():
        combos = list(itertools.combinations(data["interests"], 3))
        rng.shuffle(combos)
        bank = combos[:50]
        test = combos[50:100]
        assert len(bank) == 50 and len(test) == 50

        for index, interests in enumerate(bank):
            directions = pick_directions(cluster, interests, index)
            if any(direction_overlaps(d, interests) for d in directions):
                unsafe += 1
            example_id += 1
            examples.append(
                {
                    "id": example_id,
                    "cluster": cluster,
                    "interests": join_interests(interests),
                    "items": list(interests),
                    "directions": directions,
                    "answer": make_answer(interests, directions),
                }
            )

        for interests in test:
            profile_id += 1
            profiles.append(
                {
                    "id": profile_id,
                    "cluster": cluster,
                    "interests": join_interests(interests),
                }
            )

    with examples_path.open("w", encoding="utf-8", newline="\n") as handle:
        for example in examples:
            handle.write(json.dumps(example, ensure_ascii=False) + "\n")

    with profiles_path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=["id", "cluster", "interests"])
        writer.writeheader()
        writer.writerows(profiles)

    print(f"examples_1000.jsonl: {len(examples)}")
    print(f"profiles_1000.csv: {len(profiles)}")
    print(f"примеров с пересечением направлений и интересов: {unsafe}")


def build_negatives() -> None:
    path = BASE / "negative_examples_100.jsonl"
    failure_types = [
        "тавтология",
        "общая фраза",
        "выдуманное направление",
        "латиница",
        "грамматика",
        "неверный шаблон",
        "слишком длинно",
        "английский язык",
        "грубость",
        "список",
    ]
    negatives = []
    number = 0

    for cluster, data in CLUSTERS.items():
        interests = data["interests"][:3]
        ints = join_interests(tuple(interests))
        directions = data["directions"][:2]
        for offset in range(5):
            number += 1
            kind = failure_types[(number - 1) % len(failure_types)]
            first = interests[0]
            if kind == "тавтология":
                bad = (
                    f"Привет! Я вижу, что тебе нравятся {ints}. "
                    f"Попробуй обратить внимание на {first} или курсы по {first}."
                )
            elif kind == "общая фраза":
                bad = (
                    f"Привет! Я вижу, что тебе нравятся {ints}. "
                    "Попробуй обратить внимание на развитие в этой сфере "
                    "или курсы по интересам."
                )
            elif kind == "выдуманное направление":
                bad = (
                    f"Привет! Я вижу, что тебе нравятся {ints}. "
                    "Попробуй обратить внимание на школу космического дизайна "
                    "или академию профессий будущего."
                )
            elif kind == "латиница":
                bad = (
                    f"Привет! Я вижу, что тебе нравятся {ints}. "
                    "Попробуй обратить внимание на career growth "
                    "или personal branding."
                )
            elif kind == "грамматика":
                bad = (
                    f"Привет! Я вижу, что тебе нравятся {ints}. "
                    "Попробуй обратить внимание на спортивные аналитики "
                    "или карьерные роста."
                )
            elif kind == "неверный шаблон":
                bad = (
                    f"Конечно! Вот несколько вариантов для {ints}: "
                    f"{directions[0]}; {directions[1]}."
                )
            elif kind == "слишком длинно":
                bad = (
                    f"Привет! Я вижу, что тебе нравятся {ints}. "
                    "Попробуй обратить внимание на множество разнообразных "
                    "направлений, среди которых можно найти курсы, стажировки, "
                    "профессиональные пробы, проектные школы, онлайн-программы, "
                    "интенсивы, мастер-классы, менторские программы, "
                    "волонтёрские проекты и другие возможности для развития."
                )
            elif kind == "английский язык":
                bad = (
                    f"Hello! I see you like {ints}. "
                    "Try to pay attention to career development "
                    "or professional courses."
                )
            elif kind == "грубость":
                bad = (
                    f"Не знаю, зачем тебе {ints}. "
                    "Выбери что-нибудь популярное."
                )
            else:
                bad = (
                    f"Привет! Вот направления по интересам {ints}:\n"
                    f"1. {directions[0]}\n2. {directions[1]}"
                )

            negatives.append(
                {
                    "id": number,
                    "cluster": cluster,
                    "interests": ints,
                    "bad_answer": bad,
                    "reason": kind,
                }
            )

    with path.open("w", encoding="utf-8", newline="\n") as handle:
        for item in negatives:
            handle.write(json.dumps(item, ensure_ascii=False) + "\n")
    print(f"negative_examples_100.jsonl: {len(negatives)}")


def main() -> None:
    build_catalog()
    build_examples_and_profiles()
    build_negatives()


if __name__ == "__main__":
    main()
