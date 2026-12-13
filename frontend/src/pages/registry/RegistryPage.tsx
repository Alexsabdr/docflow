import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import { Link } from 'react-router';
import { DeadlineChip, documentKeys, RegStamp, StatusLabel, TYPE_LABEL } from '@/entities/document';
import { api, type DocumentStatus, type Summary } from '@/shared/api';
import { formatDate } from '@/shared/lib/dates';
import { Empty, Failure, Loading, PageHead } from '@/shared/ui';
import styles from './RegistryPage.module.css';

const FILTERS: { status?: DocumentStatus; label: string }[] = [
  { status: 'APPROVED', label: 'Ждут регистрации' },
  { status: 'IN_REVIEW', label: 'На согласовании' },
  { status: 'REGISTERED', label: 'Зарегистрированы' },
  { label: 'Все' },
];

function Row({ doc, onRegistered }: { doc: Summary; onRegistered: (number: string) => void }) {
  const queries = useQueryClient();
  const register = useMutation({
    mutationFn: () => api().register(doc.id),
    onSuccess: (d) => {
      onRegistered(d.summary.regNumber!);
      queries.invalidateQueries({ queryKey: documentKeys.registry });
      queries.invalidateQueries({ queryKey: documentKeys.all });
    },
  });
  return (
    <tr>
      <td className={styles.number}>{doc.regNumber ?? '—'}</td>
      <td>
        <Link to={`/documents/${doc.id}`} className={styles.title}>
          {doc.title}
        </Link>
        <small>
          {TYPE_LABEL[doc.type]} · {doc.author.name}
        </small>
      </td>
      <td>{doc.activeStage ? <DeadlineChip dueAt={doc.activeStage.dueAt} /> : <StatusLabel status={doc.status} />}</td>
      <td className={styles.date}>{formatDate(doc.updatedAt)}</td>
      <td className={styles.act}>
        {doc.status === 'APPROVED' && (
          <button
            type="button"
            className={styles.stampButton}
            disabled={register.isPending}
            onClick={() => register.mutate()}
          >
            {register.isPending ? 'присваиваем…' : 'Присвоить номер'}
          </button>
        )}
        {register.error && <small className={styles.error}>{register.error.message}</small>}
      </td>
    </tr>
  );
}

/**
 * The registry office's journal. Numbers go without gaps per type and year (ДГ-2026/0042),
 * so a number is given only to a document that collected every visa.
 */
export default function RegistryPage() {
  const [filter, setFilter] = useState(0);
  const [query, setQuery] = useState('');
  const [stamped, setStamped] = useState<{ number: string; at: string } | null>(null);
  const deferred = useDeferredValue(query);
  const { status } = FILTERS[filter];

  const stats = useQuery({ queryKey: [...documentKeys.registry, 'stats'], queryFn: () => api().registryStats() });
  const list = useQuery({
    queryKey: [...documentKeys.registry, status ?? 'all', deferred],
    queryFn: () => api().registry(status, deferred),
    placeholderData: keepPreviousData,
  });

  const tiles = stats.data && [
    { value: stats.data.awaitingRegistration, label: 'ждут регистрации', tone: styles.green, filter: 0 },
    { value: stats.data.inReview, label: 'на согласовании', tone: '', filter: 1 },
    {
      value: stats.data.overdue,
      label: 'с просроченным этапом',
      tone: stats.data.overdue ? styles.red : '',
      filter: 1,
    },
    { value: stats.data.registered, label: 'зарегистрировано', tone: '', filter: 2 },
  ];

  return (
    <>
      <PageHead title="Журнал регистрации" lead="Документы компании, кроме черновиков" />

      {tiles && (
        <div className={styles.tiles}>
          {tiles.map((t) => (
            <button
              key={t.label}
              type="button"
              className={`${styles.tile} ${t.tone}`}
              onClick={() => setFilter(t.filter)}
            >
              <strong>{t.value}</strong>
              {t.label}
            </button>
          ))}
        </div>
      )}

      <div className={styles.bar}>
        <div className={styles.filters} role="tablist">
          {FILTERS.map((f, i) => (
            <button key={f.label} type="button" role="tab" aria-selected={i === filter} onClick={() => setFilter(i)}>
              {f.label}
            </button>
          ))}
        </div>
        <input
          className={styles.search}
          type="search"
          placeholder="Название или номер"
          aria-label="Поиск в журнале"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {stamped && (
        <div className={styles.stamped} role="status">
          <RegStamp number={stamped.number} date={stamped.at} fresh key={stamped.number} />
          <p>
            Номер присвоен. Автор и согласующие получили уведомление.
            <button type="button" onClick={() => setStamped(null)}>
              Скрыть
            </button>
          </p>
        </div>
      )}

      {list.isPending ? (
        <Loading />
      ) : list.error ? (
        <Failure error={list.error} onRetry={() => list.refetch()} />
      ) : list.data.items.length === 0 ? (
        <Empty title="Нет документов">
          {status === 'APPROVED' ? 'Все согласованные документы уже зарегистрированы.' : null}
        </Empty>
      ) : (
        <div className={styles.journal}>
          <table>
            <thead>
              <tr>
                <th>Номер</th>
                <th>Документ</th>
                <th>Состояние</th>
                <th>Изменён</th>
                <th aria-label="Действие" />
              </tr>
            </thead>
            <tbody>
              {list.data.items.map((d) => (
                <Row
                  key={d.id}
                  doc={d}
                  onRegistered={(number) => setStamped({ number, at: new Date().toISOString() })}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
