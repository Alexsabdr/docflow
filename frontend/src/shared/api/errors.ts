/** An RFC 9457 problem from the API, or a network failure (status 0). */
export class ApiError extends Error {
  readonly status: number;
  /** The last segment of the problem "type", e.g. "invalid-route". */
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }

  /** The request may not have reached the server. */
  get isNetwork(): boolean {
    return this.status === 0;
  }
}

export function problemCode(type: unknown): string {
  return typeof type === 'string' ? (type.split('/').pop() ?? 'unknown') : 'unknown';
}
