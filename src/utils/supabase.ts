import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function resolveSupabaseConfig(): { url: string; key: string } | null {
  const rawUrl = String(import.meta.env.VITE_SUPABASE_URL ?? '')
    .trim()
    .replace(/\/rest\/v1\/?$/, '')
    .replace(/\/+$/, '');
  const key = String(
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      import.meta.env.VITE_SUPABASE_ANON_KEY ||
      ''
  ).trim();

  if (!rawUrl || !key) return null;

  try {
    const parsed = new URL(rawUrl);
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (parsed.protocol !== 'https:' && !isLocalHttp) return null;
    return { url: parsed.origin, key };
  } catch {
    return null;
  }
}

const config = resolveSupabaseConfig();

export const supabase: SupabaseClient | null = config
  ? createClient(config.url, config.key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })
  : null;

export function isSupabaseClientReady(): boolean {
  return supabase !== null;
}
