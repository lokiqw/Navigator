import { ReactNode } from 'react';
import { Navigate, Outlet, Route, Routes, useSearchParams } from 'react-router-dom';
import { useAuth } from './lib/auth';
import { Layout } from './components/Layout';
import { PublicHeader } from './components/PublicHeader';
import { Spinner } from './components/ui';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import ProfilePage from './pages/ProfilePage';
import OnboardingPage from './pages/OnboardingPage';
import CatalogPage from './pages/CatalogPage';
import OpportunityPage from './pages/OpportunityPage';
import RecommendationsPage from './pages/RecommendationsPage';
import CareerTestsPage from './pages/CareerTestsPage';
import GoalsPage from './pages/GoalsPage';
import GoalDetailPage from './pages/GoalDetailPage';
import CalendarPage from './pages/CalendarPage';
import AdminPage from './pages/AdminPage';
import PartnerPage from './pages/PartnerPage';
import SecurityPoliciesPage from './pages/SecurityPoliciesPage';

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner label="Проверяем сессию…" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user?.role !== 'ADMIN') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function RequirePartner({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user?.role !== 'PARTNER') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function LoginGate() {
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  const next = params.get('next');
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner label="Проверяем сессию…" />
      </div>
    );
  }
  if (user) return <Navigate to={next && next.startsWith('/') ? next : '/dashboard'} replace />;
  return <LoginPage />;
}

function RegisterGate() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner label="Проверяем сессию…" />
      </div>
    );
  }
  if (user) return <Navigate to={user.role === 'PARTNER' ? '/partner' : '/onboarding'} replace />;
  return <RegisterPage />;
}

function CatalogShell() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner label="Проверяем сессию…" />
      </div>
    );
  }
  if (user) return <Layout />;
  return (
    <div className="public-page">
      <PublicHeader />
      <main className="page-shell py-8">
        <Outlet />
      </main>
      <footer className="public-footer page-shell">
        <span>T-Via</span>
        <span>Навигатор образовательных и карьерных возможностей</span>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginGate />} />
      <Route path="/register" element={<RegisterGate />} />
      <Route path="/security" element={<SecurityPoliciesPage />} />

      <Route element={<CatalogShell />}>
        <Route path="/catalog" element={<CatalogPage />} />
        <Route path="/catalog/:id" element={<OpportunityPage />} />
      </Route>

      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/recommendations" element={<RecommendationsPage />} />
        <Route path="/tests" element={<CareerTestsPage />} />
        <Route path="/goals" element={<GoalsPage />} />
        <Route path="/goals/:id" element={<GoalDetailPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route
          path="/admin"
          element={
            <RequireAdmin>
              <AdminPage />
            </RequireAdmin>
          }
        />
        <Route
          path="/partner"
          element={
            <RequirePartner>
              <PartnerPage />
            </RequirePartner>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
