import { API_BASE_URL } from './config';
import { loadSession } from './session';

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

// Until AuthProvider takes over, read the saved session directly: child components'
// effects run before the provider's, so the first requests after a page reload
// (e.g. the profile) would otherwise go out without the token.
let getToken: TokenProvider = () => loadSession()?.token ?? null;
let onUnauthorized: UnauthorizedHandler = () => {};

/** Wired by the AuthProvider so this module stays free of React. */
export function configureHttp(options: { getToken: TokenProvider; onUnauthorized: UnauthorizedHandler }) {
  getToken = options.getToken;
  onUnauthorized = options.onUnauthorized;
}

export type Query = Record<string, string | number | boolean | undefined | null>;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
  /** Login/register answer 401 for wrong credentials: not an expired session. */
  skipAuthRedirect?: boolean;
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
  const headers: Record<string, string> = { Accept: 'application/json' };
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
  });

  const data = await parseBody(response);
  if (response.ok) return data as T;

  if (response.status === 401 && token && !options.skipAuthRedirect) onUnauthorized();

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
