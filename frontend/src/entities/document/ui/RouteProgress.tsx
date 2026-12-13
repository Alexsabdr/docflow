import type { Summary } from '@/shared/api';
import styles from './RouteProgress.module.css';

/** Stages as beads on a thread: passed, current, ahead. */
export function RouteProgress({ stage }: { stage: NonNullable<Summary['activeStage']> }) {
  return (
    <span className={styles.progress} aria-label={`Этап ${stage.position} из ${stage.total}`}>
      {Array.from({ length: stage.total }, (_, i) => (
        <span
          key={i}
          className={
            i + 1 < stage.position
              ? styles.done
              : i + 1 === stage.position
                ? stage.overdue
                  ? styles.lateNow
                  : styles.now
                : styles.ahead
          }
        />
      ))}
    </span>
  );
}
