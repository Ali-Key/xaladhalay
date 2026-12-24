/**
 * High-performance Supabase / PostgREST data access layer.
 * - Eliminates waterfalls with Promise.all() parallel batch queries
 * - Projects only required columns (never SELECT *) to shrink payload size
 * - Deduplicates concurrent identical requests in flight
 * - Caches responses in memory with configurable TTL and manual invalidation
 * - Supports server-side pagination via HTTP Range + Prefer: count=exact
 */

const DEFAULT_TTL_MS = 60_000; // 1 minute fresh window
const REQUEST_TIMEOUT_MS = 10_000; // Prevent hung deduplicated requests

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    globalThis.clearTimeout(timer);
  }
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const responseCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

const COLUMN_NAME_RE = /^[a-z_][a-z0-9_]*$/;

export type PostgrestOperator = 'eq' | 'neq' | 'ilike' | 'gte' | 'lte' | 'is';

export interface PostgrestFilter {
  column: string;
  op: PostgrestOperator;
  value: string;
}

const ALLOWED_OPERATORS = new Set<PostgrestOperator>([
  'eq',
  'neq',
  'ilike',
  'gte',
  'lte',
  'is',
]);

function getValidatedSupabaseUrl(): string {
  const raw = String(import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const parsed = new URL(raw);
  const isLocalHttp =
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
  if (parsed.protocol !== 'https:' && !isLocalHttp) {
    throw new Error('Supabase URL must use HTTPS.');
  }
  return parsed.origin;
}

function encodeFilters(filters?: PostgrestFilter[]): string {
  if (!filters || filters.length === 0) return '';
  const parts: string[] = [];
  for (const f of filters) {
    if (!COLUMN_NAME_RE.test(f.column) || !ALLOWED_OPERATORS.has(f.op)) {
      throw new Error('Invalid query filter.');
    }
    parts.push(`${encodeURIComponent(f.column)}=${f.op}.${encodeURIComponent(f.value)}`);
  }
  return parts.length > 0 ? `&${parts.join('&')}` : '';
}

function getSupabasePublicKey(): string {
  return String(
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      import.meta.env.VITE_SUPABASE_ANON_KEY ||
      ''
  ).trim();
}

export function isSupabaseConfigured(): boolean {
  const raw = String(import.meta.env.VITE_SUPABASE_URL ?? '').trim();
  const anonKey = getSupabasePublicKey();
  if (!raw || !anonKey) return false;
  try {
    getValidatedSupabaseUrl();
    return true;
  } catch {
    return false;
  }
}

export function invalidateCache(prefix?: string): void {
  if (!prefix) {
    responseCache.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.startsWith(prefix)) {
      responseCache.delete(key);
    }
  }
}

async function cachedFetch<T>(
  cacheKey: string,
  path: string,
  options: { ttlMs?: number; headers?: Record<string, string> } = {}
): Promise<T> {
  const ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
  const cached = responseCache.get(cacheKey) as CacheEntry<T> | undefined;
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const pending = inFlightRequests.get(cacheKey) as Promise<T> | undefined;
  if (pending) {
    return pending;
  }

  const baseUrl = getValidatedSupabaseUrl();
  const anonKey = getSupabasePublicKey();

  const authHeaders: Record<string, string> = {
    apikey: anonKey,
    Accept: 'application/json',
  };
  // Legacy anon JWT keys expect Authorization: Bearer; new sb_publishable_ keys use apikey only.
  if (anonKey.startsWith('eyJ')) {
    authHeaders.Authorization = `Bearer ${anonKey}`;
  }

  const promise = (async () => {
    const res = await fetchWithTimeout(`${baseUrl}/rest/v1/${path}`, {
      headers: {
        ...authHeaders,
        ...options.headers,
      },
    });
    if (!res.ok) {
      throw new Error(`Data request failed (${res.status})`);
    }
    const data = (await res.json()) as T;
    responseCache.set(cacheKey, { data, expiresAt: Date.now() + ttlMs });
    return data;
  })().finally(() => {
    inFlightRequests.delete(cacheKey);
  });

  inFlightRequests.set(cacheKey, promise);
  return promise;
}

// Column projections: omit large body/description/file blobs on listing views
const LIST_COLUMNS = {
  research:
    'id,title,slug,project_status,publish_status,region,phase_label,summary,start_year,image_url,image_alt,featured,category_id',
  publications:
    'id,title,slug,author,abstract,publication_date,pdf_file_name,pages,featured,category_id',
  programs:
    'id,title,slug,summary,image_url,image_alt,program_status,featured',
  news:
    'id,title,slug,summary,author,category,publication_date,featured_image,featured_image_alt',
  events:
    'id,title,slug,description,venue,event_date,event_time,event_status',
  settings:
    'institution_name,short_name,tagline,logo_url,location,email,phone,website,footer_description,social_links',
} as const;

export interface HomepageBatchResult {
  research: unknown[];
  publications: unknown[];
  programs: unknown[];
  news: unknown[];
  events: unknown[];
  settings: unknown[];
}

/**
 * Loads all above-the-fold and homepage section summaries in a single
 * parallel batch (eliminating sequential request waterfalls).
 */
export async function fetchHomepageBatch(): Promise<HomepageBatchResult> {
  const [research, publications, programs, news, events, settings] = await Promise.all([
    cachedFetch<unknown[]>(
      'home:research',
      `research_projects?select=${LIST_COLUMNS.research}&publish_status=eq.published&order=featured.desc,created_at.desc&limit=3`
    ),
    cachedFetch<unknown[]>(
      'home:publications',
      `publications?select=${LIST_COLUMNS.publications}&status=eq.published&order=publication_date.desc&limit=3`
    ),
    cachedFetch<unknown[]>(
      'home:programs',
      `programs?select=${LIST_COLUMNS.programs}&publish_status=eq.published&order=featured.desc,updated_at.desc&limit=2`
    ),
    cachedFetch<unknown[]>(
      'home:news',
      `news_articles?select=${LIST_COLUMNS.news}&status=eq.published&order=publication_date.desc&limit=2`
    ),
    cachedFetch<unknown[]>(
      'home:events',
      `events?select=${LIST_COLUMNS.events}&publish_status=eq.published&event_status=eq.upcoming&order=event_date.asc&limit=2`
    ),
    cachedFetch<unknown[]>(
      'home:settings',
      `site_settings?select=${LIST_COLUMNS.settings}&id=eq.1`,
      { ttlMs: 300_000 }
    ),
  ]);

  return { research, publications, programs, news, events, settings };
}

export async function fetchPaginatedTable<T>(
  table: 'research_projects' | 'publications' | 'news_articles',
  page: number,
  pageSize = 9,
  filters?: PostgrestFilter[]
): Promise<{ items: T[]; total: number }> {
  const safePage = Math.max(1, Math.floor(Number.isFinite(page) ? page : 1));
  const safePageSize = Math.min(100, Math.max(1, Math.floor(Number.isFinite(pageSize) ? pageSize : 9)));
  const from = (safePage - 1) * safePageSize;
  const to = from + safePageSize - 1;
  const cols =
    table === 'research_projects'
      ? LIST_COLUMNS.research
      : table === 'publications'
      ? LIST_COLUMNS.publications
      : LIST_COLUMNS.news;
  const filterQuery = encodeFilters(filters);
  const path = `${table}?select=${cols}${filterQuery}`;
  const cacheKey = `page:${path}:${from}-${to}`;

  const cached = responseCache.get(cacheKey) as CacheEntry<{ items: T[]; total: number }> | undefined;
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const baseUrl = getValidatedSupabaseUrl();
  const anonKey = getSupabasePublicKey();

  const reqHeaders: Record<string, string> = {
    apikey: anonKey,
    Accept: 'application/json',
    Range: `${from}-${to}`,
    Prefer: 'count=exact',
  };
  if (anonKey.startsWith('eyJ')) {
    reqHeaders.Authorization = `Bearer ${anonKey}`;
  }

  const res = await fetchWithTimeout(`${baseUrl}/rest/v1/${path}`, {
    headers: reqHeaders,
  });

  if (!res.ok) {
    throw new Error(`Paginated query failed (${res.status}) for ${table}`);
  }

  const items = (await res.json()) as T[];
  const contentRange = res.headers.get('content-range');
  const totalStr = contentRange?.split('/')[1];
  const total = totalStr && totalStr !== '*' ? Number(totalStr) : items.length;
  const result = { items, total };
  responseCache.set(cacheKey, { data: result, expiresAt: Date.now() + DEFAULT_TTL_MS });
  return result;
}
