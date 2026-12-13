import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { documentKeys } from '@/entities/document';
import { api, type Details } from '@/shared/api';
import { Button, TextArea } from '@/shared/ui';
import styles from './DecisionPanel.module.css';

/**
 * The approver's two answers. A rejection must say why: the author fixes exactly that,
 * so the comment becomes required the moment "return" is chosen.
 */
export function DecisionPanel({ details }: { details: Details }) {
  const [comment, setComment] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const queries = useQueryClient();
  const id = details.summary.id;

  const decide = useMutation({
    mutationFn: (kind: 'approve' | 'reject') =>
      kind === 'approve' ? api().approve(id, comment) : api().reject(id, comment),
    onSuccess: (updated) => {
      queries.setQueryData(documentKeys.one(id), updated);
      queries.invalidateQueries({ queryKey: documentKeys.all });
      queries.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const parallel = (details.summary.activeStage?.waitingFor.length ?? 0) > 1;

  return (
    <section className={styles.panel} aria-label="Ваше решение">
      <h3>Ваше решение</h3>
      <p className={styles.hint}>
        {parallel
          ? 'Этот этап согласуют несколько человек параллельно, порядок между вами не важен.'
          : 'После вашей визы документ уйдёт на следующий этап.'}
      </p>
      <TextArea
        label={rejecting ? 'Что исправить — автор увидит это' : 'Комментарий, необязательно'}
        value={comment}
        maxLength={1000}
        rows={3}
        onChange={(e) => setComment(e.target.value)}
        placeholder={rejecting ? 'Например: добавьте пункт о сроках возврата' : ''}
      />
      {decide.error && <p className={styles.error}>{decide.error.message}</p>}
      <div className={styles.actions}>
        {rejecting ? (
          <>
            <Button
              variant="danger"
              busy={decide.isPending}
              disabled={!comment.trim()}
              onClick={() => decide.mutate('reject')}
            >
              Вернуть на доработку
            </Button>
            <Button variant="quiet" onClick={() => setRejecting(false)}>
              Отмена
            </Button>
          </>
        ) : (
          <>
            <Button variant="primary" busy={decide.isPending} onClick={() => decide.mutate('approve')}>
              Согласовать
            </Button>
            <Button variant="secondary" onClick={() => setRejecting(true)}>
              Вернуть на доработку…
            </Button>
          </>
        )}
      </div>
    </section>
  );
}
