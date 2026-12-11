import { useEffect, useRef, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { resolveSource } from '../lib/source';
import { Badge, Card, PageHeader, Spinner } from '../components/ui';
import { formatDate, typeLabels } from '../lib/labels';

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

export default function CatalogPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [group, setGroup] = useState('education');
  const [q, setQ] = useState(() => searchParams.get('q') ?? '');
  const [type, setType] = useState('');
  const [format, setFormat] = useState('');
  const [funding, setFunding] = useState('');
  const [institution, setInstitution] = useState('');
  const [city, setCity] = useState(() => searchParams.get('city') ?? '');
  const [radius, setRadius] = useState('0');
  const [area, setArea] = useState('');
  const [subject, setSubject] = useState(() => searchParams.get('subject') ?? '');
  const [sort, setSort] = useState('deadline');
  const [limit, setLimit] = useState(24);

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

  const profile = useQuery({
    queryKey: ['profile'],
    queryFn: () => api.get<{ targetEducationLevel?: string | null }>('/me/profile'),
    enabled: user?.role === 'SCHOOLCHILD' || user?.role === 'STUDENT',
    staleTime: 5 * 60 * 1000,
  });

  const profileInstitution =
    profile.data?.targetEducationLevel === 'COLLEGE'
      ? 'college'
      : profile.data?.targetEducationLevel === 'UNIVERSITY'
        ? 'university'
        : '';

  const profileDefaultsApplied = useRef(false);

  useEffect(() => {
    if (profileDefaultsApplied.current) return;
    if (!profile.data) return;
    profileDefaultsApplied.current = true;
    if (!institution && profileInstitution) setInstitution(profileInstitution);
  }, [profile.data, profileInstitution, institution]);

  function resetFilters() {
    setQ('');
    setType('');
    setFormat('');
    setFunding('');
    setInstitution(profileInstitution);
    setCity('');
    setRadius('0');
    setArea('');
    setSubject('');
    setSearchParams({}, { replace: true });
  }

  const filtersActive = Boolean(
    q || type || format || funding || (institution && institution !== profileInstitution) || city || area || subject,
  );

  const geo = useQuery({
    queryKey: ['catalog-geo'],
    queryFn: () =>
      api.get<{ cities: Array<{ name: string; region: string }>; regions: string[]; subjects: string[] }>(
        '/opportunities/geo',
      ),
    staleTime: 60 * 60 * 1000,
  });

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

  return (
    <div>
      <PageHeader
        title="Каталог возможностей"
        subtitle="Образование, мероприятия, стажировки и работа: олимпиады, курсы, программы, хакатоны и реальные предложения."
      />

      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 mb-4 text-sm flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold">Персонализация профиля</span>
        <span className="muted">в первую очередь влияет на предлагаемые решения в каталоге.</span>
        <Link to="/profile" className="text-link">
          Заполнить профиль
        </Link>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <button
          onClick={() => {
            setGroup('education');
            setType('');
            setInstitution(profileInstitution);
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

      {!opportunities.isLoading && (opportunities.data?.items.length ?? 0) === 0 ? (
        <div className="card p-8 text-center mt-4">
          <div className="font-bold">Ничего не найдено</div>
          <div className="text-sm muted mt-1">Попробуйте изменить запрос или фильтры.</div>
        </div>
      ) : null}
    </div>
  );
}
