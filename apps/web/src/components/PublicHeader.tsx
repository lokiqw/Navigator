import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';

export function PublicHeader() {
  const { user } = useAuth();

  return (
    <header className="public-header">
      <div className="public-header__inner">
        <Link to="/" className="brand" aria-label="T-Via — на главную">
          <span className="brand__mark">T</span>
          <span className="brand__name">T-Via</span>
        </Link>

        <nav className="public-nav" aria-label="Основная навигация">
          <a href="/#opportunities">Возможности</a>
          <a href="/#how-it-works">Как это работает</a>
          <a href="/#audience">Для кого</a>
        </nav>

        <div className="public-header__actions">
          {user ? (
            <Link to="/dashboard" className="header-action">
              Личный кабинет
            </Link>
          ) : (
            <>
              <Link to="/login" className="header-action header-action--muted">
                Войти
              </Link>
              <Link to="/register" className="btn btn-primary">
                Начать
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
