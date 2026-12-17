// Edge Function "waterpush" (Supabase). Recordatorios para beber agua con avisos push (Web Push).
// verify_jwt = false. La app se identifica con la cabecera x-sync-key (solo se guarda su hash SHA-256).
// Las claves VAPID se generan aquí la primera vez y se guardan en la tabla privada push_conf
// (nunca salen de Supabase; la app solo recibe la pública). El reloj (pg_cron) llama a ?op=tick
// cada 5 minutos con la cabecera x-cron = push_conf.cron_token.
//   GET  ?op=key                      -> { key }  clave pública para suscribirse
//   POST ?op=sub   {sub, every, from, to, tz, ml, goal, day}  guarda o actualiza el recordatorio
//   POST ?op=off                      -> borra el recordatorio
//   POST ?op=drink {ml, goal, day}    -> apunta lo bebido hoy (reinicia la cuenta del aviso)
//   POST ?op=test                     -> manda un aviso de prueba ahora
//   POST ?op=tick  (solo el reloj)    -> manda los avisos que toquen
import * as webpush from 'jsr:@negrel/webpush@0.5.0';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'x-sync-key, x-cron, content-type, apikey, authorization, x-client-info',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};
const json = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const sh = { apikey: SRK, Authorization: 'Bearer ' + SRK, 'Content-Type': 'application/json' };
const rest = (path: string, init: RequestInit = {}) =>
  fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { ...sh, ...(init.headers || {}) } });

async function sha256(s: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

let appServer: webpush.ApplicationServer | null = null, pubKey = '', cronToken = '';
async function setup() {
  if (appServer) return;
  const r = await rest('push_conf?id=eq.1&select=vapid,vapid_pub,cron_token');
  const row = (await r.json())[0] || {};
  let vapid = row.vapid;
  cronToken = row.cron_token || '';
  if (!vapid) {
    const keys = await webpush.generateVapidKeys({ extractable: true });
    vapid = await webpush.exportVapidKeys(keys);
    const pub = await webpush.exportApplicationServerKey(keys);
    await rest('push_conf?id=eq.1', { method: 'PATCH', body: JSON.stringify({ vapid, vapid_pub: pub }) });
  }
  const keys = await webpush.importVapidKeys(vapid, { extractable: false });
  pubKey = row.vapid_pub || await webpush.exportApplicationServerKey(keys);
  appServer = await webpush.ApplicationServer.new({ contactInformation: 'https://carloscarmena3d.github.io/migym-beta/', vapidKeys: keys });
}

const L = (ml: number) => String(Math.round(ml / 10) / 100).replace('.', ',');
function localParts(tz: string, d = new Date()) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}
// deno-lint-ignore no-explicit-any
async function send(row: any, test = false) {
  const lp = localParts(row.tz || 'Europe/Madrid');
  const ml = row.day === lp.day ? row.ml || 0 : 0;
  const body = ml > 0 ? `Llevas ${L(ml)} de ${L(row.goal)} L hoy. Te faltan ${L(Math.max(0, row.goal - ml))} L.` : `Aún no has apuntado agua hoy. Tu meta es ${L(row.goal)} L.`;
  const sub = appServer!.subscribe(row.sub);
  try {
    await sub.pushTextMessage(JSON.stringify({ title: test ? 'Aviso de prueba: bebe agua' : 'Hora de beber agua', body, tag: 'agua', url: './?agua=1' }), { ttl: 3600, urgency: webpush.Urgency.Normal });
    return 'ok';
  } catch (e) {
    // deno-lint-ignore no-explicit-any
    const ex = e as any;
    if (ex && typeof ex.isGone === 'function' && ex.isGone()) return 'gone';
    return 'error: ' + String(e);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  try {
    await setup();
    const op = new URL(req.url).searchParams.get('op') || '';

    if (op === 'tick') {
      if (!cronToken || req.headers.get('x-cron') !== cronToken) return json({ error: 'cron' }, 401);
      const rows = await (await rest('water_push?select=*')).json();
      const now = Date.now(); let sent = 0;
      for (const row of rows) {
        const lp = localParts(row.tz || 'Europe/Madrid');
        if (lp.hour < row.from_h || lp.hour >= row.to_h) continue;
        if (row.day === lp.day && row.ml >= row.goal) continue;
        const ref = Math.max(Date.parse(row.last_sent || 0) || 0, Date.parse(row.last_drink || 0) || 0, Date.parse(row.updated || 0) || 0);
        if (now - ref < (row.every_min - 2) * 60000) continue;
        const r = await send(row);
        if (r === 'gone') { await rest('water_push?key=eq.' + row.key, { method: 'DELETE' }); continue; }
        await rest('water_push?key=eq.' + row.key, { method: 'PATCH', body: JSON.stringify({ last_sent: new Date().toISOString() }) });
        if (r === 'ok') sent++; else console.log('push', r);
      }
      return json({ ok: true, sent });
    }

    const key = req.headers.get('x-sync-key') || '';
    if (!/^[A-Za-z0-9_-]{32,128}$/.test(key)) return json({ error: 'clave' }, 401);
    const id = await sha256(key);

    if (op === 'key') return json({ key: pubKey });
    if (req.method !== 'POST') return json({ error: 'metodo' }, 405);
    const text = await req.text();
    if (text.length > 20000) return json({ error: 'tamano' }, 413);
    // deno-lint-ignore no-explicit-any
    let b: any = {};
    try { b = text ? JSON.parse(text) : {}; } catch { return json({ error: 'json' }, 400); }
    const int = (v: unknown, lo: number, hi: number, d: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
    const day = /^\d{4}-\d{2}-\d{2}$/.test(String(b.day)) ? String(b.day) : null;

    if (op === 'sub') {
      const s = b.sub;
      if (!s || typeof s.endpoint !== 'string' || !/^https:\/\//.test(s.endpoint) || !s.keys || !s.keys.p256dh || !s.keys.auth) return json({ error: 'sub' }, 400);
      let tz = String(b.tz || 'Europe/Madrid'); try { new Intl.DateTimeFormat('en', { timeZone: tz }); } catch { tz = 'Europe/Madrid'; }
      const from = int(b.from, 0, 23, 9), to = int(b.to, from + 1, 24, 22);
      const row = { key: id, sub: { endpoint: s.endpoint, keys: { p256dh: String(s.keys.p256dh), auth: String(s.keys.auth) } }, every_min: int(b.every, 15, 1440, 60), from_h: from, to_h: to, tz, ml: int(b.ml, 0, 50000, 0), goal: int(b.goal, 100, 10000, 2500), day, updated: new Date().toISOString() };
      const r = await rest('water_push', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify(row) });
      if (!r.ok) return json({ error: 'db', d: await r.text() }, 502);
      return json({ ok: true });
    }
    if (op === 'off') {
      await rest('water_push?key=eq.' + id, { method: 'DELETE' });
      return json({ ok: true });
    }
    if (op === 'drink') {
      const r = await rest('water_push?key=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ ml: int(b.ml, 0, 50000, 0), goal: int(b.goal, 100, 10000, 2500), day, last_drink: new Date().toISOString() }) });
      return json({ ok: true, on: r.ok && (await r.json()).length > 0 });
    }
    if (op === 'test') {
      const rows = await (await rest('water_push?select=*&key=eq.' + id)).json();
      if (!rows.length) return json({ error: 'sin_aviso' }, 404);
      return json({ result: await send(rows[0], true) });
    }
    return json({ error: 'op' }, 400);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
