# -*- coding: utf-8 -*-
"""Движок ответов T-Via: 60 правил, каталог, 1000 примеров, кэш и Latin-retry."""

from __future__ import annotations

import hashlib
import json
import re
import time
from dataclasses import dataclass, field
from pathlib import Path

import ollama

from tvia_cache import AnswerCache
from tvia_quality import (
    CONTENT_CODES,
    HARD_CODES,
    QualityReport,
    check_quality,
    direction_supported,
    extract_directions,
    normalize,
    split_interests,
)
from tvia_retrieval import (
    Example,
    RetrievalIndex,
    examples_prompt_block,
    negative_prompt_block,
)
from tvia_rules import compact_rules_prompt, rules_prompt

BASE_DIR = Path(__file__).resolve().parent
CACHE_PATH = BASE_DIR / "tvia_cache.sqlite"

MODEL = "qwen2.5:1.5b"
TEMPERATURE = 0.2
TOP_P = 0.9
NUM_PREDICT = 96
NUM_CTX = 3072
TIMEOUT = 300
KEEP_ALIVE = "30m"
PIPELINE_VERSION = "v4-profile-scores"
RETRY_EXTRA_TOKENS = 32

BASE_PROMPT = """Ты — дружелюбный карьерный помощник образовательной платформы T-Via.
По интересам пользователя напиши короткий тёплый ответ (1–2 предложения, не более 30 слов)
и предложи 1–2 подходящих направления обучения. Пиши только по-русски, без списков,
Markdown и emoji.

Строго соблюдай шаблон:
«Привет! Я вижу, что тебе нравится {интересы}. Попробуй обратить внимание на {направления}.»
Если интересов несколько — «тебе нравятся».
Интересы оставляй в именительном падеже, направления ставь в винительный."""


def build_system_prompt(compact: bool = True, include_negatives: bool = True) -> str:
    rules = compact_rules_prompt() if compact else rules_prompt()
    prompt = (
        BASE_PROMPT
        + "\n\n60 правил (все обязательны):\n"
        + rules
    )
    if include_negatives:
        prompt += "\n\nЧастые ошибки:\n" + negative_prompt_block(compact=compact)
    return prompt + "\n\nПиши только ответ, без пояснений."


SYSTEM_PROMPT = build_system_prompt(compact=True)

PROFILE_PROMPT = """Ты — дружелюбный карьерный помощник образовательной платформы T-Via.
Тебе дают профиль пользователя и готовые рекомендации, уже отсортированные по соответствию.
Напиши короткий тёплый ответ (1–2 предложения, не более 30 слов) и предложи одну самую подходящую рекомендацию.

Строго соблюдай шаблон:
«Привет, {имя}! С учётом {1–2 факта из профиля} тебе лучше всего подойдёт {название рекомендации} — {балл} баллов соответствия.»

Правила:
- Если имени нет, начни с «Привет!».
- Название бери только из списка рекомендаций, не придумывай и не добавляй платформу после тире.
- Обязательно укажи балл соответствия числом.
- Используй 1–2 факта из профиля: интересы, навыки, курс, специальность или причины рекомендации.
- Не перечисляй весь профиль и не пиши общие фразы.
- Только русский язык, без списков, Markdown, emoji и английских названий платформ.
- Не добавляй пояснений после ответа."""


def _clip_text(value: object, limit: int = 180) -> str:
    text = re.sub(r"\s+", " ", str(value or "")).strip()
    return text[:limit].rstrip()


def clean_recommendation_title(value: object) -> str:
    """Убирает платформу после тире, чтобы ответ оставался по-русски."""
    raw = _clip_text(value, 240)
    if not raw:
        return ""
    cleaned = re.sub(r"\s+[—–-]\s+[^—–-]+$", "", raw).strip()
    return cleaned or raw


def _profile_name(profile: dict) -> str:
    name = _clip_text(profile.get("firstName"), 40)
    if re.fullmatch(r"[А-ЯЁ][а-яё-]{1,30}", name):
        return name
    return ""


def _profile_facts(profile: dict) -> list[str]:
    facts: list[str] = []
    skills = profile.get("skills") or []
    skill_phrase = ""
    if isinstance(skills, list) and skills:
        skill = skills[0] if isinstance(skills[0], dict) else {}
        skill_name = _clip_text(skill.get("name"), 40).replace("«", "").replace("»", "")
        if skill_name:
            skill_phrase = f"навыка «{skill_name}»"

    course = _clip_text(profile.get("course"), 30)
    course_phrase = ""
    if course:
        if course.isdigit():
            course_phrase = f"обучения на {course} курсе"
        elif "класс" in course.casefold():
            course_phrase = f"обучения в {course}"
        else:
            course_phrase = "обучения"

    if skill_phrase and course_phrase:
        facts.append(f"{skill_phrase} и {course_phrase}")
    if skill_phrase:
        facts.append(skill_phrase)
    if course_phrase:
        facts.append(course_phrase)
    if _clip_text(profile.get("specialty")):
        facts.append("твоего профиля")
    if profile.get("interests"):
        facts.append("твоих интересов")
    if not facts:
        facts.append("твоего профиля")
    return facts


def _profile_block(profile: dict) -> str:
    lines: list[str] = []

    def add(label: str, value: object, limit: int = 180) -> None:
        text = _clip_text(value, limit)
        if text:
            lines.append(f"- {label}: {text}")

    add("Имя", profile.get("firstName"), 40)
    age = profile.get("age")
    if isinstance(age, (int, float)) and age > 0:
        lines.append(f"- Возраст: {int(age)}")
    add("Роль", profile.get("role"), 40)
    add("Регион", profile.get("region"), 80)
    add("Образование", profile.get("educationLevel"), 80)
    add("Учебное заведение", profile.get("institution"), 120)
    add("Специальность", profile.get("specialty"), 140)
    add("Курс / класс", profile.get("course"), 40)
    add("Бюджет", profile.get("budget"), 60)
    weekly_hours = profile.get("weeklyHours")
    if isinstance(weekly_hours, (int, float)) and weekly_hours > 0:
        lines.append(f"- Время на обучение: {int(weekly_hours)} ч/нед.")
    add("Формат участия", profile.get("preferredFormat"), 60)
    add("Мобильность", profile.get("mobility"), 120)
    add("Цель поступления", profile.get("targetEducationLevel"), 100)
    add("Форма обучения", profile.get("preferredStudyForm"), 80)
    completeness = profile.get("profileCompleteness")
    if isinstance(completeness, (int, float)):
        lines.append(f"- Заполненность профиля: {int(completeness)}%")

    interests = profile.get("interests") or []
    if isinstance(interests, list) and interests:
        lines.append(
            "- Интересы: "
            + "; ".join(_clip_text(item, 80) for item in interests[:8] if _clip_text(item))
        )

    skills = profile.get("skills") or []
    if isinstance(skills, list) and skills:
        parts = []
        for skill in skills[:6]:
            if not isinstance(skill, dict):
                continue
            name = _clip_text(skill.get("name"), 60)
            level = skill.get("level")
            if name:
                parts.append(f"{name} — {level}/5" if level else name)
        if parts:
            lines.append("- Навыки: " + "; ".join(parts))

    exams = profile.get("exams") or []
    if isinstance(exams, list) and exams:
        parts = []
        for exam in exams[:5]:
            if not isinstance(exam, dict):
                continue
            subject = _clip_text(exam.get("subject"), 60)
            score = exam.get("score")
            maximum = exam.get("maxScore")
            if subject and score is not None:
                parts.append(f"{subject} — {score}/{maximum or 100}")
        if parts:
            lines.append("- Экзамены: " + "; ".join(parts))

    achievements = profile.get("achievements") or []
    if isinstance(achievements, list) and achievements:
        parts = []
        for item in achievements[:4]:
            if not isinstance(item, dict):
                continue
            title = _clip_text(item.get("title"), 90)
            if title:
                parts.append(title)
        if parts:
            lines.append("- Достижения: " + "; ".join(parts))

    projects = profile.get("projects") or []
    if isinstance(projects, list) and projects:
        parts = []
        for item in projects[:3]:
            if not isinstance(item, dict):
                continue
            title = _clip_text(item.get("title"), 90)
            techs = item.get("technologies") or []
            if title:
                tech_text = ", ".join(_clip_text(t, 30) for t in techs[:4]) if isinstance(techs, list) else ""
                parts.append(f"{title} ({tech_text})" if tech_text else title)
        if parts:
            lines.append("- Проекты: " + "; ".join(parts))

    return "\n".join(lines) if lines else "- Данных мало."


def _recommendation_block(recommendations: list[dict]) -> str:
    lines: list[str] = []
    for index, item in enumerate(recommendations[:5], 1):
        if not isinstance(item, dict):
            continue
        title = clean_recommendation_title(item.get("aiTitle") or item.get("title"))
        score = item.get("score")
        if not title or score is None:
            continue
        try:
            score = int(score)
        except (TypeError, ValueError):
            continue
        meta = " · ".join(
            _clip_text(value, 60)
            for value in (item.get("type"), item.get("status"))
            if _clip_text(value)
        )
        line = f"{index}. «{title}» — {score} баллов"
        if meta:
            line += f" · {meta}"
        line += "."
        reasons = [
            _clip_text(reason, 140)
            for reason in (item.get("reasons") or [])[:2]
            if _clip_text(reason)
        ]
        if reasons:
            line += " Почему: " + "; ".join(reasons) + "."
        lines.append(line)
    return "\n".join(lines) if lines else "Рекомендаций нет."


def _recommendation_titles(recommendations: list[dict]) -> list[str]:
    titles: list[str] = []
    for item in recommendations[:5]:
        if not isinstance(item, dict):
            continue
        title = clean_recommendation_title(item.get("aiTitle") or item.get("title"))
        if title and title not in titles:
            titles.append(title)
    return titles


def _score_matches_answer(text: str, recommendations: list[dict]) -> bool:
    mentioned = {
        int(value)
        for value in re.findall(r"\b(\d{1,3})\s+балл", text or "", flags=re.IGNORECASE)
    }
    if not mentioned:
        return False
    directions = extract_directions(text)
    if not directions:
        return False
    for item in recommendations:
        if not isinstance(item, dict):
            continue
        title = clean_recommendation_title(item.get("aiTitle") or item.get("title"))
        try:
            score = int(item.get("score"))
        except (TypeError, ValueError):
            continue
        if score not in mentioned:
            continue
        if any(direction_supported(direction, [title]) for direction in directions):
            return True
    return False


def build_profile_user_prompt(
    profile: dict,
    recommendations: list[dict],
) -> str:
    name = _profile_name(profile)
    greeting = f"Привет, {name}!" if name else "Привет!"
    titles = _recommendation_titles(recommendations)
    return "\n".join(
        [
            "Профиль пользователя:",
            _profile_block(profile),
            "",
            "Готовые рекомендации (уже отсортированы, первая — лучшая):",
            _recommendation_block(recommendations),
            "",
            "Задание:",
            "Напиши 1–2 предложения, не более 30 слов, только по-русски, "
            "без списков, Markdown и emoji.",
            f"Строго по шаблону: «{greeting} С учётом ... тебе лучше всего подойдёт ... — "
            "N баллов соответствия.»",
            "Выбери одну рекомендацию из списка, лучше первую.",
            "Название бери из списка, не придумывай и не добавляй платформу после тире.",
            "Используй 1–2 факта из профиля и обязательно укажи балл соответствия.",
            "Не перечисляй весь профиль и не пиши общие фразы.",
            "Кандидаты: " + "; ".join(titles) + ".",
        ]
    )


def clean_answer(text: str | None) -> str:
    """Убирает служебные префиксы и кавычки, но сохраняет переводы строк для проверки."""
    text = (text or "").strip()
    text = re.sub(r"^(ответ|ассистент|assistant)\s*:\s*", "", text, flags=re.IGNORECASE)
    text = text.strip('"«»“” ')
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def flatten_answer(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def _quality_score(report: QualityReport) -> tuple[int, int, int]:
    hard = sum(1 for code in report.issues if code in HARD_CODES)
    content = sum(1 for code in report.issues if code in CONTENT_CODES)
    return hard, content, len(report.issues)


def build_retry_note(
    report: QualityReport,
    candidates: list[str] | None = None,
    profile_mode: bool = False,
) -> str:
    parts: list[str] = []
    if report.has("latin"):
        tokens = ", ".join(report.latin_tokens[:6])
        parts.append(f"Убери английские слова ({tokens}) и напиши их по-русски.")
    if report.has("english"):
        parts.append("Ответ должен быть только на русском языке.")
    if report.has("truncated"):
        parts.append("Ответ обрезан — сделай его короче.")
    if (
        report.has("template_greeting")
        or report.has("template_phrase")
        or report.has("template_ending")
        or report.has("template_context")
        or report.has("template_score")
    ):
        if profile_mode:
            parts.append(
                "Строго сохрани шаблон: «Привет, имя! С учётом … тебе лучше всего "
                "подойдёт … — N баллов соответствия.»"
            )
        else:
            parts.append(
                "Строго сохрани шаблон: «Привет! Я вижу, что тебе нравятся … "
                "Попробуй обратить внимание на … .»"
            )
    if report.has("score_mismatch"):
        parts.append("Балл в ответе должен совпадать с баллом выбранной рекомендации.")
    if report.has("multiline") or report.has("list_format"):
        parts.append("Напиши ответ одной строкой, без списка.")
    if report.has("empty"):
        parts.append("Напиши ответ по шаблону.")
    if report.has("tautology"):
        bad = ", ".join(report.tautologies[:3])
        parts.append(f"Направления «{bad}» повторяют интересы. Выбери другие.")
    if report.has("invented_direction"):
        bad = ", ".join(report.invented[:3])
        parts.append(f"Направления «{bad}» не из списка. Выбери только из кандидатов.")
    if report.has("general_phrase"):
        parts.append("Не пиши общие фразы вроде «курсы по интересам».")
    if report.has("rude"):
        parts.append("Пиши дружелюбно, без грубости.")
    if report.has("too_long") or report.has("too_many_sentences"):
        parts.append("Сократи ответ до 30 слов и 1–2 предложений.")
    if report.has("too_many_directions"):
        parts.append("Оставь 1–2 направления.")
    if candidates:
        parts.append("Кандидаты: " + "; ".join(candidates[:8]) + ".")
    if profile_mode:
        parts.append(
            "Выбери одну рекомендацию из списка кандидатов, укажи её точный балл "
            "соответствия и 1–2 факта из профиля. Не более 30 слов."
        )
    else:
        parts.append(
            "Выбери 1–2 направления только из списка кандидатов. "
            "Не повторяй интересы. Не более 30 слов."
        )
    return " ".join(parts)


@dataclass
class PromptBundle:
    interests: str
    clusters: list[str]
    candidates: list[str]
    examples: list[Example]
    user_prompt: str
    profile_mode: bool = False
    profile: dict | None = None
    recommendations: list[dict] = field(default_factory=list)


@dataclass
class AnswerResult:
    answer: str
    elapsed: float
    from_cache: bool = False
    issues: list[str] = field(default_factory=list)
    retry_reason: str | None = None
    retry_fixed: bool = False
    done_reason: str = "stop"
    first_done_reason: str = "stop"
    first_issues: list[str] = field(default_factory=list)
    prompt_tokens: int = 0
    output_tokens: int = 0
    prompt_eval_ms: float = 0.0
    eval_ms: float = 0.0
    load_ms: float = 0.0
    first_prompt_tokens: int = 0
    first_output_tokens: int = 0
    first_elapsed: float = 0.0
    candidates: list[str] = field(default_factory=list)
    examples: list[int] = field(default_factory=list)
    clusters: list[str] = field(default_factory=list)
    quality: QualityReport | None = None
    first_answer: str = ""
    error: str | None = None
    mode: str = "interests"
    top_score: int | None = None
    fallback_used: bool = False


class TViaEngine:
    def __init__(
        self,
        model: str = MODEL,
        cache_path: str | Path = CACHE_PATH,
        use_cache: bool = True,
        compact_prompt: bool = True,
        include_negatives: bool = True,
        example_k: int | None = None,
        candidates_last: bool = False,
        retry_on_content: bool = True,
    ) -> None:
        self.model = model
        self.use_cache = use_cache
        self.compact_prompt = compact_prompt
        self.include_negatives = include_negatives
        self.example_k = example_k if example_k is not None else (2 if compact_prompt else 3)
        self.candidate_limit = 8 if compact_prompt else 12
        self.candidates_last = candidates_last
        self.retry_on_content = retry_on_content
        self.client = ollama.Client(timeout=TIMEOUT)
        self.index = RetrievalIndex()
        self.cache = AnswerCache(cache_path)
        self.system_prompt = build_system_prompt(
            compact=compact_prompt,
            include_negatives=include_negatives,
        )

    def connect(self) -> None:
        try:
            listed = self.client.list()
        except Exception as exc:
            raise RuntimeError(
                "Не удалось подключиться к Ollama. Запустите Ollama командой: ollama serve"
            ) from exc
        installed = {item.model for item in listed.models}
        if self.model not in installed:
            raise RuntimeError(
                f"Модель {self.model} не установлена. Загрузите её командой: "
                f"ollama pull {self.model}"
            )

    def cache_key(
        self,
        interests: str,
        profile: dict | None = None,
        recommendations: list[dict] | None = None,
    ) -> str:
        items = sorted({normalize(item) for item in split_interests(interests)})
        variant = (
            f"neg{int(self.include_negatives)}"
            f"-ex{self.example_k}"
            f"-last{int(self.candidates_last)}"
            f"-compact{int(self.compact_prompt)}"
            f"-retry{int(self.retry_on_content)}"
        )
        if profile and recommendations:
            payload = {
                "interests": items,
                "profile": profile,
                "recommendations": [
                    {
                        "title": clean_recommendation_title(
                            item.get("aiTitle") or item.get("title")
                        ),
                        "score": item.get("score"),
                        "status": item.get("status"),
                    }
                    for item in recommendations[:5]
                    if isinstance(item, dict)
                ],
            }
            digest = hashlib.sha256(
                json.dumps(
                    payload,
                    ensure_ascii=False,
                    sort_keys=True,
                    default=str,
                ).encode("utf-8")
            ).hexdigest()[:16]
            return f"{PIPELINE_VERSION}|{variant}|{self.model}|profile|{digest}"
        return f"{PIPELINE_VERSION}|{variant}|{self.model}|{'|'.join(items)}"

    def build_prompt(
        self,
        interests: str,
        profile: dict | None = None,
        recommendations: list[dict] | None = None,
    ) -> PromptBundle:
        valid_recommendations = [
            item
            for item in (recommendations or [])
            if isinstance(item, dict) and item.get("title")
        ]
        profile_titles = _recommendation_titles(valid_recommendations)
        if profile and profile_titles:
            clusters = self.index.detect_clusters(interests) if interests else []
            return PromptBundle(
                interests=interests,
                clusters=clusters,
                candidates=profile_titles,
                examples=[],
                user_prompt=build_profile_user_prompt(profile, valid_recommendations),
                profile_mode=True,
                profile=profile,
                recommendations=valid_recommendations,
            )

        clusters = self.index.detect_clusters(interests)
        examples = self.index.retrieve_examples(
            interests, k=self.example_k, clusters=clusters
        )
        candidates = self.index.build_candidates(
            interests,
            examples=examples,
            clusters=clusters,
            limit=self.candidate_limit,
        )

        example_lines: list[str] = []
        if examples:
            example_lines = [
                "Примеры хороших ответов (только стиль, не копируй направления):",
                examples_prompt_block(examples),
            ]

        candidate_lines: list[str] = []
        if candidates:
            candidate_lines = [
                "Кандидаты (выбери 1–2): " + "; ".join(candidates) + ".",
                "Другие направления не придумывай.",
            ]
        else:
            candidate_lines = [
                "Кандидатов нет. Предложи 1–2 конкретных смежных направления, "
                "которые логично связаны с интересами."
            ]

        lines = [f"Интересы: {interests}", ""]
        if self.candidates_last:
            if example_lines:
                lines.extend(example_lines)
                lines.append("")
            lines.extend(candidate_lines)
        else:
            lines.extend(candidate_lines)
            if example_lines:
                lines.append("")
                lines.extend(example_lines)
        lines.extend(
            [
                "",
                "Напиши только ответ по шаблону. Направления бери только из кандидатов. "
                "Не повторяй интересы. Не пиши «курсы по интересам». Только русский язык.",
            ]
        )
        return PromptBundle(
            interests=interests,
            clusters=clusters,
            candidates=candidates,
            examples=examples,
            user_prompt="\n".join(lines),
        )

    def _chat(self, messages: list[dict], num_predict: int):
        return self.client.chat(
            model=self.model,
            messages=messages,
            options={
                "temperature": TEMPERATURE,
                "top_p": TOP_P,
                "num_predict": num_predict,
                "num_ctx": NUM_CTX,
            },
            keep_alive=KEEP_ALIVE,
        )

    def _attempt(
        self,
        bundle: PromptBundle,
        num_predict: int,
        previous: str | None = None,
        retry_note: str | None = None,
    ) -> tuple[str, QualityReport, object, float]:
        system_prompt = PROFILE_PROMPT if bundle.profile_mode else self.system_prompt
        messages: list[dict] = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": bundle.user_prompt},
        ]
        if previous is not None and retry_note:
            messages.append({"role": "assistant", "content": previous})
            messages.append({"role": "user", "content": retry_note})

        started = time.perf_counter()
        response = self._chat(messages, num_predict)
        elapsed = time.perf_counter() - started
        text = clean_answer(response.message.content)
        report = check_quality(
            text,
            bundle.interests,
            bundle.candidates,
            getattr(response, "done_reason", "") or "stop",
            profile_mode=bundle.profile_mode,
        )
        if bundle.profile_mode and not _score_matches_answer(
            text, bundle.recommendations
        ):
            report.issues.append("score_mismatch")
            report.hard_fail = True
        return text, report, response, elapsed

    def _profile_fallback(self, bundle: PromptBundle) -> tuple[str, QualityReport]:
        profile = bundle.profile or {}
        name = _profile_name(profile)
        greeting = f"Привет, {name}!" if name else "Привет!"
        facts = _profile_facts(profile)

        for item in bundle.recommendations[:5]:
            if not isinstance(item, dict):
                continue
            raw_title = clean_recommendation_title(
                item.get("aiTitle") or item.get("title")
            )
            title = raw_title.replace("«", "").replace("»", "").strip()
            try:
                score = int(item.get("score"))
            except (TypeError, ValueError):
                continue
            if not title:
                continue
            title_variants = [title]
            words = title.split()
            if len(words) > 12:
                title_variants.append(" ".join(words[:12]))
            for variant in title_variants:
                for fact in facts:
                    text = (
                        f"{greeting} С учётом {fact} тебе лучше всего подойдёт "
                        f"«{variant}» — {score} баллов соответствия."
                    )
                    report = check_quality(
                        text,
                        bundle.interests,
                        bundle.candidates,
                        "stop",
                        profile_mode=True,
                    )
                    if report.is_clean and _score_matches_answer(
                        text, bundle.recommendations
                    ):
                        return text, report

        fallback = (
            f"{greeting} С учётом твоего профиля тебе лучше всего подойдёт "
            "направление из рекомендаций — 0 баллов соответствия."
        )
        report = check_quality(
            fallback,
            bundle.interests,
            bundle.candidates,
            "stop",
            profile_mode=True,
        )
        return fallback, report

    def answer(
        self,
        interests: str,
        use_cache: bool | None = None,
        profile: dict | None = None,
        recommendations: list[dict] | None = None,
    ) -> AnswerResult:
        use_cache = self.use_cache if use_cache is None else use_cache
        valid_recommendations = [
            item
            for item in (recommendations or [])
            if isinstance(item, dict) and item.get("title")
        ]
        profile_mode = bool(profile and _recommendation_titles(valid_recommendations))
        key = self.cache_key(interests, profile, valid_recommendations)

        if use_cache:
            cached = self.cache.get(key)
            if cached:
                cached_quality = check_quality(
                    cached["answer"],
                    interests,
                    cached.get("candidates"),
                    "stop",
                    profile_mode=profile_mode,
                )
                cached_score_ok = not profile_mode or _score_matches_answer(
                    cached["answer"], valid_recommendations
                )
                if cached_quality.is_clean and cached_score_ok:
                    return AnswerResult(
                        answer=cached["answer"],
                        elapsed=0.0,
                        from_cache=True,
                        issues=cached_quality.issues,
                        candidates=list(cached.get("candidates", [])),
                        examples=list(cached.get("examples", [])),
                        clusters=list(cached.get("clusters", [])),
                        quality=cached_quality,
                        mode="profile" if profile_mode else "interests",
                        top_score=(
                            int(valid_recommendations[0].get("score"))
                            if profile_mode
                            and valid_recommendations
                            and valid_recommendations[0].get("score") is not None
                            else None
                        ),
                    )

        started = time.perf_counter()
        bundle = self.build_prompt(interests, profile, valid_recommendations)
        first_text, first_report, first_response, first_elapsed = self._attempt(
            bundle, NUM_PREDICT
        )

        final_text = first_text
        final_report = first_report
        final_response = first_response
        retry_reason: str | None = None
        retry_fixed = False

        needs_retry = first_report.hard_fail or (
            self.retry_on_content and first_report.content_fail
        )
        if needs_retry:
            retry_reason = first_report.primary_retry_reason or "quality"
            retry_predict = (
                NUM_PREDICT + RETRY_EXTRA_TOKENS
                if first_report.has("truncated")
                else NUM_PREDICT
            )
            second_text, second_report, second_response, _ = self._attempt(
                bundle,
                retry_predict,
                previous=first_text,
                retry_note=build_retry_note(
                    first_report,
                    bundle.candidates,
                    profile_mode=bundle.profile_mode,
                ),
            )
            if _quality_score(second_report) < _quality_score(first_report):
                final_text = second_text
                final_report = second_report
                final_response = second_response
                retry_fixed = second_report.is_clean

        fallback_used = False
        if bundle.profile_mode and not final_report.is_clean:
            fallback_text, fallback_report = self._profile_fallback(bundle)
            if fallback_report.is_clean:
                final_text = fallback_text
                final_report = fallback_report
                fallback_used = True
                retry_fixed = True

        total_elapsed = time.perf_counter() - started
        answer_text = flatten_answer(final_text)
        top_score: int | None = None
        if bundle.profile_mode and bundle.recommendations:
            try:
                top_score = int(bundle.recommendations[0].get("score"))
            except (TypeError, ValueError):
                top_score = None
        result = AnswerResult(
            answer=answer_text,
            elapsed=total_elapsed,
            issues=list(final_report.issues),
            retry_reason=retry_reason,
            retry_fixed=retry_fixed,
            done_reason=getattr(final_response, "done_reason", "") or "stop",
            first_done_reason=getattr(first_response, "done_reason", "") or "stop",
            first_issues=list(first_report.issues),
            prompt_tokens=getattr(final_response, "prompt_eval_count", 0) or 0,
            output_tokens=getattr(final_response, "eval_count", 0) or 0,
            prompt_eval_ms=(getattr(final_response, "prompt_eval_duration", 0) or 0) / 1e6,
            eval_ms=(getattr(final_response, "eval_duration", 0) or 0) / 1e6,
            load_ms=(getattr(final_response, "load_duration", 0) or 0) / 1e6,
            first_prompt_tokens=getattr(first_response, "prompt_eval_count", 0) or 0,
            first_output_tokens=getattr(first_response, "eval_count", 0) or 0,
            first_elapsed=first_elapsed,
            candidates=list(bundle.candidates),
            examples=[example.id for example in bundle.examples],
            clusters=list(bundle.clusters),
            quality=final_report,
            first_answer=flatten_answer(first_text),
            mode="profile" if bundle.profile_mode else "interests",
            top_score=top_score,
            fallback_used=fallback_used,
        )

        if use_cache and final_report.is_clean:
            self.cache.put(
                key,
                answer_text,
                {
                    "candidates": bundle.candidates,
                    "examples": [example.id for example in bundle.examples],
                    "clusters": bundle.clusters,
                    "model": self.model,
                    "pipeline": PIPELINE_VERSION,
                    "mode": result.mode,
                    "top_score": top_score,
                },
            )
        return result

    def warm_up(self, interests: str = "анализ данных, Python и стажировки") -> float:
        bundle = self.build_prompt(interests)
        started = time.perf_counter()
        messages = [
            {"role": "system", "content": self.system_prompt},
            {"role": "user", "content": bundle.user_prompt},
        ]
        self._chat(messages, 8)
        self._chat(messages, 8)
        return time.perf_counter() - started

    def cache_count(self) -> int:
        return self.cache.count()

    def clear_cache(self) -> None:
        self.cache.clear()

    def close(self) -> None:
        self.cache.close()
