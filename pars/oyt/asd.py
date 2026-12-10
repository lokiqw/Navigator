# changellenge_parser.py — парсер стажировок Changellenge (Playwright)
# Режимы: добавление / проверка / sync / все города
# Гарантированное сохранение при Ctrl+C на любом этапе
# Список городов взят с сайта + fallback slug'и
import argparse
import json
import re
import sys
import time
import hashlib
from pathlib import Path
from datetime import datetime, timezone
from urllib.parse import urljoin

from bs4 import BeautifulSoup

try:
    from playwright.sync_api import sync_playwright
    HAS_PLAYWRIGHT = True
except ImportError:
    HAS_PLAYWRIGHT = False


# ===============================================================
# КОНСТАНТЫ
# ===============================================================

BASE_DIR = Path(__file__).parent
BASE_URL = "https://changellenge.com"

DEFAULT_OUTPUT         = "changellenge_jobs.json"
DEFAULT_CHANGES        = "changellenge_changes.json"
DEFAULT_BACKUPS_DIR    = "changellenge_backups"
DEFAULT_PROFILE_DIR    = "changellenge_profile"

DEFAULT_URL            = "https://changellenge.com/vacancy/filter/stazhirovki-v-sankt-peterburge/"
DEFAULT_DELAY          = 0.5
DEFAULT_MAX_MISSING    = 3
DEFAULT_KEEP_BACKUPS   = 10
DEFAULT_WAIT_MS        = 1000
DEFAULT_PAGE_TIMEOUT   = 30000
DEFAULT_SEL_TIMEOUT    = 10000
DEFAULT_DETAIL_BATCH   = 5

BLOCK_RESOURCE_TYPES = {"image", "font", "media"}
BLOCK_HOSTS = (
    "mc.yandex", "google-analytics", "googletagmanager",
    "vk.com/js", "vk.com/rtrg", "facebook.net", "facebook.com/tr",
    "youtube.com", "doubleclick", "adriver", "criteo",
    "top-fwz1", "mail.ru/counter", "an.yandex",
)

VERBOSE = False


# ===============================================================
# ГОРОДА С САЙТА CHANGELLENGE
# ===============================================================

# Точный список городов, которые есть на сайте (из /vacancy/)
# Формат: русское_название → основной slug в URL
CITY_SLUG_MAP = {
    "Великий Новгород": "velikom-novgorode",
    "Владивосток": "vladivostoke",
    "Дивное": "divnom",
    "Долгопрудный": "dolgoprudnom",
    "Екатеринбург": "ekaterinburge",
    "Иваново": "ivanove",
    "Ижевск": "izhevske",
    "Йошкар-Ола": "joshkar-ole",
    "Казань": "kazani",
    "Калининград": "kaliningrade",
    "Краснодар": "krasnodare",
    "Красноярск": "krasnoyarske",
    "Минск": "minske",
    "Москва": "moskve",
    "Нижний Новгород": "nizhnem-novgorode",
    "Новомосковск": "novomoskovske",
    "Новосибирск": "novosibirske",
    "Омск": "omske",
    "Пенза": "penze",
    "Ростов-на-Дону": "rostove-na-donu",
    "Рязань": "ryazani",
    "Самара": "samare",
    "Санкт-Петербург": "sankt-peterburge",
    "Сочи": "sochi",
    "Ступино": "stupino",
    "Тамбов": "tambove",
    "Тюмень": "tyumeni",
    "Ульяновск": "ulyanovske",
    "Уфа": "ufe",
    "Хабаровск": "habarovske",
    "Якутия": "yakutiya",
}

# Альтернативные slug'и для городов, где не уверены в написании
CITY_SLUG_ALTERNATIVES = {
    "divnom": ["divnom", "divnoe", "divny"],
    "ivanove": ["ivanove", "ivanovo"],
    "minske": ["minske", "minsk"],
    "novomoskovske": ["novomoskovske", "novomoskovsk"],
    "stupino": ["stupino", "stupine"],
    "yakutiya": ["yakutiya", "yakutii", "yakutsk", "saha", "respublika-saha"],
    "velikom-novgorode": ["velikom-novgorode", "velikij-novgorod"],
    "dolgoprudnom": ["dolgoprudnom", "dolgoprudnyj"],
}

# Обратный маппинг: slug → название
SLUG_TO_NAME = {slug: name for name, slug in CITY_SLUG_MAP.items()}


def _city_name_from_slug(slug):
    if slug in SLUG_TO_NAME:
        return SLUG_TO_NAME[slug]
    return slug.replace("-", " ").title()


def _city_from_url(url):
    if not url:
        return ""
    m = re.search(r"/stazhirovki-v-([a-z0-9\-]+)/?", url)
    if not m:
        return ""
    return _city_name_from_slug(m.group(1))


def _build_city_url(slug):
    return f"{BASE_URL}/vacancy/filter/stazhirovki-v-{slug}/"


# ===============================================================
# СЛОВАРИ КЛАССИФИКАЦИИ
# ===============================================================

WORK_FORMATS = {
    "офис": "office", "гибрид": "hybrid",
    "удаленка": "remote", "удалёнка": "remote",
    "удалённо": "remote", "удаленно": "remote",
    "удаленная работа": "remote", "удалённая работа": "remote",
    "remote": "remote",
}
EMPLOYMENTS = {
    "полная занятость": "full_time", "полный день": "full_time",
    "частичная занятость": "part_time", "частичный день": "part_time",
    "гибкий график": "flexible", "проектная работа": "project",
    "стажировка": "internship",
}
EXPERIENCES = {
    "нет опыта": "no_experience", "без опыта": "no_experience",
    "1-3 года": "1_3", "1–3 года": "1_3", "больше 1 года": "1_3",
    "3-6 лет": "3_6", "3–6 лет": "3_6",
    "больше 3 лет": "3_6", "больше 6 лет": "6_plus",
}
INDUSTRIES = {
    "it": "IT", "финансы": "Finance", "банки": "Banking",
    "консалтинг и аудит": "Consulting/Audit", "консалтинг": "Consulting",
    "аудит": "Audit", "ритейл": "Retail", "fmcg": "FMCG",
    "промышленность": "Industry", "медиа": "Media", "телеком": "Telecom",
    "логистика": "Logistics", "нефть и газ": "Oil&Gas",
    "энергетика": "Energy", "маркетинг": "Marketing",
    "аналитика": "Analytics", "образование": "Education",
    "медицина": "Healthcare", "строительство": "Construction",
    "транспорт": "Transport", "госсектор": "Public",
    "hr": "HR", "юриспруденция": "Legal",
}

KNOWN_CITIES_LOWER = [name.lower() for name in CITY_SLUG_MAP.keys()]


def _classify_meta(items):
    result = {
        "work_format": "", "employment": "", "experience": "",
        "city": "", "industries": [], "unknown_meta": [],
    }
    for item in items:
        low = item.lower().strip()
        if not low:
            continue
        if low in WORK_FORMATS:
            result["work_format"] = WORK_FORMATS[low]; continue
        if low in EMPLOYMENTS:
            result["employment"] = EMPLOYMENTS[low]; continue
        if low in EXPERIENCES:
            result["experience"] = EXPERIENCES[low]; continue
        if low in INDUSTRIES:
            result["industries"].append(INDUSTRIES[low]); continue
        if any(city in low for city in KNOWN_CITIES_LOWER):
            if not result["city"]:
                result["city"] = item
            continue
        result["unknown_meta"].append(item)
    return result


# ===============================================================
# ЛОГИРОВАНИЕ
# ===============================================================

def log(msg):
    try:
        print(msg, flush=True)
    except UnicodeEncodeError:
        print(msg.encode("ascii", "replace").decode("ascii"), flush=True)

def vlog(msg):
    if VERBOSE:
        log(msg)

def now_iso():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

def _text(el):
    return el.get_text(" ", strip=True) if el else ""


# ===============================================================
# СОХРАНЕНИЕ ПРИ ПРЕРЫВАНИИ
# ===============================================================

def _save_on_interrupt(output_path, jobs, changes_path, mode):
    if not jobs:
        log("  (нечего сохранять — список пуст)")
        return
    try:
        save_state(output_path, jobs, changes_path, {
            "summary": {
                "timestamp": now_iso(),
                "mode": mode,
                "total": len(jobs),
                "interrupted": True,
            }
        })
        log(f"  ✓ сохранено {len(jobs)} вакансий в {output_path.name}")
    except Exception as e:
        log(f"  ! не удалось сохранить: {e}")


# ===============================================================
# PLAYWRIGHT-СЕССИЯ
# ===============================================================

class BrowserSession:
    _POPUP_CLOSE_SELECTORS = [
        '[class*="cookie"] button', '[class*="cookie"] .close',
        '[id*="cookie"] button',
        'button:has-text("Принять")', 'button:has-text("Согласен")',
        'button:has-text("Согласна")', 'button:has-text("Понятно")',
        'button:has-text("Хорошо")',
        '[aria-label="Закрыть"]', '[aria-label="Close"]', '[aria-label="close"]',
        '.modal .close', '.modal__close', '.popup__close',
        '.popup .close', '.close-button', '.btn-close',
        '[class*="popup"] [class*="close"]',
        '[class*="modal"] [class*="close"]',
        '[class*="overlay"] [class*="close"]',
        '[class*="tooltip"] [class*="close"]',
        '[class*="hint"] [class*="close"]',
        '[class*="onboarding"] [class*="close"]',
        '[class*="tour"] [class*="close"]',
        '[class*="subscribe"] [class*="close"]',
        'button:has-text("Пропустить")', 'button:has-text("Skip")',
        'button:has-text("Не сейчас")', 'button:has-text("Позже")',
        'button:has-text("Закрыть")', 'a:has-text("Пропустить")',
        '.toast-banner__close',
        '[data-testid*="close"]', '[data-dismiss]',
    ]
    _LOAD_MORE_SELECTORS = [
        'button:has-text("Показать ещё")',
        'button:has-text("Показать еще")',
        'button:has-text("Загрузить ещё")',
        'button:has-text("Загрузить еще")',
        'button:has-text("Показать больше")',
        'button:has-text("Load more")',
        'a:has-text("Показать ещё")',
        'a:has-text("Загрузить ещё")',
    ]

    def __init__(self, user_data_dir=DEFAULT_PROFILE_DIR):
        self._pw = None
        self._context = None
        self._page = None
        self.user_data_dir = BASE_DIR / user_data_dir

    def start(self, headless=True, minimized=False):
        if not HAS_PLAYWRIGHT:
            log("  ! playwright не установлен.")
            return False
        self.user_data_dir.mkdir(exist_ok=True)
        try:
            self._pw = sync_playwright().start()
        except Exception as e:
            log(f"  ! playwright.start: {e}")
            return False
        for channel in ("chrome", None):
            try:
                self._context = self._launch(
                    headless=headless, minimized=minimized, channel=channel)
                mode = ("minimized" if minimized
                        else ("headless" if headless else "visible"))
                log(f"  браузер: {'Chrome' if channel else 'Chromium'}, "
                    f"mode={mode}")
                self._context.route("**/*", self._route_handler)
                self._page = self._context.new_page()
                return True
            except Exception as e:
                log(f"  ! launch({channel}): {type(e).__name__}: {e}")
                continue
        try: self._pw.stop()
        except Exception: pass
        return False

    def _launch(self, headless, minimized, channel):
        actual_headless = headless and not minimized
        kwargs = dict(
            user_data_dir=str(self.user_data_dir),
            headless=actual_headless,
            locale="ru-RU",
            viewport={"width": 1366, "height": 768},
            user_agent=("Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                        "AppleWebKit/537.36 (KHTML, like Gecko) "
                        "Chrome/120.0.0.0 Safari/537.36"),
            args=[
                "--disable-blink-features=AutomationControlled",
                "--disable-dev-shm-usage", "--no-sandbox",
                "--disable-extensions",
            ],
        )
        if minimized:
            kwargs["args"].extend([
                "--window-position=-2000,-2000", "--window-size=800,600",
            ])
        else:
            kwargs["args"].append("--disable-gpu")
        if channel:
            kwargs["channel"] = channel
        return self._pw.chromium.launch_persistent_context(**kwargs)

    def _route_handler(self, route):
        try:
            req = route.request
            if req.resource_type in BLOCK_RESOURCE_TYPES:
                route.abort(); return
            url = req.url.lower()
            if any(h in url for h in BLOCK_HOSTS):
                route.abort(); return
            route.continue_()
        except Exception:
            try: route.continue_()
            except Exception: pass

    def _safe_content(self, page, attempts=4):
        for _ in range(attempts):
            try:
                html = page.content()
                if html and len(html) > 500:
                    return html
            except Exception: pass
            try:
                page.wait_for_load_state("domcontentloaded", timeout=3000)
            except Exception: pass
            page.wait_for_timeout(600)
        return None

    def _dismiss_popups(self, page, rounds=3):
        closed_total = 0
        for _ in range(rounds):
            closed_this = 0
            try:
                page.keyboard.press("Escape")
                page.wait_for_timeout(200)
            except Exception: pass
            for sel in self._POPUP_CLOSE_SELECTORS:
                try:
                    for btn in page.query_selector_all(sel):
                        try:
                            if not btn.is_visible():
                                continue
                            btn.click(timeout=1000, no_wait_after=True)
                            page.wait_for_timeout(300)
                            closed_this += 1
                        except Exception:
                            continue
                except Exception:
                    continue
            closed_total += closed_this
            if closed_this == 0:
                break
        return closed_total

    def _click_load_more(self, page, max_clicks=10):
        total = 0
        for _ in range(max_clicks):
            clicked = False
            for sel in self._LOAD_MORE_SELECTORS:
                try:
                    btn = page.query_selector(sel)
                    if btn and btn.is_visible() and btn.is_enabled():
                        btn.click(timeout=2000, no_wait_after=True)
                        page.wait_for_timeout(1500)
                        total += 1
                        clicked = True
                        break
                except Exception:
                    continue
            if not clicked:
                break
        return total

    def get_html(self, url, wait_selector=None, wait_ms=DEFAULT_WAIT_MS,
                 page_timeout=DEFAULT_PAGE_TIMEOUT,
                 sel_timeout=DEFAULT_SEL_TIMEOUT,
                 load_more=False):
        if not self._page:
            return None
        try:
            self._page.goto(url, timeout=page_timeout,
                            wait_until="domcontentloaded")
            try:
                self._page.wait_for_load_state("networkidle", timeout=8000)
            except Exception: pass
            self._dismiss_popups(self._page, rounds=3)
            if wait_selector:
                try:
                    self._page.wait_for_selector(wait_selector,
                                                 timeout=sel_timeout)
                except Exception: pass
            if load_more:
                for _ in range(3):
                    try:
                        self._page.evaluate(
                            "() => window.scrollTo(0, document.body.scrollHeight)")
                        self._page.wait_for_timeout(800)
                    except Exception: pass
                self._click_load_more(self._page)
            self._page.wait_for_timeout(wait_ms)
            return self._safe_content(self._page)
        except Exception as e:
            vlog(f"  ! ошибка {url}: {e}")
            return None

    def stop(self):
        try:
            if self._page:
                try: self._page.close()
                except Exception: pass
            if self._context:
                try: self._context.close()
                except Exception: pass
            if self._pw:
                try: self._pw.stop()
                except Exception: pass
        except Exception: pass


# ===============================================================
# ПАРСИНГ КАРТОЧЕК
# ===============================================================

def _parse_card_element(card, city_hint=""):
    link = card.select_one("a.v-card__link, a[href*='/vacancy/']")
    if not link:
        return None
    href = link.get("href", "").split("?")[0]
    if not re.match(r"^/vacancy/[^/]+/?$", href):
        return None
    url = urljoin(BASE_URL, href)
    title_el = card.select_one(
        ".v-card__name, .vacancy-card__name, .card-title, "
        "h2, h3, h4, [class*='name']")
    title = _text(title_el) if title_el else ""
    if not title:
        title = _text(link)[:200]
    salary_el = card.select_one(
        ".v-card__salary, .salary, [class*='salary'], [class*='price']")
    salary_raw = _text(salary_el) if salary_el else ""
    logo_img = card.select_one("img.v-card__logo, img[alt], img")
    company = ""
    company_logo = ""
    if logo_img:
        company = logo_img.get("alt", "").strip()
        src = logo_img.get("src", "")
        if src:
            company_logo = urljoin(BASE_URL, src)
    meta_items = [_text(li) for li in card.select(
        ".v-card__meta li, ul.meta li, .meta li")]
    meta_items = [m for m in meta_items if m]
    fav = card.select_one("btn-favorite[item-id]")
    job_id = fav.get("item-id") if fav else url
    result = {
        "id": str(job_id), "url": url, "title": title,
        "company": company, "company_logo": company_logo,
        "salary_raw": salary_raw, "meta": meta_items,
        "source": "changellenge",
    }
    result.update(_classify_meta(meta_items))
    if not result["city"] and city_hint:
        result["city"] = city_hint
    return result


def parse_job_cards(html, city_hint=""):
    if not html:
        return []
    soup = BeautifulSoup(html, "html.parser")
    cards = soup.select(".v-card")
    if not cards:
        cards = soup.select(".vacancy-card, .vacancy-item, "
                            ".vacancy-list__item, "
                            "[class*='vacancy-item'], "
                            "[class*='vacancy-card']")
    if not cards:
        jobs, seen = [], set()
        for a in soup.select("a[href*='/vacancy/']"):
            href = a.get("href", "").split("?")[0]
            if not re.match(r"^/vacancy/[^/]+/?$", href):
                continue
            url = urljoin(BASE_URL, href)
            if url in seen:
                continue
            seen.add(url)
            title = _text(a)[:200]
            if not title:
                continue
            jobs.append({
                "id": url, "url": url, "title": title,
                "company": "", "company_logo": "",
                "salary_raw": "", "meta": [],
                "city": city_hint, "source": "changellenge",
            })
        return jobs
    jobs, seen = [], set()
    for card in cards:
        job = _parse_card_element(card, city_hint=city_hint)
        if not job:
            continue
        if job["id"] in seen:
            continue
        seen.add(job["id"])
        jobs.append(job)
    return jobs


# ===============================================================
# ПАРСИНГ ДЕТАЛЬНОЙ СТРАНИЦЫ
# ===============================================================

def parse_job_detail(html, url):
    if not html:
        return None
    soup = BeautifulSoup(html, "html.parser")

    detail = {
        "url": url,
        "title": _text(soup.select_one("h1.job-title")) or
                 _text(soup.select_one("h1")),
        "company": "", "company_logo": "",
        "salary_raw": _text(soup.select_one(".salary-value")) or
                       _text(soup.select_one(".salary")),
        "city": "", "work_format": "", "employment": "",
        "experience": "", "vacancy_type": "", "date_posted": "",
        "badge": _text(soup.select_one(".vacancy-badge")),
        "responsibilities": [], "requirements": [], "conditions": [],
        "description": "", "job_id": "", "industries": [],
        "raw_meta": [],
    }

    comp_meta = soup.select_one(
        "div[itemprop='hiringOrganization'] meta[itemprop='name']")
    if comp_meta:
        detail["company"] = comp_meta.get("content", "")
    logo_img = soup.select_one("div.company-logo img, .company-logo img")
    if logo_img:
        src = logo_img.get("src", "")
        if src:
            detail["company_logo"] = urljoin(BASE_URL, src)
        if not detail["company"]:
            detail["company"] = logo_img.get("alt", "").strip()
    dm = soup.select_one("meta[itemprop='datePosted']")
    if dm:
        detail["date_posted"] = dm.get("content", "")
    cm = soup.select_one("meta[itemprop='addressLocality']")
    if cm:
        detail["city"] = cm.get("content", "")
    meta_ul = soup.select_one("aside.actions ul.meta") or \
              soup.select_one("ul.meta")
    if meta_ul:
        for li in meta_ul.select("li"):
            label = _text(li.select_one(".meta__label")).lower()
            value = _text(li.select_one(".meta__value"))
            if not label or not value:
                continue
            detail["raw_meta"].append(f"{label}: {value}")
            if "формат" in label:
                detail["work_format"] = value.lower()
            elif "город" in label:
                detail["city"] = value
            elif "занятость" in label:
                detail["employment"] = value
            elif "опыт" in label:
                detail["experience"] = value
            elif "тип" in label:
                detail["vacancy_type"] = value
    article = soup.select_one("article.description") or \
              soup.select_one("article[itemprop='description']")
    if article:
        current_key = None
        for el in article.find_all(["h2", "h3", "div"]):
            if el.name in ("h2", "h3"):
                h = _text(el).lower()
                if "обязан" in h:
                    current_key = "responsibilities"
                elif "требован" in h:
                    current_key = "requirements"
                elif "услови" in h:
                    current_key = "conditions"
                else:
                    current_key = None
                continue
            if el.name == "div" and current_key \
                    and "vacancy_description" in (el.get("class") or []):
                items = [_text(li) for li in el.select("li")]
                items = [i for i in items if i]
                if items:
                    detail[current_key] = items
                else:
                    text = _text(el)
                    if text:
                        detail[current_key] = [text]
        detail["description"] = article.get_text(" ", strip=True)[:8000]
    fav = soup.select_one("btn-favorite[item-id]")
    if fav:
        detail["job_id"] = fav.get("item-id", "")
    cls = _classify_meta([m.split(": ", 1)[-1]
                          for m in detail["raw_meta"]])
    if cls["industries"]:
        detail["industries"] = cls["industries"]
    return detail


def is_job_alive(html):
    if not html:
        return False
    soup = BeautifulSoup(html, "html.parser")
    return bool(soup.select_one("h1.job-title"))


# ===============================================================
# ФАЙЛЫ / БЭКАПЫ / MERGE
# ===============================================================

def load_previous(path):
    if not path.exists():
        log(f"Файл {path} не найден — начинаю с пустого списка.")
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(data, list):
            return data
        elif isinstance(data, dict):
            return data.get("jobs", [])
        else:
            return []
    except Exception as e:
        log(f"Не удалось прочитать {path}: {e}")
        return []


def save_state(output_path, jobs, changes_path=None, change_log=None):
    payload = {
        "meta": {"source": "changellenge.com",
                 "saved_at": now_iso(), "count": len(jobs)},
        "jobs": jobs,
    }
    tmp = output_path.with_suffix(output_path.suffix + ".tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2),
                   encoding="utf-8")
    tmp.replace(output_path)
    if changes_path and change_log:
        try:
            with changes_path.open("a", encoding="utf-8") as f:
                f.write(json.dumps(change_log, ensure_ascii=False) + "\n")
        except Exception:
            pass


def make_backup(output_path, backups_dirname, keep):
    if not output_path.exists():
        return None
    d = output_path.parent / backups_dirname
    d.mkdir(exist_ok=True)
    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    dest = d / f"{output_path.stem}_{ts}.json"
    try:
        dest.write_bytes(output_path.read_bytes())
        log(f"Бэкап: {dest.name}")
    except Exception as e:
        log(f"! Бэкап не создан: {e}")
        return None
    all_backups = sorted(d.glob(f"{output_path.stem}_*.json"),
                         key=lambda p: p.stat().st_mtime, reverse=True)
    for old in all_backups[keep:]:
        try: old.unlink()
        except Exception: pass
    return dest


def job_signature(job):
    relevant = {
        "title": job.get("title"), "company": job.get("company"),
        "city": job.get("city"), "url": job.get("url"),
        "salary_raw": job.get("salary_raw"),
        "employment": job.get("employment"),
        "experience": job.get("experience"),
        "work_format": job.get("work_format"),
    }
    return hashlib.sha256(
        json.dumps(relevant, sort_keys=True, ensure_ascii=False)
        .encode("utf-8")).hexdigest()


def diff_job(old, new):
    changes = []
    for field in ("title", "company", "city", "salary_raw",
                  "work_format", "employment", "experience"):
        if old.get(field) != new.get(field):
            changes.append({"field": field,
                            "old": old.get(field),
                            "new": new.get(field)})
    return changes


def merge_with_history(old_jobs, new_jobs, max_missing=3,
                       check_changes=True, mark_missing=True):
    today = now_iso()
    old_by_id = {j["id"]: j for j in old_jobs if j.get("id")}
    new_by_id = {j["id"]: j for j in new_jobs if j.get("id")}
    added, updated, unchanged = [], [], []
    seen = set()

    for uid, nj in new_by_id.items():
        seen.add(uid)
        if nj.get("_skipped"):
            if uid in old_by_id:
                old_by_id[uid]["last_seen"] = today
                old_by_id[uid]["runs_missing"] = 0
                old_by_id[uid]["is_active"] = True
            continue
        nj["last_seen"] = today
        nj["runs_seen"] = old_by_id.get(uid, {}).get("runs_seen", 0) + 1
        nj["runs_missing"] = 0
        nj["is_active"] = True
        nj["first_seen"] = old_by_id.get(uid, {}).get("first_seen", today)
        if uid not in old_by_id:
            added.append({"id": uid, "title": nj.get("title")})
        else:
            oj = old_by_id[uid]
            if check_changes and job_signature(oj) != job_signature(nj):
                updated.append({"id": uid, "title": nj.get("title"),
                                "changes": diff_job(oj, nj)})
            else:
                unchanged.append(uid)

    merged = dict(old_by_id)
    for uid, nj in new_by_id.items():
        if not nj.get("_skipped"):
            merged[uid] = nj

    removed = []
    if mark_missing:
        for uid, oj in list(merged.items()):
            if uid in seen:
                continue
            oj["is_active"] = False
            oj["runs_missing"] = oj.get("runs_missing", 0) + 1
            removed.append({"id": uid, "title": oj.get("title"),
                            "runs_missing": oj["runs_missing"]})

    to_delete = {uid for uid, j in merged.items()
                 if j.get("runs_missing", 0) >= max_missing
                 and not j.get("is_active")}
    for uid in to_delete:
        del merged[uid]

    return list(merged.values()), {
        "summary": {
            "timestamp": today,
            "total_before": len(old_jobs),
            "total_after": len(merged),
            "added": len(added), "updated": len(updated),
            "unchanged": len(unchanged), "removed": len(removed),
            "archived_deleted": len(to_delete),
        },
        "added": added, "updated": updated, "removed": removed,
    }


# ===============================================================
# СБОР С ОДНОГО URL
# ===============================================================

def scrape_jobs(args, session, all_jobs, output_path, changes_path,
                url=None, city_hint=None):
    url = url or args.url
    city_hint = city_hint if city_hint is not None else _city_from_url(url)

    try:
        html = session.get_html(url, wait_selector="body",
                                wait_ms=args.wait_ms,
                                load_more=not args.no_load_more)
        if not html:
            return all_jobs

        jobs = parse_job_cards(html, city_hint=city_hint)
        if not jobs:
            return all_jobs
        log(f"  {city_hint or '?'}: карточек {len(jobs)}")

        for i, job in enumerate(jobs):
            if not job.get("id"):
                job["id"] = job.get("url") or hashlib.md5(
                    (job.get("title", "") + str(i)).encode()).hexdigest()

        existing_ids = {j["id"] for j in all_jobs if j.get("id")}
        if args.skip_existing:
            to_fetch = [j for j in jobs if j["id"] not in existing_ids]
        else:
            to_fetch = list(jobs)
        if args.max_details > 0:
            to_fetch = to_fetch[:args.max_details]

        if not args.no_details and to_fetch:
            batch_size = args.detail_batch
            total_batches = (len(to_fetch) + batch_size - 1) // batch_size
            for batch_i in range(total_batches):
                start = batch_i * batch_size
                end = min(start + batch_size, len(to_fetch))
                log(f"  детали [{start+1}-{end}/{len(to_fetch)}]")
                for job in to_fetch[start:end]:
                    durl = job.get("url")
                    if not durl:
                        continue
                    dhtml = session.get_html(durl, wait_selector="body",
                                              wait_ms=args.wait_ms)
                    if dhtml:
                        detail = parse_job_detail(dhtml, durl)
                        if detail:
                            for key, val in detail.items():
                                if key == "id":
                                    continue
                                if not job.get(key) and val:
                                    job[key] = val
                    time.sleep(args.delay)

                if args.skip_existing:
                    for j in jobs:
                        if j["id"] in existing_ids:
                            j["_skipped"] = True
                merged, change_log = merge_with_history(
                    all_jobs, jobs, args.max_missing)
                all_jobs[:] = merged
                save_state(output_path, all_jobs, changes_path, change_log)

        if args.skip_existing:
            for j in jobs:
                if j["id"] in existing_ids:
                    j["_skipped"] = True
        merged, change_log = merge_with_history(
            all_jobs, jobs, args.max_missing)
        all_jobs[:] = merged

        if not args.no_backup and output_path.exists():
            make_backup(output_path, args.backups_dir, args.keep_backups)
        save_state(output_path, all_jobs, changes_path, change_log)

        s = change_log["summary"]
        log(f"  итого: {len(all_jobs)} (+{s['added']}/~{s['updated']})")
        return all_jobs

    except KeyboardInterrupt:
        log(f"\n  ! Ctrl+C ({city_hint or url}) — сохраняю...")
        _save_on_interrupt(output_path, all_jobs, changes_path,
                            f"scrape_interrupted:{city_hint or 'unknown'}")
        raise


# ===============================================================
# ПОИСК ГОРОДОВ
# ===============================================================

def discover_city_urls(session):
    """
    Ищет реальные slug'и городов на /vacancy/.
    Возвращает {название_города: url} или пустой dict при неудаче.
    """
    log("Поиск городских фильтров на /vacancy/...")
    html = session.get_html(f"{BASE_URL}/vacancy/",
                            wait_selector="body",
                            wait_ms=800, load_more=False)
    if not html:
        log("  ! не удалось загрузить /vacancy/")
        return {}

    soup = BeautifulSoup(html, "html.parser")
    found = {}
    for a in soup.select('a[href*="/vacancy/filter/"]'):
        href = a.get("href", "").split("?")[0].rstrip("/")
        m = re.search(r"/vacancy/filter/stazhirovki-v-([a-z0-9\-]+)$",
                      href)
        if not m:
            continue
        slug = m.group(1)
        name = _text(a).strip()
        if not name or name.lower() in ("все города", "другие города",
                                         "показать все"):
            # имя не из текста — берём из маппинга
            name = _city_name_from_slug(slug)
        found[name] = urljoin(BASE_URL, href + "/")

    log(f"  найдено на сайте: {len(found)}")
    return found


def build_full_city_list(session, args):
    """
    Возвращает список (name, url), объединяя:
    - то, что нашли на /vacancy/ (реальные URL)
    - CITY_SLUG_MAP (полный список из ТЗ)
    """
    discovered = {} if args.no_discover else discover_city_urls(session)

    result = {}
    # 1) приоритет — реальные URL с сайта
    for name, url in discovered.items():
        result[name] = url

    # 2) добавляем из CITY_SLUG_MAP, если не нашли на сайте
    for name, slug in CITY_SLUG_MAP.items():
        if name in result:
            continue
        result[name] = _build_city_url(slug)

    # 3) сортировка по названию
    items = sorted(result.items(), key=lambda x: x[0])
    log(f"  всего городов для обхода: {len(items)}")
    return items


# ===============================================================
# ОБХОД ВСЕХ ГОРОДОВ
# ===============================================================

def scrape_all_cities(args, session, all_jobs, output_path, changes_path):
    log("=" * 60)
    log("СБОР ПО ВСЕМ ГОРОДАМ")
    log("=" * 60)

    city_items = build_full_city_list(session, args)
    total_before = len(all_jobs)
    ok_cities, empty_cities, failed_cities = [], [], []
    interrupted_city = None

    try:
        for i, (name, url) in enumerate(city_items, 1):
            log(f"\n[{i}/{len(city_items)}] {name} — {url}")
            try:
                before = len(all_jobs)
                all_jobs = scrape_jobs(
                    args, session, all_jobs, output_path, changes_path,
                    url=url, city_hint=name)
                added = len(all_jobs) - before
                if added > 0:
                    ok_cities.append((name, added))
                else:
                    empty_cities.append(name)
            except KeyboardInterrupt:
                interrupted_city = name
                raise
            except Exception as e:
                failed_cities.append((name, str(e)))
                log(f"  ! ошибка: {e}")
            time.sleep(args.delay * 2)

    except KeyboardInterrupt:
        log("\n" + "=" * 60)
        log("! ОБХОД ГОРОДОВ ПРЕРВАН")
        log("=" * 60)
        log(f"  прервано на: {interrupted_city or '?'}")
        _save_on_interrupt(output_path, all_jobs, changes_path,
                            "all_cities_interrupted")
        raise

    finally:
        try:
            save_state(output_path, all_jobs, changes_path, {
                "summary": {
                    "timestamp": now_iso(),
                    "mode": "all_cities_finished",
                    "cities_total": len(city_items),
                    "cities_with_jobs": len(ok_cities),
                    "cities_empty": len(empty_cities),
                    "cities_failed": len(failed_cities),
                    "total": len(all_jobs),
                }
            })
        except Exception:
            pass

    log("\n" + "=" * 60)
    log("ИТОГ ОБХОДА ГОРОДОВ")
    log("=" * 60)
    log(f"  городов: {len(city_items)}, с вакансиями: {len(ok_cities)}, "
        f"пустых: {len(empty_cities)}, с ошибками: {len(failed_cities)}")
    log(f"  вакансий в файле: {len(all_jobs)} (было {total_before})")

    if ok_cities:
        log("\n  Города, добавившие вакансии:")
        for c, n in sorted(ok_cities, key=lambda x: -x[1]):
            log(f"    {c}: +{n}")

    if failed_cities:
        log("\n  Города с ошибками:")
        for c, err in failed_cities:
            log(f"    {c}: {err[:80]}")

    return all_jobs


# ===============================================================
# ПРОВЕРКА АКТУАЛЬНОСТИ
# ===============================================================

def check_actuality(args, session, jobs, city_items=None):
    log("Проверка актуальности сохранённых вакансий...")
    fresh_ids = set()

    if city_items is None:
        city_items = [(_city_from_url(args.url) or "?", args.url)]

    try:
        for name, cu in city_items:
            vlog(f"  свежий список: {name}")
            fresh_html = session.get_html(
                cu, wait_selector="body",
                wait_ms=min(args.wait_ms, 800),
                load_more=not args.no_load_more)
            if not fresh_html:
                continue
            for j in parse_job_cards(fresh_html, city_hint=name):
                if j.get("id"):
                    fresh_ids.add(j["id"])
            time.sleep(args.delay)
    except KeyboardInterrupt:
        log("\n  ! Ctrl+C при сборе свежих списков")
        raise

    log(f"  всего в свежих списках: {len(fresh_ids)} карточек")

    today = now_iso()
    updated = 0
    stats = {"deleted": 0, "active": 0, "restored": 0, "unchecked": 0}
    idx = 0

    try:
        for idx, job in enumerate(jobs, 1):
            jid = str(job.get("id") or "").strip()
            if not jid:
                continue
            url = job.get("url")
            if not url:
                stats["unchecked"] += 1
                continue

            if jid in fresh_ids:
                was_deleted = bool(job.get("deleted"))
                job["is_active"] = True
                job["deleted"] = False
                job["last_seen"] = today
                job.pop("deleted_at", None)
                if was_deleted:
                    stats["restored"] += 1
                stats["active"] += 1
                continue

            html = session.get_html(url, wait_selector="body",
                                     wait_ms=min(args.wait_ms, 500))
            if not html:
                stats["unchecked"] += 1
                continue

            if is_job_alive(html):
                was_deleted = bool(job.get("deleted"))
                job["is_active"] = True
                job["deleted"] = False
                job["last_seen"] = today
                job.pop("deleted_at", None)
                if was_deleted:
                    stats["restored"] += 1
                stats["active"] += 1
            else:
                if not job.get("deleted"):
                    job["deleted"] = True
                    job["deleted_at"] = today
                    job["is_active"] = False
                    updated += 1
                    stats["deleted"] += 1
                else:
                    stats["deleted"] += 1
            time.sleep(args.delay)
    except KeyboardInterrupt:
        log(f"\n  ! Ctrl+C в проверке на {idx}/{len(jobs)}")
        raise

    log(f"  Активных: {stats['active']}, удалено: {stats['deleted']}, "
        f"восстановлено: {stats['restored']}, "
        f"не проверено: {stats['unchecked']}.")
    return jobs


# ===============================================================
# СИНХРОНИЗАЦИЯ
# ===============================================================

def sync_all(args, session, jobs, output_path, changes_path):
    log("=" * 60)
    log("СИНХРОНИЗАЦИЯ: проверка + добавление новых")
    log("=" * 60)

    backup_made = False
    if jobs:
        city_items_for_check = None
        if args.all_cities:
            city_items_for_check = build_full_city_list(session, args)
        try:
            jobs = check_actuality(args, session, jobs,
                                    city_items=city_items_for_check)
        except KeyboardInterrupt:
            _save_on_interrupt(output_path, jobs, changes_path,
                                "sync_check_interrupted")
            raise

        if not args.no_backup and output_path.exists():
            make_backup(output_path, args.backups_dir, args.keep_backups)
            backup_made = True
        save_state(output_path, jobs, changes_path, {
            "summary": {
                "timestamp": now_iso(),
                "mode": "check_actuality",
                "total": len(jobs),
            }
        })

    saved_no_backup = args.no_backup
    if backup_made:
        args.no_backup = True
    try:
        if args.all_cities:
            jobs = scrape_all_cities(args, session, jobs,
                                      output_path, changes_path)
        else:
            jobs = scrape_jobs(args, session, jobs,
                                output_path, changes_path)
    finally:
        args.no_backup = saved_no_backup

    return jobs


# ===============================================================
# CLI
# ===============================================================

def parse_args():
    p = argparse.ArgumentParser(
        description="Парсер стажировок Changellenge (Playwright).")
    p.add_argument("--url", "-u", default=DEFAULT_URL)
    p.add_argument("--output", "-o", default=DEFAULT_OUTPUT)
    p.add_argument("--changes-log", default=DEFAULT_CHANGES)
    p.add_argument("--max-missing", type=int, default=DEFAULT_MAX_MISSING)

    p.add_argument("--sync", action="store_true")
    p.add_argument("--check-actual", action="store_true")
    p.add_argument("--all-cities", action="store_true")
    p.add_argument("--no-discover", action="store_true")

    p.add_argument("--skip-existing", action="store_true", default=True)
    p.add_argument("--no-skip-existing", action="store_false",
                   dest="skip_existing")
    p.add_argument("--no-merge", action="store_true")

    p.add_argument("--no-details", action="store_true")
    p.add_argument("--max-details", type=int, default=50)
    p.add_argument("--detail-batch", type=int, default=DEFAULT_DETAIL_BATCH)
    p.add_argument("--no-load-more", action="store_true")

    p.add_argument("--delay", type=float, default=DEFAULT_DELAY)
    p.add_argument("--wait-ms", type=int, default=DEFAULT_WAIT_MS)

    p.add_argument("--no-backup", action="store_true")
    p.add_argument("--backups-dir", default=DEFAULT_BACKUPS_DIR)
    p.add_argument("--keep-backups", type=int, default=DEFAULT_KEEP_BACKUPS)
    p.add_argument("--list-backups", action="store_true")
    p.add_argument("--rollback", type=int, nargs="?", const=0, default=None)

    p.add_argument("--verbose", "-v", action="store_true")
    p.add_argument("--minimized", action="store_true")
    p.add_argument("--visible", action="store_true")
    return p.parse_args()


# ===============================================================
# MAIN
# ===============================================================

def _print_summary(jobs):
    if not jobs:
        log("  (нет данных)")
        return
    log("\n" + "=" * 60)
    log("СВОДКА")
    log("=" * 60)
    log(f"  Всего вакансий: {len(jobs)}")
    log(f"  Активных: {sum(1 for j in jobs if j.get('is_active'))}, "
        f"удалено: {sum(1 for j in jobs if j.get('deleted'))}")
    log(f"  С url: {sum(1 for j in jobs if j.get('url'))}")
    log(f"  С компанией: {sum(1 for j in jobs if j.get('company'))}")
    log(f"  С городом: {sum(1 for j in jobs if j.get('city'))}")
    log(f"  С форматом: {sum(1 for j in jobs if j.get('work_format'))}")
    log(f"  С занятостью: {sum(1 for j in jobs if j.get('employment'))}")
    log(f"  С опытом: {sum(1 for j in jobs if j.get('experience'))}")
    log(f"  С зарплатой: {sum(1 for j in jobs if j.get('salary_raw'))}")
    log(f"  С описанием: {sum(1 for j in jobs if j.get('description'))}")
    log(f"  С требованиями: "
        f"{sum(1 for j in jobs if j.get('requirements'))}")
    cities = set(j.get("city") for j in jobs if j.get("city"))
    log(f"  Уникальных городов: {len(cities)}")


def main():
    global VERBOSE
    args = parse_args()
    VERBOSE = args.verbose

    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

    output_path = BASE_DIR / args.output
    changes_path = BASE_DIR / args.changes_log

    if args.list_backups:
        d = output_path.parent / args.backups_dir
        backups = sorted(d.glob(f"{output_path.stem}_*.json"),
                         key=lambda p: p.stat().st_mtime, reverse=True)
        log(f"Бэкапов: {len(backups)}")
        for i, p in enumerate(backups):
            log(f"  [{i}] {p.name}")
        return

    if args.rollback is not None:
        d = output_path.parent / args.backups_dir
        backups = sorted(d.glob(f"{output_path.stem}_*.json"),
                         key=lambda p: p.stat().st_mtime, reverse=True)
        if 0 <= args.rollback < len(backups):
            output_path.write_bytes(backups[args.rollback].read_bytes())
            log(f"Откат к {backups[args.rollback].name}")
        return

    if not HAS_PLAYWRIGHT:
        log("Playwright не установлен.")
        log("Установи: pip install playwright && playwright install chromium")
        return

    log("=" * 60)
    log("ПАРСЕР СТАЖИРОВОК CHANGELLENGE")
    log("=" * 60)

    session = BrowserSession()
    if not session.start(headless=not (args.visible or args.minimized),
                          minimized=args.minimized):
        return

    jobs = []
    try:
        if args.check_actual and not args.sync and not args.all_cities:
            jobs = load_previous(output_path)
            if not jobs:
                log("Файл пуст — нечего проверять.")
                return
            jobs = check_actuality(args, session, jobs)
            if not args.no_backup and output_path.exists():
                make_backup(output_path, args.backups_dir, args.keep_backups)
            save_state(output_path, jobs, changes_path, {
                "summary": {"timestamp": now_iso(),
                            "mode": "check_actuality",
                            "total": len(jobs)}})
            _print_summary(jobs)
            return

        if args.sync:
            jobs = [] if args.no_merge else load_previous(output_path)
            log(f"загружено {len(jobs)} сохранённых.")
            jobs = sync_all(args, session, jobs, output_path, changes_path)
            _print_summary(jobs)
            return

        if args.all_cities:
            jobs = [] if args.no_merge else load_previous(output_path)
            log(f"загружено {len(jobs)} сохранённых.")
            jobs = scrape_all_cities(args, session, jobs,
                                      output_path, changes_path)
            _print_summary(jobs)
            return

        jobs = [] if args.no_merge else load_previous(output_path)
        log(f"загружено {len(jobs)} сохранённых.")
        jobs = scrape_jobs(args, session, jobs, output_path, changes_path)
        _print_summary(jobs)

    except KeyboardInterrupt:
        log("\n" + "=" * 60)
        log("! ПРЕРВАНО (Ctrl+C)")
        log("=" * 60)
        _save_on_interrupt(output_path, jobs, changes_path, "main_interrupted")
        _print_summary(jobs)
        sys.exit(130)

    finally:
        session.stop()


if __name__ == "__main__":
    try:
        sys.exit(main() or 0)
    except KeyboardInterrupt:
        print("\nПрервано.", flush=True)
        sys.exit(130)
    except Exception:
        import traceback
        traceback.print_exc()
        sys.exit(1)