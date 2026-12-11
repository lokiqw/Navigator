import { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  achievementKeyByTitle,
  TEST_ACHIEVEMENTS,
  TEST_ACHIEVEMENT_ORDER,
  TEST_FOR_ACHIEVEMENT,
  TestAchievementKey,
} from '@tvia/contracts';
import { api } from '../lib/api';
import { AchievementBadge } from '../components/AchievementBadge';
import { Badge, Button, Card, PageHeader, ProgressBar, Spinner, ErrorText } from '../components/ui';
import {
  budgetLabels,
  budgetValue,
  examTypeLabels,
  formatDate,
  mobilityLabels,
  studyFormLabels,
  targetEducationLabels,
} from '../lib/labels';

interface Skill {
  id: string;
  name: string;
  level: number;
}

interface Exam {
  id: string;
  subject: string;
  type: string;
  score: number;
  maxScore: number;
  year: number;
}

interface Achievement {
  id: string;
  title: string;
  type: string;
  year: number;
  result: string;
  subjectArea?: string | null;
  source?: string;
  opportunity?: { id: string; title: string; type: string } | null;
}

interface Project {
  id: string;
  title: string;
  description?: string | null;
  technologies: string[];
  url?: string | null;
}

interface Profile {
  firstName: string;
  lastName: string;
  birthDate: string | null;
  region: string;
  educationLevel?: string | null;
  institution?: string | null;
  specialty?: string | null;
  course?: string | null;
  interests: string[];
  budget?: string | null;
  weeklyHours?: number | null;
  preferredFormat?: string | null;
  mobility?: string | null;
  targetEducationLevel?: string | null;
  preferredStudyForm?: string | null;
  onboardingCompleted: boolean;
  completeness: number;
  missingFields: string[];
  skills: Skill[];
  exams: Exam[];
  achievements: Achievement[];
  projects: Project[];
}

export default function ProfilePage() {
  const queryClient = useQueryClient();
  const profile = useQuery({ queryKey: ['profile'], queryFn: () => api.get<Profile>('/me/profile') });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['profile'] });
    queryClient.invalidateQueries({ queryKey: ['recommendations'] });
    queryClient.invalidateQueries({ queryKey: ['ai-hint'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const updateProfile = useMutation({
    mutationFn: (body: unknown) => api.patch('/me/profile', body),
    onSuccess: () => {
      invalidate();
      sessionStorage.removeItem('tvia_catalog_state');
    },
  });
  const addSkill = useMutation({
    mutationFn: (body: unknown) => api.post('/me/profile/skills', body),
    onSuccess: invalidate,
  });
  const removeSkill = useMutation({
    mutationFn: (id: string) => api.del(`/me/profile/skills/${id}`),
    onSuccess: invalidate,
  });
  const addExam = useMutation({
    mutationFn: (body: unknown) => api.post('/me/profile/exams', body),
    onSuccess: invalidate,
  });
  const removeExam = useMutation({
    mutationFn: (id: string) => api.del(`/me/profile/exams/${id}`),
    onSuccess: invalidate,
  });
  const removeAchievement = useMutation({
    mutationFn: (id: string) => api.del(`/me/profile/achievements/${id}`),
    onSuccess: invalidate,
  });
  const addProject = useMutation({
    mutationFn: (body: unknown) => api.post('/me/profile/projects', body),
    onSuccess: invalidate,
  });
  const removeProject = useMutation({
    mutationFn: (id: string) => api.del(`/me/profile/projects/${id}`),
    onSuccess: invalidate,
  });

  if (profile.isLoading) return <Spinner />;
  if (profile.error) return <div className="text-[var(--color-danger)]">{profile.error.message}</div>;
  const data = profile.data!;
  const testBadges = new Set<TestAchievementKey>();
  for (const item of data.achievements) {
    if (item.type !== 'Профтест') continue;
    const key = achievementKeyByTitle(item.title);
    if (key) testBadges.add(key);
  }
  const manualAchievements = data.achievements.filter((item) => item.type !== 'Профтест');

  function onSaveBasic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const interests = String(form.get('interests') ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    updateProfile.mutate({
      firstName: String(form.get('firstName') ?? ''),
      lastName: String(form.get('lastName') ?? ''),
      region: String(form.get('region') ?? ''),
      specialty: String(form.get('specialty') ?? ''),
      course: String(form.get('course') ?? ''),
      interests,
      budget: String(form.get('budget') ?? ''),
      preferredFormat: String(form.get('preferredFormat') ?? ''),
      mobility: String(form.get('mobility') ?? '') || undefined,
      targetEducationLevel: String(form.get('targetEducationLevel') ?? '') || undefined,
      preferredStudyForm: String(form.get('preferredStudyForm') ?? '') || undefined,
    });
  }

  function onAddSkill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    addSkill.mutate({
      name: String(form.get('name') ?? ''),
      level: Number(form.get('level') ?? 1),
    });
    event.currentTarget.reset();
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

  function onAddProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    addProject.mutate({
      title: String(form.get('title') ?? ''),
      description: String(form.get('description') ?? ''),
      technologies: String(form.get('technologies') ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      url: String(form.get('url') ?? ''),
    });
    event.currentTarget.reset();
  }

  const mutationError =
    updateProfile.error ?? addSkill.error ?? addExam.error ?? addProject.error;

  return (
    <div>
      <PageHeader
        title="Профиль"
        subtitle="Чем полнее данные, тем точнее рекомендации и план."
        action={<Badge tone="yellow">Заполненность профиля — {data.completeness}%</Badge>}
      />

      <Card className="mb-6">
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="muted">Заполненность профиля</span>
          <span className="font-bold">{data.completeness}%</span>
        </div>
        <ProgressBar value={data.completeness} />
        {data.missingFields.length > 0 ? (
          <div className="text-xs muted mt-3">
            Улучшит рекомендации: {data.missingFields.slice(0, 6).join(', ')}
            {data.missingFields.length > 6 ? ` и ещё ${data.missingFields.length - 6}` : ''}.
          </div>
        ) : (
          <div className="text-xs muted mt-3">Все основные поля заполнены.</div>
        )}
        {mutationError ? <ErrorText>{mutationError.message}</ErrorText> : null}
      </Card>

      <div className="grid xl:grid-cols-2 gap-6">
        <Card>
          <h2 className="section-title mb-4">Основные данные</h2>
          <form onSubmit={onSaveBasic} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Имя</label>
                <input name="firstName" className="input" defaultValue={data.firstName} />
              </div>
              <div>
                <label className="label">Фамилия</label>
                <input name="lastName" className="input" defaultValue={data.lastName} />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Дата рождения</label>
                <div className="input bg-[#f7f7f5]">{formatDate(data.birthDate)}</div>
              </div>
              <div>
                <label className="label">Регион</label>
                <input name="region" className="input" defaultValue={data.region} />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Специальность / профиль</label>
                <input name="specialty" className="input" defaultValue={data.specialty ?? ''} />
              </div>
              <div>
                <label className="label">Курс / класс</label>
                <input name="course" className="input" defaultValue={data.course ?? ''} />
              </div>
            </div>
            <div>
              <label className="label">Интересы (через запятую)</label>
              <input name="interests" className="input" defaultValue={data.interests.join(', ')} />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Бюджет</label>
                <select name="budget" className="select" defaultValue={budgetValue(data.budget)}>
                  <option value="">Не выбрано</option>
                  {Object.entries(budgetLabels).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Формат участия в мероприятиях</label>
                <select name="preferredFormat" className="select" defaultValue={data.preferredFormat ?? ''}>
                  <option value="">Не важно</option>
                  <option value="ONLINE">Онлайн</option>
                  <option value="OFFLINE">Офлайн</option>
                  <option value="HYBRID">Гибрид</option>
                </select>
                <div className="text-xs muted mt-1">
                  Учитываем при подборе: выбранный формат ограничивает каталог и рекомендации.
                </div>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Целевой уровень поступления</label>
                <select name="targetEducationLevel" className="select" defaultValue={data.targetEducationLevel ?? ''}>
                  <option value="">Не выбрано</option>
                  {Object.entries(targetEducationLabels).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Предпочитаемая форма обучения</label>
                <select name="preferredStudyForm" className="select" defaultValue={data.preferredStudyForm ?? ''}>
                  <option value="">Не выбрано</option>
                  {Object.entries(studyFormLabels).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="label">Готовность к поездкам и переезду</label>
              <select name="mobility" className="select" defaultValue={data.mobility ?? ''}>
                <option value="">Не выбрано</option>
                {Object.entries(mobilityLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              <div className="text-xs muted mt-1">
                Учитываем при подборе возможностей: сначала свой регион, затем соседние и остальные.
              </div>
            </div>
            <Button type="submit" disabled={updateProfile.isPending}>
              {updateProfile.isPending ? 'Сохраняем…' : 'Сохранить'}
            </Button>
          </form>
        </Card>

        <Card>
          <h2 className="section-title mb-4">Навыки</h2>
          <div className="space-y-2 mb-4">
            {data.skills.map((skill) => (
              <div key={skill.id} className="flex items-center justify-between rounded-xl border border-[var(--color-border)] px-3 py-2">
                <div>
                  <span className="font-semibold">{skill.name}</span>
                  <span className="text-xs muted ml-2">уровень {skill.level}/5</span>
                </div>
                <button className="text-xs text-[var(--color-danger)]" onClick={() => removeSkill.mutate(skill.id)}>
                  Удалить
                </button>
              </div>
            ))}
            {data.skills.length === 0 ? <div className="text-sm muted">Добавьте первый навык.</div> : null}
          </div>
          <form onSubmit={onAddSkill} className="flex gap-2">
            <input name="name" className="input" placeholder="Например, Python" required />
            <select name="level" className="select w-28" defaultValue="3">
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}/5
                </option>
              ))}
            </select>
            <Button type="submit" disabled={addSkill.isPending}>
              +
            </Button>
          </form>
          <p className="text-xs muted mt-2">Можно вводить любые навыки, не только из справочника.</p>
        </Card>

        <Card>
          <h2 className="section-title mb-4">Экзамены</h2>
          <div className="space-y-2 mb-4">
            {data.exams.map((exam) => (
              <div key={exam.id} className="flex items-center justify-between rounded-xl border border-[var(--color-border)] px-3 py-2">
                <div>
                  <span className="font-semibold">{exam.subject}</span>
                  <span className="text-xs muted ml-2">{examTypeLabels[exam.type] ?? exam.type}</span>
                  <span className="text-sm font-bold text-[var(--color-text)] ml-2">
                    {exam.score}/{exam.maxScore}
                  </span>
                  <span className="text-xs muted ml-1">, {exam.year}</span>
                </div>
                <button className="text-xs text-[var(--color-danger)]" onClick={() => removeExam.mutate(exam.id)}>
                  Удалить
                </button>
              </div>
            ))}
            {data.exams.length === 0 ? <div className="text-sm muted">Добавьте результаты экзаменов.</div> : null}
          </div>
          <form onSubmit={onAddExam} className="grid grid-cols-2 gap-2">
            <input name="subject" className="input col-span-2" placeholder="Математика" required />
            <select name="type" className="select col-span-2" defaultValue="EGE">
              {Object.entries(examTypeLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <input name="score" type="number" className="input" placeholder="Балл" required />
            <input name="maxScore" type="number" className="input" placeholder="Максимум" defaultValue={100} />
            <input name="year" type="number" className="input" placeholder="Год" defaultValue={new Date().getFullYear()} />
            <Button type="submit" disabled={addExam.isPending}>
              Добавить
            </Button>
          </form>
        </Card>

        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-[var(--color-text)]">Мои достижения</h2>
              <div className="h-1 w-14 rounded-full bg-[var(--color-primary)] mt-2" />
              <div className="text-xs muted mt-2">Бейджи за прохождение профтестов.</div>
            </div>
            <Badge tone="yellow">
              {testBadges.size} из {TEST_ACHIEVEMENT_ORDER.length}
            </Badge>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {TEST_ACHIEVEMENT_ORDER.map((key) => {
              const earned = testBadges.has(key);
              const testId = TEST_FOR_ACHIEVEMENT[key];
              const content = (
                <>
                  <AchievementBadge badge={key} size={72} locked={!earned} />
                  <div className="text-xs font-semibold mt-2 leading-tight">{TEST_ACHIEVEMENTS[key].title}</div>
                  <div className="text-[10px] muted leading-tight mt-1">
                    {earned ? TEST_ACHIEVEMENTS[key].description : 'Не получено'}
                  </div>
                </>
              );
              if (!earned) {
                return (
                  <div key={key} className="flex flex-col items-center text-center">
                    {content}
                  </div>
                );
              }
              return (
                <Link
                  key={key}
                  to={testId ? `/tests?test=${testId}` : '/tests'}
                  className="flex flex-col items-center text-center rounded-2xl p-1 transition-colors hover:bg-[var(--color-surface-hover)]"
                  title={testId ? 'Открыть профтест' : 'Открыть профтесты'}
                >
                  {content}
                </Link>
              );
            })}
          </div>
          {manualAchievements.length > 0 ? (
            <div className="mt-6">
              <div className="text-sm font-bold mb-2">Добавленные вручную</div>
              <div className="space-y-2">
                {manualAchievements.map((item) => (
                  <div key={item.id} className="rounded-xl border border-[var(--color-border)] px-3 py-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold">{item.title}</div>
                        <div className="text-xs muted">
                          {item.type}, {item.year} · {item.result}
                          {item.subjectArea ? ` · ${item.subjectArea}` : ''}
                        </div>
                        {item.opportunity ? (
                          <div className="text-xs muted mt-1">{item.opportunity.title}</div>
                        ) : null}
                      </div>
                      <button className="text-xs text-[var(--color-danger)]" onClick={() => removeAchievement.mutate(item.id)}>
                        Удалить
                      </button>
                    </div>
                    <div className="text-[11px] muted mt-1">
                      {item.source === 'PLATFORM_ACTION'
                        ? 'Добавлено по действию на платформе, не является документом'
                        : 'Заявлено пользователем, без документального подтверждения'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </Card>

        <Card className="xl:col-span-2">
          <h2 className="section-title mb-4">Проекты</h2>
          <div className="grid md:grid-cols-2 gap-3 mb-4">
            {data.projects.map((project) => (
              <div key={project.id} className="rounded-xl border border-[var(--color-border)] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold">{project.title}</div>
                    {project.description ? <div className="text-sm muted mt-1">{project.description}</div> : null}
                    <div className="text-xs muted mt-1">{project.technologies.join(', ')}</div>
                  </div>
                  <button className="text-xs text-[var(--color-danger)]" onClick={() => removeProject.mutate(project.id)}>
                    Удалить
                  </button>
                </div>
                {project.url ? (
                  <a href={project.url} target="_blank" rel="noreferrer" className="text-xs underline mt-2 inline-block">
                    Ссылка
                  </a>
                ) : null}
              </div>
            ))}
            {data.projects.length === 0 ? <div className="text-sm muted">Добавьте учебные и личные проекты.</div> : null}
          </div>
          <form onSubmit={onAddProject} className="grid md:grid-cols-2 gap-2">
            <input name="title" className="input" placeholder="Название проекта" required />
            <input name="url" className="input" placeholder="Ссылка" />
            <input name="technologies" className="input" placeholder="Технологии через запятую" />
            <input name="description" className="input" placeholder="Короткое описание" />
            <Button type="submit" className="md:col-span-2" disabled={addProject.isPending}>
              Добавить проект
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
