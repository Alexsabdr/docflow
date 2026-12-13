import { useId, type TextareaHTMLAttributes } from 'react';
import styles from './TextArea.module.css';

type Props = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string; look?: 'plain' | 'paper' };

/** "paper" is the document body: serif, ruled margins, the way it will be printed. */
export function TextArea({ label, hint, look = 'plain', className, ...rest }: Props) {
  const id = useId();
  return (
    <div className={`${styles.field} ${className ?? ''}`}>
      <label htmlFor={id} className={look === 'paper' ? 'visually-hidden' : styles.label}>
        {label}
      </label>
      <textarea
        id={id}
        className={`${styles.area} ${styles[look]}`}
        aria-describedby={hint ? `${id}-hint` : undefined}
        {...rest}
      />
      {hint && (
        <div id={`${id}-hint`} className={styles.hint}>
          {hint}
        </div>
      )}
    </div>
  );
}
