import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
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
  organization?: { id: string; name: string } | null;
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
  const [group, setGroup] = useState('education');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [format, setFormat] = useState('');
  const [funding, setFunding] = useState('');
  const [sort, setSort] = useState('deadline');

  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (type && group === 'education') params.set('type', type);
  if (format) params.set('format', format);
  if (funding && group === 'education') params.set('funding', funding);
  if (sort) params.set('sort', sort);
  params.set('group', group);

  const opportunities = useQuery({
    queryKey: ['catalog', group, q, type, format, funding, sort],
    queryFn: () => api.get<{ items: Opportunity[]; total: number }>(`/opportunities?${params.toString()}`),
  });

  return (
    <div>
      <PageHeader
        title="Каталог возможностей"
        subtitle="Образование, мероприятия, стажировки и работа: олимпиады, курсы, программы, хакатоны и реальные предложения."
      />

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

      <Card className="mb-5">
        <div className="grid md:grid-cols-2 xl:grid-cols-5 gap-3">
          <input
            className="input md:col-span-2"
            placeholder={
              group === 'education'
                ? 'Поиск: олимпиада, Python, вуз…'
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
            <select className="select" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">Все типы</option>
              <option value="OLYMPIAD">Олимпиады</option>
              <option value="CONTEST">Конкурсы</option>
              <option value="HACKATHON">Хакатоны</option>
              <option value="COURSE">Курсы</option>
              <option value="PROGRAM">Программы</option>
            </select>
          ) : null}
          <select className="select" value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="">Формат</option>
            <option value="ONLINE">Онлайн</option>
            <option value="OFFLINE">Офлайн</option>
            <option value="HYBRID">Гибрид</option>
          </select>
          {group === 'education' ? (
            <select className="select" value={funding} onChange={(e) => setFunding(e.target.value)}>
              <option value="">Основа обучения</option>
              <option value="FREE">Бесплатно</option>
              <option value="PAID">Платно</option>
              <option value="BOTH">Бюджет и платно</option>
            </select>
          ) : null}
          <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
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
          return (
            <Link key={item.id} to={`/catalog/${item.id}`} className="card p-5 hover:shadow-md transition-shadow flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <Badge className={typeBadgeClass(item.type)}>{typeLabels[item.type] ?? item.type}</Badge>
                {fundingLabel ? (
                  <Badge className={fundingBadgeClass(item)}>{fundingLabel}</Badge>
                ) : null}
              </div>
              <h2 className="text-lg font-extrabold mt-3 leading-tight">{item.title}</h2>
              <div className="text-sm muted mt-1">{item.organization?.name ?? 'Организатор не указан'}</div>
              <p className="text-sm text-[var(--color-text)] mt-3 line-clamp-3 flex-1">{item.description}</p>
              <div className="flex flex-wrap gap-2 mt-4 text-xs muted">
                <span>{item.format === 'ONLINE' ? 'Онлайн' : item.format === 'OFFLINE' ? 'Офлайн' : 'Гибрид'}</span>
                {item.subjectArea ? <span>· {item.subjectArea}</span> : null}
                {item.educationLevel ? <span>· {item.educationLevel}</span> : null}
                {item.registrationDeadline ? <span>· до {formatDate(item.registrationDeadline)}</span> : null}
              </div>
            </Link>
          );
        })}
      </div>

      {!opportunities.isLoading && (opportunities.data?.items.length ?? 0) === 0 ? (
        <div className="card p-8 text-center mt-4">
          <div className="font-bold">Ничего не найдено</div>
          <div className="text-sm muted mt-1">Попробуйте изменить запрос или фильтры.</div>
        </div>
      ) : null}
    </div>
  );
}
