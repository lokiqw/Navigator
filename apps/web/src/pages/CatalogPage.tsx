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
  cost: number;
  region?: string | null;
  registrationDeadline?: string | null;
  organization?: { id: string; name: string } | null;
  _count?: { requirements: number };
}

function typeBadgeClass(type: string) {
  if (type === 'HACKATHON' || type === 'PROGRAM') return 'badge-type-purple';
  if (type === 'OLYMPIAD' || type === 'COURSE') return 'badge-type-yellow';
  if (type === 'INTERNSHIP') return 'badge-type-dark';
  return '';
}

export default function CatalogPage() {
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [format, setFormat] = useState('');
  const [sort, setSort] = useState('deadline');

  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (type) params.set('type', type);
  if (format) params.set('format', format);
  if (sort) params.set('sort', sort);

  const opportunities = useQuery({
    queryKey: ['catalog', q, type, format, sort],
    queryFn: () => api.get<{ items: Opportunity[]; total: number }>(`/opportunities?${params.toString()}`),
  });

  return (
    <div>
      <PageHeader
        title="Каталог возможностей"
        subtitle="Олимпиады, курсы, программы, хакатоны и стажировки."
      />

      <Card className="mb-5">
        <div className="grid md:grid-cols-2 xl:grid-cols-5 gap-3">
          <input
            className="input md:col-span-2"
            placeholder="Поиск: олимпиада, Python, вуз…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select className="select" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Все типы</option>
            <option value="OLYMPIAD">Олимпиады</option>
            <option value="CONTEST">Конкурсы</option>
            <option value="HACKATHON">Хакатоны</option>
            <option value="COURSE">Курсы</option>
            <option value="PROGRAM">Программы</option>
            <option value="INTERNSHIP">Стажировки</option>
          </select>
          <select className="select" value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="">Формат</option>
            <option value="ONLINE">Онлайн</option>
            <option value="OFFLINE">Офлайн</option>
            <option value="HYBRID">Гибрид</option>
          </select>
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
        {(opportunities.data?.items ?? []).map((item) => (
          <Link key={item.id} to={`/catalog/${item.id}`} className="card p-5 hover:shadow-md transition-shadow flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <Badge className={typeBadgeClass(item.type)}>{typeLabels[item.type] ?? item.type}</Badge>
              <Badge className={item.cost === 0 ? 'badge-free' : 'badge-paid'}>
                {item.cost === 0 ? 'Бесплатно' : `${item.cost} ₽`}
              </Badge>
            </div>
            <h2 className="text-lg font-extrabold mt-3 leading-tight">{item.title}</h2>
            <div className="text-sm muted mt-1">{item.organization?.name ?? 'Организатор не указан'}</div>
            <p className="text-sm text-[var(--color-text)] mt-3 line-clamp-3 flex-1">{item.description}</p>
            <div className="flex flex-wrap gap-2 mt-4 text-xs muted">
              <span>{item.format === 'ONLINE' ? 'Онлайн' : item.format === 'OFFLINE' ? 'Офлайн' : 'Гибрид'}</span>
              {item.subjectArea ? <span>· {item.subjectArea}</span> : null}
              {item.registrationDeadline ? <span>· до {formatDate(item.registrationDeadline)}</span> : null}
            </div>
          </Link>
        ))}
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
