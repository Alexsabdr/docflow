import { useEffect, useState } from 'react';
import { deadline } from '@/shared/lib/dates';
import styles from './DeadlineChip.module.css';

/** Re-renders every minute, so "осталось 1 час" turns into "просрочено" without a reload. */
export function DeadlineChip({ dueAt }: { dueAt: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const d = deadline(dueAt, now);
  return (
    <span className={`${styles.chip} ${d.overdue ? styles.overdue : d.urgent ? styles.urgent : ''}`}>
      <svg viewBox="0 0 16 16" aria-hidden>
        <circle cx="8" cy="8" r="6.25" />
        <path d="M8 4.5V8l2.5 1.5" />
      </svg>
      {d.text}
    </span>
  );
}
