const date = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'Europe/Moscow' });
const dateTime = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Moscow',
});
const numeric = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow' });

export const formatDate = (iso: string) => date.format(new Date(iso));
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso)).replace(',', '');
/** 01.12.2026, as on a visa or a registration stamp. */
export const formatNumericDate = (iso: string) => numeric.format(new Date(iso));

function hoursWord(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'час';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'часа';
  return 'часов';
}

/** "осталось 5 часов", "просрочено на 2 часа": the deadline as approvers think about it. */
export function deadline(dueAt: string, now: number): { text: string; overdue: boolean; urgent: boolean } {
  const diffHours = (Date.parse(dueAt) - now) / 3_600_000;
  const overdue = diffHours < 0;
  const hours = Math.max(1, Math.round(Math.abs(diffHours)));
  if (overdue) return { text: `просрочено на ${hours} ${hoursWord(hours)}`, overdue, urgent: true };
  if (hours >= 48) return { text: `до ${formatDate(dueAt)}`, overdue, urgent: false };
  return { text: `осталось ${hours} ${hoursWord(hours)}`, overdue, urgent: hours <= 4 };
}
