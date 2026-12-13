import { z } from 'zod';
import { apiBase } from '@/shared/config/env';
import type { DocflowApi, TokenStore } from './contract';
import { ApiError, problemCode } from './errors';
import {
  detailsSchema,
  findingSchema,
  historyEntrySchema,
  loginSchema,
  meSchema,
  notificationInboxSchema,
  pageSchema,
  personSchema,
  registryStatsSchema,
  stageTemplateSchema,
  summarySchema,
} from './schemas';

type Options = RequestInit & { query?: Record<string, string | number | null | undefined> };

const summaryPage = pageSchema(summarySchema);

export function createHttpApi(tokens: TokenStore, onUnauthorized: () => void): DocflowApi {
  async function call(path: string, options: Options = {}): Promise<Response> {
    const { query, ...init } = options;
    const params = new URLSearchParams();
    Object.entries(query ?? {}).forEach(([k, v]) => v != null && v !== '' && params.append(k, String(v)));
    const token = tokens.get();
    const isForm = init.body instanceof FormData;
    let response: Response;
    try {
      response = await fetch(`${apiBase}${path}${params.size ? `?${params}` : ''}`, {
        ...init,
        headers: {
          Accept: 'application/json',
          // The browser sets the multipart boundary itself.
          ...(isForm ? {} : { 'Content-Type': 'application/json' }),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...init.headers,
        },
      });
    } catch {
      throw new ApiError(0, 'network', 'Нет связи с сервером');
    }
    if (response.status === 401 && token) onUnauthorized();
    if (!response.ok) {
      const problem = (await response.json().catch(() => ({}))) as { type?: string; detail?: string; title?: string };
      throw new ApiError(response.status, problemCode(problem.type), problem.detail ?? problem.title ?? 'Ошибка');
    }
    return response;
  }

  async function json<T>(schema: z.ZodType<T>, path: string, options?: Options): Promise<T> {
    return schema.parse(await (await call(path, options)).json());
  }

  const send = (body: unknown, method = 'POST'): RequestInit => ({ method, body: JSON.stringify(body) });
  const action = (id: number, name: string, body: unknown = {}) =>
    json(detailsSchema, `/documents/${id}/${name}`, send(body));

  return {
    login: (login, password) => json(loginSchema, '/auth/login', send({ login, password })),
    me: () => json(meSchema, '/me'),
    employees: () => json(z.array(personSchema), '/employees'),
    routeTemplate: (type) => json(z.array(stageTemplateSchema), `/route-templates/${type}`),

    documents: (box, q, page = 0) => json(summaryPage, '/documents', { query: { box, q, page } }),
    inboxCount: async () => (await json(z.object({ count: z.number() }), '/documents/inbox-count')).count,
    document: (id) => json(detailsSchema, `/documents/${id}`),
    create: (draft) => json(detailsSchema, '/documents', send(draft)),
    edit: (id, version, draft) => json(detailsSchema, `/documents/${id}`, send({ ...draft, version }, 'PUT')),
    submit: (id, stages) => action(id, 'submit', { stages }),
    approve: (id, comment) => action(id, 'approve', { comment }),
    reject: (id, comment) => action(id, 'reject', { comment }),
    recall: (id) => action(id, 'recall'),
    history: (id) => json(z.array(historyEntrySchema), `/documents/${id}/history`),
    personalData: async (id, revision) =>
      (
        await json(z.object({ findings: z.array(findingSchema) }), `/documents/${id}/personal-data`, {
          query: { revision },
        })
      ).findings,

    upload(id, file) {
      const form = new FormData();
      form.append('file', file);
      return json(detailsSchema, `/documents/${id}/attachments`, { method: 'POST', body: form });
    },
    download: async (attachmentId, variant) =>
      (await call(`/attachments/${attachmentId}/${variant}`, { headers: { Accept: 'application/pdf' } })).blob(),
    retryRedaction: async (attachmentId) => {
      await call(`/attachments/${attachmentId}/redact`, { method: 'POST' });
    },

    registry: (status, q, page = 0) => json(summaryPage, '/registry/documents', { query: { status, q, page } }),
    register: (id) => json(detailsSchema, `/registry/documents/${id}/register`, { method: 'POST' }),
    registryStats: () => json(registryStatsSchema, '/registry/stats'),

    notifications: () => json(notificationInboxSchema, '/notifications'),
    markRead: async (id) => {
      await call(`/notifications/${id}/read`, { method: 'POST' });
    },
    markAllRead: async () => {
      await call('/notifications/read-all', { method: 'POST' });
    },
  };
}
