import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation } from 'react-router';
import { documentKeys } from '@/entities/document';
import { Initials } from '@/entities/person';
import { useSession } from '@/entities/session';
import { api } from '@/shared/api';
import { isDemo } from '@/shared/config/env';
import { NotificationBell } from '@/widgets/notifications';
import styles from './AppLayout.module.css';

type Theme = 'light' | 'dark';

function initialTheme(): Theme {
  const saved = localStorage.getItem('docflow.theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** The left edge is a stack of folder tabs; the open one joins the desk, like a real index tab. */
export function AppLayout() {
  const { user, logout } = useSession();
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const location = useLocation();
  const inbox = useQuery({
    queryKey: documentKeys.inboxCount,
    queryFn: () => api().inboxCount(),
    enabled: !!user,
    refetchInterval: 60_000,
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('docflow.theme', theme);
  }, [theme]);

  if (!user) return <Navigate to="/login" replace />;

  const box = new URLSearchParams(location.search).get('box');
  const onDocuments = location.pathname === '/documents';

  return (
    <div className={styles.shell}>
      <aside className={styles.side}>
        <div className={styles.top}>
          <NavLink to="/" className={styles.brand}>
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M6 3h8l4 4v14H6z" />
              <path d="M14 3v4h4M9 12h6M9 15.5h6M9 19h3" />
            </svg>
            Docflow
          </NavLink>
          <NotificationBell />
        </div>

        <NavLink to="/documents/new" className={styles.create}>
          <span aria-hidden>+</span> Новый документ
        </NavLink>

        <nav className={styles.tabs} aria-label="Папки">
          {user.role !== 'CLERK' && (
            <NavLink to="/inbox" className={({ isActive }) => (isActive || location.pathname === '/' ? styles.on : '')}>
              На подпись
              {!!inbox.data && <span className={styles.count}>{inbox.data}</span>}
            </NavLink>
          )}
          <NavLink to="/documents?box=mine" className={onDocuments && box !== 'involved' ? styles.on : ''}>
            Мои документы
          </NavLink>
          <NavLink to="/documents?box=involved" className={onDocuments && box === 'involved' ? styles.on : ''}>
            С моей визой
          </NavLink>
          {user.role === 'CLERK' && (
            <NavLink to="/registry" className={({ isActive }) => (isActive ? styles.on : '')}>
              Журнал регистрации
            </NavLink>
          )}
        </nav>

        <div className={styles.bottom}>
          {isDemo && <p className={styles.demo}>Демо: данные хранятся в этом браузере</p>}
          <div className={styles.user}>
            <Initials person={{ fullName: user.fullName, department: user.position }} size={34} />
            <div>
              <strong>{user.name}</strong>
              <small>{user.position}</small>
            </div>
          </div>
          <div className={styles.links}>
            <button type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
              {theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
            </button>
            <button type="button" onClick={logout}>
              Выйти
            </button>
          </div>
        </div>
      </aside>
      <main className={styles.desk}>
        <Outlet />
      </main>
    </div>
  );
}
