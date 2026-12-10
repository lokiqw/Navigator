import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { Badge, Button, Card, ErrorText, PageHeader, Spinner } from '../components/ui';
import { formatDateTime, opportunityStatusLabels, roleLabels, typeLabels } from '../lib/labels';

interface Stats {
  users: number;
  students: number;
  opportunities: number;
  published: number;
  goals: number;
  tasks: number;
}

interface AdminUser {
  id: string;
  email: string;
  role: string;
  isBlocked: boolean;
  createdAt: string;
  organization?: { id: string; name: string; type: string } | null;
  profile?: {
    firstName: string;
    lastName: string;
    region: string;
    educationLevel?: string | null;
    institution?: string | null;
  } | null;
}

interface AdminOpportunity {
  id: string;
  title: string;
  type: string;
  status: string;
  category: string;
  organization?: { name: string } | null;
  registrationDeadline?: string | null;
}

interface Source {
  id: string;
  name: string;
  type: string;
  url: string;
  schedule: string;
  isActive: boolean;
  lastRunAt?: string | null;
  lastStatus?: string | null;
  _count?: { stagedItems: number; importRuns: number };
}

interface ImportRun {
  id: string;
  status: string;
  startedAt: string;
  itemsFound: number;
  itemsImported: number;
  error?: string | null;
  source?: { name: string } | null;
}

interface StagedItem {
  id: string;
  status: string;
  payload: Record<string, unknown>;
  createdAt: string;
  source?: { name: string } | null;
}

interface AuditItem {
  id: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  createdAt: string;
  actor?: { email: string; role: string } | null;
}

const tabs = [
  { key: 'users', label: 'Пользователи' },
  { key: 'catalog', label: 'Каталог' },
  { key: 'sources', label: 'Источники' },
  { key: 'audit', label: 'Аудит' },
];

export default function AdminPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('users');
  const [profile, setProfile] = useState<unknown>(null);
  const [error, setError] = useState('');
  const [oppTitle, setOppTitle] = useState('');
  const [oppDescription, setOppDescription] = useState('');
  const [oppType, setOppType] = useState('OLYMPIAD');
  const [oppCategory, setOppCategory] = useState('Олимпиады');
  const [oppDeadline, setOppDeadline] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [sourceType, setSourceType] = useState('CSV');
  const [sourceUrl, setSourceUrl] = useState('sample://opportunities');
  const [sourceSchedule, setSourceSchedule] = useState('manual');

  const stats = useQuery({ queryKey: ['admin-stats'], queryFn: () => api.get<Stats>('/admin/stats') });
  const users = useQuery({ queryKey: ['admin-users'], queryFn: () => api.get<AdminUser[]>('/admin/users') });
  const opportunities = useQuery({
    queryKey: ['admin-opportunities'],
    queryFn: () => api.get<AdminOpportunity[]>('/admin/opportunities'),
  });
  const sources = useQuery({ queryKey: ['admin-sources'], queryFn: () => api.get<Source[]>('/admin/sources') });
  const imports = useQuery({ queryKey: ['admin-imports'], queryFn: () => api.get<ImportRun[]>('/admin/imports') });
  const staged = useQuery({ queryKey: ['admin-staged'], queryFn: () => api.get<StagedItem[]>('/admin/staged') });
  const audit = useQuery({ queryKey: ['admin-audit'], queryFn: () => api.get<AuditItem[]>('/admin/audit') });

  const invalidateAdmin = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    queryClient.invalidateQueries({ queryKey: ['admin-opportunities'] });
    queryClient.invalidateQueries({ queryKey: ['admin-sources'] });
    queryClient.invalidateQueries({ queryKey: ['admin-imports'] });
    queryClient.invalidateQueries({ queryKey: ['admin-staged'] });
    queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
  };

  const blockUser = useMutation({
    mutationFn: ({ id, block }: { id: string; block: boolean }) =>
      api.post(`/admin/users/${id}/${block ? 'block' : 'unblock'}`),
    onSuccess: invalidateAdmin,
    onError: (e: Error) => setError(e.message),
  });

  const createOpportunity = useMutation({
    mutationFn: (body: unknown) => api.post('/admin/opportunities', body),
    onSuccess: () => {
      invalidateAdmin();
      setOppTitle('');
      setOppDescription('');
      setOppDeadline('');
      setError('');
    },
    onError: (e: Error) => setError(e.message),
  });

  const publishOpportunity = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'publish' | 'archive' }) =>
      api.post(`/admin/opportunities/${id}/${action}`),
    onSuccess: invalidateAdmin,
    onError: (e: Error) => setError(e.message),
  });

  const createSource = useMutation({
    mutationFn: (body: unknown) => api.post('/admin/sources', body),
    onSuccess: () => {
      invalidateAdmin();
      setSourceName('');
      setError('');
    },
    onError: (e: Error) => setError(e.message),
  });

  const runSource = useMutation({
    mutationFn: (id: string) => api.post(`/admin/sources/${id}/run`),
    onSuccess: invalidateAdmin,
    onError: (e: Error) => setError(e.message),
  });

  const approveStaged = useMutation({
    mutationFn: (id: string) => api.post(`/admin/staged/${id}/approve`),
    onSuccess: invalidateAdmin,
    onError: (e: Error) => setError(e.message),
  });

  const rejectStaged = useMutation({
    mutationFn: (id: string) => api.post(`/admin/staged/${id}/reject`),
    onSuccess: invalidateAdmin,
    onError: (e: Error) => setError(e.message),
  });

  async function viewProfile(id: string) {
    setError('');
    try {
      const data = await api.get(`/admin/users/${id}/profile`);
      setProfile(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось загрузить профиль');
    }
  }

  function onCreateOpportunity(event: FormEvent) {
    event.preventDefault();
    createOpportunity.mutate({
      title: oppTitle,
      description: oppDescription,
      type: oppType,
      category: oppCategory,
      format: 'ONLINE',
      cost: 0,
      registrationDeadline: oppDeadline || undefined,
      status: 'PUBLISHED',
      requirements: [],
    });
  }

  function onCreateSource(event: FormEvent) {
    event.preventDefault();
    createSource.mutate({
      name: sourceName,
      type: sourceType,
      url: sourceUrl,
      schedule: sourceSchedule,
      isActive: true,
    });
  }

  return (
    <div>
      <PageHeader
        title="Администрирование"
        subtitle="Пользователи, каталог, источники и журнал действий."
        action={<Badge tone="yellow">Полный доступ с аудитом</Badge>}
      />

      <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-6">
        {[
          ['Пользователи', stats.data?.users ?? 0],
          ['Учащиеся', stats.data?.students ?? 0],
          ['Возможности', stats.data?.opportunities ?? 0],
          ['Опубликовано', stats.data?.published ?? 0],
          ['Цели', stats.data?.goals ?? 0],
          ['Задачи', stats.data?.tasks ?? 0],
        ].map(([label, value]) => (
          <div key={String(label)} className="card p-3 text-center">
            <div className="text-2xl font-extrabold">{value}</div>
            <div className="text-[11px] muted">{label}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 mb-5">
        {tabs.map((item) => (
          <button
            key={item.key}
            onClick={() => setTab(item.key)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              tab === item.key ? 'bg-black text-white' : 'bg-[var(--color-surface)]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error ? <div className="mb-4"><ErrorText>{error}</ErrorText></div> : null}

      {tab === 'users' ? (
        <Card>
          <h2 className="section-title mb-4">Пользователи</h2>
          {users.isLoading ? <Spinner /> : null}
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Пользователь</th>
                  <th>Роль</th>
                  <th>Статус</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {(users.data ?? []).map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div className="font-semibold">
                        {user.profile ? `${user.profile.firstName} ${user.profile.lastName}` : 'Без профиля'}
                      </div>
                      <div className="text-xs muted">{user.email}</div>
                      {user.organization ? (
                        <div className="text-xs muted">{user.organization.name}</div>
                      ) : null}
                    </td>
                    <td>{roleLabels[user.role] ?? user.role}</td>
                    <td>
                      <Badge tone={user.isBlocked ? 'red' : 'green'}>
                        {user.isBlocked ? 'Заблокирован' : 'Активен'}
                      </Badge>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" className="text-xs" onClick={() => viewProfile(user.id)}>
                          Профиль
                        </Button>
                        {user.role !== 'ADMIN' ? (
                          <Button
                            variant={user.isBlocked ? 'secondary' : 'danger'}
                            className="text-xs"
                            onClick={() => blockUser.mutate({ id: user.id, block: !user.isBlocked })}
                          >
                            {user.isBlocked ? 'Разблокировать' : 'Заблокировать'}
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {profile ? (
            <div className="mt-5 rounded-2xl border border-[var(--color-border)] p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="font-bold">Просмотр профиля (запись в аудите создана)</div>
                <Button variant="ghost" className="text-xs" onClick={() => setProfile(null)}>
                  Закрыть
                </Button>
              </div>
              <pre className="text-xs overflow-auto max-h-80 bg-[#f7f7f5] p-3 rounded-xl">
                {JSON.stringify(profile, null, 2)}
              </pre>
            </div>
          ) : null}
        </Card>
      ) : null}

      {tab === 'catalog' ? (
        <div className="grid xl:grid-cols-[1.6fr_1fr] gap-6">
          <Card>
            <h2 className="section-title mb-4">Возможности</h2>
            {opportunities.isLoading ? <Spinner /> : null}
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Название</th>
                    <th>Тип</th>
                    <th>Статус</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {(opportunities.data ?? []).map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="font-semibold">{item.title}</div>
                        <div className="text-xs muted">{item.organization?.name ?? item.category}</div>
                      </td>
                      <td>{typeLabels[item.type] ?? item.type}</td>
                      <td>
                        <Badge tone={item.status === 'PUBLISHED' ? 'green' : item.status === 'ARCHIVED' ? 'red' : 'yellow'}>
                          {opportunityStatusLabels[item.status] ?? item.status}
                        </Badge>
                      </td>
                      <td>
                        <div className="flex gap-2">
                          {item.status !== 'PUBLISHED' ? (
                            <Button className="text-xs" onClick={() => publishOpportunity.mutate({ id: item.id, action: 'publish' })}>
                              Опубликовать
                            </Button>
                          ) : (
                            <Button variant="secondary" className="text-xs" onClick={() => publishOpportunity.mutate({ id: item.id, action: 'archive' })}>
                              В архив
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card>
            <h2 className="section-title mb-4">Новая возможность</h2>
            <form onSubmit={onCreateOpportunity} className="space-y-3">
              <input className="input" placeholder="Название" value={oppTitle} onChange={(e) => setOppTitle(e.target.value)} required />
              <textarea className="textarea" placeholder="Описание" value={oppDescription} onChange={(e) => setOppDescription(e.target.value)} required />
              <select className="select" value={oppType} onChange={(e) => setOppType(e.target.value)}>
                <option value="OLYMPIAD">Олимпиада</option>
                <option value="CONTEST">Конкурс</option>
                <option value="HACKATHON">Хакатон</option>
                <option value="COURSE">Курс</option>
                <option value="PROGRAM">Программа</option>
                <option value="INTERNSHIP">Стажировка</option>
                <option value="EVENT">Мероприятие</option>
                <option value="JOB">Вакансия</option>
              </select>
              <input className="input" placeholder="Категория" value={oppCategory} onChange={(e) => setOppCategory(e.target.value)} />
              <input className="input" type="date" value={oppDeadline} onChange={(e) => setOppDeadline(e.target.value)} />
              <Button type="submit" className="w-full" disabled={createOpportunity.isPending}>
                Создать и опубликовать
              </Button>
            </form>
          </Card>
        </div>
      ) : null}

      {tab === 'sources' ? (
        <div className="grid xl:grid-cols-[1.4fr_1fr] gap-6">
          <div className="space-y-6">
            <Card>
              <h2 className="section-title mb-4">Источники</h2>
              {sources.isLoading ? <Spinner /> : null}
              <div className="space-y-3">
                {(sources.data ?? []).map((source) => (
                  <div key={source.id} className="rounded-xl border border-[var(--color-border)] p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold">{source.name}</div>
                        <div className="text-xs muted">{source.type} · {source.url}</div>
                        <div className="text-xs muted mt-1">
                          Запусков: {source._count?.importRuns ?? 0} · Записей: {source._count?.stagedItems ?? 0}
                          {source.lastStatus ? ` · Последний: ${source.lastStatus}` : ''}
                        </div>
                      </div>
                      <Button variant="secondary" className="text-xs" onClick={() => runSource.mutate(source.id)} disabled={runSource.isPending}>
                        Импортировать
                      </Button>
                    </div>
                  </div>
                ))}
                {(sources.data ?? []).length === 0 ? <div className="text-sm muted">Источников пока нет.</div> : null}
              </div>
            </Card>

            <Card>
              <h2 className="section-title mb-4">Очередь на одобрение</h2>
              {staged.isLoading ? <Spinner /> : null}
              <div className="space-y-3">
                {(staged.data ?? []).map((item) => (
                  <div key={item.id} className="rounded-xl border border-[var(--color-border)] p-3">
                    <div className="font-semibold">{String(item.payload.title ?? 'Без названия')}</div>
                    <div className="text-xs muted">{String(item.payload.category ?? '')} · {item.source?.name ?? ''}</div>
                    <div className="flex gap-2 mt-2">
                      <Button className="text-xs" onClick={() => approveStaged.mutate(item.id)}>Одобрить</Button>
                      <Button variant="secondary" className="text-xs" onClick={() => rejectStaged.mutate(item.id)}>Отклонить</Button>
                    </div>
                  </div>
                ))}
                {(staged.data ?? []).length === 0 ? <div className="text-sm muted">Очередь пуста.</div> : null}
              </div>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <h2 className="section-title mb-4">Новый источник</h2>
              <form onSubmit={onCreateSource} className="space-y-3">
                <input className="input" placeholder="Название" value={sourceName} onChange={(e) => setSourceName(e.target.value)} required />
                <select className="select" value={sourceType} onChange={(e) => setSourceType(e.target.value)}>
                  <option value="CSV">CSV</option>
                  <option value="JSON">JSON</option>
                  <option value="RSS">RSS</option>
                </select>
                <select className="select" value={sourceSchedule} onChange={(e) => setSourceSchedule(e.target.value)}>
                  <option value="manual">Только вручную</option>
                  <option value="hourly">Каждый час</option>
                  <option value="daily">Раз в день</option>
                </select>
                <input className="input" placeholder="URL или sample://opportunities" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} required />
                <Button type="submit" className="w-full" disabled={createSource.isPending}>Добавить источник</Button>
              </form>
              <p className="text-xs muted mt-3">
                Для демо используйте sample://opportunities. Поддерживаются CSV, JSON и RSS.
              </p>
            </Card>

            <Card>
              <h2 className="section-title mb-4">История импортов</h2>
              <div className="space-y-2">
                {(imports.data ?? []).slice(0, 8).map((run) => (
                  <div key={run.id} className="rounded-xl border border-[var(--color-border)] p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{run.source?.name ?? 'Источник'}</span>
                      <Badge tone={run.status === 'COMPLETED' ? 'green' : run.status === 'FAILED' ? 'red' : 'yellow'}>
                        {run.status}
                      </Badge>
                    </div>
                    <div className="text-xs muted mt-1">
                      {formatDateTime(run.startedAt)} · найдено {run.itemsFound}, загружено {run.itemsImported}
                    </div>
                    {run.error ? <div className="text-xs text-[var(--color-danger)] mt-1">{run.error}</div> : null}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      ) : null}

      {tab === 'audit' ? (
        <Card>
          <h2 className="section-title mb-4">Журнал аудита</h2>
          {audit.isLoading ? <Spinner /> : null}
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Время</th>
                  <th>Действие</th>
                  <th>Объект</th>
                  <th>Администратор</th>
                </tr>
              </thead>
              <tbody>
                {(audit.data ?? []).map((item) => (
                  <tr key={item.id}>
                    <td className="whitespace-nowrap">{formatDateTime(item.createdAt)}</td>
                    <td>{item.action}</td>
                    <td>{item.entityType}</td>
                    <td>{item.actor?.email ?? 'система'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
