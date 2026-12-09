import { useQuery } from '@tanstack/react-query';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Badge, Card, PageHeader, ProgressBar, Spinner } from '../components/ui';
import { formatDate, statusLabels, typeLabels } from '../lib/labels';

interface Task {
  id: string;
  title: string;
  dueDate?: string | null;
  status: string;
}

interface Goal {
  id: string;
  title: string;
  type: string;
  progress: number;
  taskCount: number;
  targetOpportunity?: { id: string; title: string } | null;
}

interface Dashboard {
  goals: Goal[];
  mainGoal?: Goal;
  progress: number;
  tasksTotal: number;
  tasksDone: number;
  upcoming: Task[];
}

interface RecommendationItem {
  opportunity: { id: string; title: string; type: string; category: string; organization?: { name: string } | null };
  status: string;
  score: number;
  reasons: string[];
  gaps: string[];
  deadlineDays?: number;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const dashboard = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get<Dashboard>('/me/dashboard'),
  });
  const recommendations = useQuery({
    queryKey: ['recommendations'],
    queryFn: () => api.get<{ items: RecommendationItem[] }>('/me/recommendations'),
    enabled: user?.role === 'STUDENT',
  });

  if (user?.role === 'ADMIN') return <Navigate to="/admin" replace />;

  if (dashboard.isLoading) return <Spinner />;
  if (dashboard.error) return <div className="text-[var(--color-danger)]">{dashboard.error.message}</div>;

  const data = dashboard.data!;
  const top = (recommendations.data?.items ?? []).slice(0, 3);

  return (
    <div>
      <PageHeader
        title={`Привет, ${user?.firstName ?? 'студент'}`}
        subtitle="Ваш прогресс, ближайшие сроки и следующие шаги."
        action={
          <Link to="/recommendations" className="btn btn-primary">
            Смотреть рекомендации
          </Link>
        }
      />

      <div className="grid md:grid-cols-3 gap-4 mb-6">
        <Card className="md:col-span-2">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-sm muted">Основная цель</div>
              <div className="text-xl font-extrabold mt-1">
                {data.mainGoal?.title ?? 'Цель пока не выбрана'}
              </div>
              {data.mainGoal?.targetOpportunity ? (
                <div className="text-sm muted mt-1">{data.mainGoal.targetOpportunity.title}</div>
              ) : null}
            </div>
            <Link to="/goals" className="btn btn-secondary text-sm">
              К целям
            </Link>
          </div>
          <div className="mt-5">
            <div className="flex justify-between text-sm mb-2">
              <span className="muted">Прогресс траектории</span>
              <span className="font-bold">{data.progress}%</span>
            </div>
            <ProgressBar value={data.progress} />
          </div>
          <div className="grid grid-cols-3 gap-3 mt-5 text-center">
            <div className="rounded-xl bg-[#f7f7f5] p-3">
              <div className="text-2xl font-extrabold">{data.tasksTotal}</div>
              <div className="text-xs muted">задач</div>
            </div>
            <div className="rounded-xl bg-[#f7f7f5] p-3">
              <div className="text-2xl font-extrabold">{data.tasksDone}</div>
              <div className="text-xs muted">выполнено</div>
            </div>
            <div className="rounded-xl bg-[#f7f7f5] p-3">
              <div className="text-2xl font-extrabold">{data.goals.length}</div>
              <div className="text-xs muted">целей</div>
            </div>
          </div>
        </Card>

        <Card>
          <div className="text-sm muted mb-3">Ближайшие дедлайны</div>
          {data.upcoming.length === 0 ? (
            <div className="text-sm muted">Пока нет задач со сроками.</div>
          ) : (
            <div className="space-y-3">
              {data.upcoming.slice(0, 5).map((task) => (
                <div key={task.id} className="border-b border-[var(--color-border)] pb-3 last:border-0 last:pb-0">
                  <div className="text-sm font-semibold">{task.title}</div>
                  <div className="text-xs muted mt-1">{formatDate(task.dueDate)}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="section-title">Цели</h2>
            <Link to="/goals" className="text-sm font-semibold underline decoration-[var(--color-primary)] decoration-2 underline-offset-4">
              Все цели
            </Link>
          </div>
          <div className="space-y-4">
            {data.goals.map((goal) => (
              <Link key={goal.id} to={`/goals/${goal.id}`} className="block rounded-xl border border-[var(--color-border)] p-4 hover:bg-[#fafafa]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold">{goal.title}</div>
                    <div className="text-xs muted mt-1">{goal.taskCount} задач</div>
                  </div>
                  <Badge tone="yellow">{goal.progress}%</Badge>
                </div>
                <div className="mt-3">
                  <ProgressBar value={goal.progress} />
                </div>
              </Link>
            ))}
            {data.goals.length === 0 ? <div className="text-sm muted">Создайте первую цель.</div> : null}
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="section-title">Подходящее вам</h2>
            <Link to="/recommendations" className="text-sm font-semibold underline decoration-[var(--color-primary)] decoration-2 underline-offset-4">
              Все
            </Link>
          </div>
          {recommendations.isLoading ? <Spinner label="Считаем рекомендации…" /> : null}
          <div className="space-y-3">
            {top.map((item) => (
              <Link key={item.opportunity.id} to={`/catalog/${item.opportunity.id}`} className="block rounded-xl border border-[var(--color-border)] p-4 hover:bg-[#fafafa]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold">{item.opportunity.title}</div>
                    <div className="text-xs muted mt-1">
                      {typeLabels[item.opportunity.type] ?? item.opportunity.type} · {item.opportunity.organization?.name ?? 'Организатор'}
                    </div>
                  </div>
                  <Badge tone={item.status === 'ELIGIBLE' ? 'green' : item.status === 'CONDITIONAL' ? 'orange' : 'yellow'}>
                    {item.score}
                  </Badge>
                </div>
                <div className="text-xs muted mt-2">{statusLabels[item.status] ?? item.status}</div>
              </Link>
            ))}
            {!recommendations.isLoading && top.length === 0 ? (
              <div className="text-sm muted">Заполните профиль, чтобы получить рекомендации.</div>
            ) : null}
          </div>
        </Card>
      </div>
    </div>
  );
}
