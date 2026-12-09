import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { RegisterInput, RegisterSchema, ageFromBirthDate } from '@tvia/contracts';
import { useAuth } from '../lib/auth';
import { Button, ErrorText, Input } from '../components/ui';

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
          </ul>
        </div>
        <div className="text-sm text-white/50">
          Регистрация с 14 лет. Для 14–17 лет требуется согласие законного представителя.
        </div>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-xl">
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="h-10 w-10 rounded-xl bg-[var(--color-primary)] flex items-center justify-center font-black text-xl">
              T
            </div>
            <span className="text-xl font-black">T-Via</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight">Регистрация</h1>
          <p className="muted mt-2 mb-8">Заполните основные данные. Профиль можно уточнить позже.</p>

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
              <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-primary-soft)] p-4 space-y-3">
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
            <Link to="/login" className="font-semibold text-black underline decoration-[var(--color-primary)] decoration-2 underline-offset-4">
              Войти
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
