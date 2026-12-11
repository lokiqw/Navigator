import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Badge, Button, Card, ErrorText, PageHeader, Spinner } from '../components/ui';
import { formatDate, opportunityStatusLabels, typeLabels } from '../lib/labels';

interface PartnerOpportunity {
  id: string;
  title: string;
  type: string;
  status: string;
  category: string;
  funding?: string | null;
  registrationDeadline?: string | null;
  sourceUrl?: string | null;
}

const educationTypes = [
  { value: 'OLYMPIAD', label: 'Олимпиада' },
  { value: 'CONTEST', label: 'Конкурс' },
  { value: 'HACKATHON', label: 'Хакатон' },
  { value: 'COURSE', label: 'Курс' },
  { value: 'PROGRAM', label: 'Образовательная программа' },
  { value: 'INTERNSHIP', label: 'Стажировка' },
  { value: 'EVENT', label: 'Мероприятие' },
  { value: 'JOB', label: 'Вакансия' },
];

export default function PartnerPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState('COURSE');
  const [category, setCategory] = useState('Партнёрская активность');
  const [subjectArea, setSubjectArea] = useState('');
  const [format, setFormat] = useState('ONLINE');
  const [funding, setFunding] = useState('');
  const [ageMin, setAgeMin] = useState('');
  const [ageMax, setAgeMax] = useState('');
  const [educationLevel, setEducationLevel] = useState('');
  const [deadline, setDeadline] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const opportunities = useQuery({
    queryKey: ['partner-opportunities'],
    queryFn: () => api.get<PartnerOpportunity[]>('/partner/opportunities'),
  });

  const createOpportunity = useMutation({
    mutationFn: (body: unknown) => api.post('/partner/opportunities', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['partner-opportunities'] });
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
      queryClient.invalidateQueries({ queryKey: ['recommendations'] });
      setMessage('Активность опубликована');
      setError('');
      setTitle('');
      setDescription('');
      setSubjectArea('');
      setDeadline('');
      setSourceUrl('');
    },
    onError: (e: Error) => setError(e.message),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setMessage('');
    if (!title.trim() || !description.trim()) {
      setError('Заполните название и описание');
      return;
    }
    createOpportunity.mutate({
      title: title.trim(),
      description: description.trim(),
      type,
      category: category.trim() || 'Партнёрская активность',
      subjectArea: subjectArea.trim() || undefined,
      format,
      funding: funding || undefined,
      cost: 0,
      ageMin: ageMin ? Number(ageMin) : undefined,
      ageMax: ageMax ? Number(ageMax) : undefined,
      educationLevel: educationLevel.trim() || undefined,
      registrationDeadline: deadline || undefined,
      sourceUrl: sourceUrl.trim() || undefined,
      status: 'PUBLISHED',
      requirements: [],
    });
  }

  return (
    <div>
      <PageHeader
        title="Кабинет партнёра"
        subtitle={`Публикуйте активности от имени организации: ${user?.organizationName ?? 'организация не указана'}`}
        action={<Badge tone="yellow">Партнёр</Badge>}
      />

      <div className="grid xl:grid-cols-[1.2fr_1fr] gap-6">
        <div className="space-y-4">
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="section-title">Ваши активности</h2>
              <span className="text-sm muted">{opportunities.data?.length ?? 0}</span>
            </div>
            {opportunities.isLoading ? <Spinner /> : null}
            <div className="space-y-3">
              {(opportunities.data ?? []).map((item) => (
                <div key={item.id} className="rounded-xl border border-[var(--color-border)] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <Badge tone="yellow">{typeLabels[item.type] ?? item.type}</Badge>
                        <Badge tone={item.status === 'PUBLISHED' ? 'green' : 'default'}>
                          {opportunityStatusLabels[item.status] ?? item.status}
                        </Badge>
                      </div>
                      <div className="font-semibold">{item.title}</div>
                      <div className="text-xs muted mt-1">
                        {item.category}
                        {item.registrationDeadline ? ` · до ${formatDate(item.registrationDeadline)}` : ''}
                      </div>
                    </div>
                    {item.sourceUrl ? (
                      <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="text-xs underline">
                        Источник
                      </a>
                    ) : null}
                  </div>
                </div>
              ))}
              {(opportunities.data ?? []).length === 0 && !opportunities.isLoading ? (
                <div className="text-sm muted">Пока нет активностей. Создайте первую справа.</div>
              ) : null}
            </div>
          </Card>
        </div>

        <Card>
          <h2 className="section-title mb-4">Новая активность</h2>
          <form onSubmit={onSubmit} className="space-y-3">
            <div>
              <label className="label">Название</label>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Хакатон, курс, стажировка…" />
            </div>
            <div>
              <label className="label">Описание</label>
              <textarea className="textarea" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Что получит участник, условия, ссылка на источник" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Тип</label>
                <select className="select" value={type} onChange={(e) => setType(e.target.value)}>
                  {educationTypes.map((item) => (
                    <option key={item.value} value={item.value}>{item.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Формат</label>
                <select className="select" value={format} onChange={(e) => setFormat(e.target.value)}>
                  <option value="ONLINE">Онлайн</option>
                  <option value="OFFLINE">Офлайн</option>
                  <option value="HYBRID">Гибрид</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Категория</label>
                <input className="input" value={category} onChange={(e) => setCategory(e.target.value)} />
              </div>
              <div>
                <label className="label">Предметная область</label>
                <input className="input" value={subjectArea} onChange={(e) => setSubjectArea(e.target.value)} placeholder="IT, математика…" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Основы обучения</label>
                <select className="select" value={funding} onChange={(e) => setFunding(e.target.value)}>
                  <option value="">Не указано</option>
                  <option value="FREE">Бесплатно</option>
                  <option value="PAID">Платно</option>
                  <option value="BOTH">Бюджет и платно</option>
                </select>
              </div>
              <div>
                <label className="label">Дедлайн</label>
                <input className="input" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="label">Возраст от</label>
                <input className="input" type="number" min={0} value={ageMin} onChange={(e) => setAgeMin(e.target.value)} />
              </div>
              <div>
                <label className="label">Возраст до</label>
                <input className="input" type="number" min={0} value={ageMax} onChange={(e) => setAgeMax(e.target.value)} />
              </div>
              <div>
                <label className="label">Образование</label>
                <input className="input" value={educationLevel} onChange={(e) => setEducationLevel(e.target.value)} placeholder="9-11 класс" />
              </div>
            </div>
            <div>
              <label className="label">Ссылка на источник</label>
              <input className="input" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://…" />
            </div>
            {error ? <ErrorText>{error}</ErrorText> : null}
            {message ? <div className="text-sm text-[var(--color-success)]">{message}</div> : null}
            <Button type="submit" className="w-full" disabled={createOpportunity.isPending}>
              {createOpportunity.isPending ? 'Публикуем…' : 'Опубликовать активность'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
