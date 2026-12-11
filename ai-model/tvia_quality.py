# -*- coding: utf-8 -*-
"""Проверка качества ответов T-Via.

Детекторы не пытаются заменить человека. Они ловят то, что можно проверить
дёшево и однозначно: шаблон, латиницу, обрезанный ответ, тавтологию,
выдуманное направление, список, грубость и явные ошибки падежей.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent

TOKEN_RE = re.compile(r"[A-Za-zА-Яа-яЁё0-9]+")
LATIN_RE = re.compile(r"[A-Za-z]")
CYRILLIC_RE = re.compile(r"[А-Яа-яЁё]")
WORD_RE = re.compile(r"[A-Za-zА-Яа-яЁё0-9]+(?:[-/][A-Za-zА-Яа-яЁё0-9]+)*")
SENTENCE_RE = re.compile(r"[.!?]+(?=\s|$)")
PROFILE_GREETING_RE = re.compile(
    r"^Привет(?:\s*,\s*[А-ЯЁ][а-яё]*(?:-[А-ЯЁ][а-яё]*)?)?!",
    re.IGNORECASE,
)
PROFILE_CONTEXT_RE = re.compile(r"\bС\s+учётом\b", re.IGNORECASE)
PROFILE_DIRECTION_RE = re.compile(
    r"\bлучше\s+всего\s+подойд[её]т\b",
    re.IGNORECASE,
)
PROFILE_SCORE_RE = re.compile(
    r"\b\d{1,3}\s+балл(?:а|ов)?\s+соответствия\b",
    re.IGNORECASE,
)

STOPWORDS = {
    "а", "без", "более", "бы", "был", "была", "были", "быть", "будет",
    "в", "вам", "вас", "ваш", "ваша", "ваши", "всё", "все", "всего", "вы",
    "где", "да", "для", "до", "его", "её", "ее", "если", "есть", "ещё",
    "еще", "же", "за", "здесь", "и", "или", "из", "их", "к", "как", "ко",
    "когда", "который", "которая", "которые", "которых", "ли", "мне", "мо",
    "моя", "мои", "мы", "на", "над", "надо", "наш", "наша", "наши", "не",
    "него", "нее", "нет", "ни", "но", "нужно", "о", "об", "один", "одна",
    "одно", "он", "она", "они", "оно", "от", "по", "под", "при", "с", "со",
    "так", "также", "там", "тебе", "тебя", "то", "только", "тот", "та",
    "те", "тут", "у", "уже", "чего", "чей", "чем", "что", "чтобы", "эта",
    "эти", "это", "этот", "я", "является", "можно", "нужна", "нужен",
    "нужны", "про", "через", "между", "перед", "после", "около", "благодаря",
}

# Прилагательные-квалификаторы: они не создают нового содержания, поэтому
# не должны спасать тавтологию вроде «менеджмент → проектный менеджмент».
GENERIC_ADJECTIVE_BASES = {
    "актёрск", "больш", "ведущ", "востребованн", "высш", "главн",
    "географическ", "дополнительн", "инженерн", "интересн", "историческ",
    "клиническ", "комплексн", "корпоративн", "культурн", "лингвистическ",
    "литературн", "лучш", "любим", "любой", "мал", "маркетингов",
    "математическ", "медицинск", "международн", "молод", "музыкальн",
    "научн", "нов", "общ", "операционн", "основн", "педагогическ",
    "перспективн", "политическ", "популярн", "практическ", "прикладн",
    "продуктов", "проектн", "профессиональн", "психологическ", "различн",
    "разн", "разнообразн", "режиссёрск", "современн", "социальн",
    "специальн", "спортивн", "средн", "стратегическ", "системн",
    "танцевальн", "теоретическ", "техническ", "творческ", "увлекательн",
    "физическ", "финансов", "фундаментальн", "химическ", "художественн",
    "цифров", "экономическ", "юридическ",
}

ADJECTIVE_ENDINGS = (
    "ый", "ий", "ой", "ая", "яя", "ое", "ее", "ые", "ие",
    "ого", "его", "ому", "ему", "ым", "им", "ом", "ем",
    "ую", "юю", "ых", "их", "ыми", "ими",
)

GENERIC_DIRECTION_WORDS = {
    "курс", "курсы", "курса", "курсу", "курсом", "курсе", "курсов",
    "курсами", "курсах", "обучение", "обучения", "обучению", "обучением",
    "обучении", "школа", "школы", "школе", "школу", "школой", "школ",
    "академия", "академии", "академию", "академией", "академий",
    "центр", "центра", "центру", "центром", "центре", "центров",
    "программа", "программы", "программе", "программу", "программой",
    "программ", "направление", "направления", "направлению",
    "направлением", "направлении", "направлений", "направлениям",
    "специальность", "специальности", "специальностью", "специальностей",
    "профессия", "профессии", "профессию", "профессией", "профессий",
    "навык", "навыка", "навыку", "навыком", "навыке", "навыки",
    "навыков", "навыкам", "навыками", "роль", "роли", "ролью", "ролей",
    "сфера", "сферы", "сфере", "сферу", "сферой", "сфер",
    "область", "области", "областью", "областей", "тема", "темы",
    "теме", "тему", "темой", "тем", "формат", "формата", "формату",
    "форматом", "формате", "форматы", "форматов", "онлайн",
    "дистанционный", "дистанционная", "дистанционное", "дистанционные",
    "дистанционного", "дистанционной", "дистанционных", "стажировка",
    "стажировки", "стажировку", "стажировкой", "стажировок", "стажировкам",
    "практика", "практики", "практику", "практикой", "практик",
    "изучение", "изучения", "изучению", "изучением", "изучении",
    "развитие", "развития", "развитию", "развитием", "развитии",
    "интерес", "интереса", "интересу", "интересом", "интересе",
    "интересы", "интересов", "интересам", "интересами", "возможность",
    "возможности", "возможностью", "возможностей", "множество",
    "множества", "множеству", "множеством", "множестве",
}

GENERAL_PHRASES = (
    "развитие в этой сфере",
    "развивайся в этой сфере",
    "курсы по интересам",
    "курс по интересам",
    "курсы по теме",
    "курс по теме",
    "множество разнообразных направлений",
    "множество направлений",
    "профессии будущего",
    "профессий будущего",
    "школа космического дизайна",
    "академия профессий будущего",
    "что-нибудь популярное",
    "разные направления",
    "любые курсы",
    "все возможные",
    "много всего",
)

RUDE_PHRASES = (
    "не знаю, зачем",
    "зачем тебе",
    "что-нибудь популярное",
    "бред",
    "глупо",
    "не твоё",
    "не твое",
    "ерунда",
    "чушь",
    "отстань",
    "надоел",
)

HARD_CODES = {
    "empty",
    "truncated",
    "latin",
    "english",
    "template_greeting",
    "template_phrase",
    "template_context",
    "template_score",
    "score_mismatch",
    "template_ending",
    "multiline",
}

CONTENT_CODES = {
    "tautology",
    "invented_direction",
    "general_phrase",
    "rude",
    "list_format",
    "too_long",
    "too_many_sentences",
    "grammar_suspicious",
}

MAX_WORDS = 32
MAX_SENTENCES = 2


def normalize(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").casefold().replace("ё", "е")).strip()


def stem(token: str) -> str:
    token = normalize(token)
    return token[:5]


def is_generic_adjective(token: str) -> bool:
    low = normalize(token)
    for base in GENERIC_ADJECTIVE_BASES:
        if low.startswith(base) and low[len(base):] in ADJECTIVE_ENDINGS:
            return True
    return False


def content_tokens(text: str, *, drop_generic_words: bool = True) -> list[str]:
    result: list[str] = []
    for token in TOKEN_RE.findall(text):
        low = normalize(token)
        if len(low) < 3 or low in STOPWORDS:
            continue
        if drop_generic_words and (
            is_generic_adjective(low) or low in GENERIC_DIRECTION_WORDS
        ):
            continue
        result.append(low)
    return result


def content_stems(text: str) -> set[str]:
    return {stem(token) for token in content_tokens(text)}


def split_interests(interests: str) -> list[str]:
    parts = re.split(r"\s*,\s*|\s+и\s+", (interests or "").strip())
    return [part.strip(" .;:") for part in parts if part.strip(" .;:")]


def extract_directions(text: str) -> list[str]:
    match = re.search(
        r"Попробуй\s+обратить\s+внимание\s+на\s+(.+?)(?:\.\s*$|$)",
        text or "",
        flags=re.IGNORECASE | re.DOTALL,
    )
    if not match:
        match = re.search(
            r"лучше\s+всего\s+подойд[её]т\s+(.+?)"
            r"(?=\s*[,—–-]\s*\d{1,3}\s+балл|\s*[.!?]\s*$|$)",
            text or "",
            flags=re.IGNORECASE | re.DOTALL,
        )
    if not match:
        return []
    raw = match.group(1).strip().strip('"«»“” ')
    raw = re.sub(r"\.+$", "", raw).strip()
    parts = re.split(r"\s+или\s+", raw, flags=re.IGNORECASE)
    return [part.strip(" .,;:") for part in parts if part.strip(" .,;:")]


def count_sentences(text: str) -> int:
    body = re.sub(
        r"^\s*Привет(?:\s*,\s*[А-ЯЁ][а-яё]*(?:-[А-ЯЁ][а-яё]*)?)?!\s*",
        "",
        text or "",
        flags=re.IGNORECASE,
    )
    return len(SENTENCE_RE.findall(body))


def template_issues(text: str, profile_mode: bool = False) -> list[str]:
    issues: list[str] = []
    stripped = (text or "").strip()
    if profile_mode:
        if not PROFILE_GREETING_RE.match(stripped):
            issues.append("template_greeting")
        if not PROFILE_CONTEXT_RE.search(stripped):
            issues.append("template_context")
        if not PROFILE_DIRECTION_RE.search(stripped):
            issues.append("template_phrase")
        if not PROFILE_SCORE_RE.search(stripped):
            issues.append("template_score")
    else:
        if not re.match(r"^Привет!", stripped, flags=re.IGNORECASE):
            issues.append("template_greeting")
        if not re.search(
            r"Я\s+вижу,\s+что\s+тебе\s+(нравится|нравятся)\b",
            stripped,
            flags=re.IGNORECASE,
        ):
            issues.append("template_phrase")
        if not re.search(
            r"Попробуй\s+обратить\s+внимание\s+на\b",
            stripped,
            flags=re.IGNORECASE,
        ):
            issues.append("template_phrase")
    if not stripped.endswith((".", "!", "?")):
        issues.append("template_ending")
    if "\n" in stripped:
        issues.append("multiline")
    if len(WORD_RE.findall(stripped)) > MAX_WORDS:
        issues.append("too_long")
    if count_sentences(stripped) > MAX_SENTENCES:
        issues.append("too_many_sentences")
    return issues


def _catalog_latin_sets() -> tuple[set[str], set[str], set[str]]:
    from tvia_catalog import CLUSTERS

    pure: set[str] = set()
    mixed: set[str] = set()
    prefixes: set[str] = set()
    texts: list[str] = []
    for data in CLUSTERS.values():
        texts.extend(data["interests"])
        texts.extend(data["directions"])

    for text in texts:
        for raw in re.findall(r"\S+", text):
            token = raw.strip(".,;:!?()[]{}«»\"'“”„…—–-")
            if not LATIN_RE.search(token):
                continue
            low = token.casefold()
            if CYRILLIC_RE.search(token):
                mixed.add(low)
                match = re.match(
                    r"^([A-Za-z0-9/+.\-]*[A-Za-z0-9])\s*-?\s*[А-Яа-яЁё]",
                    token,
                )
                if match:
                    prefixes.add(match.group(1).casefold())
            else:
                pure.add(low)
    return pure, mixed, prefixes


ALLOWED_LATIN, ALLOWED_MIXED, ALLOWED_PREFIXES = _catalog_latin_sets()

ALLOWED_LATIN |= {
    "it", "sql", "hr", "devops", "ux", "ui", "ux/ui", "smm", "edtech",
    "python", "bi", "mlops", "youtube", "open-source", "agile", "scrum",
    "seo", "crm", "erp", "api", "rest", "json", "xml", "qa", "ml", "ai",
    "nlp", "cv", "ci/cd", "git", "github", "docker", "kubernetes", "linux",
    "windows", "macos", "ios", "android", "javascript", "typescript", "java",
    "c++", "c#", "php", "html", "css", "react", "vue", "angular", "django",
    "flask", "pandas", "numpy", "pytorch", "tensorflow", "jupyter", "figma",
    "photoshop", "illustrator", "blender", "unity", "unreal", "autocad",
    "revit", "arduino", "excel", "notion", "jira", "confluence", "kpi",
    "okr", "cjm", "saas", "b2b", "b2c", "vr", "ar", "iot", "gpu", "cpu",
    "3d", "frontend", "backend", "fullstack", "stepik",
}

ALLOWED_PREFIXES |= {
    "it", "sql", "hr", "devops", "ux", "ui", "ux/ui", "smm", "edtech",
    "python", "bi", "mlops", "youtube", "open-source", "agile", "scrum",
    "seo", "crm", "api", "qa", "ml", "ai", "3d", "frontend", "backend",
    "fullstack", "data", "java", "javascript", "typescript", "c++", "c#",
    "php", "html", "css", "react", "vue", "angular", "docker", "git",
}


def _allowed_mixed(token: str) -> bool:
    low = token.casefold().replace("ё", "е")
    if low in ALLOWED_MIXED:
        return True
    match = re.match(
        r"^([A-Za-z0-9/+.\-]*[A-Za-z0-9])\s*-?\s*[А-Яа-яЁё]",
        token,
    )
    if not match:
        return False
    return match.group(1).casefold() in ALLOWED_PREFIXES


def latin_issues(text: str) -> list[str]:
    bad: list[str] = []
    for raw in re.findall(r"\S+", text or ""):
        token = raw.strip(".,;:!?()[]{}«»\"'“”„…—–-")
        if not token or not LATIN_RE.search(token):
            continue
        has_cyrillic = bool(CYRILLIC_RE.search(token))
        if has_cyrillic:
            if not _allowed_mixed(token):
                bad.append(token)
            continue
        low = token.casefold()
        if low in ALLOWED_LATIN:
            continue
        if re.fullmatch(r"\d+[A-Za-z]+", token):
            continue
        if len(re.sub(r"[^A-Za-z]", "", token)) < 2:
            continue
        bad.append(token)
    return bad


def english_issue(text: str) -> bool:
    latin = len(LATIN_RE.findall(text or ""))
    cyrillic = len(CYRILLIC_RE.findall(text or ""))
    if latin == 0:
        return False
    if cyrillic == 0:
        return True
    return latin / (latin + cyrillic) > 0.45


def general_phrase_issues(text: str) -> list[str]:
    low = normalize(text)
    return [phrase for phrase in GENERAL_PHRASES if phrase in low]


def rude_issues(text: str) -> list[str]:
    low = normalize(text)
    return [phrase for phrase in RUDE_PHRASES if phrase in low]


def list_issues(text: str) -> list[str]:
    stripped = (text or "").strip()
    if not stripped:
        return []
    if "\n" in stripped:
        return ["list_format"]
    if re.search(r"(?m)^\s*(?:\d+[.)]|[-•*])\s+", stripped):
        return ["list_format"]
    return []


def grammar_issues(text: str) -> list[str]:
    low = normalize(text)
    issues: list[str] = []
    if re.search(
        r"\bна\s+(?:[а-яё]+\s+){0,2}"
        r"(аналитики|физики|химии|математики|биологии|статистики|психологии|"
        r"педагогики|медицины|экономики|политики|истории|географии|лингвистики|"
        r"информатики|робототехники|инженерии|архитектуры|юриспруденции)\b",
        low,
    ):
        issues.append("grammar_suspicious")
    if re.search(
        r"\b(карьерные|спортивные|профессиональные|современные|новые|разные|"
        r"практические|творческие)\s+(роста|развития|обучения|труда|успеха)\b",
        low,
    ):
        issues.append("grammar_suspicious")
    if re.search(
        r"\b(спортивный|профессиональный|современный|новый|карьерный|"
        r"практический|творческий)\s+(травматология|аналитика|разработка|"
        r"медицина|психология|педагогика|биология|химия|физика|математика)\b",
        low,
    ):
        issues.append("grammar_suspicious")
    return issues


def _is_tautology(direction: str, interests: str) -> bool:
    if not normalize(direction):
        return False
    direction_stems = content_stems(direction)
    for item in split_interests(interests):
        item_stems = content_stems(item)
        shared = item_stems & direction_stems
        if not shared:
            continue
        new_stems = direction_stems - item_stems
        if not new_stems:
            return True
    return False


def is_tautology(direction: str, interests: str) -> bool:
    return _is_tautology(direction, interests)


def direction_supported(direction: str, candidates: list[str] | None) -> bool:
    if not candidates:
        return True
    direction_norm = normalize(direction)
    if any(direction_norm == normalize(candidate) for candidate in candidates):
        return True
    candidate_stems: set[str] = set()
    for candidate in candidates:
        candidate_stems |= content_stems(candidate)
    for token in content_tokens(direction):
        if stem(token) not in candidate_stems:
            return False
    return True


@dataclass
class QualityReport:
    issues: list[str] = field(default_factory=list)
    hard_fail: bool = False
    directions: list[str] = field(default_factory=list)
    tautologies: list[str] = field(default_factory=list)
    invented: list[str] = field(default_factory=list)
    latin_tokens: list[str] = field(default_factory=list)
    general_phrases: list[str] = field(default_factory=list)
    rude_phrases: list[str] = field(default_factory=list)
    word_count: int = 0
    sentence_count: int = 0

    def has(self, code: str) -> bool:
        return code in self.issues

    @property
    def is_clean(self) -> bool:
        return not self.issues

    @property
    def content_fail(self) -> bool:
        return any(code in CONTENT_CODES for code in self.issues)

    @property
    def primary_retry_reason(self) -> str | None:
        priority = (
            "empty", "truncated", "english", "latin", "template_greeting",
            "template_context", "template_phrase", "template_score",
            "template_ending", "multiline",
        )
        for code in priority:
            if code in self.issues:
                return code
        return self.issues[0] if self.issues else None


def check_quality(
    answer: str,
    interests: str,
    candidates: list[str] | None = None,
    done_reason: str = "stop",
    profile_mode: bool = False,
) -> QualityReport:
    text = (answer or "").strip()
    report = QualityReport(
        word_count=len(WORD_RE.findall(text)),
        sentence_count=count_sentences(text),
    )

    def add(code: str) -> None:
        if code not in report.issues:
            report.issues.append(code)

    if not text or text == "—":
        add("empty")
        report.hard_fail = True
        return report

    if done_reason == "length":
        add("truncated")

    for code in template_issues(text, profile_mode=profile_mode):
        add(code)

    bad_latin = latin_issues(text)
    if bad_latin:
        report.latin_tokens = bad_latin
        add("latin")
    if english_issue(text):
        add("english")

    general = general_phrase_issues(text)
    if general:
        report.general_phrases = general
        add("general_phrase")

    rude = rude_issues(text)
    if rude:
        report.rude_phrases = rude
        add("rude")

    if list_issues(text):
        add("list_format")

    for code in grammar_issues(text):
        add(code)

    report.directions = extract_directions(text)
    for direction in report.directions:
        if _is_tautology(direction, interests):
            report.tautologies.append(direction)
            add("tautology")

    for direction in report.directions:
        if direction in report.tautologies:
            continue
        if not direction_supported(direction, candidates):
            report.invented.append(direction)
            add("invented_direction")

    if len(report.directions) > 2:
        add("too_many_directions")

    report.hard_fail = any(code in HARD_CODES for code in report.issues)
    return report
