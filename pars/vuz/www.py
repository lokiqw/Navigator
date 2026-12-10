# www.py — парсер вузов с Вузопедии (Playwright + minimized + sync)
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

DEFAULT_OUTPUT         = "vuzopedia_universities.json"
DEFAULT_CHANGES        = "vuzopedia_changes.json"
DEFAULT_BACKUPS_DIR    = "vuzopedia_backups"
DEFAULT_PROFILE_DIR    = "vuzopedia_profile"
DEFAULT_DELAY          = 0.3
DEFAULT_MAX_MISSING    = 3
DEFAULT_KEEP_BACKUPS   = 10
DEFAULT_MAX_DIRECTIONS = 3
DEFAULT_WAIT_MS        = 400
DEFAULT_PAGE_TIMEOUT   = 20000
DEFAULT_SEL_TIMEOUT    = 6000
DEFAULT_INTERACTIVE_WAIT = 15000

BASE_URL = "https://vuzopedia.ru"

BLOCK_RESOURCE_TYPES = {"image", "font", "media"}

BLOCK_HOSTS = (
    "mc.yandex", "google-analytics", "googletagmanager",
    "vk.com/js", "vk.com/rtrg", "facebook.net", "facebook.com/tr",
    "youtube.com", "doubleclick", "adriver", "criteo",
    "top-fwz1", "mail.ru/counter", "an.yandex",
)

VERBOSE = False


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


# ===============================================================
# PLAYWRIGHT-СЕССИЯ
# ===============================================================

class BrowserSession:
    # ТОЛЬКО настоящие challenge-кнопки, БЕЗ "Выбрать вуз"
    _BUTTON_SELECTORS = [
        'button:has-text("Принять")',
        'button:has-text("Согласен")',
        'button:has-text("Согласна")',
        'button:has-text("Продолжить")',
        'button:has-text("Понятно")',
        'button:has-text("Хорошо")',
        'button:has-text("OK")',
        'button:has-text("Ok")',
        'a:has-text("Продолжить")',
        'a:has-text("Принять")',
        '[role="button"]:has-text("Продолжить")',
        '[data-testid*="accept"]',
        '.qrator-close',
        '.cookie-accept',
        '.cookie-agree',
        '[class*="cookie"] button',
        '[class*="challenge"] button',
    ]

    # селекторы для закрытия модалки «Поиск вузов», если она появится
    _MODAL_CLOSE_SELECTORS = [
        '.modal .close',
        '.modal button.close',
        '.modal [data-dismiss="modal"]',
        '[aria-label="Закрыть"]',
        '[aria-label="Close"]',
        '.modal__close',
        '.popup__close',
        '[class*="modal"] [class*="close"]',
    ]

    def __init__(self, user_data_dir=DEFAULT_PROFILE_DIR):
        self._pw = None
        self._context = None
        self._page = None
        self._interactive_done = False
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
                "--disable-dev-shm-usage",
                "--no-sandbox",
                "--disable-extensions",
            ],
        )
        if minimized:
            kwargs["args"].extend([
                "--window-position=-2000,-2000",
                "--window-size=800,600",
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
                route.abort()
                return
            url = req.url.lower()
            if any(h in url for h in BLOCK_HOSTS):
                route.abort()
                return
            route.continue_()
        except Exception:
            try: route.continue_()
            except Exception: pass

    def _has_challenge(self, html):
        """
        Ищем ТОЛЬКО реальные маркеры антибота.
        НЕ ищем "qrator" — это слово есть в cookie на каждой странице.
        """
        if not html:
            return False

        # 1) по <title> — самый надёжный признак
        m = re.search(r"<title[^>]*>([^<]*)</title>", html, re.I)
        if m:
            title = m.group(1).lower().strip()
            if any(t in title for t in (
                "все в порядке",
                "это временно",
                "колдуем",
                "проверка браузера",
                "just a moment",
                "access denied",
                "ddos-guard",
            )):
                return True

        # 2) по спец-маркерам (не общее "qrator")
        hard_markers = (
            "qrator_jsid",           # это ID после прохождения, его нет в обычных cookie
            "qauth_utm_v2",          # скрипт челленджа
            "challenge-platform",
            "cf-challenge",
            "ddos-guard",
            "qrator-js-challenge",
        )
        if any(m in html for m in hard_markers):
            return True

        # 3) "Колдуем над вашим запросом" — только если h1 тоже про это
        if "Колдуем над вашим запросом" in html:
            return True

        return False

    def _click_any_button(self, page):
        for sel in self._BUTTON_SELECTORS:
            try:
                btn = page.query_selector(sel)
                if btn and btn.is_visible() and btn.is_enabled():
                    # проверим, что кнопка НЕ внутри модалки поиска вузов
                    in_search_modal = btn.evaluate("""
                        (el) => {
                            let p = el;
                            for (let i = 0; i < 8; i++) {
                                if (!p) break;
                                const cls = (p.className || '').toString().toLowerCase();
                                const id = (p.id || '').toLowerCase();
                                if (cls.includes('search') || cls.includes('citymodal')
                                    || id.includes('search') || id.includes('citymodal')) {
                                    return true;
                                }
                                p = p.parentElement;
                            }
                            return false;
                        }
                    """)
                    if in_search_modal:
                        continue
                    btn.click(timeout=2000, no_wait_after=True)
                    log(f"  ✓ challenge: {sel}")
                    try:
                        page.wait_for_load_state(
                            "domcontentloaded", timeout=4000)
                    except Exception:
                        pass
                    page.wait_for_timeout(800)
                    return True
            except Exception:
                continue
        return False

    def _dismiss_modal(self, page):
        """Агрессивно закрывает модалку поиска вузов / города."""
        # 1) ESC
        try:
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
        except Exception:
            pass

        # 2) кнопки закрытия
        for sel in self._MODAL_CLOSE_SELECTORS:
            try:
                btn = page.query_selector(sel)
                if btn and btn.is_visible():
                    btn.click(timeout=1500, no_wait_after=True)
                    log(f"  ✕ закрыл модалку: {sel}")
                    page.wait_for_timeout(400)
                    return True
            except Exception:
                continue

        # 3) клик по оверлею (фон модалки)
        for sel in (".modal-backdrop", ".modal-overlay",
                    ".overlay", "[class*='overlay']"):
            try:
                ov = page.query_selector(sel)
                if ov and ov.is_visible():
                    ov.click(timeout=1000, no_wait_after=True)
                    page.wait_for_timeout(400)
                    return True
            except Exception:
                continue
        return False
    
    def _safe_content(self, page, attempts=4):
        """Безопасно забирает HTML, переживая навигацию."""
        for i in range(attempts):
            try:
                html = page.content()
                if html and len(html) > 500:
                    return html
            except Exception:
                pass
            try:
                page.wait_for_load_state("domcontentloaded", timeout=3000)
            except Exception:
                pass
            page.wait_for_timeout(600)
        return None

    def get_html(self, url, wait_selector="h1", wait_ms=DEFAULT_WAIT_MS,
                 page_timeout=DEFAULT_PAGE_TIMEOUT,
                 sel_timeout=DEFAULT_SEL_TIMEOUT,
                 retries=1, interactive=False, debug=False):
        if not self._page:
            return None

        for attempt in range(1, retries + 1):
            try:
                t_goto = time.time()
                self._page.goto(url, timeout=page_timeout,
                                wait_until="domcontentloaded")
                goto_time = time.time() - t_goto

                sel_ok = False
                if wait_selector:
                    try:
                        self._page.wait_for_selector(
                            wait_selector, timeout=sel_timeout)
                        sel_ok = True
                    except Exception:
                        pass

                if wait_ms > 0:
                    self._page.wait_for_timeout(wait_ms)

                html = self._safe_content(self._page) or ""

                if debug:
                    log(f"    [debug] goto={goto_time:.1f}с "
                        f"sel={'OK' if sel_ok else 'TIMEOUT'} "
                        f"html={len(html)} "
                        f"url={self._page.url}")

                # 1) защита от редиректа на главную / /vuzi
                current_url = self._page.url.rstrip("/")
                target_url = url.rstrip("/")
                if current_url != target_url and "vuzi" in current_url \
                        and "vuzi" not in target_url:
                    if debug:
                        log(f"    [debug] редирект с {target_url} → "
                            f"{current_url}, повторяем goto")
                    self._page.goto(url, timeout=page_timeout,
                                    wait_until="domcontentloaded")
                    self._page.wait_for_timeout(wait_ms)
                    html = self._safe_content(self._page) or html

                # 2) закрываем модалку если есть
                if any(m in html for m in ("modal", "popup", "overlay")):
                    self._dismiss_modal(self._page)
                    html = self._safe_content(self._page) or html

                # 3) челлендж — только если реально он
                if self._has_challenge(html):
                    if debug:
                        log("    [debug] найден challenge → клик")
                    if self._click_any_button(self._page):
                        html = self._safe_content(self._page) or html

                # 4) interactive — один раз за сессию
                if interactive and not self._interactive_done \
                        and self._has_challenge(html):
                    log(f"  ⏸  interactive: "
                        f"{DEFAULT_INTERACTIVE_WAIT//1000} сек на ручное...")
                    try:
                        self._page.wait_for_timeout(DEFAULT_INTERACTIVE_WAIT)
                    except Exception:
                        pass
                    self._click_any_button(self._page)
                    self._interactive_done = True
                    html = self._safe_content(self._page) or html

                if debug:
                    m = re.search(r"<title[^>]*>([^<]*)</title>", html)
                    if m:
                        log(f"    [debug] title: {m.group(1)[:80]}")
                    vuz_n = len(re.findall(r'href="[^"]*/vuz/\d+', html))
                    log(f"    [debug] ссылок /vuz/: {vuz_n}")

                if html and len(html) > 1000:
                    return html

            except Exception as e:
                log(f"  ! {url} (попытка {attempt}/{retries}): "
                    f"{type(e).__name__}: {e}")
                if attempt < retries:
                    time.sleep(1)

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
        except Exception:
            pass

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
        except Exception:
            pass


# ===============================================================
# ХЕЛПЕРЫ
# ===============================================================

def _text(el):
    return el.get_text(" ", strip=True) if el else ""

def _find_first(soup, selectors, default=""):
    for sel in selectors:
        el = soup.select_one(sel)
        if el:
            t = _text(el)
            if t:
                return t
    return default

def _slug_from_url(url):
    m = re.search(r"/vuz/(\d+)", url)
    return m.group(1) if m else None

def _is_garbage(v):
    v = (v or "").strip()
    if not v: return True
    if v in ("***", "—", "-", "?", "n/a", "N/A", "undefined", "null"):
        return True
    if len(v) < 2: return True
    if set(v) <= {"*", " "}: return True
    return False


EXAM_SUBJECTS = [
    "русский", "математика", "информатика", "физика", "химия",
    "биология", "история", "обществознание", "иностранный",
    "литература", "география", "творческое", "профессиональное",
]

KNOWN_CITIES = [
    "Москва", "Санкт-Петербург", "Новосибирск", "Екатеринбург",
    "Казань", "Нижний Новгород", "Челябинск", "Красноярск",
    "Самара", "Уфа", "Ростов-на-Дону", "Омск", "Краснодар",
    "Воронеж", "Пермь", "Волгоград", "Саратов", "Тюмень",
    "Тольятти", "Барнаул", "Ижевск", "Махачкала", "Хабаровск",
    "Ульяновск", "Иркутск", "Томск", "Владивосток", "Ярославль",
    "Кемерово", "Тула", "Оренбург", "Калининград", "Сочи",
    "Ставрополь", "Белгород", "Сургут", "Владимир", "Чита",
]

SOCIAL_BLACKLIST = (
    "youtube.com", "youtu.be", "vk.com", "t.me", "telegram.me",
    "telegram.org", "dzen.ru", "zen.yandex", "instagram.com",
    "facebook.com", "twitter.com", "x.com", "tiktok.com", "ok.ru",
    "whatsapp.com", "viber.com", "metrika.yandex", "google-analytics",
    "googletagmanager", "doubleclick", "adriver", "criteo",
    "top-fwz1", "mc.yandex", "i.vuzopedia.ru", "vuzopedia.ru",
)

# Регекс на "похоже на домен вуза" (используется для текстов ссылок)
DOMAIN_RE = re.compile(r"\b([a-z0-9][a-z0-9\-]{1,30}\.(?:ru|рф|com|su|edu)(?:/\S*)?)\b", re.I)


# ===============================================================
# ПАРСИНГ
# ===============================================================

def parse_university_list(html):
    if not html:
        return []
    soup = BeautifulSoup(html, "html.parser")
    links = set()
    for a in soup.select('a[href*="/vuz/"]'):
        href = a.get("href", "").split("?")[0]
        if re.match(r"^/vuz/\d+$", href):
            links.add(urljoin(BASE_URL, href))
    return sorted(links)


def _extract_website(soup):
    """
    Многоуровневый поиск официального сайта вуза.
    Возвращает строку URL или ''.
    """
    def _is_ok(href):
        if not href or not href.startswith("http"):
            return False
        low = href.lower()
        if any(s in low for s in SOCIAL_BLACKLIST):
            return False
        return bool(re.search(r"\.(ru|рф|com|su|edu)(/|$|\?)", low))

    # 1) ссылка рядом с текстом "Официальный сайт"
    for el in soup.find_all(string=re.compile(
            r"Официальн\w*\s+сайт", re.I)):
        parent = el.parent
        for cand in (parent.find("a", href=True),
                     parent.find_next("a", href=True)):
            if cand and _is_ok(cand.get("href", "")):
                return cand["href"].split("?")[0]

    # 2) есть ли в тексте страницы сам домен (например, "mgik.ru")
    body_text = soup.get_text(" ", strip=True)[:15000]
    for m in DOMAIN_RE.finditer(body_text):
        d = m.group(1).split("/")[0].lower()
        if any(s in d for s in ("vuzopedia", "yandex", "google", "youtube")):
            continue
        # домен вуза обычно 4-30 символов, не .yandex.ru, не соцсети
        if re.match(r"^[a-z][a-z0-9\-]{2,28}\.(ru|рф|com|su|edu)$", d):
            return "https://" + d

    # 3) типовые контейнеры
    for sel in ("a[itemprop='url']",
                ".vuz-contacts a[href^='http']",
                ".vuz-info a[href^='http']",
                ".contacts a[href^='http']",
                ".sidebar a[href^='http']",
                ".info-block a[href^='http']"):
        for a in soup.select(sel):
            if _is_ok(a.get("href", "")):
                return a["href"].split("?")[0]

    return ""


def _extract_achievements(soup):
    """Ищет блок «индивидуальные достижения» на карточке вуза."""
    achievements = []

    # 1) секция с заголовком «достижен…»
    for h in soup.find_all(["h2", "h3", "h4", "h5", "strong", "b"]):
        ht = _text(h).lower()
        if "достижен" not in ht:
            continue
        container = h.find_parent(["section", "div", "article", "table"])
        if not container:
            continue

        # таблица
        for table in container.find_all("table"):
            headers = [_text(th).lower() for th in table.find_all("th")]
            for row in table.find_all("tr")[1:]:
                cells = [_text(td) for td in row.find_all("td")]
                if not cells or all(_is_garbage(c) for c in cells):
                    continue
                item = (dict(zip(headers, cells)) if headers
                        else {"achievement": cells[0],
                              "points": cells[-1]})
                achievements.append(item)

        # список
        if not achievements:
            for li in container.select("ul li, ol li"):
                t = _text(li)
                if 5 < len(t) < 300 and (
                        re.search(r"\d+\s*балл", t)
                        or "олимпиад" in t.lower()):
                    achievements.append({"text": t})

        if achievements:
            break

    return achievements


def parse_university_page(html, url):
    if not html:
        return None
    soup = BeautifulSoup(html, "html.parser")

    slug = _slug_from_url(url)
    if not slug:
        m = re.search(r"/vuz/([a-z0-9\-]+)/?$", url)
        slug = m.group(1) if m else url
    if not slug:
        return None

    name = _find_first(soup, ["h1"])
    if not name or "Колдуем" in name:
        return None

    short_name = ""
    og_title_meta = soup.find("meta", property="og:title")
    if og_title_meta:
        m = re.search(r"\(([А-ЯA-Z][^)]{1,20})\)",
                      og_title_meta.get("content", ""))
        if m:
            short_name = m.group(1).strip()
    if not short_name:
        short_name = name

    logo = ""
    og_img = soup.find("meta", property="og:image")
    if og_img:
        logo = og_img.get("content", "")

    body_text = soup.get_text(" ", strip=True)

    # city
    city = ""
    bc = soup.select_one(".real_breadcrumbs")
    if bc:
        for a in bc.find_all("a"):
            href = a.get("href", "")
            if "/vuzi/" in href:
                t = _text(a)
                if t and t.lower() not in ("вузы", "все вузы"):
                    city = t
                    break
    if not city:
        for c in KNOWN_CITIES:
            if c in body_text[:3000]:
                city = c
                break

    # type
    type_val = ""
    m = re.search(r"\b(Государственный|Государственная|"
                  r"Частный|Частная|"
                  r"Муниципальный|Муниципальная)\b", body_text)
    if m:
        type_val = m.group(1)

    # website
    website = _extract_website(soup)

    # directions
    direction_links = set()
    for a in soup.select('a[href*="/napr/"]'):
        href = a.get("href", "").split("?")[0]
        if re.match(r"^/vuz/\d+/napr/\d+$", href):
            direction_links.add(urljoin(BASE_URL, href))

    # achievements прямо со страницы вуза
    achievements = _extract_achievements(soup)

    # description / founded
    description = ""
    desc_meta = soup.find("meta", attrs={"name": "description"})
    if desc_meta:
        description = desc_meta.get("content", "")

    founded = None
    m = re.search(r"[Оо]снован[а-я]*\s+(?:в\s+)?(1[89]\d{2}|20\d{2})",
                  body_text)
    if m:
        founded = int(m.group(1))

    return {
        "id": str(slug),
        "url": url,
        "name": name,
        "short_name": short_name,
        "city": city,
        "type": type_val,
        "website": website,
        "logo": logo,
        "description": description,
        "founded": founded,
        "directions": sorted(direction_links),
        "directions_data": [],
        "individual_achievements": achievements,
    }


def parse_direction_page(html, url):
    if not html:
        return None
    soup = BeautifulSoup(html, "html.parser")

    m = re.search(r"/vuz/(\d+)(?:/napr/(\d+))?", url)
    vuz_id = int(m.group(1)) if m and m.group(1) else None
    napr_id = int(m.group(2)) if m and m.group(2) else None
    excluded = {vuz_id, napr_id} - {None}

    d = {
        "url": url,
        "code": "",
        "name": _find_first(soup, ["h1"]),
        "form": "",
        "budget_places": None,
        "paid_places": None,
        "price_rub": None,
        "exams": [],
        "passing_scores": {},
    }

    m = re.search(r"\b(\d{2}\.\d{2}\.\d{2})\b", d["name"] or "")
    if m:
        d["code"] = m.group(1)

    # --- exams ---
    exams = []
    # таблица с заголовком
    for table in soup.find_all("table"):
        header_text = " ".join(_text(th).lower()
                                for th in table.find_all("th"))
        if not any(k in header_text for k in
                   ("предмет", "дисциплин", "экзамен", "егэ", "испытани")):
            continue
        for row in table.find_all("tr")[1:]:
            for cell in row.find_all(["td", "th"]):
                t = _text(cell).lower()
                if len(t) > 100:
                    continue
                for subj in EXAM_SUBJECTS:
                    if subj in t and subj.capitalize() not in exams:
                        exams.append(subj.capitalize())
        if exams:
            break
    if not exams:
        for h in soup.find_all(["h2", "h3", "h4", "strong", "b", "p"]):
            t = _text(h).lower()
            if not any(k in t for k in
                       ("вступительн", "экзамен", "егэ", "испытани")):
                continue
            parent = h.find_parent(["section", "div", "ul"]) or h
            chunk = _text(parent)
            if len(chunk) > 2000:
                continue
            for subj in EXAM_SUBJECTS:
                if subj in chunk.lower() and subj.capitalize() not in exams:
                    exams.append(subj.capitalize())
            if exams:
                break
    if not exams:
        full = soup.get_text(" ", strip=True)
        m = re.search(r"(?:ЕГЭ|Вступительные)[^.]{0,300}", full, re.I)
        if m:
            for subj in EXAM_SUBJECTS:
                if subj in m.group(0).lower() \
                        and subj.capitalize() not in exams:
                    exams.append(subj.capitalize())
    if len(exams) >= 8:
        exams = []
    d["exams"] = exams

    # --- passing_scores ---
    for table in soup.find_all("table"):
        header_text = " ".join(_text(th).lower()
                                for th in table.find_all("th"))
        if not any(k in header_text for k in
                   ("проходной", "балл", "год", "бюджет", "платно")):
            continue
        rows = []
        for row in table.find_all("tr")[1:]:
            cells = [_text(td) for td in row.find_all("td")]
            if not cells:
                continue
            nums = []
            for c in cells:
                c_stripped = c.strip()
                if not re.match(r"^\d{1,3}$", c_stripped):
                    continue
                n = int(c_stripped)
                if n in excluded:
                    continue
                if 100 <= n <= 400:
                    nums.append(n)
            if not nums:
                continue
            if all(n in excluded for n in nums):
                continue
            rows.append(nums)
        if rows:
            d["passing_scores"]["table"] = rows
            break

    full = soup.get_text(" ", strip=True)
    m = re.search(r"[Бб]юджетн[а-я]*\s+мест[а-я]*[:\s]+(\d{1,4})", full)
    if m:
        d["budget_places"] = int(m.group(1))
    m = re.search(r"[Пп]латн[а-я]*\s+мест[а-я]*[:\s]+(\d{1,4})", full)
    if m:
        d["paid_places"] = int(m.group(1))
    m = re.search(r"(?:стоимость|цена)[^0-9]{0,30}(\d{3,7})\s*(?:руб|₽)",
                  full, re.I)
    if m:
        d["price_rub"] = int(m.group(1))

    return d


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
            unis = data
        elif isinstance(data, dict):
            unis = data.get("universities", [])
        else:
            return []
        log(f"Загружено {len(unis)} вузов из {path}")
        return unis
    except Exception as e:
        log(f"Не удалось прочитать {path}: {e}")
        return []


def save_state(output_path, universities, changes_path=None, change_log=None):
    payload = {
        "meta": {
            "source": "vuzopedia.ru",
            "saved_at": now_iso(),
            "count": len(universities),
        },
        "universities": universities,
    }
    tmp = output_path.with_suffix(output_path.suffix + ".tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2),
                   encoding="utf-8")
    tmp.replace(output_path)

    if changes_path and change_log:
        with changes_path.open("a", encoding="utf-8") as f:
            f.write(json.dumps(change_log, ensure_ascii=False) + "\n")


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


def university_signature(uni):
    relevant = {
        "name": uni.get("name"),
        "city": uni.get("city"),
        "type": uni.get("type"),
        "website": uni.get("website"),
        "directions": sorted(
            d.get("url", "") for d in uni.get("directions_data", [])),
        "achievements": sorted(
            json.dumps(a, sort_keys=True, ensure_ascii=False)
            for a in uni.get("individual_achievements", [])),
    }
    return hashlib.sha256(
        json.dumps(relevant, sort_keys=True, ensure_ascii=False)
        .encode("utf-8")).hexdigest()


def diff_university(old, new):
    changes = []
    for field in ["name", "city", "type", "website"]:
        if old.get(field) != new.get(field):
            changes.append({"field": field,
                            "old": old.get(field),
                            "new": new.get(field)})
    return changes


def merge_with_history(old_unis, new_unis, max_missing, mark_missing=True):
    today = now_iso()
    old_by_id = {u["id"]: u for u in old_unis if u.get("id")}
    new_by_id = {u["id"]: u for u in new_unis if u.get("id")}
    added, updated, unchanged, seen = [], [], [], set()

    for uid, nu in new_by_id.items():
        seen.add(uid)
        if nu.get("_skipped"):
            if uid in old_by_id:
                old_by_id[uid]["last_seen"] = today
                old_by_id[uid]["runs_missing"] = 0
                old_by_id[uid]["is_active"] = True
            continue
        nu["last_seen"] = today
        nu["runs_seen"] = old_by_id.get(uid, {}).get("runs_seen", 0) + 1
        nu["runs_missing"] = 0
        nu["is_active"] = True
        nu["first_seen"] = old_by_id.get(uid, {}).get("first_seen", today)

        if uid not in old_by_id:
            added.append({"id": uid, "name": nu.get("name")})
        else:
            ou = old_by_id[uid]
            if university_signature(ou) != university_signature(nu):
                updated.append({"id": uid, "name": nu.get("name"),
                                "changes": diff_university(ou, nu)})
            else:
                unchanged.append(uid)

    removed = []
    for uid, ou in old_by_id.items():
        if uid in seen:
            continue
        if mark_missing:
            ou["is_active"] = False
            ou["runs_missing"] = ou.get("runs_missing", 0) + 1
            removed.append({"id": uid, "name": ou.get("name")})

    merged = dict(old_by_id)
    for uid, nu in new_by_id.items():
        if not nu.get("_skipped"):
            merged[uid] = nu

    to_delete = {uid for uid, u in merged.items()
                 if u.get("runs_missing", 0) >= max_missing
                 and not u.get("is_active")}
    for uid in to_delete:
        del merged[uid]

    return list(merged.values()), {
        "summary": {
            "timestamp": today,
            "total_before": len(old_unis),
            "total_after": len(merged),
            "parsed_this_run": len([u for u in new_unis
                                    if not u.get("_skipped")]),
            "added": len(added),
            "updated": len(updated),
            "unchanged": len(unchanged),
            "removed": len(removed),
            "archived_deleted": len(to_delete),
        },
        "added": added, "updated": updated, "removed": removed,
    }


# ===============================================================
# СБОР
# ===============================================================

def scrape_batch(args, session, old_ids, all_unis, output_path, changes_path,
                 skip_backup=False):
    new_list, parsed, skipped = [], 0, 0
    interrupted, flushed, backup_made = False, 0, skip_backup
    t_start = time.time()

    def save_progress():
        nonlocal flushed, backup_made
        slice_ = new_list[flushed:]
        if not slice_:
            return False
        merged, change_log = merge_with_history(
            all_unis, slice_, args.max_missing, mark_missing=False)
        all_unis[:] = merged
        if not args.no_backup and output_path.exists() and not backup_made:
            make_backup(output_path, args.backups_dir, args.keep_backups)
            backup_made = True
        save_state(output_path, all_unis, changes_path, change_log)
        flushed = len(new_list)
        return True

    try:
        log(f"\n=== Сбор вузов (нужно {args.count} новых) ===")

        t0 = time.time()
        catalog_html = session.get_html(
            f"{BASE_URL}/vuzi",
            wait_selector="a[href*='/vuz/']",
            wait_ms=args.wait_ms,
            interactive=args.interactive,
            debug=args.debug_catalog,
        )
        links = parse_university_list(catalog_html)
        log(f"  Каталог: {len(links)} вузов ({time.time()-t0:.1f}с)")

        if not links:
            log("  ! Список пуст.")
            return new_list, False

        skip_dirs = getattr(args, "no_directions", False)

        for i, link in enumerate(links, 1):
            if parsed >= args.count:
                break
            slug = _slug_from_url(link)
            if not slug:
                continue

            if args.skip_existing and slug in old_ids:
                skipped += 1
                new_list.append({"id": slug, "_skipped": True})
                continue

            t0 = time.time()
            log(f"\n[{i}/{len(links)}] {slug}")
            uni_html = session.get_html(
                link,
                wait_selector="h1",
                wait_ms=args.wait_ms,
                interactive=args.interactive,
            )
            uni = parse_university_page(uni_html, link)
            if uni is None:
                continue

            if not skip_dirs:
                for dlink in uni["directions"][:args.max_directions]:
                    d_html = session.get_html(
                        dlink,
                        wait_selector="h1",
                        wait_ms=args.wait_ms,
                        interactive=False,
                    )
                    d = parse_direction_page(d_html, dlink)
                    if d:
                        uni["directions_data"].append(d)
                    time.sleep(DEFAULT_DELAY)

            new_list.append(uni)
            parsed += 1
            log(f"  [{parsed}] dirs={len(uni['directions_data'])} "
                f"ach={len(uni['individual_achievements'])} "
                f"city={bool(uni['city'])} "
                f"site={bool(uni['website'])} "
                f"({time.time()-t0:.1f}с)  {uni['name']}")

            if args.save_every > 0 and parsed % args.save_every == 0:
                if save_progress():
                    log(f"    (промежуточно: {len(all_unis)} в файле)")

            time.sleep(DEFAULT_DELAY)

    except KeyboardInterrupt:
        log("\n  ! Ctrl+C")
        interrupted = True

    if save_progress() and interrupted:
        log(f"  Сохранено после Ctrl+C: {len(all_unis)}")

    log(f"\n  Итог: распарсено={parsed}, скип={skipped}, "
        f"время={time.time()-t_start:.1f}с"
        + (" [прервано]" if interrupted else ""))
    return new_list, interrupted


# ===============================================================
# АКТУАЛЬНОСТЬ / СИНХРОНИЗАЦИЯ
# ===============================================================

def check_actuality(args, session, universities):
    log("Проверка актуальности: загрузка каталога...")
    catalog_html = session.get_html(
        f"{BASE_URL}/vuzi",
        wait_selector="a[href*='/vuz/']",
        wait_ms=args.wait_ms,
        interactive=args.interactive,
        debug=args.debug_catalog,
    )
    links = parse_university_list(catalog_html)
    fresh = {_slug_from_url(u) for u in links if _slug_from_url(u)}

    if not fresh:
        log("  ! Каталог пуст — проверка ПРОПУЩЕНА")
        return universities

    log(f"  Актуальных slug: {len(fresh)}")

    today = now_iso()
    updated = 0
    stats = {"deleted": 0, "active": 0, "restored": 0}

    for u in universities:
        uid = u.get("id")
        if not uid:
            continue
        if uid not in fresh:
            if not u.get("deleted"):
                u["deleted"] = True
                u["deleted_at"] = today
                u["is_active"] = False
                updated += 1
                stats["deleted"] += 1
        else:
            was_deleted = bool(u.get("deleted"))
            u["is_active"] = True
            u["deleted"] = False
            u["last_seen"] = today
            u.pop("deleted_at", None)
            if was_deleted:
                stats["restored"] += 1
            stats["active"] += 1

    log(f"  Обновлено: {updated}. Активных: {stats['active']}, "
        f"удалено: {stats['deleted']}, восстановлено: {stats['restored']}.")
    return universities


def sync_all(args, session, output_path, changes_path):
    log("=" * 60)
    log("СИНХРОНИЗАЦИЯ")
    log("=" * 60)

    universities = [] if args.no_merge else load_previous(output_path)

    backup_made = False
    if universities:
        universities = check_actuality(args, session, universities)
        if not args.no_backup and output_path.exists():
            make_backup(output_path, args.backups_dir, args.keep_backups)
            backup_made = True
        save_state(output_path, universities)

    old_ids = {u["id"] for u in universities if u.get("id")}
    saved = args.skip_existing
    args.skip_existing = True
    try:
        scrape_batch(args, session, old_ids, universities,
                     output_path, changes_path, skip_backup=backup_made)
    finally:
        args.skip_existing = saved

    return universities


# ===============================================================
# CLI
# ===============================================================

def parse_args():
    p = argparse.ArgumentParser(
        description="Парсер вузов с Вузопедии.")
    p.add_argument("--count", "-c", type=int, default=10)
    p.add_argument("--output", "-o", default=DEFAULT_OUTPUT)
    p.add_argument("--changes-log", default=DEFAULT_CHANGES)
    p.add_argument("--max-missing", type=int, default=DEFAULT_MAX_MISSING)
    p.add_argument("--skip-existing", action="store_true", default=True)
    p.add_argument("--no-skip-existing", action="store_false",
                   dest="skip_existing")
    p.add_argument("--no-merge", action="store_true")
    p.add_argument("--delay", type=float, default=DEFAULT_DELAY)
    p.add_argument("--wait-ms", type=int, default=DEFAULT_WAIT_MS)
    p.add_argument("--max-directions", type=int,
                   default=DEFAULT_MAX_DIRECTIONS)
    p.add_argument("--no-directions", action="store_true")
    p.add_argument("--save-every", type=int, default=3)
    p.add_argument("--verbose", "-v", action="store_true")
    p.add_argument("--backups-dir", default=DEFAULT_BACKUPS_DIR)
    p.add_argument("--keep-backups", type=int, default=DEFAULT_KEEP_BACKUPS)
    p.add_argument("--no-backup", action="store_true")
    p.add_argument("--list-backups", action="store_true")
    p.add_argument("--rollback", type=int, nargs="?", const=0, default=None)
    p.add_argument("--check-actual", action="store_true")
    p.add_argument("--sync", action="store_true")
    p.add_argument("--visible", action="store_true")
    p.add_argument("--minimized", action="store_true",
                   help="Видимый браузер, но за пределами экрана "
                        "(обход Qrator без мешающих окон).")
    p.add_argument("--interactive", action="store_true")
    p.add_argument("--debug-catalog", action="store_true")
    return p.parse_args()


# ===============================================================
# MAIN
# ===============================================================

def main():
    global VERBOSE, DEFAULT_DELAY

    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

    args = parse_args()
    VERBOSE = args.verbose
    DEFAULT_DELAY = args.delay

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
        return

    log("=" * 60)
    log("ПАРСЕР ВУЗОВ (vuzopedia.ru)")
    log("=" * 60)

    session = BrowserSession()
    if not session.start(headless=not (args.visible or args.minimized),
                          minimized=args.minimized):
        return

    try:
        if args.debug_catalog:
            log("\n=== ДИАГНОСТИКА КАТАЛОГА ===")
            html = session.get_html(
                f"{BASE_URL}/vuzi",
                wait_selector=None,
                wait_ms=args.wait_ms,
                interactive=args.interactive,
                debug=True,
            )
            if html:
                path = BASE_DIR / "debug_vuzi.html"
                path.write_text(html, encoding="utf-8")
                log(f"  Сохранено: {path.name} ({len(html)} символов)")
            return

        if args.check_actual and not args.sync:
            universities = load_previous(output_path)
            if not universities:
                log("Файл пуст.")
                return
            universities = check_actuality(args, session, universities)
            if not args.no_backup and output_path.exists():
                make_backup(output_path, args.backups_dir, args.keep_backups)
            save_state(output_path, universities)
            _print_summary(universities)
            return

        if args.sync:
            universities = sync_all(args, session, output_path, changes_path)
            _print_summary(universities)
            return

        universities = [] if args.no_merge else load_previous(output_path)
        old_ids = ({u["id"] for u in universities if u.get("id")}
                   if args.skip_existing else set())
        scrape_batch(args, session, old_ids, universities,
                     output_path, changes_path)
        _print_summary(universities)
    finally:
        session.stop()


def _print_summary(universities):
    log("\n" + "=" * 60)
    log("СВОДКА")
    log("=" * 60)
    log(f"  Всего вузов: {len(universities)}")
    active = sum(1 for u in universities if u.get("is_active"))
    deleted = sum(1 for u in universities if u.get("deleted"))
    log(f"  Активных: {active}, удалено: {deleted}")
    log(f"  С городом: {sum(1 for u in universities if u.get('city'))}")
    log(f"  С сайтом: {sum(1 for u in universities if u.get('website'))}")
    log(f"  С типом: {sum(1 for u in universities if u.get('type'))}")
    log(f"  С направлениями: "
        f"{sum(1 for u in universities if u.get('directions_data'))}")
    log(f"  С достижениями: "
        f"{sum(1 for u in universities if u.get('individual_achievements'))}")
    total_dirs = sum(len(u.get("directions_data", [])) for u in universities)
    dirs_with_exams = sum(
        1 for u in universities for d in u.get("directions_data", [])
        if d.get("exams"))
    dirs_with_scores = sum(
        1 for u in universities for d in u.get("directions_data", [])
        if d.get("passing_scores"))
    log(f"  Направлений всего: {total_dirs}")
    log(f"  Из них с exams: {dirs_with_exams}")
    log(f"  Из них с passing_scores: {dirs_with_scores}")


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