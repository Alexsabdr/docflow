import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDeferredValue } from 'react';
import { useSearchParams } from 'react-router';
import { documentKeys } from '@/entities/document';
import { api, type Box } from '@/shared/api';
import { Empty, Failure, Loading, PageHead } from '@/shared/ui';
import { DocumentList } from '@/widgets/document-list';
import styles from './DocumentsPage.module.css';

const BOXES: Record<string, { box: Box; title: string; empty: string }> = {
  mine: { box: 'MINE', title: 'Мои документы', empty: 'Создайте первый документ кнопкой слева.' },
  involved: { box: 'INVOLVED', title: 'С моей визой', empty: 'Здесь будут документы, которые вы согласовывали.' },
};

export default function DocumentsPage() {
  const [params, setParams] = useSearchParams();
  const { box, title, empty } = BOXES[params.get('box') ?? 'mine'] ?? BOXES.mine;
  const query = params.get('q') ?? '';
  const page = Number(params.get('page') ?? 0);
  const deferred = useDeferredValue(query);

  const docs = useQuery({
    queryKey: [...documentKeys.list(box, deferred), page],
    queryFn: () => api().documents(box, deferred, page),
    placeholderData: keepPreviousData,
  });

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHead title={title}>
        <input
          className={styles.search}
          type="search"
          placeholder="Название или номер"
          aria-label="Поиск по названию или номеру"
          value={query}
          onChange={(e) => set({ q: e.target.value, page: null })}
        />
      </PageHead>
      {docs.isPending ? (
        <Loading />
      ) : docs.error ? (
        <Failure error={docs.error} onRetry={() => docs.refetch()} />
      ) : docs.data.items.length === 0 ? (
        <Empty title={query ? 'Ничего не нашлось' : 'Пока пусто'}>{query ? 'Попробуйте другой запрос.' : empty}</Empty>
      ) : (
        <>
          <DocumentList items={docs.data.items} />
          {docs.data.totalPages > 1 && (
            <nav className={styles.pages} aria-label="Страницы">
              {Array.from({ length: docs.data.totalPages }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-current={i === page ? 'page' : undefined}
                  onClick={() => set({ page: i ? String(i) : null })}
                >
                  {i + 1}
                </button>
              ))}
            </nav>
          )}
        </>
      )}
    </>
  );
}
