import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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

interface AiHint {
  available: boolean;
  text: string | null;
  cached: boolean;
  elapsedMs: number;
  interests: string[];
  reason?: 'no_interests' | 'unavailable';
}

const DEMO_MODE = import.meta.env.VITE_DEMO === '1';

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
  const [kind, setKind] = useState('ALL');
  const queryClient = useQueryClient();
  const recommendations = useQuery({
    queryKey: ['recommendations'],
    queryFn: () => api.get<{ items: Recommendation[]; profileCompleteness: number }>('/me/recommendations'),
  });
  const aiHint = useQuery({
    queryKey: ['ai-hint'],
    queryFn: () => api.post<AiHint>('/ai/recommendation', { refresh: false }),
    enabled: !DEMO_MODE,
    retry: 0,
    staleTime: 5 * 60 * 1000,
  });
  const refreshHint = useMutation({
    mutationFn: () => api.post<AiHint>('/ai/recommendation', { refresh: true }),
    onSuccess: (data) => {
      queryClient.setQueryData(['ai-hint'], data);
    },
  });
  const isUpdating = aiHint.isFetching || refreshHint.isPending;

  if (recommendations.isLoading) return <Spinner label="Сопоставляем профиль с требованиями…" />;
  if (recommendations.error) return <div className="text-[var(--color-danger)]">{recommendations.error.message}</div>;

  const data = recommendations.data!;
  const kinds = [...new Set(data.items.map((item) => item.kind))].filter((key) => kindLabels[key]);
  const items = data.items.filter((item) => kind === 'ALL' || item.kind === kind);

  return (
    <div>
      <PageHeader
        title="Рекомендации"
        subtitle="Объяснимое соответствие: обязательные требования проверяются отдельно от общего балла."
        action={<Badge tone="yellow">Заполненность профиля — {data.profileCompleteness}%</Badge>}
      />

      {!DEMO_MODE ? (
        <div
          className="card p-6 mb-5 border-l-4"
          style={{ borderLeftColor: 'var(--color-accent)' }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--color-accent)]">
                ИИ-подсказка T-Via
              </div>
              <div className="text-sm muted mt-1">
                Совет с учётом профиля, навыков и баллов соответствия
              </div>
            </div>
            <button
              type="button"
              onClick={() => refreshHint.mutate()}
              disabled={isUpdating}
              aria-label="Обновить ИИ-подсказку"
              className="group inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--color-border)] bg-white px-4 py-2 text-sm font-semibold text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
            >
              {isUpdating ? (
                <span
                  className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                  aria-hidden="true"
                />
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4 transition-transform duration-300 group-hover:rotate-45"
                  aria-hidden="true"
                >
                  <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                  <path d="M21 3v6h-6" />
                </svg>
              )}
              {aiHint.isLoading
                ? 'Загружаем…'
                : refreshHint.isPending
                  ? 'Обновляем…'
                  : 'Обновить'}
            </button>
          </div>

          <div
            aria-live="polite"
            aria-atomic="true"
            className={`transition-opacity ${refreshHint.isPending ? 'opacity-60' : ''}`}
          >
            {aiHint.isLoading ? (
              <p className="text-base leading-7">ИИ подбирает формулировку…</p>
            ) : aiHint.data?.available && aiHint.data.text ? (
              <p className="text-lg leading-7">{aiHint.data.text}</p>
            ) : aiHint.data?.reason === 'no_interests' ? (
              <p className="text-sm leading-6">
                Добавьте интересы в{' '}
                <Link to="/profile" className="text-link">
                  профиле
                </Link>{' '}
                — и ИИ предложит подходящее направление.
              </p>
            ) : (
              <p className="text-sm leading-6 muted">
                ИИ-подсказка временно недоступна. Рекомендации ниже работают как обычно.
              </p>
            )}
          </div>
          {refreshHint.isError ? (
            <p className="text-xs text-[var(--color-danger)] mt-2">
              Не удалось обновить подсказку. Попробуйте ещё раз.
            </p>
          ) : null}
        </div>
      ) : null}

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
            state={{ from: '/recommendations' }}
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
    </div>
  );
}
