import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { RegisterInput, RegisterSchema, ageFromBirthDate } from '@tvia/contracts';
import { useAuth } from '../lib/auth';
import { Button, ErrorText, Input, Select } from '../components/ui';

const months = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];

const currentYear = new Date().getFullYear();
const years = Array.from({ length: 91 }, (_, index) => currentYear - 14 - index);
const days = Array.from({ length: 31 }, (_, index) => index + 1);

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [birthDay, setBirthDay] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [birthYear, setBirthYear] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError: setFieldError,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(RegisterSchema),
    defaultValues: { role: 'SCHOOLCHILD', policyAccepted: false, guardianConsent: false },
  });

  const role = watch('role');
  const birthDate = watch('birthDate');
  const age = birthDate ? ageFromBirthDate(birthDate) : 0;
  const isPartner = role === 'PARTNER';
  const isMinor = !isPartner && age >= 14 && age < 18;

  function updateBirthDate(day: string, month: string, year: string) {
    setBirthDay(day);
    setBirthMonth(month);
    setBirthYear(year);
    if (day && month && year) {
      const iso = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
      setValue('birthDate', iso, { shouldValidate: true });
    } else {
      setValue('birthDate', '', { shouldValidate: true });
    }
  }

  async function onSubmit(data: RegisterInput) {
    setError('');
    if (!data.policyAccepted) {
      setFieldError('policyAccepted', {
        message: 'Необходимо принять Политику информационной безопасности и Политику пользования',
      });
      return;
    }
    if (!isPartner && !data.birthDate) {
      setFieldError('birthDate', { message: 'Укажите дату рождения' });
      return;
    }
    if (!isPartner && data.birthDate) {
      const [year, month, day] = data.birthDate.split('-').map(Number);
      const parsed = new Date(data.birthDate);
      if (
        parsed.getFullYear() !== year ||
        parsed.getMonth() + 1 !== month ||
        parsed.getDate() !== day
      ) {
        setFieldError('birthDate', { message: 'Проверьте дату рождения' });
        return;
      }
    }
    if (isMinor && !data.guardianConsent) {
      setFieldError('guardianConsent', { message: 'Нужно согласие законного представителя' });
      return;
    }
    if (isPartner && !data.organizationName?.trim()) {
      setFieldError('organizationName', { message: 'Укажите название организации' });
      return;
    }
    setLoading(true);
    try {
      await registerUser(data);
      navigate(data.role === 'PARTNER' ? '/partner' : '/onboarding');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось зарегистрироваться');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-[1fr_1.1fr]">
      <div className="hidden lg:flex flex-col justify-between bg-black text-white p-12">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-[var(--color-primary)] text-black flex items-center justify-center font-black text-2xl">
            T
          </div>
          <span className="text-2xl font-black">T-Via</span>
        </div>
        <div>
          <div className="text-5xl font-black leading-[1.05] max-w-lg">
            Соберите профиль.
            <br />
            Получите план.
          </div>
          <ul className="mt-8 space-y-3 text-white/80">
            <li>• Олимпиады, курсы, программы и стажировки</li>
            <li>• Объяснимые рекомендации по вашим требованиям</li>
            <li>• Траектория с задачами и дедлайнами</li>
            <li>• Партнёры могут публиковать свои активности</li>
          </ul>
        </div>
        <div className="text-sm text-white/50">
          Регистрация с 14 лет. Для 14–17 лет требуется согласие законного представителя.
        </div>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-2xl">
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="h-10 w-10 rounded-xl bg-[var(--color-primary)] flex items-center justify-center font-black text-xl">
              T
            </div>
            <span className="text-xl font-black">T-Via</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight">Регистрация</h1>
          <p className="muted mt-2 mb-8">Выберите роль и заполните основные данные.</p>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="label">Роль</label>
              <div className="grid sm:grid-cols-3 gap-2">
                {[
                  { value: 'SCHOOLCHILD', title: 'Школьник', hint: '14–18 лет' },
                  { value: 'STUDENT', title: 'Студент', hint: 'СПО или вуз' },
                  { value: 'PARTNER', title: 'Партнёр', hint: 'Организация' },
                ].map((item) => (
                  <label
                    key={item.value}
                    className={`cursor-pointer rounded-xl border p-3 ${
                      role === item.value
                        ? 'border-black bg-[var(--color-primary-soft)]'
                        : 'border-[var(--color-border)] bg-white'
                    }`}
                  >
                    <input type="radio" value={item.value} {...register('role')} className="sr-only" />
                    <div className="font-semibold">{item.title}</div>
                    <div className="text-xs muted">{item.hint}</div>
                  </label>
                ))}
              </div>
              {errors.role ? <ErrorText>{errors.role.message}</ErrorText> : null}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Имя</label>
                <Input {...register('firstName')} placeholder="Иван" />
                {errors.firstName ? <ErrorText>{errors.firstName.message}</ErrorText> : null}
              </div>
              <div>
                <label className="label">Фамилия</label>
                <Input {...register('lastName')} placeholder="Петров" />
                {errors.lastName ? <ErrorText>{errors.lastName.message}</ErrorText> : null}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Email</label>
                <Input {...register('email')} type="email" placeholder="you@example.com" />
                {errors.email ? <ErrorText>{errors.email.message}</ErrorText> : null}
              </div>
              <div>
                <label className="label">Пароль</label>
                <Input {...register('password')} type="password" placeholder="Минимум 8 символов" />
                {errors.password ? <ErrorText>{errors.password.message}</ErrorText> : null}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Регион</label>
                <Input {...register('region')} placeholder="Москва" />
                {errors.region ? <ErrorText>{errors.region.message}</ErrorText> : null}
              </div>
              {isPartner ? (
                <div>
                  <label className="label">Тип организации</label>
                  <Select {...register('organizationType')} defaultValue="COMPANY">
                    <option value="UNIVERSITY">Вуз</option>
                    <option value="COLLEGE">Колледж / СПО</option>
                    <option value="COMPANY">Компания</option>
                    <option value="PLATFORM">Платформа</option>
                  </Select>
                </div>
              ) : null}
            </div>

            {isPartner ? (
              <div>
                <label className="label">Название организации</label>
                <Input {...register('organizationName')} placeholder="ООО «Пример» или университет" />
                {errors.organizationName ? <ErrorText>{errors.organizationName.message}</ErrorText> : null}
              </div>
            ) : (
              <>
                <div>
                  <label className="label">Дата рождения</label>
                  <input type="hidden" {...register('birthDate')} />
                  <div className="grid grid-cols-3 gap-2">
                    <Select
                      value={birthDay}
                      onChange={(e) => updateBirthDate(e.target.value, birthMonth, birthYear)}
                      aria-label="День рождения"
                    >
                      <option value="">День</option>
                      {days.map((day) => (
                        <option key={day} value={String(day)}>
                          {day}
                        </option>
                      ))}
                    </Select>
                    <Select
                      value={birthMonth}
                      onChange={(e) => updateBirthDate(birthDay, e.target.value, birthYear)}
                      aria-label="Месяц рождения"
                    >
                      <option value="">Месяц</option>
                      {months.map((month, index) => (
                        <option key={month} value={String(index + 1)}>
                          {month}
                        </option>
                      ))}
                    </Select>
                    <Select
                      value={birthYear}
                      onChange={(e) => updateBirthDate(birthDay, birthMonth, e.target.value)}
                      aria-label="Год рождения"
                    >
                      <option value="">Год</option>
                      {years.map((year) => (
                        <option key={year} value={String(year)}>
                          {year}
                        </option>
                      ))}
                    </Select>
                  </div>
                  {errors.birthDate ? <ErrorText>{errors.birthDate.message}</ErrorText> : null}
                </div>

                {isMinor ? (
                  <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-primary-soft)] p-4 space-y-3">
                    <div className="text-sm font-semibold">
                      Вам {age} лет. Для регистрации нужно согласие законного представителя.
                    </div>
                    <label className="flex items-start gap-3 text-sm">
                      <input type="checkbox" className="mt-1 h-4 w-4" {...register('guardianConsent')} />
                      <span>
                        Подтверждаю согласие родителя или законного представителя на обработку персональных
                        данных и принятие Политик T-Via.
                      </span>
                    </label>
                    {errors.guardianConsent ? <ErrorText>{errors.guardianConsent.message}</ErrorText> : null}
                    <div>
                      <label className="label">ФИО законного представителя</label>
                      <Input {...register('guardianName')} placeholder="Петрова Анна Ивановна" />
                    </div>
                  </div>
                ) : null}
              </>
            )}

            <div className="rounded-2xl border border-[var(--color-border)] bg-white p-4 space-y-2">
              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" className="mt-1 h-4 w-4" {...register('policyAccepted')} />
                <span>
                  Я ознакомился(ась) и принимаю{' '}
                  <Link
                    to="/security"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[var(--color-accent)] underline underline-offset-2"
                  >
                    Политику информационной безопасности и Политику пользования
                  </Link>{' '}
                  T-Via.
                </span>
              </label>
              {errors.policyAccepted ? <ErrorText>{errors.policyAccepted.message}</ErrorText> : null}
            </div>

            {error ? <ErrorText>{error}</ErrorText> : null}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Создаём аккаунт…' : 'Зарегистрироваться'}
            </Button>
          </form>

          <div className="mt-6 text-sm muted">
            Уже есть аккаунт?{' '}
            <Link to="/login" className="font-semibold text-black underline decoration-[var(--color-primary)] decoration-2 underline-offset-4">
              Войти
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
