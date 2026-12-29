import type { ApiErrorShape, AuthTokens } from '../types/api';

function resolveApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '');
  if (!configured) return '/api/v1';

  // On hosted preview domains (e.g. *.run.app), a localhost API env cannot be reached from the browser
  if (typeof window !== 'undefined') {
    const pageHost = window.location.hostname;
    const isPageLocal = pageHost === 'localhost' || pageHost === '127.0.0.1';
    try {
      const parsed = new URL(configured, window.location.origin);
      const isApiLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
      if (!isPageLocal && isApiLocal) {
        return '/api/v1';
      }
    } catch {
      return '/api/v1';
    }
  }

  // Ensure FastAPI /api/v1 prefix is included if user provided bare host (e.g. http://localhost:8000)
  if (/^https?:\/\/[^/]+$/i.test(configured)) {
    return `${configured}/api/v1`;
  }
  return configured;
}

const DEFAULT_BASE_URL = resolveApiBaseUrl();

export class ApiError extends Error implements ApiErrorShape {
  status: number;
  detail: string;
  code?: string;

  constructor(status: number, detail: string, code?: string) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.code = code;
  }
}

interface TokenStore {
  accessToken: string | null;
  refreshToken: string | null;
}

// Keep tokens strictly in JS memory rather than localStorage/sessionStorage
const tokenStore: TokenStore = {
  accessToken: null,
  refreshToken: null,
};

let onUnauthorizedCallback: (() => void) | null = null;
let onForbiddenCallback: ((detail: string) => void) | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function setAuthTokens(accessToken: string | null, refreshToken?: string | null): void {
  tokenStore.accessToken = accessToken;
  if (refreshToken !== undefined) {
    tokenStore.refreshToken = refreshToken;
  }
}

export function getAccessToken(): string | null {
  return tokenStore.accessToken;
}

export function getRefreshToken(): string | null {
  return tokenStore.refreshToken;
}

export function clearAuthTokens(): void {
  tokenStore.accessToken = null;
  tokenStore.refreshToken = null;
}

export function registerAuthHandlers(handlers: {
  onUnauthorized?: () => void;
  onForbidden?: (detail: string) => void;
}): void {
  onUnauthorizedCallback = handlers.onUnauthorized || null;
  onForbiddenCallback = handlers.onForbidden || null;
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  idempotencyKey?: string;
  skipAuth?: boolean;
  skipRefresh?: boolean;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const full = `${DEFAULT_BASE_URL}${normalizedPath}`;
  if (!query) return full;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== '') {
      params.set(k, String(v));
    }
  }
  const qs = params.toString();
  return qs ? `${full}?${qs}` : full;
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  let detail = `Request failed (${res.status})`;
  let code: string | undefined;
  try {
    const data = (await res.json()) as { detail?: string; code?: string; message?: string };
    if (typeof data.detail === 'string') detail = data.detail;
    else if (typeof data.message === 'string') detail = data.message;
    if (typeof data.code === 'string') code = data.code;
  } catch {
    // Non-JSON response body
  }
  return new ApiError(res.status, detail, code);
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch(buildUrl('/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(
          tokenStore.refreshToken ? { refresh_token: tokenStore.refreshToken } : {}
        ),
      });
      if (!res.ok) {
        clearAuthTokens();
        return null;
      }
      const tokens = (await res.json()) as AuthTokens;
      setAuthTokens(tokens.access_token, tokens.refresh_token ?? tokenStore.refreshToken);
      return tokens.access_token;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, query, idempotencyKey, skipAuth, skipRefresh, headers, ...rest } = options;

  const finalHeaders = new Headers(headers);
  if (body !== undefined && !finalHeaders.has('Content-Type')) {
    finalHeaders.set('Content-Type', 'application/json');
  }
  if (!skipAuth && tokenStore.accessToken) {
    finalHeaders.set('Authorization', `Bearer ${tokenStore.accessToken}`);
  }
  if (idempotencyKey) {
    finalHeaders.set('Idempotency-Key', idempotencyKey);
  }

  const doFetch = async () => {
    try {
      return await fetch(buildUrl(path, query), {
        ...rest,
        credentials: 'include',
        headers: finalHeaders,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new ApiError(
        0,
        `Unable to reach the backend server (${DEFAULT_BASE_URL}). Please ensure the API is running and try again.`,
        'NETWORK_ERROR'
      );
    }
  };

  let res = await doFetch();

  // Attempt single refresh rotation on authoritative 401
  if (res.status === 401 && !skipAuth && !skipRefresh) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      finalHeaders.set('Authorization', `Bearer ${refreshed}`);
      res = await doFetch();
    } else {
      clearAuthTokens();
      onUnauthorizedCallback?.();
      throw await parseErrorResponse(res);
    }
  }

  if (!res.ok) {
    const err = await parseErrorResponse(res);
    if (err.status === 401 && !skipAuth) {
      clearAuthTokens();
      onUnauthorizedCallback?.();
    } else if (err.status === 403 && err.code === 'ROLE_FORBIDDEN') {
      onForbiddenCallback?.(err.detail);
    }
    throw err;
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export const apiClient = {
  get: <T>(path: string, query?: RequestOptions['query'], options?: Omit<RequestOptions, 'query' | 'method'>) =>
    apiRequest<T>(path, { ...options, method: 'GET', query }),
  post: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body' | 'method'>) =>
    apiRequest<T>(path, { ...options, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body' | 'method'>) =>
    apiRequest<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(path: string, options?: Omit<RequestOptions, 'method'>) =>
    apiRequest<T>(path, { ...options, method: 'DELETE' }),
};
