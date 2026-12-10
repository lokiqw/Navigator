# olimpiada_parser.py — парсер всех актуальных олимпиад для 11 класса (olimpiada.ru)
# Три режима: --add-new (по умолчанию), --check-actual, --sync
# Гарантированное сохранение при Ctrl+C на любом этапе, чекпоинт после каждой страницы
import argparse
import json
import re
import sys
import time
import hashlib
from pathlib import Path
from datetime import datetime, timezone
from urllib.parse import urljoin, urlencode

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
BASE_URL = "https://olimpiada.ru"

DEFAULT_OUTPUT         = "olimpiada_11class.json"
DEFAULT_CHANGES        = "olimpiada_changes.json"
DEFAULT_BACKUPS_DIR    = "olimpiada_backups"
DEFAULT_PROFILE_DIR    = "olimpiada_profile"

DEFAULT_CLASS          = "11"
DEFAULT_PERIOD         = "year"          # year — все актуальные за год
DEFAULT_TYPE           = "any"
DEFAULT_DELAY          = 0.4
DEFAULT_MAX_MISSING    = 3
DEFAULT_KEEP_BACKUPS   = 10
DEFAULT_WAIT_MS        = 1200
DEFAULT_PAGE_TIMEOUT   = 30000
DEFAULT_SEL_TIMEOUT    = 10000
DEFAULT_DETAIL_BATCH   = 5
DEFAULT_MAX_PAGES      = 30

BLOCK_RESOURCE_TYPES = {"image", "font", "media"}
BLOCK_HOSTS = (
    "mc.yandex", "google-analytics", "googletagmanager",
    "vk.com/js", "vk.com/rtrg", "facebook.net", "facebook.com/tr",
    "youtube.com", "doubleclick", "adriver", "criteo",
    "top-fwz1", "mail.ru/counter", "an.yandex",
)

VERBOSE = False


# ===============================================================
# ЛОГИРОВАНИЕ / ВРЕМЯ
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

def _save_on_interrupt(output_path, items, changes_path, mode):
    if not items:
        log("  (нечего сохранять — список пуст)")
        return
    try:
        save_state(output_path, items, changes_path, {
            "summary": {
                "timestamp": now_iso(),
                "mode": mode,
                "total": len(items),
                "interrupted": True,
            }
        })
        log(f"  ✓ сохранено {len(items)} олимпиад в {output_path.name}")
    except Exception as e:
        log(f"  ! не удалось сохранить при прерывании: {e}")


# ===============================================================
# PLAYWRIGHT-СЕССИЯ
# ===============================================================

class BrowserSession:
    _POPUP_CLOSE_SELECTORS = [
        '[class*="cookie"] button',
        '[class*="cookie"] .close',
        'button:has-text("Принять")',
        'button:has-text("Согласен")',
        '[aria-label="Закрыть"]',
        '.modal .close',
        '.popup__close',
        '.close-button',
        'button:has-text("Понятно")',
        'button:has-text("Хорошо")',
    ]

    def __init__(self, user_data_dir=DEFAULT_PROFILE_DIR):
        self._pw = None
        self._context = None
        self._page = None
        self.user_data_dir = BASE_DIR / user_data_dir

    def start(self, headless=True, minimized=False):
        if not HAS_PLAYWRIGHT:
            log("  ! playwright не установлен.")
            log("    pip install playwright && playwright install chromium")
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

    def _dismiss_popups(self, page, rounds=2):
        closed = 0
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
                            if btn.is_visible():
                                btn.click(timeout=1000, no_wait_after=True)
                                page.wait_for_timeout(300)
                                closed_this += 1
                        except Exception:
                            continue
                except Exception:
                    continue
            closed += closed_this
            if closed_this == 0:
                break
        return closed

    def get_html(self, url, wait_selector=None, wait_ms=DEFAULT_WAIT_MS,
                 page_timeout=DEFAULT_PAGE_TIMEOUT,
                 sel_timeout=DEFAULT_SEL_TIMEOUT):
        if not self._page:
            return None
        try:
            self._page.goto(url, timeout=page_timeout,
                            wait_until="domcontentloaded")
            try:
                self._page.wait_for_load_state("networkidle", timeout=8000)
            except Exception: pass
            self._dismiss_popups(self._page)
            if wait_selector:
                try:
                    self._page.wait_for_selector(wait_selector,
                                                 timeout=sel_timeout)
                except Exception: pass
            self._page.wait_for_timeout(wait_ms)
            return self._safe_content(self._page)
        except Exception as e:
            vlog(f"  ! ошибка загрузки {url}: {e}")
            return None

    def stop(self):
        try:
            if self._page: self._page.close()
            if self._context: self._context.close()
            if self._pw: self._pw.stop()
        except Exception: pass


# ===============================================================
# ПАРСИНГ КАРТОЧЕК
# ===============================================================

def parse_olympiad_cards(html, class_hint="11"):
    """Парсит карточки олимпиад (.tl_event)."""
    if not html:
        return []
    soup = BeautifulSoup(html, "html.parser")
    cards = soup.select("#megalist .tl_event")
    if not cards:
        cards = soup.select(".tl_event")
    if not cards:
        cards = soup.select("[ev_id]")
    if not cards:
        return []

    items = []
    seen_ids = set()
    for card in cards:
        ev_act = card.get("ev_act")
        ev_id = card.get("ev_id")
        if not ev_act or not ev_id:
            continue
        oid = f"{ev_act}_{ev_id}"
        if oid in seen_ids:
            continue
        seen_ids.add(oid)

        name_el = card.select_one(
            ".tl_event_name, .event_name, .name, h3, h4, .title")
        name = _text(name_el) if name_el else ""

        url = f"{BASE_URL}/activity/{ev_act}/events/{ev_id}"
        raw_text = _text(card)[:800]

        subjects = []
        for subj in ("русский", "математика", "информатика", "физика",
                     "химия", "биология", "история", "обществознание",
                     "литература", "география", "иностранный"):
            if re.search(rf"\b{subj}", raw_text, re.I):
                subjects.append(subj.capitalize())

        # Даты (если есть)
        dates = []
        for m in re.finditer(r"\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?",
                             raw_text):
            dates.append(m.group(0))

        items.append({
            "id": oid,
            "url": url,
            "name": name or raw_text[:100],
            "class": class_hint,
            "subjects": subjects,
            "dates_raw": dates,
            "raw_text": raw_text,
            "source": "olimpiada.ru",
        })
    return items


def parse_olympiad_detail(html, url):
    """Парсит детальную страницу олимпиады."""
    if not html:
        return None
    soup = BeautifulSoup(html, "html.parser")

    detail = {
        "name": "",
        "description": "",
        "organizer": "",
        "level": "",
        "type": "",
        "subjects": [],
        "classes": [],
        "events": [],
        "official_site": "",
        "contacts": "",
        "raw_text": "",
    }

    h1 = soup.find("h1")
    if h1:
        detail["name"] = _text(h1)

    for sel in (".standart_text_block", ".description", ".about", "article"):
        el = soup.select_one(sel)
        if el:
            detail["description"] = _text(el)[:3000]
            break

    # Секции со строкой-ключом
    section_keys = {
        "организатор": "organizer",
        "уровень": "level",
        "тип": "type",
        "контакты": "contacts",
    }
    for text_node in soup.find_all(string=True):
        s = text_node.strip()
        if not s:
            continue
        low = s.lower()
        for key_ru, key_en in section_keys.items():
            if key_ru in low and not detail[key_en]:
                parent = text_node.find_parent()
                if parent:
                    detail[key_en] = _text(parent)[:300]

    full_text = soup.get_text(" ", strip=True)

    # Предметы
    subjects = []
    for subj in ("русский", "математика", "информатика", "физика",
                 "химия", "биология", "история", "обществознание",
                 "литература", "география", "иностранный"):
        if re.search(rf"\b{subj}", full_text, re.I):
            subjects.append(subj.capitalize())
    detail["subjects"] = subjects

    # Классы
    classes = []
    for m in re.finditer(r"(\d{1,2})\s*класс", full_text):
        classes.append(m.group(1))
    detail["classes"] = sorted(set(classes))

    # Этапы (таблицы)
    events = []
    for table in soup.find_all("table"):
        for row in table.find_all("tr")[1:]:
            cells = [_text(c) for c in row.find_all(["td", "th"])]
            if cells:
                events.append(cells)
    detail["events"] = events

    # Сайт
    for a in soup.select("a[href^='http']"):
        href = a.get("href", "")
        if "olimpiada.ru" not in href:
            detail["official_site"] = href
            break

    detail["raw_text"] = full_text[:5000]
    return detail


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
            return data.get("olympiads", [])
        return []
    except Exception as e:
        log(f"Не удалось прочитать {path}: {e}")
        return []


def save_state(output_path, items, changes_path=None, change_log=None):
    payload = {
        "meta": {
            "source": "olimpiada.ru",
            "saved_at": now_iso(),
            "count": len(items),
        },
        "olympiads": items,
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


def item_signature(item):
    relevant = {
        "name": item.get("name"),
        "url": item.get("url"),
        "class": item.get("class"),
        "subjects": item.get("subjects"),
        "level": item.get("level"),
        "type": item.get("type"),
    }
    return hashlib.sha256(
        json.dumps(relevant, sort_keys=True, ensure_ascii=False)
        .encode("utf-8")).hexdigest()


def diff_item(old, new):
    changes = []
    for field in ("name", "class", "subjects", "level", "type"):
        if old.get(field) != new.get(field):
            changes.append({"field": field,
                            "old": old.get(field),
                            "new": new.get(field)})
    return changes


def merge_with_history(old_items, new_items, max_missing=3,
                       check_changes=True, mark_missing=True):
    today = now_iso()
    old_by_id = {i["id"]: i for i in old_items if i.get("id")}
    new_by_id = {i["id"]: i for i in new_items if i.get("id")}
    added, updated, unchanged = [], [], []
    seen = set()

    for uid, ni in new_by_id.items():
        seen.add(uid)
        if ni.get("_skipped"):
            if uid in old_by_id:
                old_by_id[uid]["last_seen"] = today
                old_by_id[uid]["runs_missing"] = 0
                old_by_id[uid]["is_active"] = True
            continue
        ni["last_seen"] = today
        ni["runs_seen"] = old_by_id.get(uid, {}).get("runs_seen", 0) + 1
        ni["runs_missing"] = 0
        ni["is_active"] = True
        ni["first_seen"] = old_by_id.get(uid, {}).get("first_seen", today)
        if uid not in old_by_id:
            added.append({"id": uid, "name": ni.get("name")})
        else:
            oi = old_by_id[uid]
            if check_changes and item_signature(oi) != item_signature(ni):
                updated.append({"id": uid, "name": ni.get("name"),
                                "changes": diff_item(oi, ni)})
            else:
                unchanged.append(uid)

    merged = dict(old_by_id)
    for uid, ni in new_by_id.items():
        if not ni.get("_skipped"):
            merged[uid] = ni

    removed = []
    if mark_missing:
        for uid, oi in list(merged.items()):
            if uid in seen:
                continue
            oi["is_active"] = False
            oi["runs_missing"] = oi.get("runs_missing", 0) + 1
            removed.append({"id": uid, "name": oi.get("name"),
                            "runs_missing": oi["runs_missing"]})

    to_delete = {uid for uid, i in merged.items()
                 if i.get("runs_missing", 0) >= max_missing
                 and not i.get("is_active")}
    for uid in to_delete:
        del merged[uid]

    return list(merged.values()), {
        "summary": {
            "timestamp": today,
            "total_before": len(old_items),
            "total_after": len(merged),
            "added": len(added),
            "updated": len(updated),
            "unchanged": len(unchanged),
            "removed": len(removed),
            "archived_deleted": len(to_delete),
        },
        "added": added,
        "updated": updated,
        "removed": removed,
    }


# ===============================================================
# URL СТРАНИЦ
# ===============================================================

def build_list_url(args, page=None):
    params = {
        "class": args.class_num,
        "type": args.type_filter,
        "period_date": "",
        "period": args.period,
    }
    if page and page > 1:
        params["page"] = page
    return f"{BASE_URL}/activities?{urlencode(params)}"


# ===============================================================
# СБОР ВСЕХ СТРАНИЦ (карточки)
# ===============================================================

def collect_all_cards(args, session, log_prefix="  "):
    """
    Загружает все страницы пагинации и собирает карточки.
    Возвращает список карточек (уникальных по id).
    """
    all_cards = []
    seen_ids = set()
    page = 1

    while page <= DEFAULT_MAX_PAGES:
        url = build_list_url(args, page=page)
        log(f"{log_prefix}страница {page}: {url}")
        html = session.get_html(
            url,
            wait_selector="#megalist .tl_event",
            wait_ms=args.wait_ms,
        )
        if not html:
            log(f"{log_prefix}! страница {page} не загрузилась")
            break

        cards = parse_olympiad_cards(html, class_hint=args.class_num)
        if not cards:
            log(f"{log_prefix}страница {page} пуста — конец")
            break

        new_cards = [c for c in cards if c["id"] not in seen_ids]
        if not new_cards:
            log(f"{log_prefix}страница {page} не дала новых — конец")
            break

        for c in new_cards:
            seen_ids.add(c["id"])
        all_cards.extend(new_cards)
        log(f"{log_prefix}страница {page}: +{len(new_cards)} "
            f"(всего {len(all_cards)})")

        page += 1
        time.sleep(args.delay)

    return all_cards


# ===============================================================
# РЕЖИМ 1: --add-new (только добавление новых)
# ===============================================================

def run_add_new(args, session, all_items, output_path, changes_path):
    log("=" * 60)
    log("РЕЖИМ: ДОБАВЛЕНИЕ НОВЫХ")
    log("=" * 60)

    existing_ids = {i["id"] for i in all_items if i.get("id")}
    log(f"в файле уже есть: {len(existing_ids)}")

    try:
        # 1. Собрать все карточки со всех страниц
        cards = collect_all_cards(args, session)
        if not cards:
            log("! карточки не найдены")
            return all_items

        # 2. Отфильтровать существующие
        new_cards = [c for c in cards if c["id"] not in existing_ids]
        log(f"новых карточек: {len(new_cards)}")
        if not new_cards:
            log("нет новых — всё актуально")
            return all_items

        # 3. Лимит деталей
        to_process = new_cards
        if args.max_details > 0:
            to_process = to_process[:args.max_details]

        if args.no_details:
            # Без деталей — просто мерж + сохранение
            merged, change_log = merge_with_history(
                all_items, to_process, args.max_missing)
            all_items[:] = merged
            if not args.no_backup and output_path.exists():
                make_backup(output_path, args.backups_dir, args.keep_backups)
            save_state(output_path, all_items, changes_path, change_log)
            s = change_log["summary"]
            log(f"✓ итого в файле: {len(all_items)} "
                f"(+{s['added']}/~{s['updated']})")
            return all_items

        # 4. Фетч деталей батчами, сохранение после каждого батча
        batch_size = max(1, args.detail_batch)
        total_batches = (len(to_process) + batch_size - 1) // batch_size
        processed_cards = []

        for b in range(total_batches):
            start = b * batch_size
            end = min(start + batch_size, len(to_process))
            batch = to_process[start:end]
            log(f"\n  детали [{start+1}-{end}/{len(to_process)}] "
                f"(батч {b+1}/{total_batches})")

            for card in batch:
                durl = card.get("url")
                if not durl:
                    processed_cards.append(card)
                    continue
                vlog(f"    {card.get('name', '')[:60]}")
                dhtml = session.get_html(durl, wait_selector="h1",
                                          wait_ms=args.wait_ms)
                if dhtml:
                    detail = parse_olympiad_detail(dhtml, durl)
                    if detail:
                        for k, v in detail.items():
                            if not card.get(k) and v:
                                card[k] = v
                processed_cards.append(card)
                time.sleep(args.delay)

            # Мерж + сохранение после каждого батча
            merged, change_log = merge_with_history(
                all_items, processed_cards, args.max_missing)
            all_items[:] = merged
            save_state(output_path, all_items, changes_path, change_log)
            log(f"  ✓ сохранено {len(all_items)} после батча")

        # 5. Финальный бэкап + сохранение
        if not args.no_backup and output_path.exists():
            make_backup(output_path, args.backups_dir, args.keep_backups)
        save_state(output_path, all_items, changes_path, change_log)
        s = change_log["summary"]
        log(f"\n✓ итого в файле: {len(all_items)} "
            f"(+{s['added']}/~{s['updated']})")
        return all_items

    except KeyboardInterrupt:
        log("\n! Ctrl+C в --add-new — сохраняю...")
        _save_on_interrupt(output_path, all_items, changes_path,
                            "add_new_interrupted")
        raise


# ===============================================================
# РЕЖИМ 2: --check-actual (только проверка актуальности)
# ===============================================================

def run_check_actual(args, session, all_items, output_path, changes_path):
    log("=" * 60)
    log("РЕЖИМ: ПРОВЕРКА АКТУАЛЬНОСТИ")
    log("=" * 60)

    if not all_items:
        log("файл пуст — нечего проверять")
        return all_items

    log(f"проверяем: {len(all_items)} олимпиад")

    try:
        # 1. Свежий список id со всех страниц
        cards = collect_all_cards(args, session)
        fresh_ids = {c["id"] for c in cards if c.get("id")}
        log(f"свежих карточек: {len(fresh_ids)}")

        if not fresh_ids:
            log("! свежий список пуст — проверка отменена, "
                "ничего не помечаю удалённым")
            return all_items

        # 2. Обновляем статусы
        today = now_iso()
        stats = {"active": 0, "deleted": 0, "restored": 0}

        for idx, item in enumerate(all_items, 1):
            iid = str(item.get("id") or "")
            if not iid:
                continue

            if iid in fresh_ids:
                was_deleted = bool(item.get("deleted"))
                item["is_active"] = True
                item["deleted"] = False
                item["last_seen"] = today
                item.pop("deleted_at", None)
                if was_deleted:
                    stats["restored"] += 1
                    vlog(f"  [восстановлена] {item.get('name', '')[:50]}")
                stats["active"] += 1
            else:
                if not item.get("deleted"):
                    item["deleted"] = True
                    item["deleted_at"] = today
                    item["is_active"] = False
                    stats["deleted"] += 1
                    vlog(f"  [удалена] {item.get('name', '')[:50]}")
                else:
                    stats["deleted"] += 1

            # Периодическая подсказка (каждые 50)
            if idx % 50 == 0:
                vlog(f"    [{idx}/{len(all_items)}] ...")

        log(f"\n  Активных: {stats['active']}")
        log(f"  Удалено: {stats['deleted']}")
        log(f"  Восстановлено: {stats['restored']}")

        # 3. Бэкап + сохранение
        if not args.no_backup and output_path.exists():
            make_backup(output_path, args.backups_dir, args.keep_backups)
        save_state(output_path, all_items, changes_path, {
            "summary": {
                "timestamp": today,
                "mode": "check_actual",
                "total": len(all_items),
                "active": stats["active"],
                "deleted": stats["deleted"],
                "restored": stats["restored"],
            }
        })
        log(f"✓ сохранено {len(all_items)} в {output_path.name}")
        return all_items

    except KeyboardInterrupt:
        log("\n! Ctrl+C в --check-actual — сохраняю...")
        _save_on_interrupt(output_path, all_items, changes_path,
                            "check_actual_interrupted")
        raise


# ===============================================================
# РЕЖИМ 3: --sync (проверка + добавление)
# ===============================================================

def run_sync(args, session, all_items, output_path, changes_path):
    log("=" * 60)
    log("РЕЖИМ: СИНХРОНИЗАЦИЯ (проверка + добавление)")
    log("=" * 60)

    # Шаг 1: проверка
    try:
        all_items = run_check_actual(
            args, session, all_items, output_path, changes_path)
    except KeyboardInterrupt:
        _save_on_interrupt(output_path, all_items, changes_path,
                            "sync_check_interrupted")
        raise

    # Шаг 2: добавление
    try:
        all_items = run_add_new(
            args, session, all_items, output_path, changes_path)
    except KeyboardInterrupt:
        _save_on_interrupt(output_path, all_items, changes_path,
                            "sync_add_interrupted")
        raise

    return all_items


# ===============================================================
# CLI
# ===============================================================

def parse_args():
    p = argparse.ArgumentParser(
        description="Парсер всех актуальных олимпиад для 11 класса (olimpiada.ru).")
    p.add_argument("--output", "-o", default=DEFAULT_OUTPUT)
    p.add_argument("--changes-log", default=DEFAULT_CHANGES)
    p.add_argument("--class-num", default=DEFAULT_CLASS,
                   help="Класс (по умолчанию 11).")
    p.add_argument("--period", default=DEFAULT_PERIOD,
                   choices=("week", "month", "year"),
                   help="Период: week / month / year (по умолчанию year = все).")
    p.add_argument("--type-filter", default=DEFAULT_TYPE,
                   choices=("any", "ochn", "zaochn", "regs"),
                   help="Формат: any / ochn / zaochn / regs.")
    p.add_argument("--max-missing", type=int, default=DEFAULT_MAX_MISSING)

    # режимы (явные флаги)
    mode_group = p.add_mutually_exclusive_group()
    mode_group.add_argument("--add-new", action="store_true",
                            help="Только добавить новые (по умолчанию).")
    mode_group.add_argument("--check-actual", action="store_true",
                            help="Только проверить актуальность существующих.")
    mode_group.add_argument("--sync", action="store_true",
                            help="Проверка актуальности + добавление новых.")

    # совместимость со старым
    p.add_argument("--skip-existing", action="store_true", default=True,
                   help="Пропускать существующие (по умолчанию true).")
    p.add_argument("--no-skip-existing", action="store_false",
                   dest="skip_existing")
    p.add_argument("--no-merge", action="store_true",
                   help="Не мержить, начать с пустого.")

    # детали
    p.add_argument("--no-details", action="store_true",
                   help="Не загружать детали олимпиад.")
    p.add_argument("--max-details", type=int, default=0,
                   help="Сколько деталей за запуск (0 = все).")
    p.add_argument("--detail-batch", type=int, default=DEFAULT_DETAIL_BATCH,
                   help="Размер батча (сохранение после каждого).")

    # задержки
    p.add_argument("--delay", type=float, default=DEFAULT_DELAY)
    p.add_argument("--wait-ms", type=int, default=DEFAULT_WAIT_MS)

    # бэкапы
    p.add_argument("--no-backup", action="store_true")
    p.add_argument("--backups-dir", default=DEFAULT_BACKUPS_DIR)
    p.add_argument("--keep-backups", type=int, default=DEFAULT_KEEP_BACKUPS)
    p.add_argument("--list-backups", action="store_true")
    p.add_argument("--rollback", type=int, nargs="?", const=0, default=None)

    # браузер
    p.add_argument("--verbose", "-v", action="store_true")
    p.add_argument("--minimized", action="store_true")
    p.add_argument("--visible", action="store_true")
    return p.parse_args()


# ===============================================================
# MAIN
# ===============================================================

def _print_summary(items):
    if not items:
        log("  (нет данных)")
        return
    log("\n" + "=" * 60)
    log("СВОДКА")
    log("=" * 60)
    log(f"  Всего олимпиад: {len(items)}")
    log(f"  Активных: {sum(1 for i in items if i.get('is_active'))}")
    log(f"  Удалено: {sum(1 for i in items if i.get('deleted'))}")
    log(f"  С описанием: {sum(1 for i in items if i.get('description'))}")
    log(f"  С организатором: {sum(1 for i in items if i.get('organizer'))}")
    log(f"  С уровнем: {sum(1 for i in items if i.get('level'))}")
    log(f"  С предметами: {sum(1 for i in items if i.get('subjects'))}")
    log(f"  С этапами: {sum(1 for i in items if i.get('events'))}")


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
        log("pip install playwright && playwright install chromium")
        return

    # Определяем режим
    if args.sync:
        mode = "sync"
    elif args.check_actual:
        mode = "check_actual"
    else:
        mode = "add_new"  # по умолчанию

    log("=" * 60)
    log(f"ПАРСЕР ОЛИМПИАД (olimpiada.ru, {args.class_num} класс)")
    log(f"режим: {mode}, period={args.period}, type={args.type_filter}")
    log("=" * 60)

    session = BrowserSession()
    if not session.start(headless=not (args.visible or args.minimized),
                          minimized=args.minimized):
        return

    items = []
    try:
        # Загружаем файл (если не --no-merge)
        items = [] if args.no_merge else load_previous(output_path)
        if items:
            log(f"загружено {len(items)} сохранённых.")

        if mode == "check_actual":
            items = run_check_actual(
                args, session, items, output_path, changes_path)
        elif mode == "sync":
            items = run_sync(
                args, session, items, output_path, changes_path)
        else:  # add_new
            items = run_add_new(
                args, session, items, output_path, changes_path)

        _print_summary(items)

    except KeyboardInterrupt:
        log("\n" + "=" * 60)
        log("! ПРЕРВАНО (Ctrl+C)")
        log("=" * 60)
        _save_on_interrupt(output_path, items, changes_path, "main_interrupted")
        _print_summary(items)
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