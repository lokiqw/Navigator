# ttt.py — парсер хакатонов с hackathons.pro через API + HTML fallback
import argparse
import json
import time
import random
import re
import sys
import hashlib
from datetime import datetime, timezone
from pathlib import Path

from playwright.sync_api import sync_playwright

try:
    from bs4 import BeautifulSoup
    HAS_BS4 = True
except ImportError:
    HAS_BS4 = False

BASE_DIR = Path(__file__).parent

HACK_BASE = "https://hackathons.pro/hacks"
HACK_ARCHIVE = "https://hackathons.pro/hacks/archive"
HACK_EVENT_URL = "https://hackathons.pro/hacks/event?eventNumber={n}"
HACK_API_LIST = "https://hackathons.pro/hacks/api/events/list_public"
HACK_EVENT_RE = re.compile(r"eventNumber=(\d+)")

DEFAULT_COUNT = 30
DEFAULT_OUTPUT = "hackathons.json"
DEFAULT_CHANGES_LOG = "hackathons_changes.json"
DEFAULT_BACKUPS_DIR = "hackathons_backups"
DEFAULT_MAX_PAGES = 10
DEFAULT_MAX_MISSING = 3
DEFAULT_KEEP_BACKUPS = 10
DEFAULT_ITERATION_DELAY = 120
DEFAULT_MAX_EMPTY_ITERATIONS = 3
DEFAULT_ACTUAL_BATCH_SIZE = 50

BULLET_RE = re.compile(r"^[\s\u2022\u25cf\u25cb\u00b7\u2013\u2014\-\*\d.)]+")


def log(msg):
    print(msg, flush=True)


# ===============================================================
# СЛОВАРИ (Обновлены для хакатонов и олимпиад)
# ===============================================================

SECTION_KEYWORDS = [
    ("requirements_plus", [
        "дополнительным плюсом", "будет плюсом", "плюсом будет",
        "плюсы", "дополнительные требования", "nice to have",
        "будет здорово", "здорово, если", "обрадуемся",
        "будем рады, если", "рады будем", "приветствуется",
        "преимуществами будут", "преимуществом будет",
        "желательно", "хорошо бы", "будет преимуществом",
    ]),
    ("about_company", [
        "о компании", "о нас", "о работодателе", "о проекте",
        "о продукте", "о команде", "о сервисе", "о платформе",
        "наша компания", "about us", "about company",
        "о мероприятии", "о хакатоне", "о чемпионате", "об олимпиаде",
        "об организаторе",
    ]),
    ("stack", [
        "стек", "наш стек", "основной стек", "наш основной стек",
        "технический стек", "технологический стек",
        "стек технологий", "стек части", "стек backend", "стек frontend",
        "используемые технологии", "используемый стек",
        "мы используем", "используем в работе", "инструменты",
        "технологии", "tech stack",
    ]),
    ("requirements", [
        "требован", "квалификац", "ключевые навыки",
        "что мы ждём", "что мы ждем", "ждём от вас", "ждем от вас",
        "мы ждем от вас", "мы ждём от вас", "наши ожидания",
        "важно для нас", "что для нас важно", "что важно",
        "нам важно", "важно, чтобы",
        "хотим видеть", "что мы хотим видеть", "кого мы ищем",
        "каким мы видим", "справитесь", "вы справитесь",
        "точно справитесь", "знания", "умения", "навыки",
        "опыт работы", "requirements", "qualifications",
        "must have", "you have", "what we expect", "what you bring",
        "вы нам подходите", "подходите, если", "вам необходимо",
        "необходимо", "мы ищем", "требования к кандидату",
        "какие знания нужны", "что нужно знать",
        "кто может принять участие", "кто может участвовать",
        "условия участия", "требования к участникам",
        "участники", "состав команды", "возраст", "для кого",
        "целевая аудитория", "ограничения", "формат участия",
    ]),
    ("responsibilities", [
        "обязанност", "что делать", "что нужно делать",
        "что вы будете делать", "что предстоит делать",
        "чем предстоит", "что предстоит", "вам предстоит",
        "предстоит заниматься", "чем будете заниматься",
        "будете заниматься", "задачи", "ваши задачи", "твои задачи",
        "ваша задача", "будет входить", "входит в",
        "за что ты отвечаешь", "за что отвечаешь",
        "твоя зона ответственности", "зона ответственности",
        "функционал", "ваш функционал",
        "responsibilities", "duties", "what you'll do",
        "what you will do", "your tasks",
        "что ты будешь делать", "твои обязанности",
        "этапы", "программа", "расписание",
        "треки", "номинации", "задачи хакатона", "цель",
        "что нужно сделать", "формат",
    ]),
    ("conditions", [
        "условия", "наши условия", "что мы предлагаем",
        "мы предлагаем", "предлагаем вам", "предлагаем",
        "что предлагаем", "будем рады предложить", "рады предложить",
        "у нас вы получите", "вы получите", "получите возможность",
        "что вы получите", "что вас ждёт", "что вас ждет",
        "что мы можем предложить", "можем предложить",
        "бонусы", "преимущества", "плюшки", "перки",
        "conditions", "we offer", "what we offer",
        "benefits", "perks", "compensation", "offer",
        "что ты получишь", "призовой фонд", "призы",
        "награда", "приз", "грант", "поддержка",
    ]),
]

CLOSING_PATTERNS = [
    r"^спасибо\s+за\s+(интерес|внимание)",
    r"^благодарим\s+за\s+(интерес|внимание)",
    r"^жд(е|ё)м\s+(вас|вашего\s+отклика)",
    r"^жд(е|ё)м\s+отклика",
    r"^будем\s+рады\s+знакомству", r"^с\s+уважением",
]

NOTE_PREFIXES = [
    "просим обратить внимание", "просим учесть", "обратите внимание",
    "важно отметить", "стоит отметить",
]

NARRATIVE_MARKERS = [
    "о компании", "о нас", "мы —", "мы -", "наша компания",
    "альфа-банк", "альфа банк", "alfa", "финансовая",
    "более 30 лет", "крупнейший",
]

TECHNOLOGIES = {
    "Python": [r"\bpython\b"], "JavaScript": [r"\bjavascript\b", r"\bjs\b"],
    "TypeScript": [r"\btypescript\b", r"\bts\b"], "Java": [r"\bjava\b"],
    "Kotlin": [r"\bkotlin\b"], "Go": [r"\bgo\b", r"\bgolang\b"],
    "C++": [r"\bc\+\+"], "C#": [r"\bc#"], "PHP": [r"\bphp\b"],
    "Ruby": [r"\bruby\b"], "Rust": [r"\brust\b"], "Swift": [r"\bswift\b"],
    "Scala": [r"\bscala\b"], "R": [r"\br\b(?=\s|,|;|$)"],
    "SQL": [r"\bsql\b"], "1C": [r"\b1с\b", r"\b1c\b"],
    "React": [r"\breact\b"], "Angular": [r"\bangular\b"],
    "Vue": [r"\bvue(\.js)?\b"], "Next.js": [r"\bnext\.?js\b"],
    "HTML": [r"\bhtml\b"], "CSS": [r"\bcss\b"], "SASS": [r"\bsass\b", r"\bscss\b"],
    "Django": [r"\bdjango\b"], "FastAPI": [r"\bfastapi\b"],
    "Flask": [r"\bflask\b"], "Spring": [r"\bspring(\s+boot)?\b"],
    "Laravel": [r"\blaravel\b"], "Symfony": [r"\bsymfony\b"],
    "ASP.NET": [r"\basp\.net\b"], ".NET": [r"\b\.net\b"],
    "PostgreSQL": [r"\bpostgres(ql)?\b"], "MySQL": [r"\bmysql\b"],
    "MongoDB": [r"\bmongo(db)?\b"], "Redis": [r"\bredis\b"],
    "Elasticsearch": [r"\belasticsearch\b"], "ClickHouse": [r"\bclickhouse\b"],
    "Oracle": [r"\boracle\b"],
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
    "OAuth": [r"\boauth\b"], "JWT": [r"\bjwt\b"],
    "Pytest": [r"\bpytest\b"], "Jest": [r"\bjest\b"],
    "JUnit": [r"\bjunit\b"], "Selenium": [r"\bselenium\b"],
    "Playwright": [r"\bplaywright\b"],
    "TensorFlow": [r"\btensorflow\b"], "PyTorch": [r"\bpytorch\b"],
    "pandas": [r"\bpandas\b"], "numpy": [r"\bnumpy\b"],
    "LLM": [r"\bllm\b"], "RAG": [r"\brag\b"],
    "Git": [r"\bgit\b"], "Jira": [r"\bjira\b"], "Confluence": [r"\bconfluence\b"],
    "Figma": [r"\bfigma\b"], "Linux": [r"\blinux\b"], "Bash": [r"\bbash\b"],
    "Excel": [r"\bexcel\b"], "PowerPoint": [r"\bpowerpoint\b"],
    "CTF": [r"\bctf\b"], "Кибербезопасность": [r"кибербезопасн", r"cybersecurity"],
}

CURRENCY_MAP = {"₽": "RUB", "руб": "RUB", "rub": "RUB", "$": "USD", "usd": "USD",
                "€": "EUR", "eur": "EUR"}

EXPERIENCE_RE = re.compile(
    r"(нет\s+опыта|без\s+опыта|от\s+(\d+)\s*(?:года?|лет)|"
    r"(\d+)\s*[-–—]\s*(\d+)\s*(?:года?|лет)|более\s+(\d+)\s*(?:года?|лет))",
    re.IGNORECASE,
)

VERBOSE = False


def vlog(msg):
    if VERBOSE:
        print(msg, flush=True)


def human_delay(min_s=0.8, max_s=1.8):
    time.sleep(random.uniform(min_s, max_s))


def now_iso():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def hack_id(url):
    m = HACK_EVENT_RE.search(url)
    return m.group(1) if m else None


def canonical_hack_url(event_number):
    return HACK_EVENT_URL.format(n=event_number)


def html_to_text(html):
    if not html:
        return ""
    if HAS_BS4:
        soup = BeautifulSoup(html, "html.parser")
        lines = []
        for block in soup.find_all(["p", "li", "h1", "h2", "h3", "h4", "h5", "h6", "div", "br"]):
            if block.name == "br":
                continue
            txt = block.get_text(" ", strip=True)
            if txt:
                lines.append(txt)
        return "\n".join(lines)
    from html import unescape
    txt = unescape(re.sub(r"<[^>]+>", "\n", html))
    return "\n".join(l.strip() for l in txt.split("\n") if l.strip())


def strip_bullet(text):
    return BULLET_RE.sub("", text).strip()


# ===============================================================
# ИЗВЛЕЧЕНИЕ ЧИСЛОВЫХ ПОЛЕЙ
# ===============================================================

def extract_salary(raw):
    result = {"raw": raw, "min": None, "max": None,
              "currency": None, "gross": None, "period": None}
    if not raw:
        return result
    text = raw.lower()
    for symbol, code in CURRENCY_MAP.items():
        if symbol in text:
            result["currency"] = code
            break
    if "до вычета" in text:
        result["gross"] = True
    elif "на руки" in text:
        result["gross"] = False
    numbers = re.findall(r"\d[\d\s]*\d|\d", raw)
    numbers = [int(re.sub(r"\D", "", n)) for n in numbers if re.sub(r"\D", "", n)]
    if len(numbers) >= 2:
        result["min"], result["max"] = numbers[0], numbers[1]
    elif len(numbers) == 1:
        if "от" in text:
            result["min"] = numbers[0]
        elif "до" in text:
            result["max"] = numbers[0]
        else:
            result["min"] = numbers[0]
            result["max"] = numbers[0]
    return result


def extract_experience(raw):
    result = {"raw": raw, "min_years": None, "max_years": None, "level": None}
    if not raw:
        return result
    text = str(raw).lower()
    m = EXPERIENCE_RE.search(text)
    if not m:
        return result
    if "нет опыта" in text or "без опыта" in text:
        result["min_years"] = 0
        result["max_years"] = 0
        result["level"] = "intern"
        return result
    if m.group(2):
        result["min_years"] = int(m.group(2))
    if m.group(3) and m.group(4):
        result["min_years"] = int(m.group(3))
        result["max_years"] = int(m.group(4))
    if m.group(5):
        result["min_years"] = int(m.group(5))
    return result


def detect_level(title, description, experience):
    if experience.get("level") == "intern":
        return "intern"
    text = ((title or "") + " " + (description or "")[:500]).lower()
    for level, patterns in [
        ("lead", [r"\blead\b", r"\bведущий\b", r"\bteam\s*lead\b", r"\bтимлид\b"]),
        ("senior", [r"\bsenior\b", r"\bсеньор\b", r"\bстарший\b"]),
        ("middle", [r"\bmiddle\b", r"\bмидл\b"]),
        ("junior", [r"\bjunior\b", r"\bджун\b", r"\bначинающий\b"]),
        ("intern", [r"\bintern\b", r"\bстажёр\b", r"\bстажер\b", r"\bбез\s+опыта\b"]),
    ]:
        if any(re.search(p, text) for p in patterns):
            return level
    if experience.get("min_years") is not None:
        y = experience["min_years"]
        if y <= 0: return "intern"
        if y <= 1: return "junior"
        if y <= 3: return "middle"
        return "senior"
    return None


def detect_work_format(*texts):
    text = " ".join(t for t in texts if t).lower()
    if re.search(r"\bудал[её]нн", text) or re.search(r"\bremote\b", text) or "онлайн" in text:
        return "remote"
    if re.search(r"\bгибрид", text) or re.search(r"\bhybrid\b", text):
        return "hybrid"
    if re.search(r"\bофис", text) or re.search(r"\boffice\b", text) or "офлайн" in text or "очно" in text:
        return "office"
    return None


def extract_technologies(text):
    if not text:
        return []
    found = []
    for canonical, patterns in TECHNOLOGIES.items():
        for pattern in patterns:
            if re.search(pattern, text, re.IGNORECASE):
                found.append(canonical)
                break
    return sorted(set(found))


# ===============================================================
# ПАРСИНГ ОПИСАНИЯ
# ===============================================================

def classify_header(text):
    h = text.lower().strip().rstrip(":").rstrip("?").strip()
    h = re.sub(r"^\*+|\*+$", "", h).strip()
    for category, keywords in SECTION_KEYWORDS:
        for kw in keywords:
            if kw in h:
                return category
    return "other"


def detect_header(line):
    text = line.strip()
    if not text or BULLET_RE.match(text):
        return None
    if ":" in text:
        head, _, tail = text.partition(":")
        tail = tail.strip()
        if tail and len(head.split()) <= 3 and len(tail) > 3:
            return None
    if len(text.split()) > 10:
        return None
    cat = classify_header(text)
    if cat != "other":
        return cat
    if text.endswith(":") and len(text.split()) <= 6:
        return "other_header"
    return None


def is_closing(line):
    l = line.lower().strip()
    return any(re.match(p, l) for p in CLOSING_PATTERNS)


def is_note(line):
    l = line.lower().strip()
    return any(l.startswith(p) for p in NOTE_PREFIXES)


def is_narrative(line):
    text = line.strip()
    if BULLET_RE.match(text) or len(text) < 180:
        return False
    low = text.lower()[:100]
    return any(m in low for m in NARRATIVE_MARKERS)


def parse_description(text):
    result = {
        "requirements": [], "requirements_plus": [], "responsibilities": [],
        "conditions": [], "stack": [], "about_company_parts": [],
        "other_sections": [], "notes": [], "general_info": [],
    }
    current = None
    current_other = None
    current_other_items = None

    def flush_other():
        nonlocal current_other, current_other_items
        if current == "other" and current_other is not None:
            result["other_sections"].append({
                "header": current_other, "items": current_other_items or []})
        current_other = None
        current_other_items = None

    for raw in text.split("\n"):
        line = raw.strip()
        if not line:
            continue
        if line.startswith("**") and line.endswith("**"):
            line = line.strip("*").strip()
        if is_closing(line):
            continue
        if is_narrative(line):
            result["about_company_parts"].append(strip_bullet(line))
            continue
        cat = detect_header(line)
        if cat is not None:
            flush_other()
            if cat == "other_header":
                current = "other"
                current_other = line.rstrip(":").strip()
                current_other_items = []
            else:
                current = cat
            continue
        item = strip_bullet(line)
        if not item or len(item) < 4:
            continue
        if is_note(line):
            result["notes"].append(item)
            continue
        if current in ("requirements", "requirements_plus",
                       "responsibilities", "conditions", "stack"):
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
        if len(x) < 4:
            continue
        key = x.lower().rstrip(".,;:")
        if key in seen:
            continue
        seen.add(key)
        out.append(x)
    return out


def _strip_cross_section_dups(result):
    priority = ["requirements", "requirements_plus",
                "responsibilities", "conditions", "stack"]
    seen = set()
    for cat in priority:
        cleaned = []
        for item in result[cat]:
            key = item.lower().rstrip(".,;:").strip()
            if key in seen:
                continue
            seen.add(key)
            cleaned.append(item)
        result[cat] = cleaned


def finalize_job(job):
    warnings, statuses = [], {}
    for cat in ("requirements", "requirements_plus",
                "responsibilities", "conditions", "stack"):
        job[cat] = _dedupe_clean(job.get(cat, []))
    job["other_sections"] = [
        s for s in job.get("other_sections", [])
        if s.get("items") and _dedupe_clean(s["items"])]
    for s in job["other_sections"]:
        s["items"] = _dedupe_clean(s["items"])
    _strip_cross_section_dups(job)
    for cat in ("requirements", "requirements_plus",
                "responsibilities", "conditions", "stack"):
        if job[cat]:
            statuses[cat] = "ok"
        else:
            statuses[cat] = "missing"
            # Для хакатонов отсутствие responsibilities - норма, не считаем это предупреждением
            if cat != "responsibilities":
                warnings.append(f"{cat}: раздел не найден")
                
    if job.get("about_company"):
        statuses["about_company"] = "ok"
    else:
        statuses["about_company"] = "missing"
        
    score = 100
    if not job["requirements"]: score -= 15  # Снизил штраф, у хакатонов не всегда есть явные требования
    if not job["responsibilities"]: score -= 10 # Снизил штраф, т.к. вместо обязанностей часто идут "этапы" или "треки"
    if not job["conditions"]: score -= 15
    if not job.get("technologies"): score -= 5
    if len(job.get("description") or "") < 150: # Снизил порог с 200 до 150
        score -= 20
        warnings.append("очень короткое описание")
    if not job.get("title"):
        score -= 10
        
    job["parse_meta"] = {"quality": max(0, score),
                         "statuses": statuses, "warnings": warnings}
    return job


# ===============================================================
# JSON: извлечение props со страницы (для деталей)
# ===============================================================

def extract_props_from_html(html):
    m = re.search(r"const\s+props\s*=\s*(\{.*?\});\s*const\s+Component", html, re.DOTALL)
    if m:
        try:
            return json.loads(m.group(1))
        except json.JSONDecodeError:
            try:
                return json.loads(m.group(1).replace("'", '"'))
            except Exception:
                pass
    m = re.search(r'"event"\s*:\s*(\{.*?\})\s*,\s*"homeUrl"', html, re.DOTALL)
    if m:
        try:
            return {"event": json.loads(m.group(1))}
        except Exception:
            pass
    return None


def extract_event_props(page):
    try:
        result = page.evaluate("""() => {
            const scripts = document.querySelectorAll('script[type="module"]');
            for (const s of scripts) {
                const text = s.textContent || '';
                const m = text.match(/const\\s+props\\s*=\\s*(\\{[\\s\\S]*?\\});\\s*const\\s+Component/);
                if (m) {
                    try { return JSON.parse(m[1]); }
                    catch(e) {
                        try { return eval('(' + m[1] + ')'); } catch(e2) {}
                    }
                }
            }
            return null;
        }""")
        if result:
            return result
    except Exception as e:
        vlog(f"  JS eval error: {e}")
    return extract_props_from_html(page.content())


# ===============================================================
# API: сбор списка событий
# ===============================================================

def _fetch_json_api(page, url):
    try:
        result = page.evaluate(
            """async (url) => {
                try {
                    const resp = await fetch(url, {
                        credentials: 'include',
                        headers: {'Accept': 'application/json, */*'},
                    });
                    return {status: resp.status, body: await resp.text()};
                } catch(e) { return {status: 0, body: String(e)}; }
            }""",
            url,
        )
    except Exception as e:
        vlog(f"  JS fetch error {url}: {e}")
        return None
    if result.get("status") != 200:
        vlog(f"  API {url} -> status {result.get('status')}")
        return None
    try:
        return json.loads(result.get("body", ""))
    except Exception:
        return None


def _extract_batch(data):
    if isinstance(data, list):
        return [e for e in data if isinstance(e, dict)]
    if isinstance(data, dict):
        b = (data.get("events") or data.get("items") or
             data.get("data") or data.get("content") or [])
        if isinstance(b, list):
            return [e for e in b if isinstance(e, dict)]
    return []


def _discover_archive_urls(page):
    urls = []

    def on_response(r):
        try:
            if r.request.resource_type in ("xhr", "fetch"):
                urls.append(r.url)
        except Exception:
            pass

    page.on("response", on_response)
    try:
        page.goto(HACK_ARCHIVE, wait_until="domcontentloaded", timeout=60_000)
        page.wait_for_timeout(5000)
    except Exception as e:
        log(f"  discover archive error: {e}")
    finally:
        try:
            page.remove_listener("response", on_response)
        except Exception:
            pass

    result = []
    for u in urls:
        low = u.lower()
        if "/api/" in low and ("event" in low or "archive" in low or "list" in low):
            if u not in result:
                result.append(u)
    for c in (
        "https://hackathons.pro/hacks/api/events/list_archive",
        "https://hackathons.pro/hacks/api/events/list_all",
        "https://hackathons.pro/hacks/api/events/list",
        "https://hackathons.pro/hacks/api/events/list_public?status=archived",
        "https://hackathons.pro/hacks/api/events/list_public?includeArchived=true",
    ):
        if c not in result:
            result.append(c)
    return result


def _is_inactive(ev):
    status = (ev.get("status") or "").strip().lower()
    if status and status != "active":
        return True
    if ev.get("isPublished") is False:
        return True
    return False


def fetch_events_list(page, include_inactive=False):
    events = []
    seen = set()

    data = _fetch_json_api(page, HACK_API_LIST)
    if data:
        if isinstance(data, dict):
            vlog(f"  [DEBUG] list_public keys: {list(data.keys())}")
        batch = _extract_batch(data)
        for ev in batch:
            num = ev.get("eventNumber")
            if num and str(num) not in seen:
                seen.add(str(num))
                events.append(ev)
        log(f"  [list_public] {len(batch)} событий")
    else:
        log("  [list_public] API не ответил")

    if include_inactive:
        tried = set()
        for url in _discover_archive_urls(page):
            if url in tried:
                continue
            tried.add(url)
            data = _fetch_json_api(page, url)
            if not data:
                continue
            batch = _extract_batch(data)
            if not batch:
                continue
            new = 0
            for ev in batch:
                num = ev.get("eventNumber")
                if num and str(num) not in seen:
                    seen.add(str(num))
                    events.append(ev)
                    new += 1
            if new:
                log(f"  [{url.rsplit('/', 1)[-1]}] +{new} новых")

    inactive_count = sum(1 for e in events if _is_inactive(e))
    log(f"  Всего из API: {len(events)} (неактивных: {inactive_count})")
    return events


def fetch_event_details(page, url):
    try:
        page.goto(url, wait_until="domcontentloaded", timeout=60_000)
        page.wait_for_timeout(1500)
    except Exception as e:
        log(f"  ошибка загрузки {url}: {e}")
        return None
    props = extract_event_props(page)
    if not props:
        return None
    return props.get("event") or props


# ===============================================================
# ПРЕОБРАЗОВАНИЕ СОБЫТИЯ → JOB
# ===============================================================

def event_to_job(ev):
    num = ev.get("eventNumber")
    if not num:
        return None

    title = ev.get("title")
    full_desc = ev.get("fullDescription") or ""
    short_desc = ev.get("description") or ""
    desc_text = full_desc or short_desc
    desc_text = re.sub(r"\*\*(.+?)\*\*", r"\1", desc_text)

    sections = parse_description(desc_text)
    tech_source = " ".join([title or "", desc_text,
                            " ".join(sections.get("stack", []))])
    technologies = extract_technologies(tech_source)

    date_start = ev.get("dateStart")
    date_end = ev.get("dateEnd")
    format_raw = ev.get("format") or ""
    work_format = detect_work_format(format_raw, desc_text)
    location_raw = ev.get("location")
    prize_fund = ev.get("prizeFund") or ""
    organizer = ev.get("organizer") or ""
    status = ev.get("status")
    is_published = ev.get("isPublished", True)
    external_url = ev.get("externalUrl")

    is_archived = (status == "archived") or (not is_published)

    return {
        "id": str(num),
        "url": canonical_hack_url(num),
        "title": title,
        "company": {"name": organizer, "url": None, "logo": None},
        "employer_id": None,
        "salary": extract_salary(prize_fund),
        "location": {
            "raw": location_raw,
            "city": location_raw.split(",")[0].strip() if location_raw else None,
            "metro": [],
        },
        "experience": {"level": "intern", "raw": None,
                       "min_years": None, "max_years": None},
        "employment": None,
        "schedule": None,
        "working_hours": None,
        "work_format": work_format,
        "publish_date": date_start,
        "date_end": date_end,
        "prize_fund": prize_fund,
        "organizer": organizer,
        "external_url": external_url,
        "status": status,
        "is_published": is_published,
        "archived": is_archived,
        "is_active": not is_archived,
        "test_task": None,
        "professional_roles": [],
        "industries": [],
        "key_skills": [],
        "technologies": technologies,
        "requirements": sections["requirements"],
        "requirements_plus": sections["requirements_plus"],
        "responsibilities": sections["responsibilities"],
        "conditions": sections["conditions"],
        "stack": sections["stack"],
        "about_company": sections["about_company"],
        "other_sections": sections["other_sections"],
        "description": desc_text,
    }


# ===============================================================
# ПРОВЕРКА АКТУАЛЬНОСТИ
# ===============================================================

def check_via_page(page, event_number):
    url = canonical_hack_url(event_number)
    try:
        page.goto(url, wait_until="domcontentloaded", timeout=30_000)
        page.wait_for_timeout(1500)
        props = extract_event_props(page)
        if not props:
            return "deleted"
        ev = props.get("event") or props
        status = (ev.get("status") or "").lower()
        is_pub = ev.get("isPublished", True)
        if status == "archived" or not is_pub:
            return "archived"
        return "alive"
    except Exception:
        return "unknown"


def run_check_actual(args, jobs, page=None):
    candidates = sorted(
        [j for j in jobs if j.get("id") and not j.get("deleted")],
        key=lambda j: (-j.get("runs_missing", 0), j.get("last_seen", ""))
    )[:args.actual_batch_size]

    checked = {"alive": 0, "archived": 0, "deleted": 0, "unknown": 0}
    today = now_iso()

    log(f"  Проверка {len(candidates)} событий...")

    for i, j in enumerate(candidates, 1):
        vid = str(j["id"])
        status = "unknown"
        if page is not None:
            status = check_via_page(page, vid)

        if status == "alive":
            j["is_active"] = True
            j["runs_missing"] = 0
            j["last_seen"] = today
            j["archived"] = False
            checked["alive"] += 1
        elif status == "archived":
            j["is_active"] = False
            j["archived"] = True
            checked["archived"] += 1
        elif status == "deleted":
            j["is_active"] = False
            j["deleted"] = True
            j["deleted_at"] = today
            checked["deleted"] += 1
        else:
            checked["unknown"] += 1

        vlog(f"    [{i}/{len(candidates)}] {vid}: {status}")
        human_delay(0.8, 1.5)

    log(f"  Проверено: alive={checked['alive']}, archived={checked['archived']}, "
        f"deleted={checked['deleted']}, unknown={checked['unknown']}")
    return checked


# ===============================================================
# ФАЙЛЫ
# ===============================================================

def load_previous(path):
    if not path.exists():
        log(f"Файл {path} не найден — начинаю с пустого списка.")
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data, list):
            log(f"В {path} не массив — переименовываю в .bak.")
            path.rename(path.with_suffix(path.suffix + ".bak"))
            return []
        log(f"Загружено {len(data)} событий из {path}")
        return data
    except (json.JSONDecodeError, IOError) as e:
        log(f"Не удалось прочитать {path}: {e}. Переименовываю в .bak.")
        try:
            path.rename(path.with_suffix(path.suffix + ".bak"))
        except Exception:
            pass
        return []


def save_state(output_path, jobs, changes_path=None, change_log=None):
    tmp = output_path.with_suffix(output_path.suffix + ".tmp")
    tmp.write_text(json.dumps(jobs, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(output_path)
    if changes_path and change_log:
        with changes_path.open("a", encoding="utf-8") as f:
            f.write(json.dumps(change_log, ensure_ascii=False) + "\n")


def backups_dir_for(output_path, backups_dirname):
    d = output_path.parent / backups_dirname
    d.mkdir(exist_ok=True)
    return d


def list_backups(output_path, backups_dirname):
    d = backups_dir_for(output_path, backups_dirname)
    pattern = f"{output_path.stem}_*.json"
    return sorted(d.glob(pattern), key=lambda p: p.stat().st_mtime, reverse=True)


def make_backup(output_path, backups_dirname, keep):
    if not output_path.exists():
        return None
    d = backups_dir_for(output_path, backups_dirname)
    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    dest = d / f"{output_path.stem}_{ts}.json"
    counter = 1
    while dest.exists():
        dest = d / f"{output_path.stem}_{ts}_{counter}.json"
        counter += 1
    try:
        dest.write_bytes(output_path.read_bytes())
        log(f"Бэкап сохранён: {dest.name}")
    except Exception as e:
        log(f"! Не удалось создать бэкап: {e}")
        return None
    all_backups = list_backups(output_path, backups_dirname)
    if len(all_backups) > keep:
        for old in all_backups[keep:]:
            try:
                old.unlink()
            except Exception:
                pass
    return dest


def rollback(output_path, backups_dirname, index):
    backups = list_backups(output_path, backups_dirname)
    if not backups:
        log("Бэкапов не найдено")
        return False
    if index < 0 or index >= len(backups):
        log(f"Индекс {index} вне диапазона (доступно {len(backups)})")
        return False
    src = backups[index]
    try:
        if output_path.exists():
            d = backups_dir_for(output_path, backups_dirname)
            ts = datetime.now().strftime("%Y%m%d_%H%M%S")
            pre = d / f"{output_path.stem}_{ts}_before_rollback.json"
            pre.write_bytes(output_path.read_bytes())
        output_path.write_bytes(src.read_bytes())
        log(f"Откат выполнен: {src.name} -> {output_path.name}")
        return True
    except Exception as e:
        log(f"! Ошибка отката: {e}")
        return False


def show_backups(output_path, backups_dirname, interactive=True):
    backups = list_backups(output_path, backups_dirname)
    if not backups:
        log("Бэкапов нет")
        return
    log(f"Доступно бэкапов: {len(backups)} (0 = последний)")
    log(f"Папка: {backups_dir_for(output_path, backups_dirname)}")
    log("")
    for i, p in enumerate(backups):
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            n = len(data) if isinstance(data, list) else "?"
        except Exception:
            n = "?"
        mtime = datetime.fromtimestamp(p.stat().st_mtime).strftime("%Y-%m-%d %H:%M:%S")
        size_kb = p.stat().st_size // 1024
        log(f"  [{i}] {p.name}")
        log(f"       {mtime}  |  {n} событий  |  {size_kb} KB")
    if not interactive:
        return
    log("")
    log(f"Введите номер бэкапа (0..{len(backups)-1}) или Enter:")
    try:
        choice = input("> ").strip()
    except (EOFError, KeyboardInterrupt):
        return
    if not choice or not choice.isdigit():
        return
    idx = int(choice)
    if idx < 0 or idx >= len(backups):
        return
    log(f"\nОткат к бэкапу [{idx}]: {backups[idx].name}")
    confirm = input("Подтвердить? (y/N): ").strip().lower()
    if confirm not in ("y", "yes", "д", "да"):
        return
    rollback(output_path, backups_dirname, idx)


# ===============================================================
# СРАВНЕНИЕ И МЕРЖ
# ===============================================================

def job_signature(job):
    relevant = {
        "title": job.get("title"),
        "description": (job.get("description") or "")[:1000],
        "requirements": job.get("requirements", []),
        "requirements_plus": job.get("requirements_plus", []),
        "responsibilities": job.get("responsibilities", []),
        "conditions": job.get("conditions", []),
        "stack": job.get("stack", []),
        "technologies": job.get("technologies", []),
        "prize_fund": job.get("prize_fund"),
        "status": job.get("status"),
        "is_published": job.get("is_published"),
    }
    s = json.dumps(relevant, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def diff_job(old, new):
    changes = []

    def cmp_scalar(field, getter):
        ov, nv = getter(old), getter(new)
        if ov != nv:
            changes.append({"field": field, "old": ov, "new": nv})

    cmp_scalar("title", lambda j: j.get("title"))
    cmp_scalar("location.city", lambda j: (j.get("location") or {}).get("city"))
    cmp_scalar("work_format", lambda j: j.get("work_format"))
    cmp_scalar("archived", lambda j: j.get("archived"))
    cmp_scalar("prize_fund", lambda j: j.get("prize_fund"))
    cmp_scalar("status", lambda j: j.get("status"))

    for field in ("requirements", "requirements_plus", "responsibilities",
                  "conditions", "stack", "technologies"):
        ol = set(old.get(field, []))
        nl = set(new.get(field, []))
        if ol != nl:
            changes.append({"field": field, "added": sorted(nl - ol),
                            "removed": sorted(ol - nl)})
    return changes


def get_job_scope(job):
    return job.get("search_scope")


def merge_with_history(old_jobs, new_jobs, current_scopes, max_missing,
                        check_changes=True, mark_missing=True):
    today = now_iso()
    old_by_id = {j["id"]: j for j in old_jobs if j.get("id")}
    new_by_id = {j["id"]: j for j in new_jobs if j.get("id")}

    added, updated, unchanged_ids = [], [], []
    skipped_existing_count = 0
    seen_ids_in_new = set()

    for jid, nj in new_by_id.items():
        seen_ids_in_new.add(jid)
        if nj.get("_skipped"):
            skipped_existing_count += 1
            oj = old_by_id.get(jid)
            if oj:
                oj["last_seen"] = today
                oj["runs_seen"] = oj.get("runs_seen", 0) + 1
                oj["runs_missing"] = 0
                oj["is_active"] = True
            continue

        nj["last_seen"] = today
        nj["runs_seen"] = old_by_id.get(jid, {}).get("runs_seen", 0) + 1
        nj["runs_missing"] = 0
        nj["is_active"] = True
        nj["first_seen"] = old_by_id.get(jid, {}).get("first_seen", today)

        if jid not in old_by_id:
            added.append({"id": jid, "title": nj.get("title"),
                          "url": nj.get("url")})
        else:
            oj = old_by_id[jid]
            if check_changes and job_signature(oj) != job_signature(nj):
                changes = diff_job(oj, nj)
                updated.append({
                    "id": jid, "title": nj.get("title"),
                    "url": nj.get("url"), "changes": changes,
                })
            else:
                unchanged_ids.append(jid)

    removed, kept_untouched, legacy_skipped = [], 0, 0
    for jid, oj in old_by_id.items():
        if jid in seen_ids_in_new:
            continue
        scope = get_job_scope(oj)
        if scope is None:
            legacy_skipped += 1
            continue
        if scope in current_scopes:
            if mark_missing:
                oj["is_active"] = False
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
                 if j.get("runs_missing", 0) >= max_missing and not j.get("is_active")}
    for jid in to_delete:
        del merged_by_id[jid]

    merged = list(merged_by_id.values())

    summary = {
        "timestamp": today,
        "total_before": len(old_jobs),
        "total_after": len(merged),
        "parsed_this_run": len([j for j in new_jobs if not j.get("_skipped")]),
        "skipped_existing": skipped_existing_count,
        "added": len(added),
        "updated": len(updated),
        "removed_from_search": len(removed),
        "unchanged": len(unchanged_ids),
        "untouched_other_scopes": kept_untouched,
        "legacy_skipped": legacy_skipped,
        "archived_deleted": len(to_delete),
        "current_scopes": sorted(current_scopes),
        "check_changes": check_changes,
        "mark_missing": mark_missing,
    }

    return merged, {
        "summary": summary,
        "added": added, "updated": updated, "removed": removed,
    }


# ===============================================================
# CLI
# ===============================================================

def parse_args():
    p = argparse.ArgumentParser(
        description="Парсер хакатонов с hackathons.pro (API + HTML).")
    p.add_argument("--count", "-c", type=int, default=None,
                   help="Количество НОВЫХ на итерацию. 0 в continuous = безлимит.")
    p.add_argument("--output", "-o", default=DEFAULT_OUTPUT)
    p.add_argument("--changes-log", default=DEFAULT_CHANGES_LOG)
    p.add_argument("--max-pages", "-p", type=int, default=DEFAULT_MAX_PAGES,
                   help="(зарезервировано)")
    p.add_argument("--max-missing", type=int, default=DEFAULT_MAX_MISSING)
    p.add_argument("--no-description", action="store_true")
    p.add_argument("--no-merge", action="store_true")
    p.add_argument("--headless", action="store_true", default=True)
    p.add_argument("--show-browser", action="store_true",
                   help="Открыть браузер видимо (для отладки)")
    p.add_argument("--verbose", "-v", action="store_true")

    p.add_argument("--skip-existing", action="store_true")
    p.add_argument("--no-changes-check", action="store_true")

    p.add_argument("--continuous", "--loop", action="store_true", dest="continuous")
    p.add_argument("--max-iterations", type=int, default=0)
    p.add_argument("--iteration-delay", type=int, default=DEFAULT_ITERATION_DELAY)
    p.add_argument("--max-empty-iterations", type=int, default=DEFAULT_MAX_EMPTY_ITERATIONS,
                   help="0 = никогда не останавливаться (по умолчанию 3).")

    p.add_argument("--save-every", type=int, default=None,
                   help="Сохранять прогресс каждые N событий. "
                        "По умолчанию: 5 в continuous, 0 (в конце батча) иначе.")

    p.add_argument("--check-actual", action="store_true")
    p.add_argument("--actual-batch-size", type=int, default=DEFAULT_ACTUAL_BATCH_SIZE)

    p.add_argument("--min-quality", type=int, default=0,
                   help="Минимальное качество (0-100). Ниже — отбрасываем.")

    p.add_argument("--include-inactive", action="store_true",
                   help="Включать неактивные (архив/неопубликованные) события. "
                        "По умолчанию только status=active и isPublished=true.")

    # Совместимость
    p.add_argument("--titles", "-t", nargs="+", default=None)
    p.add_argument("--industry", "-i", nargs="+", default=None)
    geo = p.add_mutually_exclusive_group()
    geo.add_argument("--city", "-g", default=None)
    geo.add_argument("--area", "-a", default=None)
    p.add_argument("--search-field", default="name",
                   choices=["name", "name_and_description"])
    p.add_argument("--title-filter", default="off",
                   choices=["synonyms", "strict", "off"])
    p.add_argument("--order-by", default="relevance",
                   choices=["relevance", "publication_time"])
    p.add_argument("--search-period", type=int, default=None)
    p.add_argument("--actual-strategy", default="page", choices=["page"])
    p.add_argument("--no-area-lookup", action="store_true")

    p.add_argument("--backups-dir", default=DEFAULT_BACKUPS_DIR)
    p.add_argument("--keep-backups", type=int, default=DEFAULT_KEEP_BACKUPS)
    p.add_argument("--no-backup", action="store_true")
    p.add_argument("--rollback", type=int, nargs="?", const=0, default=None, metavar="N")
    p.add_argument("--list-backups", action="store_true")
    p.add_argument("--list-backups-plain", action="store_true")

    args = p.parse_args()

    if args.check_actual and args.continuous:
        p.error("--check-actual несовместим с --continuous")
    if args.continuous and args.no_merge:
        p.error("--no-merge несовместим с --continuous")

    if args.count is None:
        args.count = 0 if args.continuous else DEFAULT_COUNT
    if args.count < 0:
        p.error("--count не может быть отрицательным")
    if args.count == 0 and not args.continuous:
        p.error("--count 0 имеет смысл только с --continuous")

    if args.skip_existing and args.no_merge:
        log("! --skip-existing и --no-merge несовместимы. Отключаю --skip-existing.")
        args.skip_existing = False

    if args.continuous:
        if not args.skip_existing:
            log("Continuous: включаю --skip-existing автоматически.")
            args.skip_existing = True

    if args.save_every is None:
        args.save_every = 5 if args.continuous else 0

    return args


# ===============================================================
# СБОР БАТЧА
# ===============================================================

def scrape_batch(args, old_ids, all_jobs=None,
                 output_path=None, changes_path=None, scopes=None):
    jobs = []
    parsed_count = 0
    skipped_existing = 0
    rejected_by_filter = 0
    failed_to_parse = 0
    interrupted = False
    flushed_count = 0
    backup_made = False

    def save_progress(force=False):
        nonlocal flushed_count, backup_made
        if all_jobs is None or output_path is None:
            return False
        new_slice = jobs[flushed_count:]
        if not new_slice:
            return False
        merged, change_log = merge_with_history(
            all_jobs, new_slice, scopes or set(), args.max_missing,
            check_changes=not args.no_changes_check, mark_missing=False)
        all_jobs[:] = merged
        if not args.no_backup and output_path.exists() and not backup_made:
            make_backup(output_path, args.backups_dir, args.keep_backups)
            backup_made = True
        save_state(output_path, all_jobs, changes_path, change_log)
        flushed_count = len(jobs)
        return True

    unlimited = args.continuous and args.count == 0
    headless = not args.show_browser

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=headless)
            ctx = browser.new_context(
                viewport={"width": 1440, "height": 900},
                user_agent=("Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                            "AppleWebKit/537.36 (KHTML, like Gecko) "
                            "Chrome/120.0.0.0 Safari/537.36"),
                locale="ru-RU", ignore_https_errors=True)
            page = ctx.new_page()

            log(f"\n=== Сбор хакатонов через API "
                f"({'безлимит' if unlimited else f'нужно {args.count} новых'}, "
                f"include_inactive={args.include_inactive}) ===")

            try:
                page.goto(HACK_BASE, wait_until="domcontentloaded", timeout=60_000)
                page.wait_for_timeout(2000)
            except Exception as e:
                log(f"  WARN warmup: {e}")

            try:
                events = fetch_events_list(
                    page, include_inactive=args.include_inactive)
            except KeyboardInterrupt:
                log("\n  ! Ctrl+C при запросе API")
                events = []
                interrupted = True

            if not events and not interrupted:
                log("  API не вернул событий")

            # ДИАГНОСТИКА
            if events:
                log(f"  [DEBUG] ключи первого event: {sorted(events[0].keys())}")
                ev0 = events[0]
                log(f"  [DEBUG] eventNumber={ev0.get('eventNumber')}, "
                    f"status={ev0.get('status')}, "
                    f"isPublished={ev0.get('isPublished')}, "
                    f"hasFullDesc={bool(ev0.get('fullDescription'))}")

            for ev in events:
                if not unlimited and parsed_count >= args.count:
                    break

                num = str(ev.get("eventNumber") or "")
                if not num:
                    continue

                if _is_inactive(ev) and not args.include_inactive:
                    rejected_by_filter += 1
                    vlog(f"  скип неактивного (API): {num}")
                    continue

                if args.skip_existing and num in old_ids:
                    skipped_existing += 1
                    vlog(f"  скип: {num}")
                    jobs.append({"id": num, "_skipped": True})
                    continue

                if ev.get("fullDescription"):
                    merged_data = ev
                    vlog(f"  {num}: данные из API (fullDescription есть)")
                else:
                    url = canonical_hack_url(num)
                    try:
                        page_data = fetch_event_details(page, url)
                    except KeyboardInterrupt:
                        log("\n  ! Ctrl+C в парсинге события")
                        interrupted = True
                        break
                    except Exception as e:
                        log(f"  {num}: ошибка страницы: {e}")
                        page_data = None

                    if page_data:
                        merged_data = {**ev,
                                       **{k: v for k, v in page_data.items() if v}}
                    else:
                        merged_data = ev

                if _is_inactive(merged_data) and not args.include_inactive:
                    rejected_by_filter += 1
                    vlog(f"  скип неактивного (после page): {num}")
                    continue

                job = event_to_job(merged_data)
                if not job:
                    failed_to_parse += 1
                    continue

                job["search_scope"] = "hackathons"
                job = finalize_job(job)

                # === ОБНОВЛЁННАЯ ЛОГИКА ФИЛЬТРАЦИИ ДЛЯ ХАКАТОНОВ ===
                # Для хакатонов и олимпиад отсутствие явных "требований" или "обязанностей" — частая ситуация.
                # Оцениваем общую наполненность: описание, условия или призовой фонд.
                has_req_or_resp = bool(job.get("requirements") or job.get("responsibilities") or job.get("conditions"))
                has_good_desc = len(job.get("description") or "") > 150
                has_prize = bool(job.get("prize_fund"))

                if not has_req_or_resp and not has_good_desc and not has_prize:
                    rejected_by_filter += 1
                    if rejected_by_filter <= 5:
                        log(f"  [DEBUG] отброшено (слишком мало данных): title={job.get('title')!r}, "
                            f"desc_len={len(job.get('description') or '')}")
                    continue

                if args.min_quality > 0 and job["parse_meta"]["quality"] < args.min_quality:
                    rejected_by_filter += 1
                    continue

                jobs.append(job)
                parsed_count += 1
                m = job["parse_meta"]
                log(f"  [{parsed_count if not unlimited else '∞'}] "
                    f"q={m['quality']} "
                    f"req={len(job['requirements'])} "
                    f"resp={len(job['responsibilities'])} "
                    f"cond={len(job['conditions'])}  "
                    f"{(job.get('title') or '')[:70]}")

                if args.save_every > 0 and parsed_count % args.save_every == 0:
                    if save_progress():
                        log(f"    (промежуточно: {parsed_count} в батче, "
                            f"{len(all_jobs)} в файле)")

                human_delay(0.8, 1.8)

            try:
                ctx.close()
                browser.close()
            except Exception:
                pass

    except KeyboardInterrupt:
        log("\n  ! Ctrl+C")
        interrupted = True

    if all_jobs is not None:
        if save_progress(force=interrupted or bool(jobs)):
            if interrupted:
                log(f"  Сохранено после Ctrl+C: "
                    f"{len(all_jobs)} событий в файле")

    log(f"  Батч: распарсено={parsed_count}, скип={skipped_existing}, "
        f"не распарсились={failed_to_parse}, отброшено={rejected_by_filter}"
        + (" [прервано]" if interrupted else ""))
    return jobs, interrupted


def build_scopes(args):
    return {"hackathons"}


# ===============================================================
# CONTINUOUS
# ===============================================================

def run_continuous(args, output_path, changes_path):
    all_jobs = load_previous(output_path)
    scopes = build_scopes(args)

    unlimited_label = "∞" if args.count == 0 else str(args.count)
    log(f"\n{'='*60}")
    log("CONTINUOUS MODE (hackathons.pro)")
    log(f"{'='*60}")
    log(f"  Count/итерация: {unlimited_label} НОВЫХ")
    log(f"  Include inactive: {args.include_inactive}")
    log(f"  Пауза: {args.iteration_delay} сек")
    log(f"  Пустых до стопа: "
        f"{args.max_empty_iterations if args.max_empty_iterations > 0 else 'никогда'}")
    log(f"  Сохранение каждые: "
        f"{args.save_every if args.save_every > 0 else 'в конце батча'} событий")
    log(f"  В файле на старте: {len(all_jobs)}")
    log(f"  Ctrl+C — сохранит текущий прогресс и выйдет")

    iteration = 0
    empty_count = 0
    total_added = 0

    try:
        while True:
            iteration += 1
            if args.max_iterations and iteration > args.max_iterations:
                log(f"\nДостигнут лимит --max-iterations={args.max_iterations}. Стоп.")
                break

            log(f"\n{'='*60}")
            log(f"ИТЕРАЦИЯ {iteration}  (в файле: {len(all_jobs)})")
            log(f"{'='*60}")

            old_ids = {j["id"] for j in all_jobs if j.get("id")}
            size_before = len(all_jobs)

            new_batch, interrupted = scrape_batch(
                args, old_ids,
                all_jobs=all_jobs,
                output_path=output_path,
                changes_path=changes_path,
                scopes=scopes)

            added_n = len(all_jobs) - size_before
            if added_n > 0:
                total_added += added_n
                log(f"  +{added_n} новых, всего: {len(all_jobs)} "
                    f"(за всё время: {total_added})")
                empty_count = 0
            else:
                empty_count += 1
                log(f"  0 новых (пустых подряд: {empty_count}"
                    f"{'/' + str(args.max_empty_iterations) if args.max_empty_iterations > 0 else ' ∞'})")

            if interrupted:
                log(f"\n\nПрервано Ctrl+C.")
                log(f"ИТОГ: {iteration} итераций, добавлено {total_added} новых, "
                    f"в файле {len(all_jobs)}")
                log(f"Файл: {output_path}")
                return

            if args.max_empty_iterations > 0 and empty_count >= args.max_empty_iterations:
                log(f"\nОстановка: {empty_count} пустых подряд.")
                break

            if args.iteration_delay > 0 and not (args.max_iterations and iteration >= args.max_iterations):
                log(f"  Пауза {args.iteration_delay} сек...")
                time.sleep(args.iteration_delay)

    except KeyboardInterrupt:
        log("\n\nПрервано Ctrl+C (между итерациями).")
    finally:
        log(f"\n{'='*60}")
        log(f"ИТОГ: {iteration} итераций, добавлено {total_added} новых, "
            f"в файле {len(all_jobs)}")
        log(f"Файл: {output_path}")


# ===============================================================
# MAIN
# ===============================================================

def main():
    global VERBOSE
    args = parse_args()
    VERBOSE = args.verbose

    output_path = BASE_DIR / args.output
    changes_path = BASE_DIR / args.changes_log

    if args.list_backups or args.list_backups_plain:
        show_backups(output_path, args.backups_dir,
                     interactive=not args.list_backups_plain)
        return

    if args.rollback is not None:
        ok = rollback(output_path, args.backups_dir, args.rollback)
        sys.exit(0 if ok else 1)

    if args.check_actual:
        jobs = load_previous(output_path)
        if not jobs:
            log("Файл пуст — нечего проверять.")
            return
        log(f"Проверка актуальности {len(jobs)} событий...")
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=not args.show_browser)
                page = browser.new_context(
                    viewport={"width": 1440, "height": 900},
                    user_agent=("Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                                "AppleWebKit/537.36 (KHTML, like Gecko) "
                                "Chrome/120.0.0.0 Safari/537.36"),
                    locale="ru-RU",
                    ignore_https_errors=True).new_page()
                run_check_actual(args, jobs, page)
                browser.close()
        except KeyboardInterrupt:
            log("\n! Ctrl+C — сохраняю результаты проверки")
        make_backup(output_path, args.backups_dir, args.keep_backups)
        save_state(output_path, jobs)
        log("Сохранено.")
        return

    if args.continuous:
        run_continuous(args, output_path, changes_path)
        return

    # Обычный режим
    scopes = build_scopes(args)
    log(f"Запуск (hackathons.pro)")
    log(f"  count={args.count}")
    log(f"  include_inactive={args.include_inactive}")
    log(f"  skip_existing={args.skip_existing}, "
        f"check_changes={not args.no_changes_check}")
    log(f"  save_every={args.save_every if args.save_every > 0 else 'в конце'}")
    log(f"  min_quality={args.min_quality}")

    old_jobs = [] if args.no_merge else load_previous(output_path)
    old_ids = {j["id"] for j in old_jobs if j.get("id")} if args.skip_existing else set()

    new_jobs, interrupted = scrape_batch(
        args, old_ids,
        all_jobs=old_jobs,
        output_path=output_path,
        changes_path=changes_path,
        scopes=scopes)
    merged = old_jobs

    if args.no_description:
        for j in merged:
            j.pop("description", None)

    if interrupted:
        log(f"\n\nПрервано Ctrl+C. Сохранено {len(merged)} событий в {output_path}")
        return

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
            for tech, count in sorted(all_tech.items(), key=lambda x: -x[1])[:15]:
                log(f"  {tech}: {count}")


if __name__ == "__main__":
    sys.exit(main())