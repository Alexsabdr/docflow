import type { Finding } from '@/shared/api';
import { Button } from '@/shared/ui';
import styles from './PersonalDataPanel.module.css';

interface Props {
  findings: Finding[] | undefined;
  loading: boolean;
  error: Error | null;
  /** Only the author while editing can replace values with masks. */
  onMask?: () => void;
}

/** What the redactor found: kinds and masked values, never the values themselves. */
export function PersonalDataPanel({ findings, loading, error, onMask }: Props) {
  if (loading) return <p className={styles.muted}>Ищем персональные данные…</p>;
  if (error) return <p className={styles.error}>{error.message}</p>;
  if (!findings) return null;
  if (findings.length === 0) {
    return (
      <p className={styles.clean}>Персональных данных не найдено: документ можно отправлять за пределы компании.</p>
    );
  }
  const byLabel = Object.entries(
    findings.reduce<Record<string, string[]>>(
      (acc, f) => ({ ...acc, [f.label]: [...(acc[f.label] ?? []), f.masked] }),
      {},
    ),
  );
  return (
    <div className={styles.panel}>
      <p className={styles.lead}>
        Найдено {findings.length}: подсвечено в тексте. Перед отправкой наружу используйте обезличенную копию.
      </p>
      <dl className={styles.list}>
        {byLabel.map(([label, masks]) => (
          <div key={label}>
            <dt>{label}</dt>
            {masks.map((m, i) => (
              <dd key={i}>{m}</dd>
            ))}
          </div>
        ))}
      </dl>
      {onMask && (
        <Button variant="secondary" onClick={onMask}>
          Заменить в тексте масками
        </Button>
      )}
    </div>
  );
}
