import type { DocumentStatus } from '@/shared/api';
import { STATUS_LABEL, STATUS_TONE } from '../model';
import styles from './StatusLabel.module.css';

/** A folder label: a coloured edge and a word, readable without colour too. */
export function StatusLabel({ status }: { status: DocumentStatus }) {
  return <span className={`${styles.label} ${styles[STATUS_TONE[status]]}`}>{STATUS_LABEL[status]}</span>;
}
