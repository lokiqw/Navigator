import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { Button } from './ui';

const navItems = [
  { to: '/dashboard', label: 'Личный кабинет' },
  { to: '/profile', label: 'Профиль' },
  { to: '/catalog', label: 'Каталог' },
  { to: '/recommendations', label: 'Рекомендации' },
  { to: '/tests', label: 'Профтесты' },
  { to: '/goals', label: 'Цели и план' },
  { to: '/calendar', label: 'Календарь' },
];

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const items = user?.role === 'ADMIN'
    ? [
        { to: '/admin', label: 'Администрирование' },
        { to: '/catalog', label: 'Каталог' },
        { to: '/calendar', label: 'Календарь' },
      ]
    : user?.role === 'PARTNER'
      ? [
          { to: '/partner', label: 'Партнёр' },
          { to: '/catalog', label: 'Каталог' },
          { to: '/calendar', label: 'Календарь' },
        ]
      : navItems;

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__inner">
          <Link to="/dashboard" className="brand" aria-label="T-Via — личный кабинет">
            <span className="brand__mark">T</span>
            <span className="brand__name">T-Via</span>
          </Link>

          <nav className="app-nav" aria-label="Личный кабинет">
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="app-user">
            <Button variant="ghost" onClick={handleLogout}>
              Выйти
            </Button>
          </div>
        </div>
      </header>

      <main className="app-content">
        <Outlet />
      </main>
    </div>
  );
}
