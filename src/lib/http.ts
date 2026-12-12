import { API_BASE_URL } from './config';
import { getSession } from './session';

/** Error contract of the backend: { status, error, message, path, requestId, fieldErrors }. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: Record<string, string>;
  readonly requestId?: string;

  constructor(status: number, code: string, message: string, fieldErrors: Record<string, string> = {}, requestId?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
    this.requestId = requestId;
  }
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof ApiError) return error.message || fallback;
  if (error instanceof TypeError) return 'Cannot reach the server. Check your connection and try again.';
  return fallback;
}

type TokenProvider = () => string | null;
type UnauthorizedHandler = () => void;
/** Gets a fresh access token from the refresh cookie; true when it worked. */
type Refresher = () => Promise<boolean>;

let getToken: TokenProvider = () => getSession()?.token ?? null;
let onUnauthorized: UnauthorizedHandler = () => {};
let refresher: Refresher | null = null;

/** Wired by the AuthProvider so this module stays free of React. */
export function configureHttp(options: { getToken: TokenProvider; onUnauthorized: UnauthorizedHandler; refresh?: Refresher }) {
  getToken = options.getToken;
  onUnauthorized = options.onUnauthorized;
  refresher = options.refresh ?? null;
}

export type Query = Record<string, string | number | boolean | undefined | null>;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
  /** Extra request headers (e.g. Idempotency-Key). */
  headers?: Record<string, string>;
  /** Login/register answer 401 for wrong credentials: not an expired session. */
  skipAuthRedirect?: boolean;
  /** Internal: set on the single retry after a token refresh. */
  retried?: boolean;
}

export function buildUrl(path: string, query?: Query): string {
  const url = new URL(API_BASE_URL.replace(/\/$/, '') + path);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }
  return url.toString();
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...options.headers };
  // The refresh/logout endpoints use the cookie; this header (which other websites cannot send) proves the call is ours.
  if (path.startsWith('/auth/')) headers['X-Requested-With'] = 'ssd-web';
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  const response = await fetch(buildUrl(path, options.query), {
    method: options.method ?? 'GET',
    headers,
    body,
    signal: options.signal,
    credentials: 'include',
  });

  const data = await parseBody(response);
  if (response.ok) return data as T;

  if (response.status === 401 && token && !options.skipAuthRedirect) {
    // The 15-minute access token may simply have run out: try once to renew it.
    if (refresher && !options.retried && (await refresher())) return request<T>(path, { ...options, retried: true });
    onUnauthorized();
  }

  const err = (data && typeof data === 'object' ? data : {}) as {
    error?: string;
    message?: string;
    fieldErrors?: Record<string, string>;
    requestId?: string;
  };
  throw new ApiError(
    response.status,
    err.error ?? `HTTP_${response.status}`,
    err.message ?? (typeof data === 'string' && data ? data : defaultMessage(response.status)),
    err.fieldErrors ?? {},
    err.requestId ?? response.headers.get('X-Request-Id') ?? undefined,
  );
}

function defaultMessage(status: number): string {
  if (status === 401) return 'Please sign in to continue.';
  if (status === 403) return 'You do not have permission to do that.';
  if (status === 404) return 'Not found.';
  if (status >= 500) return 'The server had a problem. Please try again shortly.';
  return 'Request failed.';
}

/** Downloads a binary response (e.g. the bulk-upload template) with auth. */
export async function download(path: string, filename: string): Promise<void> {
  const token = getToken();
  const response = await fetch(buildUrl(path), { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!response.ok) throw new ApiError(response.status, `HTTP_${response.status}`, defaultMessage(response.status));
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
