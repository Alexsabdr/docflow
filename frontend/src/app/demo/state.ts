import type { DocumentStatus, DocumentType, StageMode } from '@/shared/api';

export interface DEmployee {
  id: number;
  login: string;
  fullName: string;
  position: string;
  department: string;
  role: 'EMPLOYEE' | 'CLERK';
}

export interface DApproval {
  approverId: number;
  decision: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SKIPPED';
  comment: string | null;
  decidedAt: number | null;
}

export interface DStage {
  revision: number;
  position: number;
  mode: StageMode;
  status: 'WAITING' | 'ACTIVE' | 'DONE' | 'CANCELLED';
  startedAt: number | null;
  dueAt: number | null;
  completedAt: number | null;
  overdueNotified: boolean;
  approvals: DApproval[];
}

export interface DDocument {
  id: number;
  type: DocumentType;
  title: string;
  body: string;
  authorId: number;
  status: DocumentStatus;
  revision: number;
  regNumber: string | null;
  registeredAt: number | null;
  createdAt: number;
  updatedAt: number;
  version: number;
  revisions: { number: number; title: string; body: string; createdAt: number }[];
  stages: DStage[];
}

export interface DAudit {
  id: number;
  documentId: number;
  actorId: number | null;
  action: string;
  details: string | null;
  at: number;
}

export interface DNotification {
  id: number;
  recipientId: number;
  kind: string;
  documentId: number;
  title: string;
  text: string;
  read: boolean;
  createdAt: number;
}

export interface OfficeState {
  employees: DEmployee[];
  documents: DDocument[];
  audit: DAudit[];
  notifications: DNotification[];
  templates: Partial<Record<DocumentType, { mode: StageMode; approverIds: number[] }[]>>;
  /** "CONTRACT-2026" -> last number taken */
  counters: Record<string, number>;
  seq: { document: number; audit: number; notification: number };
}

export const HOUR = 3_600_000;
export const STAGE_SLA = 24 * HOUR;

/** "Петрова Анна Викторовна" -> "Петрова А. В." */
export function shortName(fullName: string): string {
  const [last, ...rest] = fullName.trim().split(/\s+/);
  return [last, rest.map((p) => `${p.charAt(0)}.`).join('\u00a0')].filter(Boolean).join(' ');
}
