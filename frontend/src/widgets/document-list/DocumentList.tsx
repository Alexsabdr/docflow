import { Link } from 'react-router';
import { DeadlineChip, RouteProgress, StatusLabel, TYPE_LABEL } from '@/entities/document';
import type { Summary } from '@/shared/api';
import { formatDate } from '@/shared/lib/dates';
import styles from './DocumentList.module.css';

interface Props {
  items: Summary[];
  /** Inbox rows lead with the deadline; other lists lead with the status. */
  mode?: 'inbox' | 'list';
}

/** Documents as a pile of sheets on the desk, each one a row: number or type, title, where it is now. */
export function DocumentList({ items, mode = 'list' }: Props) {
  return (
    <ul className={styles.list}>
      {items.map((d) => (
        <li key={d.id}>
          <Link
            to={`/documents/${d.id}`}
            className={`${styles.row} ${d.activeStage?.overdue ? styles.late : ''}`}
            data-status={d.status}
          >
            <span className={styles.kind}>
              {d.regNumber ? <span className={styles.number}>{d.regNumber}</span> : TYPE_LABEL[d.type]}
            </span>
            <span className={styles.main}>
              <strong>{d.title}</strong>
              <small>
                {d.author.name}
                {d.revision > 1 && <> · редакция {d.revision}</>}
                {d.activeStage && mode === 'list' && (
                  <> · ждёт: {d.activeStage.waitingFor.map((p) => p.name).join(', ')}</>
                )}
              </small>
            </span>
            <span className={styles.where}>
              {d.activeStage && <RouteProgress stage={d.activeStage} />}
              {mode === 'inbox' && d.activeStage ? (
                <DeadlineChip dueAt={d.activeStage.dueAt} />
              ) : (
                <StatusLabel status={d.status} />
              )}
            </span>
            <time className={styles.date}>{formatDate(d.updatedAt)}</time>
          </Link>
        </li>
      ))}
    </ul>
  );
}
