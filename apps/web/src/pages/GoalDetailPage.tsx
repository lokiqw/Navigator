import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { Badge, Button, Card, PageHeader, ProgressBar, Spinner } from '../components/ui';
import { formatDate, goalTypeLabels, taskStatusLabels } from '../lib/labels';

interface Task {
  id: string;
  title: string;
  description?: string | null;
  dueDate?: string | null;
  status: string;
  order: number;
  opportunity?: { id: string; title: string } | null;
}

interface Roadmap {
  id: string;
  title: string;
  status: string;
  tasks: Task[];
}

interface Goal {
  id: string;
  title: string;
  type: string;
  isPrimary: boolean;
  deadline?: string | null;
  progress: number;
  taskCount: number;
  targetOpportunity?: { id: string; title: string; type: string } | null;
  roadmaps: Roadmap[];
}

export default function GoalDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const goals = useQuery({ queryKey: ['goals'], queryFn: () => api.get<Goal[]>('/me/goals') });
  const goal = (goals.data ?? []).find((g) => g.id === id);
  const roadmap = goal?.roadmaps?.[0];

  const generate = useMutation({
    mutationFn: () => api.post(`/me/goals/${id}/roadmap`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const updateTask = useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: string }) =>
      api.patch(`/me/roadmaps/${roadmap?.id}/tasks/${taskId}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
    },
  });

  const deleteTask = useMutation({
    mutationFn: (taskId: string) => api.del(`/me/roadmaps/${roadmap?.id}/tasks/${taskId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
    },
  });

  if (goals.isLoading) return <Spinner />;
  if (!goal) {
    return (
      <div>
        <PageHeader title="Цель не найдена" />
        <Link to="/goals" className="btn btn-secondary">
          К целям
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4">
        <Link to="/goals" className="text-link">
          ← Все цели
        </Link>
      </div>

      <PageHeader
        title={goal.title}
        subtitle={`${goalTypeLabels[goal.type] ?? goal.type}${goal.targetOpportunity ? ` · ${goal.targetOpportunity.title}` : ''}`}
        action={
          <Button onClick={() => generate.mutate()} disabled={generate.isPending}>
            {roadmap ? 'Пересобрать план' : 'Построить план'}
          </Button>
        }
      />

      <Card className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm muted">Дедлайн цели</div>
            <div className="font-bold">{formatDate(goal.deadline)}</div>
          </div>
          <div className="min-w-64 flex-1">
            <div className="flex justify-between text-sm mb-2">
              <span className="muted">Прогресс</span>
              <span className="font-bold">{goal.progress}%</span>
            </div>
            <ProgressBar value={goal.progress} />
          </div>
          <Badge className={goal.isPrimary ? 'badge-primary' : ''}>
            {goal.isPrimary ? 'Основная цель' : 'Дополнительная'}
          </Badge>
        </div>
      </Card>

      {generate.error ? <div className="text-sm text-[var(--color-danger)] mb-4">{generate.error.message}</div> : null}

      {!roadmap ? (
        <div className="card p-8 text-center">
          <div className="font-bold">Траектория ещё не построена</div>
          <div className="text-sm muted mt-1 mb-4">
            Система сопоставит требования цели с профилем и предложит задачи.
          </div>
          <Button onClick={() => generate.mutate()} disabled={generate.isPending}>
            Построить траекторию
          </Button>
        </div>
      ) : (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="section-title">Задачи</h2>
            <span className="text-sm muted">{roadmap.tasks.length} задач</span>
          </div>
          <div className="space-y-3">
            {roadmap.tasks.map((task) => (
              <div key={task.id} className="rounded-2xl border border-[var(--color-border)] p-4">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        tone={
                          task.status === 'DONE'
                            ? 'green'
                            : task.status === 'IN_PROGRESS'
                              ? 'yellow'
                              : task.status === 'SKIPPED'
                                ? 'red'
                                : 'default'
                        }
                      >
                        {taskStatusLabels[task.status] ?? task.status}
                      </Badge>
                      <span className="text-xs muted">до {formatDate(task.dueDate)}</span>
                    </div>
                    <div className="font-semibold mt-2">{task.title}</div>
                    {task.description ? <div className="text-sm muted mt-1">{task.description}</div> : null}
                    {task.opportunity ? (
                      <Link to={`/catalog/${task.opportunity.id}`} className="text-xs underline mt-2 inline-block">
                        {task.opportunity.title}
                      </Link>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    {task.status !== 'IN_PROGRESS' && task.status !== 'DONE' ? (
                      <Button
                        variant="secondary"
                        className="text-xs"
                        onClick={() => updateTask.mutate({ taskId: task.id, status: 'IN_PROGRESS' })}
                      >
                        В работу
                      </Button>
                    ) : null}
                    {task.status !== 'DONE' ? (
                      <Button
                        className="text-xs"
                        onClick={() => updateTask.mutate({ taskId: task.id, status: 'DONE' })}
                      >
                        Готово
                      </Button>
                    ) : null}
                    {task.status !== 'SKIPPED' && task.status !== 'DONE' ? (
                      <Button
                        variant="ghost"
                        className="text-xs"
                        onClick={() => updateTask.mutate({ taskId: task.id, status: 'SKIPPED' })}
                      >
                        Пропустить
                      </Button>
                    ) : null}
                    <Button
                      variant="danger"
                      className="text-xs"
                      onClick={() => {
                        if (window.confirm('Удалить задачу?')) deleteTask.mutate(task.id);
                      }}
                    >
                      Удалить
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
