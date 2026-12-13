import type { EventType } from './workflow';

/** The notifier's texts, for notifications the demo creates itself. */
export function notificationText(
  type: EventType,
  e: { title: string; typeLabel: string; actor: string | null; comment: string | null; regNumber: string | null },
): string {
  const title = `«${e.title}»`;
  switch (type) {
    case 'SUBMITTED':
      return `${e.actor} просит согласовать ${e.typeLabel.toLowerCase()} ${title}`;
    case 'STAGE_STARTED':
      return `Ваша очередь согласовать ${title}: предыдущий этап пройден`;
    case 'VISA_GIVEN':
      return `${e.actor} согласовал(а) ${title}${e.comment ? `: «${e.comment}»` : ''}`;
    case 'APPROVED':
      return `${title} согласован всеми участниками и передан в канцелярию`;
    case 'REJECTED':
      return `${e.actor} вернул(а) ${title} на доработку: «${e.comment}»`;
    case 'RECALLED':
      return `Автор отозвал ${title}, ваше решение больше не нужно`;
    case 'REGISTERED':
      return `${title} зарегистрирован под номером ${e.regNumber}`;
    case 'OVERDUE':
      return `Срок согласования ${title} истёк`;
  }
}
