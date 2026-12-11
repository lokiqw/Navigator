import { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { Button, Card, ErrorText, PageHeader, Spinner } from '../components/ui';
import {
  budgetLabels,
  budgetValue,
  examTypeLabels,
  mobilityLabels,
  studyFormLabels,
  targetEducationLabels,
} from '../lib/labels';

interface Exam {
  id: string;
  subject: string;
  type: string;
  score: number;
  maxScore: number;
  year: number;
}

interface Profile {
  firstName: string;
  lastName: string;
  region: string;
  educationLevel?: string | null;
  institution?: string | null;
  interests: string[];
  budget?: string | null;
  weeklyHours?: number | null;
  mobility?: string | null;
  targetEducationLevel?: string | null;
  preferredFormat?: string | null;
  preferredStudyForm?: string | null;
  onboardingCompleted: boolean;
  exams: Exam[];
}

export default function OnboardingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const profile = useQuery({ queryKey: ['profile'], queryFn: () => api.get<Profile>('/me/profile') });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['profile'] });
    queryClient.invalidateQueries({ queryKey: ['recommendations'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const save = useMutation({
    mutationFn: (body: unknown) => api.patch('/me/profile', body),
    onSuccess: () => {
      invalidate();
      sessionStorage.removeItem('tvia_catalog_state');
    },
  });

  const finish = useMutation({
    mutationFn: () => api.post('/me/profile/onboarding/complete'),
    onSuccess: () => {
      invalidate();
      navigate('/recommendations');
    },
  });

  const skip = useMutation({
    mutationFn: () => api.post('/me/profile/onboarding/complete'),
    onSuccess: () => {
      invalidate();
      navigate('/dashboard');
    },
  });

  const addExam = useMutation({
    mutationFn: (body: unknown) => api.post('/me/profile/exams', body),
    onSuccess: invalidate,
  });

  const removeExam = useMutation({
    mutationFn: (id: string) => api.del(`/me/profile/exams/${id}`),
    onSuccess: invalidate,
  });

  if (profile.isLoading) return <Spinner label="Загружаем профиль…" />;
  if (profile.error) return <div className="text-[var(--color-danger)]">{profile.error.message}</div>;

  const data = profile.data!;
  const error = save.error ?? finish.error ?? skip.error ?? addExam.error ?? removeExam.error;

  if (data.onboardingCompleted) {
    return (
      <div>
        <PageHeader title="Онбординг уже завершён" subtitle="Профиль можно изменить в любой момент." />
        <Card>
          <p className="text-sm text-[var(--color-text)]">
            Вы уже прошли первичную настройку. Вернитесь в профиль, чтобы обновить предпочтения или добавить экзамены.
          </p>
          <Link to="/profile" className="btn btn-primary mt-4 inline-flex">
            Перейти в профиль
          </Link>
        </Card>
      </div>
    );
  }

  function onSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const interests = String(form.get('interests') ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);

    save.mutate(
      {
        targetEducationLevel: String(form.get('targetEducationLevel') ?? '') || undefined,
        mobility: String(form.get('mobility') ?? '') || undefined,
        preferredStudyForm: String(form.get('preferredStudyForm') ?? '') || undefined,
        preferredFormat: String(form.get('preferredFormat') ?? '') || undefined,
        interests,
        budget: String(form.get('budget') ?? '') || undefined,
      },
      { onSuccess: () => finish.mutate() },
    );
  }

  function onAddExam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    addExam.mutate({
      subject: String(form.get('subject') ?? ''),
      type: String(form.get('type') ?? 'EGE'),
      score: Number(form.get('score') ?? 0),
      maxScore: Number(form.get('maxScore') ?? 100),
      year: Number(form.get('year') ?? new Date().getFullYear()),
    });
    event.currentTarget.reset();
  }

  return (
    <div>
      <PageHeader
        title="Настроим профиль"
        subtitle="Один раз уточним предпочтения — дальше рекомендации будут точнее. Любой шаг можно пропустить."
      />

      <div className="space-y-5">
        <form id="onboarding-form" onSubmit={onSave} className="space-y-5">
          <Card>
            <h2 className="section-title mb-1">Куда движетесь</h2>
            <p className="text-sm muted mb-4">Это основа персонального подбора. Поля можно изменить позже.</p>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="label">Целевой уровень поступления</label>
                <select name="targetEducationLevel" className="select" defaultValue={data.targetEducationLevel ?? ''}>
                  <option value="">Пока не выбрано</option>
                  {Object.entries(targetEducationLabels).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Предпочитаемая форма обучения</label>
                <select name="preferredStudyForm" className="select" defaultValue={data.preferredStudyForm ?? ''}>
                  <option value="">Пока не выбрано</option>
                  {Object.entries(studyFormLabels).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mt-4">
              <label className="label">Формат участия в мероприятиях</label>
              <select name="preferredFormat" className="select" defaultValue={data.preferredFormat ?? ''}>
                <option value="">Не важно</option>
                <option value="ONLINE">Онлайн</option>
                <option value="OFFLINE">Офлайн</option>
                <option value="HYBRID">Гибрид</option>
              </select>
              <div className="text-xs muted mt-1">
                Онлайн не покажет офлайн-активности в каталоге и рекомендациях.
              </div>
            </div>
            <div className="mt-4">
              <label className="label">Готовность к поездкам и переезду</label>
              <select name="mobility" className="select" defaultValue={data.mobility ?? ''}>
                <option value="">Пока не выбрано</option>
                {Object.entries(mobilityLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
          </Card>

          <Card>
            <h2 className="section-title mb-1">Интересы и нагрузка</h2>
            <p className="text-sm muted mb-4">Необязательно, но помогает точнее объяснять рекомендации.</p>
            <div className="grid md:grid-cols-3 gap-4">
              <div className="md:col-span-3">
                <label className="label">Интересы через запятую</label>
                <input
                  name="interests"
                  className="input"
                  defaultValue={data.interests.join(', ')}
                  placeholder="анализ данных, медицина, дизайн"
                />
              </div>
              <div className="md:col-span-3">
                <label className="label">Бюджет</label>
                <select name="budget" className="select" defaultValue={budgetValue(data.budget)}>
                  <option value="">Не выбрано</option>
                  {Object.entries(budgetLabels).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
            </div>
          </Card>
        </form>

        <Card>
          <h2 className="section-title mb-1">Экзамены</h2>
          <p className="text-sm muted mb-4">
            Добавьте ЕГЭ, ОГЭ или внутренний экзамен. Если результатов пока нет — пропустите шаг.
          </p>
          <div className="space-y-2 mb-4">
            {data.exams.map((exam) => (
              <div key={exam.id} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] px-3 py-2">
                <div>
                  <span className="font-semibold">{exam.subject}</span>
                  <span className="text-xs muted ml-2">{examTypeLabels[exam.type] ?? exam.type}</span>
                  <span className="text-sm font-bold ml-2">{exam.score}/{exam.maxScore}</span>
                  <span className="text-xs muted ml-1">, {exam.year}</span>
                </div>
                <button
                  type="button"
                  className="text-xs text-[var(--color-danger)]"
                  onClick={() => removeExam.mutate(exam.id)}
                >
                  Удалить
                </button>
              </div>
            ))}
            {data.exams.length === 0 ? (
              <div className="text-sm muted">Пока нет добавленных экзаменов.</div>
            ) : null}
          </div>
          <form onSubmit={onAddExam} className="grid grid-cols-2 gap-2">
            <input name="subject" className="input col-span-2" placeholder="Предмет" required />
            <select name="type" className="select col-span-2" defaultValue="EGE">
              {Object.entries(examTypeLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <input name="score" type="number" className="input" placeholder="Балл" required />
            <input name="maxScore" type="number" className="input" placeholder="Максимум" defaultValue={100} />
            <input name="year" type="number" className="input" placeholder="Год" defaultValue={new Date().getFullYear()} />
            <Button type="submit" variant="secondary" disabled={addExam.isPending}>
              Добавить экзамен
            </Button>
          </form>
        </Card>

        {error ? <ErrorText>{error.message}</ErrorText> : null}

        <div className="flex flex-wrap gap-3">
          <Button type="submit" form="onboarding-form" disabled={save.isPending || finish.isPending}>
            {save.isPending || finish.isPending ? 'Сохраняем…' : 'Сохранить и продолжить'}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => skip.mutate()}
            disabled={skip.isPending}
          >
            Пропустить
          </Button>
        </div>
      </div>
    </div>
  );
}
