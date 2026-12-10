import json, time, urllib3, requests
urllib3.disable_warnings()

S = requests.Session()
S.verify = False
S.headers.update({
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                  "AppleWebKit/537.36 (KHTML, like Gecko) "
                  "Chrome/120.0.0.0 Safari/537.36",
    "Accept": "application/json",
    "Referer": "https://alfabank.ru/alfafuture/ichoosealfa/vacancies/",
})

BASE = "https://alfabank.ru/api/v1/alfastudents-internships/internships"

def get(url):
    try:
        r = S.get(url, timeout=20)
        return r.status_code, r
    except Exception as e:
        return -1, str(e)

def try_json(url):
    code, r = get(url)
    if code != 200:
        print(f"  HTTP {code} — {url}")
        return None
    try:
        return r.json()
    except Exception:
        print(f"  Not JSON — {url}")
        return None

# --- Шаг 1: какой лимит терпит WAF ---
print("=== Шаг 1: лимиты ===")
for lim in (10, 25, 50, 100, 150, 200, 500):
    code, _ = get(f"{BASE}?limit={lim}&type.eq=INTERNSHIP")
    print(f"  limit={lim:>3}  HTTP {code}")
    time.sleep(0.4)

# --- Шаг 2: без фильтра и с фильтром, limit=100 ---
print("\n=== Шаг 2: type.eq=INTERNSHIP vs без фильтра ===")
d_f   = try_json(f"{BASE}?limit=100")
d_ff  = try_json(f"{BASE}?limit=100&type.eq=INTERNSHIP")

def summarize(name, d):
    if not d:
        print(f"  {name}: <пусто/ошибка>")
        return
    print(f"  {name}: keys={list(d.keys())}")
    for k in ("total","count","totalCount","meta"):
        if k in d:
            print(f"      {k} = {d[k]}")
    items = d.get("data") or d.get("items") or []
    print(f"      data.len = {len(items)}")
    types = {}
    for it in items:
        t = it.get("type") or it.get("kind") or "?"
        types[t] = types.get(t, 0) + 1
    print(f"      types = {types}")

summarize("без фильтра", d_f)
summarize("type.eq=INTERNSHIP", d_ff)

# --- Шаг 3: пагинация без фильтра, limit=100 ---
print("\n=== Шаг 3: пагинация без фильтра ===")
offset, all_items, page = 0, [], 0
while True:
    page += 1
    d = try_json(f"{BASE}?limit=100&offset={offset}")
    if not d:
        break
    batch = d.get("data") or d.get("items") or []
    print(f"  page {page}  offset={offset}  got={len(batch)}")
    if not batch:
        break
    all_items.extend(batch)
    if len(batch) < 100:
        break
    offset += 100
    time.sleep(0.3)

print(f"  ВСЕГО без фильтра: {len(all_items)}")

# --- Шаг 4: ключи первого элемента ---
if all_items:
    it = all_items[0]
    print("\n=== Шаг 4: ключи первого элемента ===")
    print(json.dumps(it, ensure_ascii=False, indent=2)[:2500])

# --- Шаг 5: самые новые ---
if all_items:
    def keyf(x):
        return (x.get("publishedAt") or x.get("createdAt")
                or x.get("updatedAt") or "")
    newest = sorted(all_items, key=keyf, reverse=True)[:8]
    print("\n=== Шаг 5: 8 самых новых ===")
    for it in newest:
        print(f"  {keyf(it)}  {str(it.get('uuid',''))[:8]}  "
              f"{it.get('type','?'):<12}  {it.get('name')}")