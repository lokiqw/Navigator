import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { Button, ErrorText, Input } from '../components/ui';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('student@tvia.local');
  const [password, setPassword] = useState('student12345');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login({ email, password });
      navigate('/dashboard');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось войти');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.1fr_1fr]">
      <div className="hidden lg:flex flex-col justify-between bg-[var(--color-primary)] p-12">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-black text-[var(--color-primary)] flex items-center justify-center font-black text-2xl">
            T
          </div>
          <span className="text-2xl font-black">T-Via</span>
        </div>
        <div>
          <div className="text-5xl font-black leading-[1.05] max-w-xl">
            Не просто каталог.
            <br />
            Навигатор к цели.
          </div>
          <p className="mt-6 max-w-md text-black/70 text-lg">
            Профиль, требования, рекомендации и понятный план действий — в одном месте.
          </p>
        </div>
        <div className="text-sm text-black/60">
          Демонстрационная версия. Рекомендации не являются гарантией поступления.
        </div>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="h-10 w-10 rounded-xl bg-[var(--color-primary)] flex items-center justify-center font-black text-xl">
              T
            </div>
            <span className="text-xl font-black">T-Via</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight">Вход</h1>
          <p className="muted mt-2 mb-8">Продолжите работу со своим профилем.</p>

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="label" htmlFor="email">
                Email
              </label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="password">
                Пароль
              </label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
            {error ? <ErrorText>{error}</ErrorText> : null}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Входим…' : 'Войти'}
            </Button>
          </form>

          <div className="mt-6 text-sm muted">
            Нет аккаунта?{' '}
            <Link to="/register" className="font-semibold text-black underline decoration-[var(--color-primary)] decoration-2 underline-offset-4">
              Зарегистрироваться
            </Link>
          </div>

          <div className="mt-10 rounded-2xl border border-[var(--color-border)] bg-white p-4 text-sm">
            <div className="font-semibold mb-2">Демо-доступы</div>
            <div className="muted">Студент: student@tvia.local / student12345</div>
            <div className="muted">Администратор: admin@tvia.local / admin12345</div>
          </div>
        </div>
      </div>
    </div>
  );
}
