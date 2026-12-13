import type { ReactNode } from 'react';
import styles from './PageHead.module.css';

export function PageHead({ title, lead, children }: { title: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <header className={styles.head}>
      <div>
        <h1>{title}</h1>
        {lead && <p>{lead}</p>}
      </div>
      {children && <div className={styles.tools}>{children}</div>}
    </header>
  );
}
