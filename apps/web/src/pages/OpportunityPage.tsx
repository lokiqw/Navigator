import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Badge, Button, Card, ErrorText, PageHeader, Spinner } from '../components/ui';
import { formatDate, importanceLabels, typeLabels } from '../lib/labels';
import { resolveSource } from '../lib/source';

interface Requirement {
  id: string;
  importance: string;
  type: string;
  value: string;
  skillName?: string | null;
  minLevel?: number | null;
}

interface Opportunity {
  id: string;
  title: string;
  description: string;
  type: string;
  status: string;
  category: string;
  subjectArea?: string | null;
  format: string;
  funding?: string | null;
  cost: number;
  region?: string | null;
  ageMin?: number | null;
  ageMax?: number | null;
  educationLevel?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  registrationDeadline?: string | null;
  duration?: string | null;
  results?: string | null;
  sourceUrl?: string | null;
  passingScore?: number | null;
  passingScoreYear?: number | null;
  passingScoreNote?: string | null;
  lastVerifiedAt?: string | null;
  organization?: { name: string; website?: string | null } | null;
  requirements: Requirement[];
}

const importanceOrder = ['MANDATORY', 'DESIRABLE', 'ADVANTAGE'];

export default function OpportunityPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const canGoBack = location.key !== 'default';
  const opportunity = useQuery({
    queryKey: ['opportunity', id],
    queryFn: () => api.get<Opportunity>(`/opportunities/${id}`),
  });

  const addGoal = useMutation({
    mutationFn: (opportunity: Opportunity) =>
      api.post('/me/goals', {
        type: opportunity.type === 'INTERNSHIP' ? 'INTERNSHIP' : opportunity.type === 'PROGRAM' ? 'ADMISSION' : 'OTHER',
        title: `Участвовать: ${opportunity.title}`,
        targetOpportunityId: opportunity.id,
        priority: 2,
        isPrimary: false,
      }),
    onSuccess: () => {
      setMessage('Цель добавлена. Переходим к целям…');
      setTimeout(() => navigate('/goals'), 700);
    },
  });

  const addAchievement = useMutation({
    mutationFn: ({ opportunityId, outcome }: { opportunityId: string; outcome: 'COMPLETED' | 'ADMITTED' }) =>
      api.post('/me/profile/achievements/from-opportunity', { opportunityId, outcome }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      setMessage('Достижение добавлено в профиль');
    },
  });

  if (opportunity.isLoading) return <Spinner />;
  if (opportunity.error) return <div className="text-[var(--color-danger)]">{opportunity.error.message}</div>;
  const item = opportunity.data!;
  const source = resolveSource(item.sourceUrl, item.organization?.website);
  const exams = item.requirements.filter((requirement) => requirement.type === 'EXAM').map((requirement) => requirement.value);

  return (
    <div>
      <div className="mb-4">
        <Link
          to="/catalog"
          className="text-link"
          onClick={(event) => {
            event.preventDefault();
            if (canGoBack) navigate(-1);
            else navigate('/catalog');
          }}
        >
          ← Назад
        </Link>
      </div>

      <PageHeader
        title={item.title}
        subtitle={`${typeLabels[item.type] ?? item.type} · ${item.category}`}
        action={<Badge tone="yellow">{item.format === 'ONLINE' ? 'Онлайн' : item.format === 'OFFLINE' ? 'Офлайн' : 'Гибрид'}</Badge>}
      />

      <div className="grid lg:grid-cols-[1fr_1.8fr] gap-6">
        <div className="space-y-5">
          <Card>
            <h2 className="section-title mb-3">Условия</h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="muted">Организатор</dt>
                <dd className="font-semibold text-right">{item.organization?.name ?? '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="muted">Основа обучения</dt>
                <dd className="font-semibold">
                  {item.funding === 'BOTH'
                    ? 'Бюджет и платно'
                    : item.funding === 'FREE'
                      ? 'Бесплатно'
                      : item.funding === 'PAID'
                        ? 'Платно'
                        : '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="muted">Стоимость</dt>
                <dd className="font-semibold">{item.cost === 0 ? 'Уточняйте на сайте' : `${item.cost} ₽`}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="muted">Регистрация до</dt>
                <dd className="font-semibold">{formatDate(item.registrationDeadline)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="muted">Проведение</dt>
                <dd className="font-semibold text-right">
                  {formatDate(item.startDate)}
                  {item.endDate ? ` — ${formatDate(item.endDate)}` : ''}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="muted">Возраст</dt>
                <dd className="font-semibold">
                  {item.ageMin && item.ageMax
                    ? `${item.ageMin}–${item.ageMax}`
                    : item.ageMin
                      ? `${item.ageMin}+`
                      : item.ageMax
                        ? `до ${item.ageMax}`
                        : '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="muted">Образование</dt>
                <dd className="font-semibold text-right">{item.educationLevel ?? '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="muted">Длительность</dt>
                <dd className="font-semibold text-right">{item.duration ?? '—'}</dd>
              </div>
            </dl>
          </Card>

          <Card>
            {!user ? (
              <>
                <Link
                  to={`/login?next=${encodeURIComponent(`/catalog/${item.id}`)}`}
                  className="btn btn-primary w-full"
                >
                  Войти и добавить в цели
                </Link>
                <p className="text-sm muted mt-3">
                  Каталог открыт без регистрации. Цели, достижения и персональные рекомендации сохраняются
                  в личном кабинете.
                </p>
              </>
            ) : user.role !== 'PARTNER' ? (
              <Button className="w-full" onClick={() => addGoal.mutate(item)} disabled={addGoal.isPending}>
                {addGoal.isPending ? 'Добавляем…' : 'Добавить в цели'}
              </Button>
            ) : null}

            {user && (user.role === 'SCHOOLCHILD' || user.role === 'STUDENT') ? (
              <div className="grid gap-2 mt-3">
                {item.type === 'COURSE' || item.type === 'INTERNSHIP' ? (
                  <Button
                    variant="secondary"
                    className="w-full"
                    style={{ background: '#fff' }}
                    onClick={() => addAchievement.mutate({ opportunityId: item.id, outcome: 'COMPLETED' })}
                    disabled={addAchievement.isPending}
                  >
                    Я прошёл(а)
                  </Button>
                ) : null}
                {item.type === 'PROGRAM' ? (
                  <Button
                    variant="secondary"
                    className="w-full"
                    style={{ background: '#fff' }}
                    onClick={() => addAchievement.mutate({ opportunityId: item.id, outcome: 'ADMITTED' })}
                    disabled={addAchievement.isPending}
                  >
                    Я поступил(а)
                  </Button>
                ) : null}
              </div>
            ) : null}

            {message ? <div className="text-sm text-[var(--color-success)] mt-3">{message}</div> : null}
            {addGoal.error ? <ErrorText>{addGoal.error.message}</ErrorText> : null}
            {addAchievement.error ? <ErrorText>{addAchievement.error.message}</ErrorText> : null}
            {source ? (
              <a
                href={source.href}
                target="_blank"
                rel="noreferrer"
                className="block text-center text-sm font-semibold mt-3 text-[var(--color-accent)]"
              >
                Источник: {source.label}
              </a>
            ) : (
              <div className="text-center text-sm muted mt-3">Источник уточняется</div>
            )}
            <div className="text-[11px] muted mt-3">
              Проверяйте условия на официальном сайте организации.
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <h2 className="section-title mb-3">Описание</h2>
            <p className="text-sm leading-6 text-[#30343a] whitespace-pre-line">{item.description}</p>
            {item.results ? (
              <div className="mt-5 rounded-xl bg-white p-4">
                <div className="text-xs font-bold uppercase tracking-wide text-[var(--color-accent)]">Что даёт</div>
                <div className="text-sm mt-1">{item.results}</div>
              </div>
            ) : null}
          </Card>

          {item.passingScore || exams.length > 0 || item.passingScoreNote ? (
            <Card>
              <h2 className="section-title mb-3">Поступление</h2>
              {item.passingScore ? (
                <div className="text-sm">
                  <span className="muted">Проходной балл{item.passingScoreYear ? ` ${item.passingScoreYear}` : ''}:</span>{' '}
                  <span className="font-extrabold text-lg">{item.passingScore}</span>
                  <span className="text-xs muted block mt-1">Бюджет, сумма баллов за вступительные испытания.</span>
                </div>
              ) : item.passingScoreNote ? (
                <div className="text-sm">
                  <div className="font-bold">Проходной балл по общему конкурсу не установлен</div>
                  <div className="text-xs muted mt-1">{item.passingScoreNote}</div>
                </div>
              ) : null}
              {exams.length > 0 ? (
                <div className="text-sm mt-4">
                  <div className="text-xs font-bold uppercase tracking-wide text-[var(--color-accent)]">
                    Вступительные экзамены
                  </div>
                  <div className="mt-1">{exams.join(', ')}</div>
                </div>
              ) : null}
              {item.passingScore && item.passingScoreNote ? (
                <div className="text-xs muted mt-3">{item.passingScoreNote}</div>
              ) : null}
            </Card>
          ) : null}

          <Card>
            <h2 className="section-title mb-4">Требования</h2>
            <div className="space-y-4">
              {importanceOrder.map((importance) => {
                const items = item.requirements.filter((r) => r.importance === importance);
                if (items.length === 0) return null;
                return (
                  <div key={importance}>
                    <div className="flex items-center gap-2 mb-2">
                      <Badge
                        className={importance === 'MANDATORY' ? 'badge-mandatory' : ''}
                      >
                        {importanceLabels[importance]}
                      </Badge>
                      <span className="text-xs muted">{items.length}</span>
                    </div>
                    <ul className="space-y-1 text-sm">
                      {items.map((r) => (
                        <li key={r.id} className="flex gap-2">
                          <span className="text-[var(--color-accent)]">•</span>
                          <span>{r.value}{r.minLevel ? `, уровень ${r.minLevel}+` : ''}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
              {item.requirements.length === 0 ? <div className="text-sm muted">Особые требования не указаны.</div> : null}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
