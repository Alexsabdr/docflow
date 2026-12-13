import type { DocflowApi } from './contract';

let instance: DocflowApi | null = null;

/** Set once at start-up: the HTTP implementation or the in-browser demo office. */
export function initApi(api: DocflowApi): void {
  instance = api;
}

export function api(): DocflowApi {
  if (!instance) throw new Error('API is not initialised');
  return instance;
}

export type { DocflowApi, TokenStore } from './contract';
export { ApiError } from './errors';
export * from './schemas';
