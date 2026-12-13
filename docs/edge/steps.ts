// Edge Function "steps" (Supabase). Pasos diarios de MiGymApp.
// verify_jwt = false: la autenticación es la clave de sincronización en la cabecera x-sync-key
// (solo se guarda su hash SHA-256). La app puente "Life Dashboard Companion" hace POST con
// {"daily_totals":[{"date":"AAAA-MM-DD","steps":1234}, ...]}. La app lee con GET ?op=list&days=N.
const URL_ = Deno.env.get('SUPABASE_URL')!;
const SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'x-sync-key, content-type, apikey, authorization, x-client-info, x-signature',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};
const json = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const sh = { apikey: SRK, Authorization: 'Bearer ' + SRK, 'Content-Type': 'application/json' };

async function sha256(s: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const rpc = (fn: string, body: unknown) =>
  fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: sh, body: JSON.stringify(body) });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  try {
    const key = req.headers.get('x-sync-key') || '';
    if (!/^[A-Za-z0-9_-]{32,128}$/.test(key)) return json({ error: 'clave' }, 401);
    const folder = await sha256(key);

    if (req.method === 'GET') {
      const days = Math.min(1500, Math.max(1, Number(new URL(req.url).searchParams.get('days')) || 365));
      const r = await rpc('steps_list', { p_key: folder, p_days: days });
      if (!r.ok) return json({ error: 'db' }, 502);
      return json({ days: await r.json() });
    }
    if (req.method === 'POST') {
      const text = await req.text();
      if (text.length > 1_000_000) return json({ error: 'tamano' }, 413);
      let body: { daily_totals?: { date?: string; steps?: number }[] };
      try { body = JSON.parse(text); } catch { return json({ error: 'json' }, 400); }
      const now = Date.now();
      const rows = (Array.isArray(body.daily_totals) ? body.daily_totals : [])
        .filter((d) => d && /^\d{4}-\d{2}-\d{2}$/.test(String(d.date)) && Number.isFinite(Number(d.steps)))
        .map((d) => ({ date: String(d.date), steps: Math.round(Number(d.steps)) }))
        .filter((d) => d.steps >= 0 && d.steps <= 200000 && Math.abs(Date.parse(d.date) - now) < 1500 * 86400000)
        .slice(0, 400);
      // Un envío sin pasos (p. ej. otro tipo de dato) se acepta sin guardar nada.
      if (!rows.length) return json({ ok: true, saved: 0 });
      const r = await rpc('steps_upsert', { p_key: folder, p_rows: rows });
      if (!r.ok) return json({ error: 'db' }, 502);
      const n = await r.json();
      if (n < 0) return json({ error: 'cuota' }, 507);
      return json({ ok: true, saved: n });
    }
    return json({ error: 'metodo' }, 405);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
