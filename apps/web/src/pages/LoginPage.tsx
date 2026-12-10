import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { Button, ErrorText, Input } from '../components/ui';
import { PublicHeader } from '../components/PublicHeader';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    <div className="auth-page">
      <PublicHeader />
      <main className="auth-main page-shell">
        <div className="auth-card">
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
            <Link to="/register" className="font-semibold text-[var(--color-accent)]">
              Зарегистрироваться
            </Link>
          </div>

          <div className="auth-demo">
            <div className="font-semibold mb-2">Демо-доступы</div>
            <div className="muted">Школьник: schoolchild@tvia.local / schoolchild12345</div>
            <div className="muted">Студент: student@tvia.local / student12345</div>
            <div className="muted">Партнёр: partner@tvia.local / partner12345</div>
            <div className="muted">Администратор: admin@tvia.local / admin12345</div>
          </div>
        </div>
      </main>
    </div>
  );
}
