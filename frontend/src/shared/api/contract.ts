import type {
  Box,
  Details,
  DocumentDraft,
  DocumentStatus,
  DocumentType,
  Finding,
  HistoryEntry,
  LoginResult,
  Me,
  NotificationInbox,
  Page,
  Person,
  RegistryStats,
  RouteStageInput,
  StageTemplate,
  Summary,
} from './schemas';

/** Everything the UI needs from the office. Implemented over HTTP and, for the demo, in the browser. */
export interface DocflowApi {
  login(login: string, password: string): Promise<LoginResult>;
  me(): Promise<Me>;
  employees(): Promise<Person[]>;
  routeTemplate(type: DocumentType): Promise<StageTemplate[]>;

  documents(box: Box, query?: string, page?: number): Promise<Page<Summary>>;
  inboxCount(): Promise<number>;
  document(id: number): Promise<Details>;
  create(draft: DocumentDraft): Promise<Details>;
  /** `version` is the one the user edited; a newer one on the server means someone else changed the document. */
  edit(id: number, version: number, draft: DocumentDraft): Promise<Details>;
  submit(id: number, stages: RouteStageInput[]): Promise<Details>;
  approve(id: number, comment: string): Promise<Details>;
  reject(id: number, reason: string): Promise<Details>;
  recall(id: number): Promise<Details>;
  history(id: number): Promise<HistoryEntry[]>;
  personalData(id: number, revision?: number): Promise<Finding[]>;

  upload(id: number, file: File): Promise<Details>;
  download(attachmentId: number, variant: 'ORIGINAL' | 'REDACTED'): Promise<Blob>;
  retryRedaction(attachmentId: number): Promise<void>;

  registry(status?: DocumentStatus, query?: string, page?: number): Promise<Page<Summary>>;
  register(id: number): Promise<Details>;
  registryStats(): Promise<RegistryStats>;

  notifications(): Promise<NotificationInbox>;
  markRead(id: number): Promise<void>;
  markAllRead(): Promise<void>;
}

export interface TokenStore {
  get(): string | null;
  set(token: string | null): void;
}
