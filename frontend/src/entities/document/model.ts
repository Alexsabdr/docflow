import type { Box, DocumentStatus, DocumentType } from '@/shared/api';

export const TYPE_LABEL: Record<DocumentType, string> = {
  CONTRACT: 'Договор',
  ORDER: 'Приказ',
  MEMO: 'Служебная записка',
  INVOICE: 'Счёт на оплату',
};

export const STATUS_LABEL: Record<DocumentStatus, string> = {
  DRAFT: 'Черновик',
  IN_REVIEW: 'На согласовании',
  REJECTED: 'На доработке',
  APPROVED: 'Согласован',
  REGISTERED: 'Зарегистрирован',
};

export type Tone = 'plain' | 'blue' | 'red' | 'green' | 'stamp';

export const STATUS_TONE: Record<DocumentStatus, Tone> = {
  DRAFT: 'plain',
  IN_REVIEW: 'blue',
  REJECTED: 'red',
  APPROVED: 'green',
  REGISTERED: 'stamp',
};

/** Query keys in one place, so mutations invalidate exactly what they change. */
export const documentKeys = {
  all: ['documents'] as const,
  list: (box: Box, query: string) => ['documents', 'list', box, query] as const,
  one: (id: number) => ['documents', 'one', id] as const,
  history: (id: number) => ['documents', 'history', id] as const,
  personalData: (id: number, revision?: number) => ['documents', 'pii', id, revision ?? 'draft'] as const,
  inboxCount: ['documents', 'inbox-count'] as const,
  registry: ['registry'] as const,
};
