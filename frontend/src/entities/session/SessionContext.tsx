import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { api, type Me } from '@/shared/api';
import { saveUser, savedUser, tokenStore } from './session';

interface Session {
  user: Me | null;
  login(login: string, password: string): Promise<Me>;
  logout(): void;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(savedUser);
  const queries = useQueryClient();

  const login = useCallback(async (login: string, password: string) => {
    const result = await api().login(login, password);
    tokenStore.set(result.token);
    saveUser(result.user);
    setUser(result.user);
    return result.user;
  }, []);

  const logout = useCallback(() => {
    tokenStore.set(null);
    saveUser(null);
    setUser(null);
    // Another person may log in next: nothing of the previous one may stay in the cache.
    queries.clear();
  }, [queries]);

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession outside SessionProvider');
  return session;
}
