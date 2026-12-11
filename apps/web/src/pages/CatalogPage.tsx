import { useEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { resolveSubject } from '@tvia/contracts';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { resolveSource } from '../lib/source';
import { Badge, Card, PageHeader, Spinner } from '../components/ui';
import { budgetValue, formatDate, typeLabels } from '../lib/labels';

interface Opportunity {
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
  distanceKm?: number | null;
  sourceUrl?: string | null;
  passingScore?: number | null;
  passingScoreYear?: number | null;
  passingScoreNote?: string | null;
  requirements?: Array<{ id: string; value: string }>;
  organization?: { id: string; name: string; city?: string | null; website?: string | null } | null;
  _count?: { requirements: number };
}

const fundingLabels: Record<string, string> = {
  FREE: 'Бесплатно',
  PAID: 'Платно',
  BOTH: 'Бюджет и платно',
};

function typeBadgeClass(type: string) {
  if (type === 'HACKATHON' || type === 'PROGRAM' || type === 'EVENT') return 'badge-type-purple';
  if (type === 'OLYMPIAD' || type === 'COURSE') return 'badge-type-yellow';
  if (type === 'INTERNSHIP' || type === 'JOB') return 'badge-type-dark';
  return '';
}

function fundingBadgeClass(item: Opportunity) {
  if (item.funding === 'BOTH') return 'badge-type-yellow';
  if (item.funding === 'PAID' || item.cost > 0) return 'badge-paid';
  return 'badge-free';
}

function fundingBadgeLabel(item: Opportunity) {
  if (item.funding === 'BOTH') return fundingLabels.BOTH;
  if (item.funding === 'PAID') return fundingLabels.PAID;
  if (item.funding === 'FREE') return fundingLabels.FREE;
  if (item.type === 'INTERNSHIP' || item.type === 'JOB') return null;
  return item.cost === 0 ? 'Бесплатно' : `${item.cost} ₽`;
}

const CATALOG_STORAGE_KEY = 'tvia_catalog_state';

interface CatalogSnapshot {
  group: string;
  q: string;
  type: string;
  format: string;
  funding: string;
  institution: string;
  city: string;
  radius: string;
  area: string;
  subject: string;
  sort: string;
}

function readCatalogSnapshot(): Partial<CatalogSnapshot> | null {
  try {
    const raw = sessionStorage.getItem(CATALOG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CatalogSnapshot>;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

const normalizeText = (value: string) =>
  value.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');

function locationFilters(
  value: string | null | undefined,
  geo?: { cities: Array<{ name: string }>; regions: string[] },
) {
  if (!value || !geo) return { city: '', area: '' };
  const normalized = normalizeText(value);
  const city = geo.cities.find((item) => normalizeText(item.name) === normalized);
  if (city) return { city: city.name, area: '' };
  const region = geo.regions.find((item) => normalizeText(item) === normalized);
  if (region) return { city: '', area: region };
  return { city: '', area: '' };
}

export default function CatalogPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const snapshotRef = useRef<Partial<CatalogSnapshot> | null | undefined>(undefined);
  if (snapshotRef.current === undefined) snapshotRef.current = readCatalogSnapshot();
  const snapshot = snapshotRef.current;
  const hasStoredState = Boolean(snapshot);
  const [group, setGroup] = useState(snapshot?.group ?? 'education');
  const [q, setQ] = useState(() => searchParams.get('q') ?? snapshot?.q ?? '');
  const [type, setType] = useState(snapshot?.type ?? '');
  const [format, setFormat] = useState(snapshot?.format ?? '');
  const [funding, setFunding] = useState(snapshot?.funding ?? '');
  const [institution, setInstitution] = useState(snapshot?.institution ?? '');
  const [city, setCity] = useState(() => searchParams.get('city') ?? snapshot?.city ?? '');
  const [radius, setRadius] = useState(snapshot?.radius ?? '0');
  const [area, setArea] = useState(snapshot?.area ?? '');
  const [subject, setSubject] = useState(() => searchParams.get('subject') ?? snapshot?.subject ?? '');
  const [sort, setSort] = useState(snapshot?.sort ?? 'deadline');
  const [limit, setLimit] = useState(24);

  useEffect(() => {
    const snapshot: CatalogSnapshot = {
      group,
      q,
      type,
      format,
      funding,
      institution,
      city,
      radius,
      area,
      subject,
      sort,
    };
    try {
      sessionStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {}
  }, [group, q, type, format, funding, institution, city, radius, area, subject, sort]);

  function updateCity(next: string) {
    setCity(next);
    if (next) setArea('');
    const nextParams = new URLSearchParams(searchParams);
    if (next) nextParams.set('city', next);
    else nextParams.delete('city');
    setSearchParams(nextParams, { replace: true });
  }

  function updateSubject(next: string) {
    setSubject(next);
    const nextParams = new URLSearchParams(searchParams);
    if (next) nextParams.set('subject', next);
    else nextParams.delete('subject');
    setSearchParams(nextParams, { replace: true });
  }

  const geo = useQuery({
    queryKey: ['catalog-geo'],
    queryFn: () =>
      api.get<{ cities: Array<{ name: string; region: string }>; regions: string[]; subjects: string[] }>(
        '/opportunities/geo',
      ),
    staleTime: 60 * 60 * 1000,
  });

  const profile = useQuery({
    queryKey: ['profile'],
    queryFn: () =>
      api.get<{
        region?: string | null;
        budget?: string | null;
        preferredFormat?: string | null;
        targetEducationLevel?: string | null;
        interests?: string[] | null;
        completeness?: number;
      }>('/me/profile'),
    enabled: user?.role === 'SCHOOLCHILD' || user?.role === 'STUDENT',
    staleTime: 5 * 60 * 1000,
  });

  const profileDefaults = useMemo(() => {
    if (!profile.data) return null;
    const location = locationFilters(profile.data.region, geo.data);
    return {
      institution:
        profile.data.targetEducationLevel === 'COLLEGE'
          ? 'college'
          : profile.data.targetEducationLevel === 'UNIVERSITY'
            ? 'university'
            : '',
      format: profile.data.preferredFormat ?? '',
      funding: budgetValue(profile.data.budget),
      city: location.city,
      area: location.area,
      subject: (profile.data.interests ?? []).map(resolveSubject).find(Boolean) ?? '',
    };
  }, [profile.data, geo.data]);

  const profileDefaultsApplied = useRef(false);
  const profileFallbackStage = useRef<'none' | 'stage1' | 'stage2' | 'stage3' | 'stage4' | 'done'>('none');
  const profileQuerySettled = useRef(false);

  useEffect(() => {
    if (profileDefaultsApplied.current) return;
    if (hasStoredState) {
      profileDefaultsApplied.current = true;
      return;
    }
    if (!profile.data || geo.isLoading) return;
    profileDefaultsApplied.current = true;
    if (!profileDefaults) return;
    if (!institution && profileDefaults.institution) setInstitution(profileDefaults.institution);
    if (!format && profileDefaults.format) setFormat(profileDefaults.format);
    if (!funding && profileDefaults.funding) setFunding(profileDefaults.funding);
    if (!subject && profileDefaults.subject) setSubject(profileDefaults.subject);
    if (!city && !area) {
      if (profileDefaults.city) setCity(profileDefaults.city);
      else if (profileDefaults.area) setArea(profileDefaults.area);
    }
  }, [profile.data, geo.isLoading, profileDefaults, hasStoredState, institution, format, funding, subject, city, area]);

  function resetFilters() {
    setQ('');
    setType('');
    setFormat('');
    setFunding('');
    setInstitution('');
    setCity('');
    setRadius('0');
    setArea('');
    setSubject('');
    setSearchParams({}, { replace: true });
  }

  const filtersActive = Boolean(q || type || format || funding || institution || city || area || subject);

  useEffect(() => {
    setLimit(24);
  }, [group, q, type, format, funding, institution, city, radius, area, subject, sort]);

  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (type && group === 'education') params.set('type', type);
  if (format) params.set('format', format);
  if (funding && (group === 'education' || group === 'course')) params.set('funding', funding);
  if (institution && group === 'education') params.set('institution', institution);
  if (subject) params.set('subject', subject);
  if (area) params.set('area', area);
  if (city) {
    if (radius === '0') {
      params.set('city', city);
    } else {
      params.set('near', city);
      params.set('radius', radius);
    }
  }
  if (sort) params.set('sort', sort);
  params.set('group', group);
  params.set('limit', String(limit));

  const opportunities = useQuery({
    queryKey: ['catalog', group, q, type, format, funding, institution, city, radius, area, subject, sort, limit],
    queryFn: () =>
      api.get<{ items: Opportunity[]; total: number; page: number; limit: number; hasMore: boolean }>(
        `/opportunities?${params.toString()}`,
      ),
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    if (!profileDefaultsApplied.current || !opportunities.data) return;
    if (opportunities.isPlaceholderData) return;
    if (opportunities.data.total > 0) {
      profileQuerySettled.current = true;
      return;
    }
    if (profileQuerySettled.current) return;

    let stage = profileFallbackStage.current;
    if (stage === 'done') return;

    if (stage === 'none') {
      stage = 'stage1';
      if (institution) {
        profileFallbackStage.current = stage;
        setInstitution('');
        return;
      }
    }
    if (stage === 'stage1') {
      stage = 'stage2';
      if (subject) {
        profileFallbackStage.current = stage;
        setSubject('');
        return;
      }
    }
    if (stage === 'stage2') {
      stage = 'stage3';
      if (city || area || radius !== '0') {
        profileFallbackStage.current = stage;
        setCity('');
        setArea('');
        setRadius('0');
        return;
      }
    }
    if (stage === 'stage3') {
      stage = 'stage4';
      if (funding) {
        profileFallbackStage.current = stage;
        setFunding('');
        return;
      }
    }
    profileFallbackStage.current = 'done';
  }, [opportunities.data, opportunities.isPlaceholderData, institution, subject, city, area, radius, funding]);

  const profileFallbackPending =
    profileDefaultsApplied.current && !profileQuerySettled.current && profileFallbackStage.current !== 'done';

  return (
    <div>
      <PageHeader
        title="Каталог возможностей"
        subtitle="Образование, мероприятия, стажировки и работа: олимпиады, курсы, программы, хакатоны и реальные предложения."
      />

      {profile.data?.completeness !== 100 ? (
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 mb-4 text-sm flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold">Персонализация профиля</span>
          <span className="muted">в первую очередь влияет на предлагаемые решения в каталоге.</span>
          <Link to="/profile" className="text-link">
            Заполнить профиль
          </Link>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2 mb-4">
        <button
          onClick={() => {
            setGroup('education');
            setType('');
          }}
          className={`rounded-full px-5 py-2.5 text-sm font-semibold ${
            group === 'education' ? 'bg-[var(--color-primary)]' : 'bg-white border border-[var(--color-border)]'
          }`}
        >
          Образование
        </button>
        <button
          onClick={() => {
            setGroup('course');
            setType('');
            setInstitution('');
            setFunding('');
          }}
          className={`rounded-full px-5 py-2.5 text-sm font-semibold ${
            group === 'course' ? 'bg-[var(--color-primary)]' : 'bg-white border border-[var(--color-border)]'
          }`}
        >
          Курсы
        </button>
        <button
          onClick={() => {
            setGroup('internship');
            setType('');
            setFunding('');
          }}
          className={`rounded-full px-5 py-2.5 text-sm font-semibold ${
            group === 'internship' ? 'bg-[var(--color-primary)]' : 'bg-white border border-[var(--color-border)]'
          }`}
        >
          Стажировки
        </button>
        <button
          onClick={() => {
            setGroup('event');
            setType('');
            setFunding('');
          }}
          className={`rounded-full px-5 py-2.5 text-sm font-semibold ${
            group === 'event' ? 'bg-[var(--color-primary)]' : 'bg-white border border-[var(--color-border)]'
          }`}
        >
          Мероприятия
        </button>
        <button
          onClick={() => {
            setGroup('job');
            setType('');
            setFunding('');
          }}
          className={`rounded-full px-5 py-2.5 text-sm font-semibold ${
            group === 'job' ? 'bg-[var(--color-primary)]' : 'bg-white border border-[var(--color-border)]'
          }`}
        >
          Работа
        </button>
      </div>

      <Card className="mb-3">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="section-title">Фильтры</h2>
          <button type="button" className="btn btn-ghost text-sm" onClick={resetFilters} disabled={!filtersActive}>
            Очистить фильтры
          </button>
        </div>
        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-3">
          <input
            className="input md:col-span-2"
            placeholder={
              group === 'education'
                ? 'Поиск: олимпиада, Python, вуз…'
                : group === 'course'
                  ? 'Поиск: курс, Python, аналитика…'
                  : group === 'event'
                    ? 'Поиск: лекция, экскурсия, город…'
                    : group === 'job'
                      ? 'Поиск: вакансия, аналитика, город…'
                      : 'Поиск: стажировка, аналитика, Python…'
            }
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {group === 'education' ? (
            <select
              className="select"
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                setInstitution('');
              }}
            >
              <option value="">Все типы</option>
              <option value="OLYMPIAD">Олимпиады</option>
              <option value="CONTEST">Конкурсы</option>
              <option value="HACKATHON">Хакатоны</option>
              <option value="COURSE">Курсы</option>
              <option value="PROGRAM">Программы</option>
            </select>
          ) : null}
          {group === 'education' ? (
            <select
              className="select"
              value={institution}
              onChange={(e) => {
                setInstitution(e.target.value);
                setType('');
              }}
            >
              <option value="">Вузы и СПО</option>
              <option value="university">Вузы</option>
              <option value="college">СПО</option>
            </select>
          ) : null}
          <select className="select" value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="">Формат</option>
            <option value="ONLINE">Онлайн</option>
            <option value="OFFLINE">Офлайн</option>
            <option value="HYBRID">Гибрид</option>
          </select>
          {group === 'education' || group === 'course' ? (
            <select className="select" value={funding} onChange={(e) => setFunding(e.target.value)}>
              <option value="">Основа обучения</option>
              <option value="FREE">Бесплатно</option>
              <option value="PAID">Платно</option>
              <option value="BOTH">Бюджет и платно</option>
            </select>
          ) : null}
          <select className="select" value={subject} onChange={(e) => updateSubject(e.target.value)}>
            <option value="">Любое направление</option>
            {(geo.data?.subjects ?? []).map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <select
            className="select"
            value={area}
            onChange={(e) => {
              setArea(e.target.value);
              if (e.target.value) {
                setCity('');
                setRadius('0');
              }
            }}
          >
            <option value="">Вся область</option>
            {(geo.data?.regions ?? []).map((region) => (
              <option key={region} value={region}>
                {region}
              </option>
            ))}
          </select>
          <select
            className="select"
            value={city}
            onChange={(e) => updateCity(e.target.value)}
          >
            <option value="">Любой город</option>
            {(geo.data?.cities ?? []).map((item) => (
              <option key={item.name} value={item.name}>
                {item.name}
              </option>
            ))}
          </select>
          <select className="select" value={radius} onChange={(e) => setRadius(e.target.value)} disabled={!city}>
            <option value="0">Только этот город</option>
            <option value="50">До 50 км</option>
            <option value="100">До 100 км</option>
            <option value="250">До 250 км</option>
          </select>
        </div>
      </Card>

      <Card className="mb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="section-title">Сортировка</h2>
            <div className="text-xs muted mt-1">Меняет только порядок выдачи, а не состав подборки.</div>
          </div>
          <select
            className="select max-w-xs"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Сортировка"
          >
            <option value="deadline">По дедлайну</option>
            <option value="title">По названию</option>
            <option value="new">Новые</option>
          </select>
        </div>
      </Card>

      {opportunities.isLoading ? <Spinner /> : null}
      {opportunities.error ? <div className="text-[var(--color-danger)]">{opportunities.error.message}</div> : null}

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {(opportunities.data?.items ?? []).map((item) => {
          const fundingLabel = fundingBadgeLabel(item);
          const cityName = item.organization?.city ?? null;
          const source = resolveSource(item.sourceUrl, item.organization?.website);
          const exams = (item.requirements ?? []).map((requirement) => requirement.value);
          return (
            <article
              key={item.id}
              className="card p-5 hover:shadow-md transition-shadow flex flex-col cursor-pointer"
              onClick={() => navigate(`/catalog/${item.id}`)}
            >
              <div className="flex items-start justify-between gap-3">
                <Badge className={typeBadgeClass(item.type)}>{typeLabels[item.type] ?? item.type}</Badge>
                <div className="flex items-center gap-2">
                  {fundingLabel ? (
                    <Badge className={fundingBadgeClass(item)}>{fundingLabel}</Badge>
                  ) : null}
                </div>
              </div>
              <h2 className="text-lg font-extrabold mt-3 leading-tight">
                <Link
                  to={`/catalog/${item.id}`}
                  className="hover:underline"
                  onClick={(event) => event.stopPropagation()}
                >
                  {item.title}
                </Link>
              </h2>
              <div className="text-sm muted mt-1 flex flex-wrap items-center gap-x-1.5">
                <span>{item.organization?.name ?? 'Организатор не указан'}</span>
                {cityName ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <Link
                      to={`/catalog?city=${encodeURIComponent(cityName)}`}
                      className="font-semibold text-[var(--color-accent)] hover:underline"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {cityName}
                    </Link>
                  </>
                ) : null}
              </div>
              <p className="text-sm text-[var(--color-text)] mt-3 line-clamp-3 flex-1">{item.description}</p>
              <div className="flex flex-wrap gap-2 mt-4 text-xs muted">
                <span>{item.format === 'ONLINE' ? 'Онлайн' : item.format === 'OFFLINE' ? 'Офлайн' : 'Гибрид'}</span>
                {item.subjectArea ? <span>· {item.subjectArea}</span> : null}
                {typeof item.distanceKm === 'number' ? <span>· {item.distanceKm} км</span> : null}
                {item.educationLevel ? <span>· {item.educationLevel}</span> : null}
                {item.registrationDeadline ? <span>· до {formatDate(item.registrationDeadline)}</span> : null}
              </div>
              {item.passingScore ? (
                <div className="text-xs mt-2">
                  <span className="muted">Проходной балл{item.passingScoreYear ? ` ${item.passingScoreYear}` : ''}:</span>{' '}
                  <span className="font-bold">{item.passingScore}</span>
                </div>
              ) : item.passingScoreNote ? (
                <div className="text-xs muted mt-2">Проходной балл по общему конкурсу не установлен</div>
              ) : null}
              {exams.length > 0 ? (
                <div className="text-xs muted mt-1">Экзамены: {exams.join(', ')}</div>
              ) : null}
              {source ? (
                <div className="text-xs muted mt-3">
                  Источник:{' '}
                  <a
                    href={source.href}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[var(--color-accent)] hover:underline"
                    onClick={(event) => event.stopPropagation()}
                  >
                    {source.label}
                  </a>
                </div>
              ) : (
                <div className="text-xs muted mt-3">Источник уточняется</div>
              )}
            </article>
          );
        })}
      </div>

      {opportunities.data ? (
        <div className="text-sm muted mt-4">
          Показано {(opportunities.data.items ?? []).length} из {opportunities.data.total}
        </div>
      ) : null}

      {opportunities.data?.hasMore ? (
        <div className="mt-4 text-center">
          <button
            className="btn btn-secondary"
            onClick={() => setLimit((value) => value + 24)}
            disabled={opportunities.isFetching}
          >
            {opportunities.isFetching ? 'Загружаем…' : 'Показать ещё'}
          </button>
        </div>
      ) : null}

      {profileFallbackPending && (opportunities.data?.items.length ?? 0) === 0 ? (
        <Spinner label="Подбираем подходящие фильтры…" />
      ) : null}

      {!opportunities.isLoading && !profileFallbackPending && (opportunities.data?.items.length ?? 0) === 0 ? (
        <div className="card p-8 text-center mt-4">
          <div className="font-bold">Ничего не найдено</div>
          <div className="text-sm muted mt-1">Попробуйте изменить запрос или сбросить фильтры.</div>
          <button type="button" className="btn btn-secondary mt-4" onClick={resetFilters}>
            Сбросить фильтры
          </button>
        </div>
      ) : null}
    </div>
  );
}
