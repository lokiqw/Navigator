import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { RegisterInput, RegisterSchema, ageFromBirthDate } from '@tvia/contracts';
import { useAuth } from '../lib/auth';
import { Button, ErrorText, Input } from '../components/ui';
import { PublicHeader } from '../components/PublicHeader';

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setError: setFieldError,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(RegisterSchema),
    defaultValues: { guardianConsent: false },
  });

  const birthDate = watch('birthDate');
  const age = birthDate ? ageFromBirthDate(birthDate) : 0;
  const isMinor = age >= 14 && age < 18;

  async function onSubmit(data: RegisterInput) {
    setError('');
    if (isMinor && !data.guardianConsent) {
      setFieldError('guardianConsent', { message: 'Нужно согласие законного представителя' });
      return;
    }
    setLoading(true);
    try {
      await registerUser(data);
      navigate('/profile');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось зарегистрироваться');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <PublicHeader />
      <main className="auth-main page-shell">
        <div className="auth-card auth-card--wide">
          <h1 className="text-3xl font-extrabold tracking-tight">Регистрация</h1>
          <p className="muted mt-2 mb-8">
            Заполните основные данные. Профиль можно уточнить позже.
            Для пользователей 14–17 лет требуется согласие законного представителя.
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
                <label className="label">Дата рождения</label>
                <Input {...register('birthDate')} type="date" />
                {errors.birthDate ? <ErrorText>{errors.birthDate.message}</ErrorText> : null}
              </div>
              <div>
                <label className="label">Регион</label>
                <Input {...register('region')} placeholder="Москва" />
                {errors.region ? <ErrorText>{errors.region.message}</ErrorText> : null}
              </div>
            </div>

            {isMinor ? (
              <div className="rounded-2xl bg-white p-4 space-y-3">
                <div className="text-sm font-semibold">
                  Вам {age} лет. Для регистрации нужно согласие законного представителя.
                </div>
                <label className="flex items-start gap-3 text-sm">
                  <input type="checkbox" className="mt-1 h-4 w-4" {...register('guardianConsent')} />
                  <span>
                    Подтверждаю согласие родителя или законного представителя на обработку персональных данных.
                  </span>
                </label>
                {errors.guardianConsent ? <ErrorText>{errors.guardianConsent.message}</ErrorText> : null}
                <div>
                  <label className="label">ФИО законного представителя</label>
                  <Input {...register('guardianName')} placeholder="Петрова Анна Ивановна" />
                </div>
              </div>
            ) : null}

            {error ? <ErrorText>{error}</ErrorText> : null}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Создаём аккаунт…' : 'Зарегистрироваться'}
            </Button>
          </form>

          <div className="mt-6 text-sm muted">
            Уже есть аккаунт?{' '}
            <Link to="/login" className="font-semibold text-[var(--color-accent)]">
              Войти
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
