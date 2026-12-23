// Opaque session token held strictly in memory (never written to localStorage/sessionStorage)
// as a resilient companion to the server-set HttpOnly session cookie inside embedded iframes.
let memoryBearerToken: string | null = null;

export function setMemoryToken(token: string | null): void {
  memoryBearerToken = token;
}

export function getMemoryToken(): string | null {
  return memoryBearerToken;
}

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
  } = {}
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (memoryBearerToken) {
    headers['Authorization'] = `Bearer ${memoryBearerToken}`;
  }

  try {
    const res = await fetch(path, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const contentType = res.headers.get('content-type') ?? '';
    const payload = contentType.includes('application/json') ? await res.json() : null;

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error:
          (payload && typeof payload.error === 'string' && payload.error) ||
          `Request failed (${res.status}).`,
      };
    }

    return {
      ok: true,
      status: res.status,
      data: payload as T,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Unable to reach the server. Please check your connection and try again.',
    };
  }
}
