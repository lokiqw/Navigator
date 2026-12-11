export interface ProfileCompletenessInput {
  firstName?: string | null;
  lastName?: string | null;
  birthDate?: Date | null;
  region?: string | null;
  educationLevel?: string | null;
  institution?: string | null;
  specialty?: string | null;
  course?: string | null;
  interests?: string[] | null;
  budget?: string | null;
  preferredFormat?: string | null;
  targetEducationLevel?: string | null;
  mobility?: string | null;
  preferredStudyForm?: string | null;
  skills?: unknown[] | null;
  exams?: unknown[] | null;
  achievements?: unknown[] | null;
  projects?: unknown[] | null;
}

export interface ProfileCompletenessResult {
  percent: number;
  missing: string[];
}

type Check = {
  label: string;
  filled: boolean;
  weight: number;
};

export function calculateProfileCompleteness(profile: ProfileCompletenessInput): ProfileCompletenessResult {
  const checks: Check[] = [
    { label: 'Имя', filled: Boolean(profile.firstName?.trim()), weight: 2 },
    { label: 'Фамилия', filled: Boolean(profile.lastName?.trim()), weight: 2 },
    { label: 'Дата рождения', filled: Boolean(profile.birthDate), weight: 2 },
    { label: 'Регион', filled: Boolean(profile.region?.trim()), weight: 2 },
    {
      label: 'Целевой уровень поступления',
      filled: Boolean(profile.targetEducationLevel),
      weight: 2,
    },
    { label: 'Мобильность', filled: Boolean(profile.mobility), weight: 2 },
    {
      label: 'Предпочитаемая форма обучения',
      filled: Boolean(profile.preferredStudyForm),
      weight: 2,
    },
    { label: 'Бюджет', filled: Boolean(profile.budget?.trim()), weight: 1 },
    { label: 'Формат участия в мероприятиях', filled: Boolean(profile.preferredFormat), weight: 1 },
    {
      label: 'Специальность или курс',
      filled: Boolean(profile.specialty?.trim() || profile.course?.trim()),
      weight: 1,
    },
    { label: 'Интересы', filled: (profile.interests?.length ?? 0) > 0, weight: 1 },
    { label: 'Результаты экзаменов', filled: (profile.exams?.length ?? 0) > 0, weight: 1 },
    { label: 'Навыки', filled: (profile.skills?.length ?? 0) > 0, weight: 0.5 },
    { label: 'Достижения', filled: (profile.achievements?.length ?? 0) > 0, weight: 0.5 },
    { label: 'Проекты', filled: (profile.projects?.length ?? 0) > 0, weight: 0.5 },
  ];

  const total = checks.reduce((sum, check) => sum + check.weight, 0);
  const filled = checks.reduce((sum, check) => sum + (check.filled ? check.weight : 0), 0);

  return {
    percent: Math.round((filled / total) * 100),
    missing: checks
      .filter((check) => !check.filled)
      .sort((a, b) => b.weight - a.weight)
      .map((check) => check.label),
  };
}
