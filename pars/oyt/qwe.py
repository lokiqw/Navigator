# qwe.py — парсер стажировок Альфа-Будущее (API + sync + retry)
import argparse
import json
import time
import re
import sys
import random
import hashlib
import requests
import urllib3
from datetime import datetime, timezone
from pathlib import Path

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

SESSION = requests.Session()
SESSION.verify = False
SESSION.headers.update({
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept": "application/json",
    "Referer": "https://alfabank.ru/alfafuture/ichoosealfa/vacancies/",
})

BASE_DIR = Path(__file__).parent

ALFA_BASE       = "https://alfabank.ru/alfafuture/ichoosealfa/vacancies/"
ALFA_API_LIST   = "https://alfabank.ru/api/v1/alfastudents-internships/internships"
ALFA_API_DETAIL = "https://alfabank.ru/api/v1/alfastudents-internships/internships"

DEFAULT_COUNT                 = 30
DEFAULT_OUTPUT                = "alfa_jobs.json"
DEFAULT_CHANGES_LOG           = "alfa_jobs_changes.json"
DEFAULT_BACKUPS_DIR           = "alfa_jobs_backups"
DEFAULT_MAX_MISSING           = 5
DEFAULT_KEEP_BACKUPS          = 10
DEFAULT_ITERATION_DELAY       = 60
DEFAULT_MAX_EMPTY_ITERATIONS  = 3

# --- HTTP retry ---
HTTP_RETRY_CODES = {429, 500, 502, 503, 504}
HTTP_BACKOFF     = [2, 5, 10, 20, 30]   # секунды между попытками
HTTP_MAX_ATTEMPTS = 5
DETAIL_SLEEP     = 0.3                   # между запросами деталей
PAGE_SLEEP       = 1.0                   # между страницами списка

BULLET_RE = re.compile(r"^[\s\u2022\u25cf\u25cb\u00b7\u2013\u2014\-\*\d.)]+")
VERBOSE = False


def log(msg):  print(msg, flush=True)
def vlog(msg):
    if VERBOSE: print(msg, flush=True)

def now_iso():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


# ===============================================================
# HTTP-ОБЁРТКА С РЕТРАЯМИ
# ===============================================================

def _request(url, timeout=20, max_attempts=HTTP_MAX_ATTEMPTS, tag="GET"):
    """
    GET с экспоненциальным backoff + jitter.
    Возвращает requests.Response или None (все попытки провалились).
    """
    delays = [0] + HTTP_BACKOFF[:max_attempts - 1]
    for attempt, base_delay in enumerate(delays, 1):
        if base_delay:
            wait = base_delay * random.uniform(0.5, 1.5)
            log(f"  ... {tag} попытка {attempt}/{max_attempts} "
                f"через {wait:.1f} сек")
            time.sleep(wait)
        try:
            resp = SESSION.get(url, timeout=timeout)
            if resp.status_code in HTTP_RETRY_CODES:
                log(f"  ! {tag} HTTP {resp.status_code} "
                    f"(попытка {attempt})")
                continue
            return resp
        except (requests.exceptions.Timeout,
                requests.exceptions.ConnectionError) as e:
            log(f"  ! {tag} сетевая ошибка (попытка {attempt}): "
                f"{type(e).__name__}")
            continue
        except Exception as e:
            log(f"  ! {tag} неожиданная ошибка (попытка {attempt}): {e}")
            continue
    log(f"  × {tag} все попытки провалились: {url}")
    return None


# ===============================================================
# СЛОВАРИ И ПАТТЕРНЫ
# ===============================================================

SECTION_KEYWORDS = [
    ("requirements_plus", ["дополнительным плюсом", "будет плюсом", "плюсом будет",
                           "плюсы", "дополнительные требования", "nice to have",
                           "будет здорово", "здорово, если", "обрадуемся",
                           "будем рады, если", "рады будем", "приветствуется",
                           "преимуществами будут", "преимуществом будет",
                           "желательно", "хорошо бы", "будет преимуществом"]),
    ("general_info", ["описание", "описание вакансии", "описание стажировки",
                      "общее описание", "кратко о вакансии", "overview"]),
    ("about_company", ["о компании", "о нас", "о работодателе", "о проекте",
                       "о продукте", "о команде", "о сервисе", "о платформе",
                       "наша компания", "about us", "about company",
                       "о стажировке", "о программе", "о направлении"]),
    ("stack", ["стек", "наш стек", "основной стек", "наш основной стек",
               "технический стек", "технологический стек", "стек технологий",
               "стек части", "стек backend", "стек frontend",
               "используемые технологии", "используемый стек", "мы используем",
               "используем в работе", "инструменты"]),
    ("requirements", ["требован", "квалификац", "ключевые навыки", "что мы ждём",
                      "что мы ждем", "ждём от вас", "ждем от вас",
                      "мы ждем от вас", "мы ждём от вас", "наши ожидания",
                      "важно для нас", "что для нас важно", "что важно",
                      "нам важно", "важно, чтобы", "хотим видеть",
                      "что мы хотим видеть", "кого мы ищем", "каким мы видим",
                      "справитесь", "вы справитесь", "точно справитесь",
                      "знания", "умения", "навыки", "опыт работы",
                      "requirements", "qualifications", "must have", "you have",
                      "what we expect", "what you bring", "вы нам подходите",
                      "подходите, если", "вам необходимо", "необходимо",
                      "мы ищем", "требования к кандидату",
                      "какие знания нужны", "что нужно знать"]),
    ("responsibilities", ["обязанност", "что делать", "что нужно делать",
                          "что вы будете делать", "что предстоит делать",
                          "чем предстоит", "что предстоит", "вам предстоит",
                          "предстоит заниматься", "чем будете заниматься",
                          "будете заниматься", "задачи", "ваши задачи",
                          "твои задачи", "ваша задача", "будет входить",
                          "входит в", "за что ты отвечаешь",
                          "за что отвечаешь", "твоя зона ответственности",
                          "зона ответственности", "функционал", "ваш функционал",
                          "responsibilities", "duties", "what you'll do",
                          "what you will do", "your tasks",
                          "что ты будешь делать", "твои обязанности"]),
    ("conditions", ["условия", "наши условия", "что мы предлагаем",
                    "мы предлагаем", "предлагаем вам", "предлагаем",
                    "что предлагаем", "будем рады предложить",
                    "рады предложить", "у нас вы получите", "вы получите",
                    "получите возможность", "что вы получите",
                    "что вас ждёт", "что вас ждет", "что мы можем предложить",
                    "можем предложить", "бонусы", "преимущества", "плюшки",
                    "перки", "conditions", "we offer", "what we offer",
                    "benefits", "perks", "compensation", "offer",
                    "что ты получишь", "что получит стажёр",
                    "условия стажировки"]),
]

CLOSING_PATTERNS = [r"^спасибо\s+за\s+(интерес|внимание)",
                    r"^благодарим\s+за\s+(интерес|внимание)",
                    r"^жд(е|ё)м\s+(вас|вашего\s+отклика)",
                    r"^жд(е|ё)м\s+отклика",
                    r"^будем\s+рады\s+знакомству",
                    r"^с\s+уважением"]
NOTE_PREFIXES = ["просим обратить внимание", "просим учесть",
                 "обратите внимание", "важно отметить", "стоит отметить"]
NARRATIVE_MARKERS = ["о компании", "о нас", "мы —", "мы -", "наша компания",
                     "альфа-банк", "альфа банк", "alfa", "финансовая",
                     "более 30 лет", "с 1990", "крупнейший"]

TECHNOLOGIES = {
    "Python": [r"\bpython\b"], "JavaScript": [r"\bjavascript\b", r"\bjs\b"],
    "TypeScript": [r"\btypescript\b", r"\bts\b"], "Java": [r"\bjava\b"],
    "Kotlin": [r"\bkotlin\b"], "Go": [r"\bgo\b", r"\bgolang\b"],
    "C++": [r"\bc\+\+"], "C#": [r"\bc#"], "PHP": [r"\bphp\b"],
    "Ruby": [r"\bruby\b"], "Rust": [r"\brust\b"], "Swift": [r"\bswift\b"],
    "Scala": [r"\bscala\b"], "R": [r"\br\b(?=\s|,|;|$)"], "SQL": [r"\bsql\b"],
    "1C": [r"\b1с\b", r"\b1c\b"], "React": [r"\breact\b"],
    "Angular": [r"\bangular\b"], "Vue": [r"\bvue(\.js)?\b"],
    "Next.js": [r"\bnext\.?js\b"], "HTML": [r"\bhtml\b"], "CSS": [r"\bcss\b"],
    "SASS": [r"\bsass\b", r"\bscss\b"], "Django": [r"\bdjango\b"],
    "FastAPI": [r"\bfastapi\b"], "Flask": [r"\bflask\b"],
    "Spring": [r"\bspring(\s+boot)?\b"], "Laravel": [r"\blaravel\b"],
    "Symfony": [r"\bsymfony\b"], "ASP.NET": [r"\basp\.net\b"],
    ".NET": [r"\b\.net\b"], "PostgreSQL": [r"\bpostgres(ql)?\b"],
    "MySQL": [r"\bmysql\b"], "MongoDB": [r"\bmongo(db)?\b"],
    "Redis": [r"\bredis\b"], "Elasticsearch": [r"\belasticsearch\b"],
    "ClickHouse": [r"\bclickhouse\b"], "Oracle": [r"\boracle\b"],
    "MS SQL": [r"\bmssql\b", r"\bms sql\b", r"\bsql server\b"],
    "Kafka": [r"\bkafka\b"], "RabbitMQ": [r"\brabbitmq\b"],
    "Docker": [r"\bdocker\b"], "Kubernetes": [r"\bkubernetes\b", r"\bk8s\b"],
    "Terraform": [r"\bterraform\b"], "Ansible": [r"\bansible\b"],
    "GitLab CI": [r"\bgitlab\s*ci\b"], "GitHub Actions": [r"\bgithub\s*actions\b"],
    "Jenkins": [r"\bjenkins\b"], "Prometheus": [r"\bprometheus\b"],
    "Grafana": [r"\bgrafana\b"], "Sentry": [r"\bsentry\b"],
    "AWS": [r"\baws\b"], "GCP": [r"\bgcp\b"], "Azure": [r"\bazure\b"],
    "Yandex Cloud": [r"\byandex\s+cloud\b", r"\bяндекс\s+облако\b"],
    "REST": [r"\brest(ful)?\b"], "GraphQL": [r"\bgraphql\b"],
    "gRPC": [r"\bgrpc\b"], "OpenAPI": [r"\bopenapi\b", r"\bswagger\b"],
    "OAuth": [r"\boauth\b"], "JWT": [r"\bjwt\b"], "Pytest": [r"\bpytest\b"],
    "Jest": [r"\bjest\b"], "JUnit": [r"\bjunit\b"],
    "Selenium": [r"\bselenium\b"], "Playwright": [r"\bplaywright\b"],
    "TensorFlow": [r"\btensorflow\b"], "PyTorch": [r"\bpytorch\b"],
    "pandas": [r"\bpandas\b"], "numpy": [r"\bnumpy\b"], "LLM": [r"\bllm\b"],
    "RAG": [r"\brag\b"], "Git": [r"\bgit\b"], "Jira": [r"\bjira\b"],
    "Confluence": [r"\bconfluence\b"], "Figma": [r"\bfigma\b"],
    "Linux": [r"\blinux\b"], "Bash": [r"\bbash\b"], "Excel": [r"\bexcel\b"],
    "PowerPoint": [r"\bpowerpoint\b"],
    "scikit-learn": [r"\bscikit-learn\b", r"\bsklearn\b"],
    "XGBoost": [r"\bxgboost\b"], "LightGBM": [r"\blightgbm\b"],
    "SciPy": [r"\bscipy\b"],
}

CURRENCY_MAP = {"₽": "RUB", "руб": "RUB", "rub": "RUB",
                "$": "USD", "usd": "USD", "€": "EUR", "eur": "EUR"}

EXPERIENCE_RE = re.compile(
    r"(нет\s+опыта|без\s+опыта|от\s+(\d+)\s*(?:года?|лет)|"
    r"(\d+)\s*[-–—]\s*(\d+)\s*(?:года?|лет)|более\s+(\d+)\s*(?:года?|лет))",
    re.IGNORECASE,
)


# ===============================================================
# ХЕЛПЕРЫ ДЛЯ БЕЗОПАСНОГО РАЗБОРА API-ПОЛЕЙ
# ===============================================================

def _first_name(obj):
    if obj is None: return ""
    if isinstance(obj, str): return obj
    if isinstance(obj, dict): return obj.get("name") or ""
    if isinstance(obj, list) and obj: return _first_name(obj[0])
    return ""


def _all_names(obj):
    if obj is None: return []
    if isinstance(obj, str): return [obj]
    if isinstance(obj, dict):
        n = obj.get("name")
        return [n] if n else []
    if isinstance(obj, list):
        return [n for x in obj for n in _all_names(x)]
    return []


def _as_list(obj):
    if obj is None: return []
    if isinstance(obj, list): return obj
    return [obj]


def _parse_salary_obj(salary_obj):
    if isinstance(salary_obj, dict):
        return {"from": salary_obj.get("from"), "to": salary_obj.get("to"),
                "currency": salary_obj.get("currency"), "raw_str": ""}
    if isinstance(salary_obj, list):
        return _parse_salary_obj(salary_obj[0]) if salary_obj else \
               {"from": None, "to": None, "currency": None, "raw_str": ""}
    if isinstance(salary_obj, str):
        return {"from": None, "to": None, "currency": None,
                "raw_str": salary_obj}
    return {"from": None, "to": None, "currency": None, "raw_str": ""}


# ===============================================================
# ИЗВЛЕЧЕНИЕ И ПАРСИНГ
# ===============================================================

def extract_salary(raw):
    result = {"raw": raw, "min": None, "max": None, "currency": None,
              "gross": None, "period": None}
    if not raw: return result
    text = raw.lower()
    for symbol, code in CURRENCY_MAP.items():
        if symbol in text:
            result["currency"] = code
            break
    if "до вычета" in text: result["gross"] = True
    elif "на руки" in text: result["gross"] = False
    if "месяц" in text or "мес" in text: result["period"] = "month"
    numbers = [int(re.sub(r"\D", "", n))
               for n in re.findall(r"\d[\d\s]*\d|\d", raw)
               if re.sub(r"\D", "", n)]
    if len(numbers) >= 2:
        result["min"], result["max"] = numbers[0], numbers[1]
    elif len(numbers) == 1:
        if "от" in text: result["min"] = numbers[0]
        elif "до" in text: result["max"] = numbers[0]
        else: result["min"] = result["max"] = numbers[0]
    return result


def extract_experience(raw):
    result = {"raw": raw, "min_years": None, "max_years": None, "level": None}
    if not raw: return result
    text = str(raw).lower()
    m = EXPERIENCE_RE.search(text)
    if not m: return result
    if "нет опыта" in text or "без опыта" in text:
        result["min_years"] = 0
        result["max_years"] = 0
        result["level"] = "intern"
        return result
    if m.group(2): result["min_years"] = int(m.group(2))
    if m.group(3) and m.group(4):
        result["min_years"] = int(m.group(3))
        result["max_years"] = int(m.group(4))
    if m.group(5): result["min_years"] = int(m.group(5))
    return result


def detect_level(title, description, experience):
    if experience.get("level") == "intern": return "intern"
    text = ((title or "") + " " + (description or "")[:500]).lower()
    for level, patterns in [
        ("lead",   [r"\blead\b", r"\bведущий\b", r"\bтимлид\b"]),
        ("senior", [r"\bsenior\b", r"\bсеньор\b", r"\bстарший\b"]),
        ("middle", [r"\bmiddle\b", r"\bмидл\b"]),
        ("junior", [r"\bjunior\b", r"\bджун\b", r"\bначинающий\b"]),
        ("intern", [r"\bintern\b", r"\bстажёр\b", r"\bстажер\b",
                    r"\bбез\s+опыта\b"]),
    ]:
        if any(re.search(p, text) for p in patterns): return level
    if experience.get("min_years") is not None:
        y = experience["min_years"]
        if y <= 0: return "intern"
        if y <= 1: return "junior"
        if y <= 3: return "middle"
        return "senior"
    return "intern"


def detect_work_format(*texts):
    text = " ".join(t for t in texts if t).lower()
    if re.search(r"\bудал[её]нн|remote\b", text): return "remote"
    if re.search(r"\bгибрид|hybrid\b", text): return "hybrid"
    if re.search(r"\bофис|office\b", text): return "office"
    return None


def extract_technologies(text):
    if not text: return []
    found = []
    for canonical, patterns in TECHNOLOGIES.items():
        if any(re.search(p, text, re.IGNORECASE) for p in patterns):
            found.append(canonical)
    return sorted(set(found))


def classify_header(text):
    h = text.lower().strip().rstrip(":").rstrip("?").strip()
    for category, keywords in SECTION_KEYWORDS:
        if any(kw in h for kw in keywords): return category
    return "other"


def detect_header(line):
    text = line.strip()
    if not text or BULLET_RE.match(text): return None
    if ":" in text:
        head, _, tail = text.partition(":")
        if tail.strip() and len(head.split()) <= 3 and len(tail) > 3:
            return None
    if len(text.split()) > 10: return None
    cat = classify_header(text)
    if cat != "other": return cat
    if text.endswith(":") and len(text.split()) <= 6: return "other_header"
    return None


def is_closing(line):
    return any(re.match(p, line.lower().strip()) for p in CLOSING_PATTERNS)

def is_note(line):
    return any(line.lower().strip().startswith(p) for p in NOTE_PREFIXES)

def is_narrative(line):
    text = line.strip()
    if BULLET_RE.match(text) or len(text) < 180: return False
    return any(m in text.lower()[:100] for m in NARRATIVE_MARKERS)

def strip_bullet(text):
    return BULLET_RE.sub("", text).strip()


def parse_description(text):
    result = {
        "requirements": [], "requirements_plus": [], "responsibilities": [],
        "conditions": [], "stack": [], "about_company_parts": [],
        "other_sections": [], "notes": [], "general_info": [],
    }
    current, current_other, current_other_items = None, None, None

    def flush_other():
        nonlocal current_other, current_other_items
        if current == "other" and current_other is not None:
            result["other_sections"].append(
                {"header": current_other, "items": current_other_items or []}
            )
        current_other, current_other_items = None, None

    for raw in text.split("\n"):
        line = raw.strip()
        if not line or is_closing(line):
            continue
        if is_narrative(line):
            result["about_company_parts"].append(strip_bullet(line))
            continue
        cat = detect_header(line)
        if cat is not None:
            flush_other()
            if cat == "other_header":
                current, current_other, current_other_items = \
                    "other", line.rstrip(":").strip(), []
            else:
                current = cat
            continue
        item = strip_bullet(line)
        if not item or len(item) < 4:
            continue
        if is_note(line):
            result["notes"].append(item)
            continue
        if current in ("requirements", "requirements_plus", "responsibilities",
                       "conditions", "stack"):
            result[current].append(item)
        elif current == "about_company":
            result["about_company_parts"].append(item)
        elif current == "other":
            current_other_items.append(item)
        else:
            result["general_info"].append(item)
    flush_other()
    result["about_company"] = "\n\n".join(result.pop("about_company_parts"))
    return result


def _dedupe_clean(items):
    seen, out = set(), []
    for x in items:
        x = x.strip()
        if len(x) < 4: continue
        key = x.lower().rstrip(".,;:")
        if key not in seen:
            seen.add(key)
            out.append(x)
    return out


def _strip_cross_section_dups(result):
    seen = set()
    for cat in ["requirements", "requirements_plus", "responsibilities",
                "conditions", "stack"]:
        cleaned = []
        for item in result.get(cat, []):
            key = item.lower().rstrip(".,;:").strip()
            if key not in seen:
                seen.add(key)
                cleaned.append(item)
        result[cat] = cleaned


def finalize_job(job):
    warnings, statuses = [], {}
    for cat in ("requirements", "requirements_plus", "responsibilities",
                "conditions", "stack"):
        job[cat] = _dedupe_clean(job.get(cat, []))
    job["other_sections"] = [s for s in job.get("other_sections", [])
                             if s.get("items") and _dedupe_clean(s["items"])]
    for s in job["other_sections"]:
        s["items"] = _dedupe_clean(s["items"])
    _strip_cross_section_dups(job)

    for cat in ("requirements", "requirements_plus", "responsibilities",
                "conditions", "stack"):
        if job[cat]:
            statuses[cat] = "ok"
        else:
            statuses[cat] = "missing"
            warnings.append(f"{cat}: раздел не найден")

    if job.get("about_company"): statuses["about_company"] = "ok"
    else:                        statuses["about_company"] = "missing"

    score = 100
    if not job["requirements"]:     score -= 25
    if not job["responsibilities"]: score -= 25
    if not job["conditions"]:       score -= 15
    if len(job.get("description") or "") < 200:
        score -= 20
        warnings.append("очень короткое описание")
    if not job.get("title"):        score -= 10

    job["parse_meta"] = {"quality": max(0, score), "statuses": statuses,
                         "warnings": warnings}
    return job


# ===============================================================
# API
# ===============================================================

def fetch_vacancy_detail(uuid):
    url = f"{ALFA_API_DETAIL}/{uuid}"
    resp = _request(url, timeout=15, tag=f"detail[{uuid[:8]}]")
    if resp is not None and resp.status_code == 200:
        try:
            return resp.json()
        except Exception:
            return None
    return None


def fetch_fresh_list(limit=100):
    """
    Скачивает ВЕСЬ список стажировок (постранично).
    Возвращает dict: {job_id: {item, archived, active}}.
    """
    result = {}
    offset = 0
    while True:
        url = f"{ALFA_API_LIST}?limit={limit}&offset={offset}&type.eq=INTERNSHIP"
        resp = _request(url, tag=f"list[{offset}]")
        if resp is None or resp.status_code != 200:
            log(f"  ! Не удалось получить список (offset={offset}), "
                f"проверка отменена.")
            return None

        try:
            data = resp.json()
        except Exception as e:
            log(f"  ! Некорректный JSON: {e}")
            return None

        batch = data.get("data", [])
        if not batch:
            break

        for item in batch:
            jid = str(item.get("uuid") or item.get("id") or "").lower()
            if not jid: continue
            archived = bool(item.get("archived") or item.get("isArchived"))
            active = bool(item.get("active", item.get("isActive", True))) \
                     and not archived
            result[jid] = {"item": item, "archived": archived,
                           "active": active}

        if len(batch) < limit:
            break
        offset += limit
        time.sleep(PAGE_SLEEP)
    return result


def process_vacancy(list_item, detail_item):
    jid = list_item.get("uuid") or list_item.get("id")
    if not jid: return None
    jid = str(jid).lower()

    title = list_item.get("name") or list_item.get("title")

    req_text  = detail_item.get("requirements", "") or ""
    resp_text = detail_item.get("responsibilities", "") or ""
    cond_text = detail_item.get("conditions", "") or ""
    desc_text = detail_item.get("description", "") or ""

    full_text_parts = []
    if desc_text: full_text_parts.append("Описание:\n" + desc_text)
    if req_text:  full_text_parts.append("Требования:\n" + req_text)
    if resp_text: full_text_parts.append("Обязанности:\n" + resp_text)
    if cond_text: full_text_parts.append("Условия:\n" + cond_text)
    full_text = "\n\n".join(full_text_parts)

    empty_sections = {"requirements": [], "requirements_plus": [],
                      "responsibilities": [], "conditions": [], "stack": [],
                      "about_company": "", "other_sections": [], "notes": [],
                      "general_info": []}
    sections = parse_description(full_text) if full_text else empty_sections

    # --- city (dict / list / str) ---
    cities = _all_names(list_item.get("city"))
    city_raw = ", ".join(cities)

    # --- directions ---
    directions = _all_names(list_item.get("direction"))
    direction_obj = list_item.get("direction")
    direction_id = direction_obj.get("id") \
                   if isinstance(direction_obj, dict) else None

    # --- workFormat ---
    work_format_raw = _first_name(list_item.get("workFormat"))
    work_format = detect_work_format(work_format_raw, full_text)

    # --- experience ---
    experience_raw = _first_name(list_item.get("workExperience"))
    experience = extract_experience(experience_raw)
    experience["level"] = detect_level(title, full_text, experience) or "intern"

    # --- salary ---
    salary_obj = _parse_salary_obj(list_item.get("salary"))
    if salary_obj["raw_str"]:
        salary_raw = salary_obj["raw_str"]
    else:
        parts = []
        if salary_obj["from"]:     parts.append(f"от {salary_obj['from']}")
        if salary_obj["to"]:       parts.append(f"до {salary_obj['to']}")
        if salary_obj["currency"]: parts.append(str(salary_obj["currency"]))
        salary_raw = " ".join(parts)
    salary = extract_salary(salary_raw)

    # --- status ---
    archived = bool(detail_item.get("archived")
                    or detail_item.get("isArchived")
                    or list_item.get("archived")
                    or list_item.get("isArchived"))
    active = (not archived) and bool(
        detail_item.get("active", detail_item.get("isActive",
        list_item.get("active",   list_item.get("isActive", True))))
    )

    # --- dates ---
    publish_date = (list_item.get("publishedAt")
                    or list_item.get("createdAt")
                    or list_item.get("updatedAt")
                    or detail_item.get("publishedAt"))

    # --- slug / skills / roles / industries ---
    slug = (list_item.get("slug") or detail_item.get("slug")
            or list_item.get("code") or detail_item.get("code"))

    key_skills_raw = (list_item.get("keySkills")
                      or detail_item.get("keySkills")
                      or detail_item.get("skills") or [])
    key_skills = [str(x) for x in _as_list(key_skills_raw) if x]

    professional_roles_raw = (list_item.get("professionalRoles")
                              or detail_item.get("professionalRoles")
                              or detail_item.get("roles") or [])
    professional_roles = [str(x) for x in _as_list(professional_roles_raw) if x]

    industries = _all_names(list_item.get("industries")) or directions

    url = f"https://alfabank.ru/alfafuture/ichoosealfa/vacancies/?rp-vacancy={jid}"
    technologies = extract_technologies(" ".join([title or "", full_text]))

    return {
        "id": jid,
        "external_id": list_item.get("externalId"),
        "url": url,
        "slug": slug,
        "title": title,
        "company": {"name": "Альфа-Банк", "url": "https://alfabank.ru",
                    "logo": None},
        "employer_id": "alfa",
        "salary": salary,
        "location": {
            "raw": city_raw,
            "city": city_raw.split(",")[0].strip() if city_raw else None,
            "metro": _as_list(list_item.get("metro")),
        },
        "experience": experience,
        "employment": list_item.get("type"),
        "schedule": detail_item.get("schedule"),
        "working_hours": detail_item.get("workingHours"),
        "work_format": work_format,
        "publish_date": publish_date,
        "archived": archived,
        "is_active": active,
        "test_task": detail_item.get("testTask"),
        "professional_roles": professional_roles,
        "industries": industries,
        "directions": directions,
        "direction_id": direction_id,
        "key_skills": key_skills,
        "technologies": technologies,
        "requirements": sections["requirements"],
        "requirements_plus": sections["requirements_plus"],
        "responsibilities": sections["responsibilities"],
        "conditions": sections["conditions"],
        "stack": sections["stack"],
        "about_company": sections["about_company"],
        "general_info": sections["general_info"],
        "notes": sections["notes"],
        "other_sections": sections["other_sections"],
        "description": full_text[:4000],
        "raw_api_keys": {
            "list":   sorted(list(list_item.keys())),
            "detail": sorted(list(detail_item.keys())),
        },
    }


# ===============================================================
# ПРОВЕРКА АКТУАЛЬНОСТИ
# ===============================================================

def check_actuality(args, jobs):
    """
    Сверяет сохранённые вакансии с текущим списком API.
    Проставляет: deleted / archived / is_active / deleted_at / last_seen.
    """
    log("Проверка актуальности: загрузка свежего списка...")
    fresh = fetch_fresh_list()
    if fresh is None:
        log("  ! Проверка отменена (не удалось получить список).")
        return jobs

    log(f"  Получено {len(fresh)} актуальных записей из API.")

    today = now_iso()
    updated_count = 0
    stats = {"deleted": 0, "archived": 0, "active": 0, "restored": 0}

    for job in jobs:
        jid = str(job.get("id", "")).lower()
        if not jid: continue

        if jid not in fresh:
            if not job.get("deleted"):
                job["deleted"]    = True
                job["deleted_at"] = today
                job["is_active"]  = False
                updated_count    += 1
                stats["deleted"] += 1
                vlog(f"  [удалена]  {job.get('title')} ({jid})")
        elif fresh[jid]["archived"]:
            if not job.get("archived"):
                job["archived"]     = True
                job["is_active"]    = False
                updated_count      += 1
                stats["archived"]  += 1
                vlog(f"  [в архиве] {job.get('title')} ({jid})")
        else:
            was_deleted = bool(job.get("deleted"))
            job["is_active"] = True
            job["deleted"]   = False
            job["archived"]  = False
            job["last_seen"] = today
            job.pop("deleted_at", None)
            if was_deleted:
                stats["restored"] += 1
                vlog(f"  [восстановлена] {job.get('title')} ({jid})")
            stats["active"] += 1

    log(f"  Проверка завершена. Обновлено: {updated_count}. "
        f"Активных: {stats['active']}, в архиве: {stats['archived']}, "
        f"удалено: {stats['deleted']}, восстановлено: {stats['restored']}.")
    return jobs


# ===============================================================
# ДОБАВЛЕНИЕ НОВЫХ
# ===============================================================

def add_new_vacancies(args, existing_jobs, output_path, changes_path, scopes,
                      skip_backup=False):
    """
    Добавляет в файл только те вакансии, которых в нём ещё нет.
    Возвращает (new_jobs, interrupted).
    """
    existing_ids = {str(j.get("id", "")).lower()
                    for j in existing_jobs if j.get("id")}

    saved_skip = args.skip_existing
    args.skip_existing = True
    try:
        new_jobs, interrupted = scrape_batch(
            args, existing_ids,
            all_jobs=existing_jobs,
            output_path=output_path,
            changes_path=changes_path,
            scopes=scopes,
            skip_backup=skip_backup,
        )
    finally:
        args.skip_existing = saved_skip
    return new_jobs, interrupted


# ===============================================================
# ПОЛНАЯ СИНХРОНИЗАЦИЯ
# ===============================================================

def sync_vacancies(args, output_path, changes_path, scopes):
    """
    Полная синхронизация:
      1) проверяет актуальность всех сохранённых вакансий;
      2) добавляет новые, которых ещё нет в файле.
    Возвращает (jobs_after, interrupted).
    """
    log("=" * 60)
    log("СИНХРОНИЗАЦИЯ: проверка актуальности + добавление новых")
    log("=" * 60)

    jobs = [] if args.no_merge else load_previous(output_path)

    backup_made = False
    if jobs:
        jobs = check_actuality(args, jobs)
        if not args.no_backup and output_path.exists():
            make_backup(output_path, args.backups_dir, args.keep_backups)
            backup_made = True
        save_state(output_path, jobs)

    _, interrupted = add_new_vacancies(args, jobs, output_path,
                                        changes_path, scopes,
                                        skip_backup=backup_made)
    return jobs, interrupted


# ===============================================================
# ФАЙЛЫ И МЕРЖ
# ===============================================================

def load_previous(path):
    if not path.exists():
        log(f"Файл {path} не найден — начинаю с пустого списка.")
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data, list):
            path.rename(path.with_suffix(path.suffix + ".bak"))
            return []
        log(f"Загружено {len(data)} вакансий из {path}")
        return data
    except Exception as e:
        log(f"Не удалось прочитать {path}: {e}")
        return []


def save_state(output_path, jobs, changes_path=None, change_log=None):
    tmp = output_path.with_suffix(output_path.suffix + ".tmp")
    tmp.write_text(json.dumps(jobs, ensure_ascii=False, indent=2),
                   encoding="utf-8")
    tmp.replace(output_path)
    if changes_path and change_log:
        with changes_path.open("a", encoding="utf-8") as f:
            f.write(json.dumps(change_log, ensure_ascii=False) + "\n")


def make_backup(output_path, backups_dirname, keep):
    if not output_path.exists(): return None
    d = output_path.parent / backups_dirname
    d.mkdir(exist_ok=True)
    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    dest = d / f"{output_path.stem}_{ts}.json"
    try:
        dest.write_bytes(output_path.read_bytes())
        log(f"Бэкап сохранён: {dest.name}")
    except Exception as e:
        log(f"! Не удалось создать бэкап: {e}")
        return None
    all_backups = sorted(d.glob(f"{output_path.stem}_*.json"),
                         key=lambda p: p.stat().st_mtime, reverse=True)
    for old in all_backups[keep:]:
        try: old.unlink()
        except Exception: pass
    return dest


def job_signature(job):
    relevant = {
        "title": job.get("title"),
        "description": (job.get("description") or "")[:1000],
        "requirements": job.get("requirements", []),
        "responsibilities": job.get("responsibilities", []),
        "conditions": job.get("conditions", []),
        "stack": job.get("stack", []),
        "directions": job.get("directions", []),
    }
    return hashlib.sha256(
        json.dumps(relevant, sort_keys=True, ensure_ascii=False)
        .encode("utf-8")
    ).hexdigest()


def diff_job(old, new):
    changes = []
    for field in ["title", "work_format", "archived"]:
        if old.get(field) != new.get(field):
            changes.append({"field": field, "old": old.get(field),
                            "new": new.get(field)})
    for field in ["requirements", "responsibilities", "conditions",
                  "stack", "directions"]:
        ol, nl = set(old.get(field, [])), set(new.get(field, []))
        if ol != nl:
            changes.append({"field": field,
                            "added": sorted(nl - ol),
                            "removed": sorted(ol - nl)})
    return changes


def merge_with_history(old_jobs, new_jobs, current_scopes, max_missing,
                       check_changes=True, mark_missing=True):
    today = now_iso()
    old_by_id = {j["id"]: j for j in old_jobs if j.get("id")}
    new_by_id = {j["id"]: j for j in new_jobs if j.get("id")}
    added, updated, unchanged_ids, seen_ids_in_new = [], [], [], set()
    skipped_existing_count = 0

    for jid, nj in new_by_id.items():
        seen_ids_in_new.add(jid)
        if nj.get("_skipped"):
            skipped_existing_count += 1
            if jid in old_by_id:
                old_by_id[jid]["last_seen"]    = today
                old_by_id[jid]["runs_missing"] = 0
                old_by_id[jid]["is_active"]    = True
            continue
        nj["last_seen"]    = today
        nj["runs_seen"]    = old_by_id.get(jid, {}).get("runs_seen", 0) + 1
        nj["runs_missing"] = 0
        nj["is_active"]    = True
        nj["first_seen"]   = old_by_id.get(jid, {}).get("first_seen", today)
        if jid not in old_by_id:
            added.append({"id": jid, "title": nj.get("title"),
                          "url": nj.get("url")})
        else:
            oj = old_by_id[jid]
            if check_changes and job_signature(oj) != job_signature(nj):
                updated.append({"id": jid, "title": nj.get("title"),
                                "url": nj.get("url"),
                                "changes": diff_job(oj, nj)})
            else:
                unchanged_ids.append(jid)

    removed, kept_untouched = [], 0
    for jid, oj in old_by_id.items():
        if jid in seen_ids_in_new: continue
        if oj.get("search_scope") in current_scopes:
            if mark_missing:
                oj["is_active"]    = False
                oj["runs_missing"] = oj.get("runs_missing", 0) + 1
                removed.append({"id": jid, "title": oj.get("title"),
                                "url": oj.get("url"),
                                "runs_missing": oj["runs_missing"]})
            else:
                kept_untouched += 1
        else:
            kept_untouched += 1

    merged_by_id = dict(old_by_id)
    for jid, nj in new_by_id.items():
        if not nj.get("_skipped"):
            merged_by_id[jid] = nj

    to_delete = {jid for jid, j in merged_by_id.items()
                 if j.get("runs_missing", 0) >= max_missing
                 and not j.get("is_active")}
    for jid in to_delete:
        del merged_by_id[jid]

    return list(merged_by_id.values()), {
        "summary": {
            "timestamp": today, "total_before": len(old_jobs),
            "total_after": len(merged_by_id),
            "parsed_this_run": len([j for j in new_jobs
                                    if not j.get("_skipped")]),
            "skipped_existing": skipped_existing_count,
            "added": len(added), "updated": len(updated),
            "removed_from_search": len(removed),
            "unchanged": len(unchanged_ids),
            "untouched_other_scopes": kept_untouched,
            "archived_deleted": len(to_delete),
            "current_scopes": sorted(current_scopes),
        },
        "added": added, "updated": updated, "removed": removed,
    }


# ===============================================================
# CLI
# ===============================================================

def parse_args():
    p = argparse.ArgumentParser(
        description="Парсер стажировок Альфа-Будущее (API + sync).")
    p.add_argument("--count", "-c", type=int, default=DEFAULT_COUNT)
    p.add_argument("--output", "-o", default=DEFAULT_OUTPUT)
    p.add_argument("--changes-log", default=DEFAULT_CHANGES_LOG)
    p.add_argument("--max-missing", type=int, default=DEFAULT_MAX_MISSING)
    p.add_argument("--skip-existing", action="store_true", default=True)
    p.add_argument("--no-skip-existing", action="store_false",
                   dest="skip_existing")
    p.add_argument("--no-merge", action="store_true")
    p.add_argument("--verbose", "-v", action="store_true")
    p.add_argument("--continuous", "--loop", action="store_true",
                   dest="continuous")
    p.add_argument("--max-iterations", type=int, default=0)
    p.add_argument("--iteration-delay", type=int,
                   default=DEFAULT_ITERATION_DELAY)
    p.add_argument("--max-empty-iterations", type=int,
                   default=DEFAULT_MAX_EMPTY_ITERATIONS)
    p.add_argument("--save-every", type=int, default=5)
    p.add_argument("--min-quality", type=int, default=0)
    p.add_argument("--backups-dir", default=DEFAULT_BACKUPS_DIR)
    p.add_argument("--keep-backups", type=int, default=DEFAULT_KEEP_BACKUPS)
    p.add_argument("--no-backup", action="store_true")
    p.add_argument("--list-backups", action="store_true")
    p.add_argument("--rollback", type=int, nargs="?", const=0, default=None,
                   metavar="N")
    p.add_argument("--check-actual", action="store_true",
                   help="Только проверить актуальность сохранённых вакансий.")
    p.add_argument("--sync", action="store_true",
                   help="Полная синхронизация: проверка + добавление новых.")
    return p.parse_args()


# ===============================================================
# СБОР (низкоуровневый цикл)
# ===============================================================

def scrape_batch(args, old_ids, all_jobs=None, output_path=None,
                 changes_path=None, scopes=None, skip_backup=False):
    jobs, parsed_count, skipped_existing = [], 0, 0
    rejected_by_filter, failed_to_parse = 0, 0
    interrupted, flushed_count, backup_made = False, 0, skip_backup

    def save_progress(force=False):
        nonlocal flushed_count, backup_made
        if all_jobs is None or output_path is None: return False
        new_slice = jobs[flushed_count:]
        if not new_slice: return False
        merged, change_log = merge_with_history(
            all_jobs, new_slice, scopes or set(), args.max_missing,
            mark_missing=False)
        all_jobs[:] = merged
        if not args.no_backup and output_path.exists() and not backup_made:
            make_backup(output_path, args.backups_dir, args.keep_backups)
            backup_made = True
        save_state(output_path, all_jobs, changes_path, change_log)
        flushed_count = len(jobs)
        return True

    try:
        log(f"\n=== Сбор стажировок через API "
            f"(нужно {args.count} новых) ===")
        offset, limit, total_fetched = 0, 50, 0

        while True:
            if parsed_count >= args.count: break

            url = f"{ALFA_API_LIST}?limit={limit}&offset={offset}&type.eq=INTERNSHIP"
            vlog(f"GET {url}")
            resp = _request(url, tag=f"list[{offset}]")
            if resp is None or resp.status_code != 200:
                log(f"  Ошибка загрузки списка — прекращаем батч")
                break
            try:
                data = resp.json()
            except Exception as e:
                log(f"  Некорректный JSON: {e}")
                break

            batch = data.get("data", [])
            if not batch: break

            total_fetched += len(batch)
            log(f"  Получено {len(batch)} из списка "
                f"(всего: {total_fetched})")

            for item in batch:
                if parsed_count >= args.count: break

                jid = item.get("uuid") or item.get("id")
                if not jid: continue
                jid = str(jid).lower()

                if args.skip_existing and jid in old_ids:
                    skipped_existing += 1
                    jobs.append({"id": jid, "_skipped": True})
                    continue

                detail = fetch_vacancy_detail(jid)
                if not detail:
                    failed_to_parse += 1
                    time.sleep(DETAIL_SLEEP)
                    continue

                job = process_vacancy(item, detail)
                if job is None:
                    failed_to_parse += 1
                    time.sleep(DETAIL_SLEEP)
                    continue

                job["search_scope"] = "alfa"
                job = finalize_job(job)

                if not job.get("requirements") and not job.get("responsibilities"):
                    rejected_by_filter += 1
                    if rejected_by_filter <= 3:
                        log(f"  [DEBUG] отброшено (пустые секции): "
                            f"{job.get('title')!r}")
                    time.sleep(DETAIL_SLEEP)
                    continue

                if args.min_quality > 0 and \
                   job["parse_meta"]["quality"] < args.min_quality:
                    rejected_by_filter += 1
                    if rejected_by_filter <= 3:
                        log(f"  [DEBUG] отброшено по качеству "
                            f"(q={job['parse_meta']['quality']}): "
                            f"{job.get('title')!r}")
                    time.sleep(DETAIL_SLEEP)
                    continue

                jobs.append(job)
                parsed_count += 1
                m = job["parse_meta"]
                log(f"  [{parsed_count}] q={m['quality']} "
                    f"req={len(job['requirements'])} "
                    f"resp={len(job['responsibilities'])} "
                    f"cond={len(job['conditions'])}  "
                    f"{job.get('title') or ''}")

                if args.save_every > 0 and parsed_count % args.save_every == 0:
                    if save_progress():
                        log(f"    (промежуточно: {parsed_count} в батче, "
                            f"{len(all_jobs)} в файле)")

                time.sleep(DETAIL_SLEEP)

            if len(batch) < limit: break
            offset += limit
            time.sleep(PAGE_SLEEP)

    except KeyboardInterrupt:
        log("\n  ! Ctrl+C")
        interrupted = True

    if all_jobs is not None and save_progress(force=interrupted or bool(jobs)):
        if interrupted:
            log(f"  Сохранено после Ctrl+C: {len(all_jobs)} вакансий")

    log(f"  Итог батча: распарсено={parsed_count}, "
        f"скип={skipped_existing}, не распарсились={failed_to_parse}, "
        f"отброшено={rejected_by_filter}"
        + (" [прервано]" if interrupted else ""))
    return jobs, interrupted


# ===============================================================
# НЕПРЕРЫВНЫЙ ЦИКЛ
# ===============================================================

def continuous_loop(args, output_path, changes_path, scopes):
    iteration = 0
    empty_iterations = 0

    while True:
        iteration += 1
        if args.max_iterations > 0 and iteration > args.max_iterations:
            log(f"Достигнут лимит итераций ({args.max_iterations}) — выходим.")
            break

        log("\n" + "=" * 60)
        log(f"ИТЕРАЦИЯ {iteration}  "
            f"(пустых подряд: {empty_iterations}/{args.max_empty_iterations})")
        log("=" * 60)

        before = load_previous(output_path) if not args.no_merge else []
        before_count = len(before)

        _, interrupted = sync_vacancies(args, output_path,
                                        changes_path, scopes)
        if interrupted:
            log("Прервано Ctrl+C — выходим.")
            break

        after_count = len(load_previous(output_path))
        added = after_count - before_count
        log(f"Итерация {iteration}: добавлено {added}, "
            f"всего в файле {after_count}")

        if added == 0:
            empty_iterations += 1
            if empty_iterations >= args.max_empty_iterations:
                log(f"Достигнут лимит пустых итераций "
                    f"({args.max_empty_iterations}) — выходим.")
                break
        else:
            empty_iterations = 0

        if args.max_iterations > 0 and iteration >= args.max_iterations:
            continue

        log(f"Пауза {args.iteration_delay} сек...")
        try:
            time.sleep(args.iteration_delay)
        except KeyboardInterrupt:
            log("\nПрервано — выходим.")
            break


# ===============================================================
# MAIN
# ===============================================================

def main():
    global VERBOSE
    args = parse_args()
    VERBOSE = args.verbose

    output_path  = BASE_DIR / args.output
    changes_path = BASE_DIR / args.changes_log
    scopes       = {"alfa"}

    if args.list_backups:
        d = output_path.parent / args.backups_dir
        backups = sorted(d.glob(f"{output_path.stem}_*.json"),
                         key=lambda p: p.stat().st_mtime, reverse=True)
        log(f"Доступно бэкапов: {len(backups)}")
        for i, p in enumerate(backups):
            log(f"  [{i}] {p.name}")
        return

    if args.rollback is not None:
        d = output_path.parent / args.backups_dir
        backups = sorted(d.glob(f"{output_path.stem}_*.json"),
                         key=lambda p: p.stat().st_mtime, reverse=True)
        if 0 <= args.rollback < len(backups):
            output_path.write_bytes(backups[args.rollback].read_bytes())
            log(f"Откат выполнен к {backups[args.rollback].name}")
        sys.exit(0)

    log(f"Запуск (Альфа-Будущее, API)")
    log(f"  count={args.count}, skip_existing={args.skip_existing}, "
        f"min_quality={args.min_quality}")

    # --- непрерывный цикл ---
    if args.continuous:
        continuous_loop(args, output_path, changes_path, scopes)
        return

    # --- только проверка актуальности ---
    if args.check_actual and not args.sync:
        jobs = load_previous(output_path)
        if not jobs:
            log("Файл пуст — нечего проверять.")
            return
        log(f"Начинаю проверку {len(jobs)} вакансий на актуальность...")
        updated_jobs = check_actuality(args, jobs)
        if not args.no_backup and output_path.exists():
            make_backup(output_path, args.backups_dir, args.keep_backups)
        save_state(output_path, updated_jobs)
        log("Статусы вакансий обновлены и сохранены.")
        deleted  = sum(1 for j in updated_jobs if j.get("deleted"))
        archived = sum(1 for j in updated_jobs
                       if j.get("archived") and not j.get("deleted"))
        active   = sum(1 for j in updated_jobs if j.get("is_active"))
        log(f"ИТОГО: активных: {active}, в архиве: {archived}, "
            f"удалено: {deleted}")
        return

    # --- полная синхронизация ---
    if args.sync:
        jobs, interrupted = sync_vacancies(args, output_path,
                                           changes_path, scopes)
        if interrupted:
            log("Прервано Ctrl+C.")
            return
        _print_summary(jobs)
        return

    # --- по умолчанию: только добавить новые ---
    old_jobs = [] if args.no_merge else load_previous(output_path)
    old_ids = {j["id"] for j in old_jobs if j.get("id")} \
              if args.skip_existing else set()
    _, interrupted = scrape_batch(args, old_ids, all_jobs=old_jobs,
                                  output_path=output_path,
                                  changes_path=changes_path,
                                  scopes=scopes)
    if interrupted:
        log(f"\nПрервано Ctrl+C. Сохранено {len(old_jobs)} вакансий "
            f"в {output_path}")
        return
    _print_summary(old_jobs)


def _print_summary(merged):
    log("\n" + "=" * 60)
    log("СВОДКА")
    log("=" * 60)
    log(f"  Стало в файле: {len(merged)}")

    if merged:
        all_tech = {}
        for job in merged:
            for tech in job.get("technologies", []):
                all_tech[tech] = all_tech.get(tech, 0) + 1
        if all_tech:
            log("\n" + "=" * 60)
            log("ТОП-15 ТЕХНОЛОГИЙ")
            log("=" * 60)
            for tech, count in sorted(all_tech.items(),
                                      key=lambda x: -x[1])[:15]:
                log(f"  {tech}: {count}")


if __name__ == "__main__":
    sys.exit(main())