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
  kind: string;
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

const kindLabels: Record<string, string> = {
  UNIVERSITY: 'Вузы',
  COLLEGE: 'СПО',
  PROGRAM: 'Программы',
  COURSE: 'Курсы',
  OLYMPIAD: 'Олимпиады',
  CONTEST: 'Конкурсы',
  HACKATHON: 'Хакатоны',
  EVENT: 'Мероприятия',
  INTERNSHIP: 'Стажировки',
  JOB: 'Работа',
};

export default function RecommendationsPage() {
  const [tab, setTab] = useState('ALL');
  const [kind, setKind] = useState('ALL');
  const recommendations = useQuery({
    queryKey: ['recommendations'],
    queryFn: () => api.get<{ items: Recommendation[]; profileCompleteness: number }>('/me/recommendations'),
  });

  if (recommendations.isLoading) return <Spinner label="Сопоставляем профиль с требованиями…" />;
  if (recommendations.error) return <div className="text-[var(--color-danger)]">{recommendations.error.message}</div>;

  const data = recommendations.data!;
  const kinds = [...new Set(data.items.map((item) => item.kind))].filter((key) => kindLabels[key]);
  const items = data.items.filter(
    (item) => (tab === 'ALL' || item.status === tab) && (kind === 'ALL' || item.kind === kind),
  );

  return (
    <div>
      <PageHeader
        title="Рекомендации"
        subtitle="Объяснимое соответствие: обязательные требования проверяются отдельно от общего балла."
        action={<Badge tone="yellow">Заполненность профиля — {data.profileCompleteness}%</Badge>}
      />

      <div className="flex flex-wrap gap-2 mb-3">
        {tabs.map((item) => (
          <button
            key={item.key}
            onClick={() => setTab(item.key)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              tab === item.key
                ? 'bg-black text-white'
                : 'bg-[var(--color-surface)] text-[var(--color-text)]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {kinds.length > 1 ? (
        <div className="flex flex-wrap gap-2 mb-5">
          <button
            onClick={() => setKind('ALL')}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold border ${
              kind === 'ALL' ? 'bg-[var(--color-primary)] border-transparent' : 'bg-white border-[var(--color-border)]'
            }`}
          >
            Все направления
          </button>
          {kinds.map((key) => (
            <button
              key={key}
              onClick={() => setKind(key)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold border ${
                kind === key ? 'bg-[var(--color-primary)] border-transparent' : 'bg-white border-[var(--color-border)]'
              }`}
            >
              {kindLabels[key]}
            </button>
          ))}
        </div>
      ) : null}

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {items.map((item) => (
          <Link
            key={item.opportunity.id}
            to={`/catalog/${item.opportunity.id}`}
            className="card p-6 flex flex-col min-h-[300px] transition-colors hover:bg-[var(--color-surface-hover)]"
          >
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <Badge>{typeLabels[item.opportunity.type] ?? item.opportunity.type}</Badge>
              <Badge>
                {statusLabels[item.status] ?? item.status}
              </Badge>
            </div>

            <div className="text-xl font-extrabold leading-tight">
              {item.opportunity.title}
            </div>
            <div className="text-sm text-black mt-2">
              {item.opportunity.organization?.name ?? 'Организатор'} · {item.opportunity.category}
            </div>
            {item.deadlineDays != null ? (
              <div className="text-sm font-semibold text-[var(--color-accent)] mt-3">
                До дедлайна {item.deadlineDays} дн.
              </div>
            ) : null}

            <div className="mt-5 space-y-4 flex-1">
              <div>
                <div className="text-xs font-bold text-[var(--color-accent)] mb-1">Почему подходит</div>
                <ul className="text-sm leading-6 text-black space-y-1">
                  {(item.reasons.length > 0 ? item.reasons : ['Совпадает с вашей текущей целью.'])
                    .slice(0, 2)
                    .map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                </ul>
              </div>
              <div>
                <div className="text-xs font-bold text-[var(--color-accent)] mb-1">Что учесть</div>
                <p className="text-sm leading-6 text-black">
                  {item.gaps[0] ?? 'Обязательных пробелов нет.'}
                </p>
              </div>
            </div>

            <div className="flex items-end justify-between gap-4 mt-6">
              <div>
                <div className="text-2xl font-black">{item.score}</div>
                <div className="text-[11px] muted">балл соответствия</div>
              </div>
              <span className="text-link">
                Подробнее
              </span>
            </div>
          </Link>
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
