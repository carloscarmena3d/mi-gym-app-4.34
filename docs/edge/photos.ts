// Edge Function "photos" (Supabase). Fotos de progreso de MiGymApp.
// Se despliega con verify_jwt = false: la autenticación es la clave de sincronización
// (cabecera x-sync-key), igual que en las copias de seguridad. Solo su hash SHA-256
// se usa como carpeta dentro del bucket privado "progress-photos".
const URL_ = Deno.env.get('SUPABASE_URL')!;
const SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const BUCKET = 'progress-photos';
const MAX_BYTES = 3_000_000;          // por foto
const MAX_PER_KEY = 800_000_000;      // por clave
const MAX_TOTAL = 900_000_000;        // total del proyecto (plan gratis = 1 GB)
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'x-sync-key, content-type, apikey, authorization, x-client-info',
  'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS',
};
const json = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const sh = { apikey: SRK, Authorization: 'Bearer ' + SRK };

async function sha256(s: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function total(prefix?: string) {
  const r = await fetch(URL_ + '/rest/v1/rpc/photos_total_bytes', {
    method: 'POST', headers: { ...sh, 'Content-Type': 'application/json' },
    body: JSON.stringify(prefix ? { prefix } : {}),
  });
  return Number(await r.json()) || 0;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  try {
    const u = new URL(req.url);
    const op = u.searchParams.get('op') || '';
    const key = req.headers.get('x-sync-key') || '';
    if (!/^[A-Za-z0-9_-]{32,128}$/.test(key)) return json({ error: 'clave' }, 401);
    const folder = await sha256(key);
    const id = u.searchParams.get('id') || '';
    if (op !== 'list' && !/^[a-z0-9_-]{8,64}$/.test(id)) return json({ error: 'id' }, 400);
    const path = `${BUCKET}/${folder}/${id}.jpg`;

    if (op === 'put' && req.method === 'POST') {
      const bytes = new Uint8Array(await req.arrayBuffer());
      if (bytes.length < 1000 || bytes.length > MAX_BYTES) return json({ error: 'tamano' }, 413);
      if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return json({ error: 'jpeg' }, 415);
      if ((await total(folder)) + bytes.length > MAX_PER_KEY || (await total()) + bytes.length > MAX_TOTAL)
        return json({ error: 'cuota' }, 507);
      const r = await fetch(`${URL_}/storage/v1/object/${path}`, {
        method: 'POST', headers: { ...sh, 'Content-Type': 'image/jpeg', 'x-upsert': 'true' }, body: bytes,
      });
      if (!r.ok) return json({ error: 'storage', detail: await r.text() }, 502);
      return json({ ok: true, size: bytes.length });
    }
    if (op === 'get') {
      const r = await fetch(`${URL_}/storage/v1/object/${path}`, { headers: sh });
      if (!r.ok) return json({ error: 'no existe' }, 404);
      return new Response(await r.arrayBuffer(), { headers: { ...CORS, 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600' } });
    }
    if (op === 'del') {
      await fetch(`${URL_}/storage/v1/object/${path}`, { method: 'DELETE', headers: sh });
      return json({ ok: true });
    }
    if (op === 'list') {
      const r = await fetch(`${URL_}/storage/v1/object/list/${BUCKET}`, {
        method: 'POST', headers: { ...sh, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefix: folder, limit: 1000 }),
      });
      const items = await r.json();
      return json({ ids: (Array.isArray(items) ? items : []).map((o: { name: string }) => o.name.replace(/\.jpg$/, '')), used: await total(folder) });
    }
    return json({ error: 'op' }, 400);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
