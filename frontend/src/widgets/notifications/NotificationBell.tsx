import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { api, type Notification } from '@/shared/api';
import { formatDateTime } from '@/shared/lib/dates';
import styles from './NotificationBell.module.css';

const KEY = ['notifications'] as const;

const ICON: Record<string, string> = {
  submitted: '✎',
  stage_started: '→',
  visa_given: '✓',
  approved: '✓✓',
  rejected: '↩',
  recalled: '⤺',
  registered: '№',
  overdue: '!',
};

/** Notifications come from the separate notifier service; polled every half a minute. */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const queries = useQueryClient();
  const { data } = useQuery({ queryKey: KEY, queryFn: () => api().notifications(), refetchInterval: 30_000 });

  const read = useMutation({
    mutationFn: (n: Notification) => api().markRead(n.id),
    onSettled: () => queries.invalidateQueries({ queryKey: KEY }),
  });
  const readAll = useMutation({
    mutationFn: () => api().markAllRead(),
    onSettled: () => queries.invalidateQueries({ queryKey: KEY }),
  });

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const unread = data?.unread ?? 0;

  return (
    <div className={styles.wrap} ref={ref}>
      <button
        type="button"
        className={styles.bell}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={unread ? `Уведомления, непрочитанных: ${unread}` : 'Уведомления'}
      >
        <svg viewBox="0 0 20 20" aria-hidden>
          <path d="M5 8a5 5 0 0 1 10 0v3.5l1.5 2.5h-13L5 11.5z" />
          <path d="M8 16.5a2 2 0 0 0 4 0" />
        </svg>
        {unread > 0 && <span className={styles.count}>{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && (
        <div className={styles.panel} role="dialog" aria-label="Уведомления">
          <header>
            <strong>Уведомления</strong>
            {unread > 0 && (
              <button type="button" onClick={() => readAll.mutate()}>
                Прочитать все
              </button>
            )}
          </header>
          {data?.items.length ? (
            <ul>
              {data.items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    className={`${styles.item} ${n.read ? '' : styles.unread}`}
                    onClick={() => {
                      if (!n.read) read.mutate(n);
                      setOpen(false);
                      navigate(`/documents/${n.documentId}`);
                    }}
                  >
                    <span className={`${styles.icon} ${styles[n.kind] ?? ''}`} aria-hidden>
                      {ICON[n.kind] ?? '•'}
                    </span>
                    <span className={styles.text}>
                      {n.text}
                      <time>{formatDateTime(n.createdAt)}</time>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.empty}>Пока ничего нового</p>
          )}
        </div>
      )}
    </div>
  );
}
