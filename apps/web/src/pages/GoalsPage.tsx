import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { Badge, Button, Card, ErrorText, PageHeader, ProgressBar, Spinner } from '../components/ui';
import { formatDate, goalTypeLabels } from '../lib/labels';

interface Goal {
  id: string;
  title: string;
  type: string;
  isPrimary: boolean;
  deadline?: string | null;
  progress: number;
  taskCount: number;
  targetOpportunity?: { id: string; title: string; type: string } | null;
}

interface Opportunity {
  id: string;
  title: string;
  type: string;
}

export default function GoalsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [type, setType] = useState('ADMISSION');
  const [targetId, setTargetId] = useState('');
  const [deadline, setDeadline] = useState('');
  const [isPrimary, setIsPrimary] = useState(false);
  const [error, setError] = useState('');

  const goals = useQuery({ queryKey: ['goals'], queryFn: () => api.get<Goal[]>('/me/goals') });
  const opportunities = useQuery({
    queryKey: ['opportunities-select'],
    queryFn: () => api.get<{ items: Opportunity[] }>('/opportunities?sort=title'),
  });

  const createGoal = useMutation({
    mutationFn: (body: unknown) => api.post('/me/goals', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setTitle('');
      setTargetId('');
      setDeadline('');
      setIsPrimary(false);
      setError('');
    },
    onError: (e: Error) => setError(e.message),
  });

  const makePrimary = useMutation({
    mutationFn: (id: string) => api.patch(`/me/goals/${id}`, { isPrimary: true }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['goals'] }),
  });

  const deleteGoal = useMutation({
    mutationFn: (id: string) => api.del(`/me/goals/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
    },
    onError: (e: Error) => setError(e.message),
  });

  const buildRoadmap = useMutation({
    mutationFn: (id: string) => api.post<{ id: string; goalId: string }>(`/me/goals/${id}/roadmap`),
    onSuccess: (roadmap) => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      navigate(`/goals/${roadmap.goalId}`);
    },
    onError: (e: Error) => setError(e.message),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) {
      setError('Укажите название цели');
      return;
    }
    createGoal.mutate({
      type,
      title: title.trim(),
      targetOpportunityId: targetId || undefined,
      deadline: deadline || undefined,
      priority: isPrimary ? 1 : 3,
      isPrimary,
    });
  }

  if (goals.isLoading) return <Spinner />;

  return (
    <div>
      <PageHeader
        title="Цели и траектория"
        subtitle="До трёх целей. Одна активная траектория для основной цели."
      />

      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6">
        <div className="space-y-4">
          {(goals.data ?? []).map((goal) => (
            <Card key={goal.id}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <Badge className={goal.isPrimary ? 'badge-primary' : ''}>
                      {goal.isPrimary ? 'Основная цель' : goalTypeLabels[goal.type] ?? goal.type}
                    </Badge>
                    {goal.deadline ? <span className="text-xs muted">до {formatDate(goal.deadline)}</span> : null}
                  </div>
                  <Link to={`/goals/${goal.id}`} className="text-lg font-extrabold hover:underline">
                    {goal.title}
                  </Link>
                  {goal.targetOpportunity ? (
                    <div className="text-sm muted mt-1">{goal.targetOpportunity.title}</div>
                  ) : null}
                  <div className="mt-4 max-w-md">
                    <div className="flex justify-between text-xs muted mb-1">
                      <span>Прогресс</span>
                      <span>{goal.progress}%</span>
                    </div>
                    <ProgressBar value={goal.progress} />
                  </div>
                </div>
                <div className="flex flex-col gap-2 min-w-36">
                  <Button
                    variant="secondary"
                    onClick={() => buildRoadmap.mutate(goal.id)}
                    disabled={buildRoadmap.isPending}
                  >
                    {goal.taskCount > 0 ? 'Пересобрать план' : 'Построить план'}
                  </Button>
                  {!goal.isPrimary ? (
                    <Button variant="ghost" onClick={() => makePrimary.mutate(goal.id)}>
                      Сделать основной
                    </Button>
                  ) : null}
                  <Button
                    variant="danger"
                    className="text-xs"
                    onClick={() => {
                      if (window.confirm('Удалить цель и связанную траекторию?')) {
                        deleteGoal.mutate(goal.id);
                      }
                    }}
                    disabled={deleteGoal.isPending}
                  >
                    Удалить цель
                  </Button>
                </div>
              </div>
            </Card>
          ))}

          {(goals.data ?? []).length === 0 ? (
            <div className="card p-8 text-center">
              <div className="font-bold">Пока нет целей</div>
              <div className="text-sm muted mt-1">Создайте цель справа, чтобы получить траекторию.</div>
            </div>
          ) : null}
        </div>

        <Card>
          <h2 className="section-title mb-4">Новая цель</h2>
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="label">Название</label>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Поступить на IT-программу" />
            </div>
            <div>
              <label className="label">Тип</label>
              <select className="select" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="ADMISSION">Поступление</option>
                <option value="INTERNSHIP">Стажировка</option>
                <option value="COMPETENCE">Компетенции</option>
                <option value="OTHER">Другое</option>
              </select>
            </div>
            <div>
              <label className="label">Связанная возможность</label>
              <select className="select" value={targetId} onChange={(e) => setTargetId(e.target.value)}>
                <option value="">Без привязки</option>
                {(opportunities.data?.items ?? []).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Дедлайн</label>
              <input className="input" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={isPrimary} onChange={(e) => setIsPrimary(e.target.checked)} />
              Сделать основной целью
            </label>
            {error ? <ErrorText>{error}</ErrorText> : null}
            <Button type="submit" className="w-full" disabled={createGoal.isPending}>
              {createGoal.isPending ? 'Создаём…' : 'Создать цель'}
            </Button>
          </form>
          <p className="text-xs muted mt-3">Можно создать не более трёх активных целей.</p>
        </Card>
      </div>
    </div>
  );
}
