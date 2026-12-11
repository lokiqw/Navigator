import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, getToken, setToken } from './api';
import { LoginInput, RegisterInput, Role } from '@tvia/contracts';

export interface SessionUser {
  id: string;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
  organizationId?: string | null;
  organizationName?: string | null;
}

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const DEMO_MODE = import.meta.env.VITE_DEMO === '1';

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (DEMO_MODE) {
      setToken(null);
      setLoading(false);
      return;
    }
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get<SessionUser>('/auth/me')
      .then(setUser)
      .catch(() => {
        setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(input: LoginInput) {
    if (DEMO_MODE) throw new Error('Демо-версия: вход недоступен');
    const result = await api.post<{ accessToken: string; user: SessionUser }>('/auth/login', input);
    queryClient.clear();
    setToken(result.accessToken);
    setUser(result.user);
  }

  async function register(input: RegisterInput) {
    if (DEMO_MODE) throw new Error('Демо-версия: регистрация недоступна');
    const result = await api.post<{ accessToken: string; user: SessionUser }>('/auth/register', input);
    queryClient.clear();
    setToken(result.accessToken);
    setUser(result.user);
  }

  function logout() {
    setToken(null);
    setUser(null);
    queryClient.clear();
    sessionStorage.removeItem('tvia_catalog_state');
  }

  const value = useMemo(
    () => ({ user, loading, login, register, logout }),
    [user, loading, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
