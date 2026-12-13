import { useQuery } from '@tanstack/react-query';
import { documentKeys } from '@/entities/document';
import { api } from '@/shared/api';
import { Empty, Failure, Loading, PageHead } from '@/shared/ui';
import { DocumentList } from '@/widgets/document-list';

function plural(n: number) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'документ ждёт';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'документа ждут';
  return 'документов ждут';
}

/** What waits for my visa, the nearest deadline first. */
export default function InboxPage() {
  const inbox = useQuery({ queryKey: documentKeys.list('INBOX', ''), queryFn: () => api().documents('INBOX') });
  const overdue = inbox.data?.items.filter((d) => d.activeStage?.overdue).length ?? 0;

  return (
    <>
      <PageHead
        title="На подпись"
        lead={
          inbox.data &&
          (inbox.data.total
            ? `${inbox.data.total} ${plural(inbox.data.total)} вашего решения${overdue ? `, просрочено: ${overdue}` : ''}`
            : undefined)
        }
      />
      {inbox.isPending ? (
        <Loading />
      ) : inbox.error ? (
        <Failure error={inbox.error} onRetry={() => inbox.refetch()} />
      ) : inbox.data.items.length === 0 ? (
        <Empty title="Стол чист">Новые документы на согласование появятся здесь, а колокольчик подскажет.</Empty>
      ) : (
        <DocumentList items={inbox.data.items} mode="inbox" />
      )}
    </>
  );
}
