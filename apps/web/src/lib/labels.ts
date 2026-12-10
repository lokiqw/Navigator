export const roleLabels: Record<string, string> = {
  ADMIN: 'Администратор',
  SCHOOLCHILD: 'Школьник',
  STUDENT: 'Студент',
  PARTNER: 'Партнёр',
};

export const typeLabels: Record<string, string> = {
  OLYMPIAD: 'Олимпиада',
  CONTEST: 'Конкурс',
  HACKATHON: 'Хакатон',
  COURSE: 'Курс',
  PROGRAM: 'Программа',
  INTERNSHIP: 'Стажировка',
  EVENT: 'Мероприятие',
  JOB: 'Работа',
};

export const statusLabels: Record<string, string> = {
  ELIGIBLE: 'Подходит',
  CONDITIONAL: 'Нужно выполнить условия',
  INSUFFICIENT_DATA: 'Недостаточно данных',
  INELIGIBLE: 'Не подходит',
};

export const opportunityStatusLabels: Record<string, string> = {
  DRAFT: 'Черновик',
  PUBLISHED: 'Опубликовано',
  ARCHIVED: 'В архиве',
};

export const importanceLabels: Record<string, string> = {
  MANDATORY: 'Обязательно',
  DESIRABLE: 'Желательно',
  ADVANTAGE: 'Преимущество',
};

export const taskStatusLabels: Record<string, string> = {
  PLANNED: 'Запланировано',
  IN_PROGRESS: 'В работе',
  DONE: 'Выполнено',
  SKIPPED: 'Пропущено',
};

export const goalTypeLabels: Record<string, string> = {
  ADMISSION: 'Поступление',
  INTERNSHIP: 'Стажировка',
  COMPETENCE: 'Компетенции',
  OTHER: 'Другое',
};

export function formatDate(value?: string | Date | null) {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

export function formatDateTime(value?: string | Date | null) {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
