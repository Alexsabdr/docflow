import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { DeadlineChip, documentKeys, StatusLabel } from '@/entities/document';
import { Attachments } from '@/features/attachments';
import { DecisionPanel } from '@/features/decide';
import { PersonalDataPanel, usePersonalData } from '@/features/personal-data';
import { RegisterButton } from '@/features/register';
import { api } from '@/shared/api';
import { Button, Drawer, Failure, Loading } from '@/shared/ui';
import { ApprovalSheet } from '@/widgets/approval-sheet';
import { DocumentSheet, type SheetView } from '@/widgets/document-sheet';
import { History } from '@/widgets/history';
import styles from './DocumentPage.module.css';

export default function DocumentPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const queries = useQueryClient();
  const [showPii, setShowPii] = useState(false);
  const [showChanges, setShowChanges] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [freshStamp, setFreshStamp] = useState(false);

  const doc = useQuery({ queryKey: documentKeys.one(id), queryFn: () => api().document(id) });
  const pii = usePersonalData(id, showPii);
  const recall = useMutation({
    mutationFn: () => api().recall(id),
    onSuccess: (d) => {
      queries.setQueryData(documentKeys.one(id), d);
      queries.invalidateQueries({ queryKey: documentKeys.all });
    },
  });

  if (doc.isPending) return <Loading />;
  if (doc.error) return <Failure error={doc.error} onRetry={() => doc.refetch()} />;

  const details = doc.data;
  const { summary, can } = details;
  const revisions = details.revisions.length;
  // A second revision is what approvers care about most: what changed since they last saw it.
  const comparing = showChanges && revisions > 1 && summary.status === 'IN_REVIEW' && !showPii;
  const view: SheetView = comparing
    ? { kind: 'changes', from: revisions - 1, to: revisions }
    : { kind: 'text', findings: showPii ? pii.data : null };

  return (
    <div className={styles.page}>
      <div className={styles.paperCol}>
        <div className={styles.toolbar}>
          <button type="button" onClick={() => navigate(-1)} className={styles.back}>
            ← назад
          </button>
          <div className={styles.toggles}>
            {revisions > 1 && summary.status === 'IN_REVIEW' && (
              <label>
                <input
                  type="checkbox"
                  checked={comparing}
                  disabled={showPii}
                  onChange={(e) => setShowChanges(e.target.checked)}
                />
                Правки к редакции {revisions - 1}
              </label>
            )}
            <label>
              <input type="checkbox" checked={showPii} onChange={(e) => setShowPii(e.target.checked)} />
              Персональные данные
            </label>
          </div>
        </div>
        <div className={freshStamp ? styles.fresh : ''}>
          <DocumentSheet details={details} view={view} freshStamp={freshStamp} />
        </div>
      </div>

      <aside className={styles.side}>
        <section className={styles.card}>
          <div className={styles.statusRow}>
            <StatusLabel status={summary.status} />
            {summary.activeStage && <DeadlineChip dueAt={summary.activeStage.dueAt} />}
          </div>
          {summary.activeStage && (
            <p className={styles.where}>
              Этап {summary.activeStage.position} из {summary.activeStage.total}, ждёт:{' '}
              {summary.activeStage.waitingFor.map((p) => p.name).join(', ')}
            </p>
          )}
          {summary.status === 'REJECTED' && can.edit && (
            <p className={styles.where}>Исправьте замечания и отправьте снова: согласующие увидят, что изменилось.</p>
          )}
          {summary.status === 'APPROVED' && (
            <p className={styles.where}>Все визы собраны, ждёт регистрации в канцелярии.</p>
          )}
          <div className={styles.actions}>
            {can.edit && (
              <Button variant={can.submit ? 'primary' : 'secondary'} onClick={() => navigate(`/documents/${id}/edit`)}>
                {can.submit ? 'Изменить и отправить' : 'Изменить'}
              </Button>
            )}
            {can.recall && (
              <Button variant="quiet" busy={recall.isPending} onClick={() => recall.mutate()}>
                Отозвать
              </Button>
            )}
            {can.register && <RegisterButton id={id} onRegistered={() => setFreshStamp(true)} />}
            <Button variant="quiet" onClick={() => setHistoryOpen(true)}>
              Журнал
            </Button>
          </div>
          {recall.error && <p className={styles.error}>{recall.error.message}</p>}
        </section>

        {can.decide && <DecisionPanel key={`${summary.revision}-${summary.activeStage?.position}`} details={details} />}

        {showPii && (
          <section className={styles.card}>
            <h3>Персональные данные</h3>
            <PersonalDataPanel findings={pii.data} loading={pii.isPending} error={pii.error} />
          </section>
        )}

        <section className={styles.card}>
          <h3>Лист согласования</h3>
          <ApprovalSheet details={details} />
        </section>

        <section className={styles.card}>
          <h3>Файлы</h3>
          <Attachments details={details} />
        </section>
      </aside>

      <Drawer open={historyOpen} title="Журнал документа" onClose={() => setHistoryOpen(false)}>
        <History id={id} />
      </Drawer>
    </div>
  );
}
