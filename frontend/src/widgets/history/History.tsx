import { useQuery } from '@tanstack/react-query';
import { documentKeys } from '@/entities/document';
import { api } from '@/shared/api';
import { formatDateTime } from '@/shared/lib/dates';
import { Failure, Loading } from '@/shared/ui';
import styles from './History.module.css';

const ACTION: Record<string, string> = {
  CREATED: 'создал черновик',
  EDITED: 'изменил текст',
  SUBMITTED: 'отправил на согласование',
  VISA_GIVEN: 'поставил визу',
  STAGE_STARTED: 'этап начался',
  APPROVED: 'документ согласован',
  REJECTED: 'вернул на доработку',
  RECALLED: 'отозвал с согласования',
  REGISTERED: 'зарегистрировал',
  OVERDUE: 'срок этапа истёк',
  ATTACHED: 'прикрепил файл',
};

const TONE: Record<string, string> = { REJECTED: 'red', OVERDUE: 'red', REGISTERED: 'green', APPROVED: 'green' };

/** The audit log of one document: append-only on the server, so this is what really happened, in order. */
export function History({ id }: { id: number }) {
  const history = useQuery({ queryKey: documentKeys.history(id), queryFn: () => api().history(id) });
  if (history.isPending) return <Loading />;
  if (history.error) return <Failure error={history.error} onRetry={() => history.refetch()} />;

  return (
    <ol className={styles.log}>
      {[...history.data].reverse().map((e) => (
        <li key={e.id} className={styles[TONE[e.action] ?? 'plain']}>
          <time>{formatDateTime(e.at)}</time>
          <p>
            {e.actor ? <strong>{e.actor.name}</strong> : <strong>Система</strong>} {ACTION[e.action] ?? e.action}
          </p>
          {e.details && <span className={styles.details}>{e.details}</span>}
        </li>
      ))}
    </ol>
  );
}
