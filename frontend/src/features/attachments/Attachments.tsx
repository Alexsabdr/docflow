import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { documentKeys } from '@/entities/document';
import { api, type Attachment, type Details } from '@/shared/api';
import { Button } from '@/shared/ui';
import styles from './Attachments.module.css';

const size = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} КБ` : `${(bytes / 1024 / 1024).toFixed(1)} МБ`;

async function save(attachment: Attachment, variant: 'ORIGINAL' | 'REDACTED') {
  const blob = await api().download(attachment.id, variant);
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), {
    href: url,
    download: variant === 'REDACTED' ? `обезличено-${attachment.fileName}` : attachment.fileName,
  });
  link.click();
  URL.revokeObjectURL(url);
}

/** PDF files of the document. Each one has a copy with personal data cut out, for sending outside. */
export function Attachments({ details }: { details: Details }) {
  const input = useRef<HTMLInputElement>(null);
  const queries = useQueryClient();
  const id = details.summary.id;

  const upload = useMutation({
    mutationFn: (file: File) => api().upload(id, file),
    onSuccess: (updated) => queries.setQueryData(documentKeys.one(id), updated),
  });
  const retry = useMutation({
    mutationFn: (attachmentId: number) => api().retryRedaction(attachmentId),
    onSettled: () => queries.invalidateQueries({ queryKey: documentKeys.one(id) }),
  });
  const download = useMutation({ mutationFn: ({ a, v }: { a: Attachment; v: 'ORIGINAL' | 'REDACTED' }) => save(a, v) });

  return (
    <div className={styles.wrap}>
      {details.attachments.length === 0 && <p className={styles.none}>Файлов нет.</p>}
      <ul className={styles.list}>
        {details.attachments.map((a) => (
          <li key={a.id}>
            <span className={styles.icon} aria-hidden>
              PDF
            </span>
            <span className={styles.name}>
              <strong>{a.fileName}</strong>
              <small>
                {size(a.size)} ·{' '}
                {a.redactionStatus === 'DONE'
                  ? a.redactions
                    ? `скрыто фрагментов: ${a.redactions}`
                    : 'персональных данных нет'
                  : 'копия без персональных данных не готова'}
              </small>
            </span>
            <span className={styles.links}>
              <button type="button" onClick={() => download.mutate({ a, v: 'ORIGINAL' })}>
                оригинал
              </button>
              {a.redactionStatus === 'DONE' ? (
                <button type="button" onClick={() => download.mutate({ a, v: 'REDACTED' })}>
                  обезличенный
                </button>
              ) : (
                <button type="button" onClick={() => retry.mutate(a.id)} disabled={retry.isPending}>
                  повторить
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {details.can.edit && (
        <>
          <input
            ref={input}
            type="file"
            accept="application/pdf"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) upload.mutate(file);
              e.target.value = '';
            }}
          />
          <Button variant="secondary" busy={upload.isPending} onClick={() => input.current?.click()}>
            Прикрепить PDF
          </Button>
        </>
      )}
      {(upload.error ?? download.error) && <p className={styles.error}>{(upload.error ?? download.error)!.message}</p>}
    </div>
  );
}
