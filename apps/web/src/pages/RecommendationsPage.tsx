import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { Badge, Card, PageHeader, Spinner } from '../components/ui';
import { statusLabels, typeLabels } from '../lib/labels';

interface Recommendation {
  opportunity: {
    id: string;
    title: string;
    type: string;
    category: string;
    subjectArea?: string | null;
    organization?: { name: string } | null;
  };
  status: string;
  score: number;
  met: string[];
  gaps: string[];
  advantages: string[];
  reasons: string[];
  goalTitle?: string;
  deadlineDays?: number;
}

const tabs = [
  { key: 'ALL', label: 'Все' },
  { key: 'ELIGIBLE', label: 'Подходит' },
  { key: 'CONDITIONAL', label: 'Нужно условие' },
  { key: 'INSUFFICIENT_DATA', label: 'Мало данных' },
];

export default function RecommendationsPage() {
  const [tab, setTab] = useState('ALL');
  const recommendations = useQuery({
    queryKey: ['recommendations'],
    queryFn: () => api.get<{ items: Recommendation[]; profileCompleteness: number }>('/me/recommendations'),
  });

  if (recommendations.isLoading) return <Spinner label="Сопоставляем профиль с требованиями…" />;
  if (recommendations.error) return <div className="text-[var(--color-danger)]">{recommendations.error.message}</div>;

  const data = recommendations.data!;
  const items = tab === 'ALL' ? data.items : data.items.filter((item) => item.status === tab);

  return (
    <div>
      <PageHeader
        title="Рекомендации"
        subtitle="Объяснимое соответствие: обязательные требования проверяются отдельно от общего балла."
        action={<Badge tone="yellow">Профиль {data.profileCompleteness}%</Badge>}
      />

      <div className="flex flex-wrap gap-2 mb-5">
        {tabs.map((item) => (
          <button
            key={item.key}
            onClick={() => setTab(item.key)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              tab === item.key ? 'bg-[var(--color-primary)]' : 'bg-white border border-[var(--color-border)]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {items.map((item) => (
          <Card key={item.opportunity.id}>
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <Badge tone="yellow">{typeLabels[item.opportunity.type] ?? item.opportunity.type}</Badge>
                  <Badge
                    tone={
                      item.status === 'ELIGIBLE'
                        ? 'green'
                        : item.status === 'CONDITIONAL'
                          ? 'orange'
                          : 'yellow'
                    }
                  >
                    {statusLabels[item.status] ?? item.status}
                  </Badge>
                  {item.deadlineDays != null ? (
                    <span className="text-xs muted">до дедлайна {item.deadlineDays} дн.</span>
                  ) : null}
                </div>

                <Link to={`/catalog/${item.opportunity.id}`} className="text-xl font-extrabold hover:underline">
                  {item.opportunity.title}
                </Link>
                <div className="text-sm muted mt-1">
                  {item.opportunity.organization?.name ?? 'Организатор'} · {item.opportunity.category}
                </div>

                <div className="grid md:grid-cols-2 gap-4 mt-4">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wide muted mb-2">Почему предложено</div>
                    <ul className="space-y-1 text-sm">
                      {item.reasons.map((reason, index) => (
                        <li key={index} className="flex gap-2">
                          <span className="text-[var(--color-success)]">✓</span>
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wide muted mb-2">Что учесть</div>
                    {item.gaps.length === 0 ? (
                      <div className="text-sm text-[var(--color-success)]">Обязательных пробелов нет</div>
                    ) : (
                      <ul className="space-y-1 text-sm">
                        {item.gaps.slice(0, 5).map((gap, index) => (
                          <li key={index} className="flex gap-2">
                            <span className="text-[var(--color-warning)]">!</span>
                            <span>{gap}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>

              <div className="shrink-0 flex lg:flex-col items-center gap-3 rounded-2xl bg-[#f7f7f5] p-4 min-w-28">
                <div className="text-3xl font-black">{item.score}</div>
                <div className="text-[11px] muted text-center">балл соответствия</div>
                <Link to={`/catalog/${item.opportunity.id}`} className="btn btn-secondary text-xs">
                  Открыть
                </Link>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="card p-8 text-center">
          <div className="font-bold">В этой категории пока пусто</div>
          <div className="text-sm muted mt-1">Заполните профиль или измените фильтр.</div>
        </div>
      ) : null}
    </div>
  );
}
