import { useState } from 'react';
import { DeadlineChip } from '@/entities/document';
import { Initials } from '@/entities/person';
import type { Approval, Details, Stage } from '@/shared/api';
import { formatDateTime } from '@/shared/lib/dates';
import styles from './ApprovalSheet.module.css';

const MODE_LABEL = { ALL: 'визы всех', ANY: 'достаточно одной визы' } as const;

function Visa({ approval }: { approval: Approval }) {
  switch (approval.decision) {
    case 'APPROVED':
      return (
        <span className={styles.visa}>
          Согласовано
          <time>{formatDateTime(approval.decidedAt!)}</time>
        </span>
      );
    case 'REJECTED':
      return (
        <span className={styles.rejected}>
          На доработку
          <time>{formatDateTime(approval.decidedAt!)}</time>
        </span>
      );
    case 'SKIPPED':
      return <span className={styles.skipped}>не потребовалось</span>;
    default:
      return <span className={styles.pending}>ожидает</span>;
  }
}

function StageBlock({ stage }: { stage: Stage }) {
  return (
    <li className={`${styles.stage} ${styles[stage.status.toLowerCase()]}`}>
      <div className={styles.stageHead}>
        <span className={styles.no}>{stage.position}</span>
        <span className={styles.mode}>{stage.approvals.length > 1 ? MODE_LABEL[stage.mode] : 'виза'}</span>
        {stage.status === 'ACTIVE' && stage.dueAt && <DeadlineChip dueAt={stage.dueAt} />}
      </div>
      <ul className={styles.rows}>
        {stage.approvals.map((a) => (
          <li key={a.approver.id} className={styles.row}>
            <Initials person={a.approver} size={30} />
            <div className={styles.who}>
              <strong>{a.approver.name}</strong>
              <small>{a.approver.position}</small>
            </div>
            <Visa approval={a} />
            {a.comment && (
              <blockquote className={a.decision === 'REJECTED' ? styles.reason : styles.note}>{a.comment}</blockquote>
            )}
          </li>
        ))}
      </ul>
    </li>
  );
}

/**
 * «Лист согласования» as offices print it: stages in order, each visa with a date and a comment.
 * Earlier rounds — before a rejection — stay available but folded.
 */
export function ApprovalSheet({ details }: { details: Details }) {
  const [showPast, setShowPast] = useState(false);
  const rounds = [...details.rounds].reverse();
  const [current, ...past] = rounds;

  if (!current) {
    return <p className={styles.none}>Маршрут ещё не задан: документ в черновике.</p>;
  }

  return (
    <div className={styles.sheet}>
      <ol className={styles.stages}>
        {current.stages.map((s) => (
          <StageBlock key={s.position} stage={s} />
        ))}
      </ol>
      {past.length > 0 && (
        <div className={styles.past}>
          <button type="button" onClick={() => setShowPast(!showPast)} aria-expanded={showPast}>
            {showPast ? 'Скрыть' : 'Показать'} предыдущие круги ({past.length})
          </button>
          {showPast &&
            past.map((round) => (
              <div key={round.revision} className={styles.pastRound}>
                <div className={styles.pastTitle}>Редакция {round.revision}</div>
                <ol className={styles.stages}>
                  {round.stages
                    .filter((s) => s.approvals.some((a) => a.decision !== 'PENDING' && a.decision !== 'SKIPPED'))
                    .map((s) => (
                      <StageBlock key={s.position} stage={s} />
                    ))}
                </ol>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
