// Edge Function "nutrilabel" (Supabase). Lee con IA (Gemini) la tabla nutricional de una foto.
// verify_jwt = false: la autenticación es la clave de sincronización (cabecera x-sync-key).
// La clave de Google va en el secreto GEMINI_API_KEY de Supabase (nunca en el código).
const KEY = Deno.env.get('GEMINI_API_KEY') || '';
// Modelos en orden: si uno está saturado o no existe, se prueba el siguiente.
const MODELS = (Deno.env.get('GEMINI_MODELS') || 'gemini-3.5-flash-lite,gemini-flash-lite-latest,gemini-3.5-flash').split(',');
const MAX_BYTES = 2_500_000;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'x-sync-key, content-type, apikey, authorization, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

const GROUPS = ['fruta', 'verdura', 'hortaliza', 'carne_roja', 'carne_blanca', 'pescado', 'huevo', 'lacteo', 'cereal', 'legumbre', 'fruto_seco', 'grasa', 'suplemento', 'dulce', 'bebida', 'salsa', 'otro'];
const PROMPT = 'Esta imagen es la etiqueta o tabla de información nutricional de un alimento envasado. ' +
  'Las tablas suelen tener varias columnas: una por 100 g (o 100 ml, a veces escrita "ø/100 g", "por 100 g", "100 g"), y otras por ración, ' +
  'por porción, por X g, preparado con leche, %IR/%VRN, etc. Usa SOLO la columna de 100 g / 100 ml del producto tal cual (no la preparada). ' +
  'Si NO existe columna de 100 g, toma la de ración y conviértela a 100 g con el peso de la ración que indique la etiqueta. ' +
  'kcal = energía en kilocalorías (si solo hay kJ, divide entre 4,184). protein = proteínas, carbs = hidratos de carbono totales ' +
  '(no los azúcares ni la fibra), fat = grasas totales (no las saturadas), en gramos. La coma es separador decimal (4,7 = 4.7). ' +
  'saturated = grasas saturadas, sugars = azúcares, fiber = fibra alimentaria, salt = sal (g por 100 g; null si no aparecen). ' +
  'name = nombre o tipo del producto (sin la marca) solo si aparece claramente en la imagen (nunca "Información nutricional"); si no, cadena vacía. ' +
  'brand = marca si se ve (p. ej. Hacendado, Milbona); si no, cadena vacía. ' +
  'group = grupo de alimento más adecuado según el nombre y los valores: ' + GROUPS.join(', ') + '. ' +
  'Si un valor no se ve, usa null. No inventes datos.';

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
        responseSchema: { type: 'OBJECT', properties: { name: { type: 'STRING' }, brand: { type: 'STRING' }, group: { type: 'STRING', enum: GROUPS }, kcal: num, protein: num, carbs: num, fat: num, saturated: num, sugars: num, fiber: num, salt: num }, required: ['name', 'brand', 'group', 'kcal', 'protein', 'carbs', 'fat', 'saturated', 'sugars', 'fiber', 'salt'] },
      },
    };
    let o: Record<string, unknown> | null = null, last = 0;
    for (const m of MODELS) {
      const gc = { ...body.generationConfig, ...(m.includes('lite') ? { thinkingConfig: { thinkingLevel: 'minimal' } } : { thinkingConfig: { thinkingLevel: 'low' } }) };
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m.trim()}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
        body: JSON.stringify({ ...body, generationConfig: gc }),
      });
      if (!r.ok) { last = r.status; console.log('gemini', m, r.status, (await r.text()).slice(0, 300)); continue; }
      const j = await r.json();
      const parts = j?.candidates?.[0]?.content?.parts || [];
      const txt = parts.filter((p: { thought?: boolean; text?: string }) => !p.thought && p.text).map((p: { text: string }) => p.text).join('');
      try { o = JSON.parse(txt); break; } catch (_) { console.log('gemini', m, 'json', txt.slice(0, 200)); }
    }
    if (!o) return json({ error: 'ia', status: last }, 502);
    const n = (v: unknown) => (typeof v === 'number' && isFinite(v) && v >= 0 && v < 1000 ? Math.round(v * 10) / 10 : null);
    const a = o as Record<string, unknown>;
    return json({ ok: true, name: String(a.name || '').slice(0, 80), brand: String(a.brand || '').slice(0, 60), group: GROUPS.includes(String(a.group)) ? a.group : 'otro',
      kcal: n(a.kcal), p: n(a.protein), c: n(a.carbs), f: n(a.fat), sat: n(a.saturated), sug: n(a.sugars), fib: n(a.fiber), salt: n(a.salt) });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
