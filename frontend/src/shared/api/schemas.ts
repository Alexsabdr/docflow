import { z } from 'zod';

/** Every response is parsed: if the backend changes shape, the UI fails loudly at the boundary, not deep inside. */

export const documentTypes = ['CONTRACT', 'ORDER', 'MEMO', 'INVOICE'] as const;
export const documentStatuses = ['DRAFT', 'IN_REVIEW', 'REJECTED', 'APPROVED', 'REGISTERED'] as const;

export const personSchema = z.object({
  id: z.number(),
  name: z.string(),
  fullName: z.string(),
  position: z.string(),
  department: z.string(),
});
export type Person = z.infer<typeof personSchema>;

export const meSchema = z.object({
  id: z.number(),
  login: z.string(),
  name: z.string(),
  fullName: z.string(),
  position: z.string(),
  role: z.enum(['EMPLOYEE', 'CLERK']),
});
export type Me = z.infer<typeof meSchema>;

export const loginSchema = z.object({ token: z.string(), expiresAt: z.string(), user: meSchema });
export type LoginResult = z.infer<typeof loginSchema>;

export const stageModeSchema = z.enum(['ALL', 'ANY']);
export type StageMode = z.infer<typeof stageModeSchema>;
export type DocumentType = (typeof documentTypes)[number];
export type DocumentStatus = (typeof documentStatuses)[number];

export const summarySchema = z.object({
  id: z.number(),
  type: z.enum(documentTypes),
  typeLabel: z.string(),
  title: z.string(),
  status: z.enum(documentStatuses),
  revision: z.number(),
  regNumber: z.string().nullable(),
  author: personSchema,
  updatedAt: z.string(),
  activeStage: z
    .object({
      position: z.number(),
      total: z.number(),
      dueAt: z.string(),
      overdue: z.boolean(),
      waitingFor: z.array(personSchema),
    })
    .nullable(),
});
export type Summary = z.infer<typeof summarySchema>;

export const approvalSchema = z.object({
  approver: personSchema,
  decision: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'SKIPPED']),
  comment: z.string().nullable(),
  decidedAt: z.string().nullable(),
});
export type Approval = z.infer<typeof approvalSchema>;

export const stageSchema = z.object({
  position: z.number(),
  mode: stageModeSchema,
  status: z.enum(['WAITING', 'ACTIVE', 'DONE', 'CANCELLED']),
  startedAt: z.string().nullable(),
  dueAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  overdue: z.boolean(),
  approvals: z.array(approvalSchema),
});
export type Stage = z.infer<typeof stageSchema>;

export const revisionSchema = z.object({
  number: z.number(),
  title: z.string(),
  body: z.string(),
  createdAt: z.string(),
});
export type Revision = z.infer<typeof revisionSchema>;

export const attachmentSchema = z.object({
  id: z.number(),
  fileName: z.string(),
  size: z.number(),
  redactionStatus: z.enum(['DONE', 'FAILED']),
  redactions: z.number(),
  uploadedBy: personSchema,
  uploadedAt: z.string(),
});
export type Attachment = z.infer<typeof attachmentSchema>;

export const detailsSchema = z.object({
  summary: summarySchema,
  body: z.string(),
  createdAt: z.string(),
  registeredAt: z.string().nullable(),
  version: z.number(),
  revisions: z.array(revisionSchema),
  rounds: z.array(z.object({ revision: z.number(), stages: z.array(stageSchema) })),
  attachments: z.array(attachmentSchema),
  can: z.object({
    edit: z.boolean(),
    submit: z.boolean(),
    recall: z.boolean(),
    decide: z.boolean(),
    register: z.boolean(),
  }),
});
export type Details = z.infer<typeof detailsSchema>;

export const historyEntrySchema = z.object({
  id: z.number(),
  action: z.string(),
  actor: personSchema.nullable(),
  details: z.string().nullable(),
  at: z.string(),
});
export type HistoryEntry = z.infer<typeof historyEntrySchema>;

export const pageSchema = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item), page: z.number(), totalPages: z.number(), total: z.number() });
export type Page<T> = { items: T[]; page: number; totalPages: number; total: number };

export const stageTemplateSchema = z.object({ mode: stageModeSchema, approvers: z.array(personSchema) });
export type StageTemplate = z.infer<typeof stageTemplateSchema>;

export const registryStatsSchema = z.object({
  inReview: z.number(),
  overdue: z.number(),
  awaitingRegistration: z.number(),
  registered: z.number(),
});
export type RegistryStats = z.infer<typeof registryStatsSchema>;

export const findingSchema = z.object({
  kind: z.string(),
  label: z.string(),
  start: z.number(),
  end: z.number(),
  masked: z.string(),
});
export type Finding = z.infer<typeof findingSchema>;

export const notificationSchema = z.object({
  id: z.number(),
  kind: z.string(),
  documentId: z.number(),
  title: z.string(),
  text: z.string(),
  read: z.boolean(),
  createdAt: z.string(),
});
export type Notification = z.infer<typeof notificationSchema>;

export const notificationInboxSchema = z.object({ items: z.array(notificationSchema), unread: z.number() });
export type NotificationInbox = z.infer<typeof notificationInboxSchema>;

export type Box = 'MINE' | 'INBOX' | 'INVOLVED';

export interface DocumentDraft {
  type: DocumentType;
  title: string;
  body: string;
}

export interface RouteStageInput {
  mode: StageMode;
  approverIds: number[];
}
