// Edge Function "nutrilabel" (Supabase). Lee con IA (Gemini) la tabla nutricional de una foto.
// verify_jwt = false: la autenticación es la clave de sincronización (cabecera x-sync-key).
// La clave de Google va en el secreto GEMINI_API_KEY de Supabase (nunca en el código).
const KEY = Deno.env.get('GEMINI_API_KEY') || '';
const MODEL = Deno.env.get('GEMINI_MODEL') || 'gemini-flash-latest';
const MAX_BYTES = 2_500_000;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'x-sync-key, content-type, apikey, authorization, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

const PROMPT = 'Esta imagen es la etiqueta o tabla de información nutricional de un alimento. ' +
  'Extrae los valores POR 100 g (o por 100 ml). Si la tabla solo tiene valores por ración, conviértelos a 100 g usando el peso de la ración indicado. ' +
  'kcal = energía en kilocalorías (si solo aparece kJ, divide entre 4,184). protein = proteínas, carbs = hidratos de carbono (totales), fat = grasas (totales), en gramos. ' +
  'name = nombre del producto si se ve en la imagen, si no cadena vacía. Si un valor no se ve, usa null. No inventes datos.';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  try {
    if (req.method !== 'POST') return json({ error: 'metodo' }, 405);
    if (!KEY) return json({ error: 'sin_clave_ia' }, 503);
    const key = req.headers.get('x-sync-key') || '';
    if (!/^[A-Za-z0-9_-]{32,128}$/.test(key)) return json({ error: 'clave' }, 401);
    const bytes = new Uint8Array(await req.arrayBuffer());
    if (bytes.length < 1000 || bytes.length > MAX_BYTES) return json({ error: 'tamano' }, 413);
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return json({ error: 'jpeg' }, 415);
    let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const num = { type: 'NUMBER', nullable: true };
    const body = {
      contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: 'image/jpeg', data: btoa(bin) } }] }],
      generationConfig: {
        temperature: 0, responseMimeType: 'application/json',
        responseSchema: { type: 'OBJECT', properties: { name: { type: 'STRING' }, kcal: num, protein: num, carbs: num, fat: num }, required: ['name', 'kcal', 'protein', 'carbs', 'fat'] },
      },
    };
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY }, body: JSON.stringify(body),
    });
    if (!r.ok) return json({ error: 'ia', status: r.status }, 502);
    const j = await r.json();
    const txt = j?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    let o; try { o = JSON.parse(txt); } catch (_) { return json({ error: 'lectura' }, 422); }
    const n = (v: unknown) => (typeof v === 'number' && isFinite(v) && v >= 0 && v < 1000 ? Math.round(v * 10) / 10 : null);
    return json({ ok: true, name: String(o.name || '').slice(0, 80), kcal: n(o.kcal), p: n(o.protein), c: n(o.carbs), f: n(o.fat) });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
