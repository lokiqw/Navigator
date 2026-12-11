interface DemoCard {
  id: string;
  title: string;
  description: string;
  type: string;
  category: string;
  subjectArea?: string | null;
  format: string;
  funding?: string | null;
  cost: number;
  region?: string | null;
  educationLevel?: string | null;
  registrationDeadline?: string | null;
  passingScore?: number | null;
  passingScoreYear?: number | null;
  passingScoreNote?: string | null;
  sourceUrl?: string | null;
  createdAt?: string | null;
  organization?: { id: string; name: string; type?: string | null; city?: string | null; website?: string | null } | null;
  requirements?: Array<{ id: string; importance: string; type: string; value: string; skillName?: string | null; minLevel?: number | null }>;
}

interface DemoGeo {
  cities: Array<{ name: string; region: string }>;
  regions: string[];
  subjects: string[];
  defaultRadiusKm: number;
}

const base = () => import.meta.env.BASE_URL;

let catalogCache: Promise<DemoCard[]> | null = null;
let geoCache: Promise<DemoGeo> | null = null;

function loadCatalog(): Promise<DemoCard[]> {
  if (!catalogCache) {
    catalogCache = fetch(`${base()}data/catalog.json`)
      .then((response) => response.json())
      .then((data) => data.items as DemoCard[])
      .catch((error) => {
        catalogCache = null;
        throw error;
      });
  }
  return catalogCache;
}

function loadGeo(): Promise<DemoGeo> {
  if (!geoCache) {
    geoCache = fetch(`${base()}data/geo.json`)
      .then((response) => response.json())
      .catch((error) => {
        geoCache = null;
        throw error;
      });
  }
  return geoCache;
}

const normalize = (value: string) => value.toLowerCase().replace(/ё/g, 'е');

function matchesGroup(card: DemoCard, group: string | null) {
  if (!group) return true;
  if (group === 'education') return ['OLYMPIAD', 'CONTEST', 'HACKATHON', 'COURSE', 'PROGRAM'].includes(card.type);
  if (group === 'course') return card.type === 'COURSE';
  if (group === 'internship') return card.type === 'INTERNSHIP';
  if (group === 'event') return card.type === 'EVENT';
  if (group === 'job') return card.type === 'JOB';
  return true;
}

function filterCards(cards: DemoCard[], params: URLSearchParams, geo: DemoGeo): DemoCard[] {
  const q = params.get('q');
  const group = params.get('group');
  const type = params.get('type');
  const format = params.get('format');
  const funding = params.get('funding');
  const institution = params.get('institution');
  const subject = params.get('subject');
  const area = params.get('area');
  const city = params.get('city');
  const near = params.get('near');
  const open = params.get('open');

  const regionCities = area ? new Set(geo.cities.filter((item) => item.region === area).map((item) => item.name)) : null;
  const terms = q ? normalize(q).split(/\s+/).filter(Boolean) : [];

  return cards.filter((card) => {
    if (!matchesGroup(card, group)) return false;
    if (type && group === 'education' && card.type !== type) return false;
    if (format && card.format !== format) return false;
    if (funding === 'FREE' && !['FREE', 'BOTH'].includes(card.funding ?? '')) return false;
    if (funding === 'PAID' && !['PAID', 'BOTH'].includes(card.funding ?? '')) return false;
    if (funding === 'BOTH' && card.funding !== 'BOTH') return false;
    if (institution === 'university' && !(card.type === 'PROGRAM' && card.organization?.type === 'UNIVERSITY')) return false;
    if (institution === 'college' && !(card.type === 'PROGRAM' && card.organization?.type === 'COLLEGE')) return false;
    if (subject && card.subjectArea !== subject) return false;
    if (area && !regionCities?.has(card.organization?.city ?? '')) return false;
    if (city && card.organization?.city !== city) return false;
    if (near && card.organization?.city !== near) return false;
    if (open === 'true' && card.registrationDeadline && new Date(card.registrationDeadline) < new Date()) return false;
    if (terms.length > 0) {
      const haystack = normalize(
        [card.title, card.description, card.category, card.subjectArea ?? '', card.organization?.name ?? ''].join(' '),
      );
      if (!terms.every((term) => haystack.includes(term))) return false;
    }
    return true;
  });
}

function sortCards(cards: DemoCard[], sort: string | null) {
  const items = [...cards];
  if (sort === 'new') {
    items.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
  } else if (sort === 'title') {
    items.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
  } else {
    items.sort((a, b) => {
      const aDate = a.registrationDeadline ? new Date(a.registrationDeadline).getTime() : Number.MAX_SAFE_INTEGER;
      const bDate = b.registrationDeadline ? new Date(b.registrationDeadline).getTime() : Number.MAX_SAFE_INTEGER;
      return aDate - bDate;
    });
  }
  return items;
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function demoFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const method = (options.method ?? 'GET').toUpperCase();
  const [pathname, queryString] = path.split('?');
  const params = new URLSearchParams(queryString ?? '');
  const clean = pathname.replace(/^\/api\/v1/, '');

  if (method !== 'GET') {
    return jsonResponse({ message: 'Демо-версия на GitHub Pages: изменения недоступны' }, 501);
  }

  if (clean === '/opportunities/geo') {
    return jsonResponse(await loadGeo());
  }

  if (clean === '/opportunities') {
    const [cards, geo] = await Promise.all([loadCatalog(), loadGeo()]);
    const filtered = sortCards(filterCards(cards, params, geo), params.get('sort'));
    const limit = Math.min(Math.max(Number(params.get('limit')) || 24, 1), 60);
    const items = filtered.slice(0, limit).map((card) => ({ ...card, _count: { requirements: card.requirements?.length ?? 0 } }));
    return jsonResponse({ items, total: filtered.length, page: 1, limit, hasMore: filtered.length > limit });
  }

  if (clean.startsWith('/opportunities/')) {
    const id = clean.slice('/opportunities/'.length);
    const cards = await loadCatalog();
    const card = cards.find((item) => item.id === id);
    if (!card) return jsonResponse({ message: 'Возможность не найдена' }, 404);
    return jsonResponse(card);
  }

  return jsonResponse({ message: 'Демо-версия на GitHub Pages: серверные функции недоступны' }, 501);
}

export const DEMO_MODE = import.meta.env.VITE_DEMO === '1';
