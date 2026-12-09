import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { Button } from './ui';

const navItems = [
  { to: '/dashboard', label: 'Главная' },
  { to: '/profile', label: 'Профиль' },
  { to: '/catalog', label: 'Каталог' },
  { to: '/recommendations', label: 'Рекомендации' },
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
    : navItems;

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen flex">
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-[var(--color-border)] bg-white p-4">
        <div className="flex items-center gap-3 px-2 py-3 mb-4">
          <div className="h-10 w-10 rounded-xl bg-[var(--color-primary)] flex items-center justify-center font-black text-xl">
            T
          </div>
          <div>
            <div className="font-extrabold text-lg leading-tight">T-Via</div>
            <div className="text-[11px] muted">навигатор возможностей</div>
          </div>
        </div>

        <nav className="flex flex-col gap-1">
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

        <div className="mt-auto border-t border-[var(--color-border)] pt-4">
          <div className="px-2 text-sm font-semibold">
            {user?.firstName} {user?.lastName}
          </div>
          <div className="px-2 text-xs muted mb-3">{user?.email}</div>
          <Button variant="secondary" className="w-full" onClick={handleLogout}>
            Выйти
          </Button>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="lg:hidden sticky top-0 z-20 bg-white border-b border-[var(--color-border)]">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-[var(--color-primary)] flex items-center justify-center font-black">
                T
              </div>
              <span className="font-extrabold">T-Via</span>
            </div>
            <Button variant="ghost" onClick={handleLogout}>
              Выйти
            </Button>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-3 pb-2">
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${
                    isActive ? 'bg-[var(--color-primary)] font-bold' : 'bg-[#f4f4f5]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="p-4 md:p-8 max-w-7xl mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
