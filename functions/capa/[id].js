// /capa/<id>.jpg — a foto de capa da notícia, para a prévia do link
const PROJECT = 'notatico-fut';
const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/`;
async function fsDoc(path) {
  const r = await fetch(FS + path);
  if (!r.ok) return null;
  const j = await r.json(), o = {};
  for (const [k, v] of Object.entries(j.fields || {})) o[k] = v.stringValue ?? v.booleanValue ?? v.integerValue ?? v.doubleValue ?? v.timestampValue ?? null;
  return o;
}


export async function onRequestGet({ params, request }) {
  const id = String(params.id || '').replace(/\.(jpe?g|png|webp)$/i, '');
  const fallback = () => Response.redirect(new URL('/og.jpg', request.url).href, 302);
  if (!/^[A-Za-z0-9_-]{4,64}$/.test(id)) return fallback();
  let m = null; try { m = await fsDoc('noticias/' + id + '-m'); } catch (e) {}
  const src = m && m.capa;
  const d = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(src || '');
  if (!d) return fallback();
  const bin = Uint8Array.from(atob(d[2]), c => c.charCodeAt(0));
  return new Response(bin, { headers: { 'content-type': d[1], 'cache-control': 'public, max-age=86400' } });
}
