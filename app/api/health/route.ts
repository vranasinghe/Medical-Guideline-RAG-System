/**
 * GET /api/health — liveness and configuration check for uptime monitors.
 *
 * Reports whether each required setting is present (never the values) and,
 * when Supabase is configured, whether the vector store is reachable and how
 * many chunks it holds. Returns 503 if anything required is missing or down.
 */

import { getSupabaseAdmin } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const REQUIRED = [
  'GROQ_API_KEY',
  'GOOGLE_API_KEY',
  'NEXT_PUBLIC_SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
] as const;

function isSet(name: string): boolean {
  const value = process.env[name];
  return Boolean(value && value.trim() !== '' && !value.includes('your_'));
}

export async function GET() {
  const config = Object.fromEntries(REQUIRED.map((name) => [name, isSet(name)]));
  const configured = Object.values(config).every(Boolean);

  let database: { ok: boolean; chunks?: number; error?: string } = {
    ok: false,
    error: 'not configured',
  };

  if (isSet('NEXT_PUBLIC_SUPABASE_URL') && isSet('SUPABASE_SERVICE_ROLE_KEY')) {
    try {
      const { count, error } = await getSupabaseAdmin()
        .from('documents')
        .select('id', { count: 'exact', head: true });
      database = error ? { ok: false, error: 'query failed' } : { ok: true, chunks: count ?? 0 };
      if (error) console.error('[api/health]', error.message);
    } catch (err) {
      console.error('[api/health]', err);
      database = { ok: false, error: 'unreachable' };
    }
  }

  const ok = configured && database.ok;
  return Response.json(
    { status: ok ? 'ok' : 'degraded', config, database, time: new Date().toISOString() },
    { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
