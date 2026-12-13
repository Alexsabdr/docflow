import { RegStamp, TYPE_LABEL } from '@/entities/document';
import type { Details, Finding } from '@/shared/api';
import { formatDate } from '@/shared/lib/dates';
import { diffWords, type DiffPart } from '@/shared/lib/diff';
import { splitByRanges } from '@/shared/lib/highlight';
import styles from './DocumentSheet.module.css';

export type SheetView = { kind: 'text'; findings?: Finding[] | null } | { kind: 'changes'; from: number; to: number };

const ORGANISATION = 'ООО «Северный ветер»';

function Body({ text, findings }: { text: string; findings?: Finding[] | null }) {
  if (!findings?.length) return <>{text}</>;
  return (
    <>
      {splitByRanges(text, findings).map((part, i) =>
        part.mark ? (
          <mark key={i} className={styles.pii} title={part.mark.label} data-kind={part.mark.kind}>
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )}
    </>
  );
}

function Changes({ parts }: { parts: DiffPart[] }) {
  return (
    <>
      {parts.map((p, i) =>
        p.kind === 'added' ? <ins key={i}>{p.text}</ins> : p.kind === 'removed' ? <del key={i}>{p.text}</del> : p.text,
      )}
    </>
  );
}

/** The document as a printed page: letterhead, title, text, and the registry stamp once it is registered. */
export function DocumentSheet({
  details,
  view,
  freshStamp = false,
}: {
  details: Details;
  view: SheetView;
  freshStamp?: boolean;
}) {
  const { summary } = details;
  const revision = (n: number) => details.revisions.find((r) => r.number === n);
  const changes =
    view.kind === 'changes' ? diffWords(revision(view.from)?.body ?? '', revision(view.to)?.body ?? '') : null;

  return (
    <article className={styles.paper}>
      <header className={styles.letterhead}>
        <span className={styles.org}>{ORGANISATION}</span>
        {summary.regNumber && details.registeredAt ? (
          <RegStamp number={summary.regNumber} date={details.registeredAt} fresh={freshStamp} />
        ) : (
          <span className={styles.draftMark}>Проект</span>
        )}
      </header>

      <div className={styles.type}>{TYPE_LABEL[summary.type]}</div>
      <h1 className={styles.title}>{summary.title}</h1>

      {changes && (
        <p className={styles.legend}>
          Правки редакции {view.kind === 'changes' && view.to} к редакции {view.kind === 'changes' && view.from}:{' '}
          <ins>добавлено</ins> <del>удалено</del>
        </p>
      )}
      <div className={styles.body}>
        {changes ? (
          <Changes parts={changes} />
        ) : (
          <Body text={details.body} findings={view.kind === 'text' ? view.findings : null} />
        )}
      </div>

      <footer className={styles.footer}>
        <div>
          <span className={styles.caption}>Исполнитель</span>
          {summary.author.fullName}, {summary.author.position.toLowerCase()}
        </div>
        <div>
          <span className={styles.caption}>{summary.revision ? `Редакция ${summary.revision}` : 'Черновик'}</span>
          {formatDate(details.revisions.at(-1)?.createdAt ?? details.createdAt)}
        </div>
      </footer>
    </article>
  );
}
