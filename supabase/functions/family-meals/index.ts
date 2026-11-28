// ---------------------------------------------------------------------------
// family-meals — the small, secured doorway behind the family's December meal plan page (public/family-meals.html).
//
// No sign-in: the long random token in the page's link is the key, so only people who were sent the link can read or change
// that plan. It can ONLY read and write the family_meals table (menus and typed shopping lines) and nothing else in the
// household's data. Deployed with --no-verify-jwt because the callers are the family's browsers, not signed-in users.
//
//   GET  ?k=<token>                         -> { data }
//   POST { k, coll, id, value }             -> sets data[coll][id] = value  (coll: plan | settings)
// ---------------------------------------------------------------------------
import postgres from 'npm:postgres@3';

const DB_URL = Deno.env.get('SUPABASE_DB_URL') ?? '';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const TOKEN = /^[A-Za-z0-9_-]{24,80}$/;
const COLLS = new Set(['plan', 'settings']);
const ID = /^[A-Za-z0-9_.:-]{1,40}$/;
const MAX_VALUE = 6000; // bytes for one day's entry
const MAX_TOTAL = 300_000; // bytes for the whole plan

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (!DB_URL) return json({ error: 'not configured' }, 500);

  const sql = postgres(DB_URL, { prepare: false });
  try {
    if (req.method === 'GET') {
      const k = new URL(req.url).searchParams.get('k') ?? '';
      if (!TOKEN.test(k)) return json({ error: 'bad link' }, 400);
      const rows = await sql<{ data: { settings?: { main?: { closed?: boolean } } }; updated_at: string }[]>`select data, updated_at from family_meals where token = ${k}`;
      if (rows.length === 0) return json({ error: 'bad link' }, 404);
      if (rows[0].data?.settings?.main?.closed === true) return json({ error: 'closed' }, 410); // a finished plan: its link stops working
      return json({ data: rows[0].data, at: rows[0].updated_at });
    }

    if (req.method === 'POST') {
      let b: { k?: string; coll?: string; id?: string; value?: unknown };
      try { b = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
      if (!b.k || !TOKEN.test(b.k)) return json({ error: 'bad link' }, 400);
      if (!b.coll || !COLLS.has(b.coll) || !b.id || !ID.test(b.id)) return json({ error: 'bad request' }, 400);
      if (typeof b.value !== 'object' || b.value === null || Array.isArray(b.value)) return json({ error: 'bad value' }, 400);
      if (JSON.stringify(b.value).length > MAX_VALUE) return json({ error: 'too big' }, 413);
      const rows = await sql`
        update family_meals
           set data = jsonb_set(jsonb_set(data, array[${b.coll}::text], coalesce(data -> ${b.coll}::text, '{}'::jsonb), true), array[${b.coll}::text, ${b.id}::text], ${sql.json(b.value as never)}, true),
               updated_at = now()
         where token = ${b.k} and length(data::text) < ${MAX_TOTAL} and coalesce(data -> 'settings' -> 'main' ->> 'closed', 'false') <> 'true'
        returning 1 as ok`;
      if (rows.length === 0) return json({ error: 'bad link' }, 404);
      return json({ ok: true });
    }

    return json({ error: 'GET or POST only' }, 405);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'could not save' }, 500);
  } finally {
    await sql.end({ timeout: 2 });
  }
});
