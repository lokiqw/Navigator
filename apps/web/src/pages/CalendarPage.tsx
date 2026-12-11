import { FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { Badge, Button, Card, PageHeader, Spinner } from '../components/ui';
import { formatDate } from '../lib/labels';

interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  type: string;
  sourceType?: string;
  sourceId?: string;
}

interface Reminder {
  id: string;
  title: string;
  remindAt: string;
  isRead: boolean;
  automatic?: boolean;
}

interface CalendarData {
  events: CalendarEvent[];
  reminders: Reminder[];
}

const monthNames = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];

const weekDays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function dateKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

export default function CalendarPage() {
  const queryClient = useQueryClient();
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState(() => new Date());
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  const calendar = useQuery({ queryKey: ['calendar'], queryFn: () => api.get<CalendarData>('/me/calendar') });

  const addEvent = useMutation({
    mutationFn: (body: unknown) => api.post('/me/calendar/events', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
      setTitle('');
    },
  });

  const deleteEvent = useMutation({
    mutationFn: (eventId: string) => api.del(`/me/calendar/events/${eventId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['calendar'] }),
  });

  const grouped = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const event of calendar.data?.events ?? []) {
      const key = dateKey(new Date(event.date));
      map.set(key, [...(map.get(key) ?? []), event]);
    }
    return map;
  }, [calendar.data]);

  const grid = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const leading = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ date: Date; inMonth: boolean }> = [];
    for (let i = 0; i < 42; i += 1) {
      const day = i - leading + 1;
      const cellDate = new Date(year, month, day);
      cells.push({ date: cellDate, inMonth: day >= 1 && day <= daysInMonth });
    }
    return cells;
  }, [cursor]);

  const selectedEvents = grouped.get(dateKey(selected)) ?? [];

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    addEvent.mutate({ title: title.trim(), date, type: 'CUSTOM' });
  }

  if (calendar.isLoading) return <Spinner />;
  if (calendar.error) return <div className="text-[var(--color-danger)]">{calendar.error.message}</div>;

  return (
    <div>
      <PageHeader
        title="Календарь"
        subtitle="Дедлайны возможностей, задачи траектории и ваши события."
        action={<Badge tone="yellow">{calendar.data?.reminders.length ?? 0} напоминаний</Badge>}
      />

      <div className="grid xl:grid-cols-[2fr_1fr] gap-6">
        <Card>
          <div className="flex items-center justify-between mb-4">
            <Button
              variant="secondary"
              onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
            >
              ←
            </Button>
            <div className="font-extrabold text-lg">
              {monthNames[cursor.getMonth()]} {cursor.getFullYear()}
            </div>
            <Button
              variant="secondary"
              onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
            >
              →
            </Button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold muted mb-1">
            {weekDays.map((day) => (
              <div key={day} className="py-1">{day}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {grid.map(({ date: day, inMonth }) => {
              const key = dateKey(day);
              const events = grouped.get(key) ?? [];
              const isSelected = key === dateKey(selected);
              const isToday = key === dateKey(new Date());
              return (
                <button
                  key={key}
                  onClick={() => setSelected(day)}
                  className={`min-h-20 rounded-xl border p-1.5 text-left align-top ${
                    isSelected
                      ? 'border-[var(--color-accent)] bg-white'
                      : 'border-[var(--color-border)] bg-white'
                  } ${inMonth ? '' : 'opacity-40'}`}
                >
                  <div className={`text-xs font-bold ${isToday ? 'bg-black text-white rounded-full w-5 h-5 flex items-center justify-center' : ''}`}>
                    {day.getDate()}
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {events.slice(0, 2).map((event) => (
                      <div key={event.id} className="truncate rounded bg-[var(--color-surface)] px-1 text-[10px] font-semibold">
                        {event.title}
                      </div>
                    ))}
                    {events.length > 2 ? (
                      <div className="text-[10px] muted">+{events.length - 2}</div>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <h2 className="section-title mb-2">События на {formatDate(selected)}</h2>
            {selectedEvents.length === 0 ? (
              <div className="text-sm muted">На этот день событий нет.</div>
            ) : (
              <div className="space-y-2">
                {selectedEvents.map((event) => (
                  <div key={event.id} className="rounded-xl border border-[var(--color-border)] p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold">{event.title}</div>
                        <div className="text-xs muted mt-1">{event.type === 'TASK' ? 'Задача' : event.type === 'DEADLINE' ? 'Дедлайн' : 'Событие'}</div>
                      </div>
                      {event.sourceType === 'CUSTOM' && event.sourceId ? (
                        <button
                          className="text-xs text-[var(--color-danger)] disabled:opacity-50"
                          onClick={() => {
                            if (window.confirm('Удалить событие из календаря?')) {
                              deleteEvent.mutate(event.sourceId!);
                            }
                          }}
                          disabled={deleteEvent.isPending}
                        >
                          Удалить
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {deleteEvent.error ? (
              <div className="text-sm text-[var(--color-danger)] mt-2">{deleteEvent.error.message}</div>
            ) : null}
          </Card>

          <Card>
            <h2 className="section-title mb-3">Напоминания</h2>
            <div className="space-y-2">
              {(calendar.data?.reminders ?? []).slice(0, 8).map((reminder) => (
                <div key={reminder.id} className="rounded-xl bg-white p-3">
                  <div className="text-sm font-semibold">{reminder.title}</div>
                  <div className="text-xs muted mt-1">{formatDate(reminder.remindAt)}</div>
                </div>
              ))}
              {(calendar.data?.reminders ?? []).length === 0 ? (
                <div className="text-sm muted">Напоминаний пока нет.</div>
              ) : null}
            </div>
          </Card>

          <Card>
            <h2 className="section-title mb-3">Добавить событие</h2>
            <form onSubmit={onSubmit} className="space-y-3">
              <input className="input" placeholder="Название" value={title} onChange={(e) => setTitle(e.target.value)} />
              <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              <Button type="submit" className="w-full" disabled={addEvent.isPending}>
                Добавить
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
