import { formatNumericDate } from '@/shared/lib/dates';
import styles from './RegStamp.module.css';

/** The registry office stamp in the corner of the first page: number and date, slightly askew like a real one. */
export function RegStamp({ number, date, fresh = false }: { number: string; date: string; fresh?: boolean }) {
  return (
    <div
      className={`${styles.stamp} ${fresh ? styles.fresh : ''}`}
      aria-label={`Зарегистрирован под номером ${number}`}
    >
      <div className={styles.head}>Зарегистрировано</div>
      <div className={styles.row}>
        <span>№</span>
        <strong>{number}</strong>
      </div>
      <div className={styles.row}>
        <span>от</span>
        <strong>{formatNumericDate(date)}</strong>
      </div>
    </div>
  );
}
