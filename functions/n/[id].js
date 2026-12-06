// /n/<id> — página de prévia da notícia. Robôs (WhatsApp etc.) leem as tags og:*; pessoas são levadas para a matéria no site.
// Funções compartilhadas pelas prévias de link (WhatsApp, Instagram, X, Facebook)
const PROJECT = 'notatico-fut';
const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/`;

const slugOf = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

async function fsDoc(path) {
  const r = await fetch(FS + path);
  if (!r.ok) return null;
  const j = await r.json(), o = {};
  for (const [k, v] of Object.entries(j.fields || {})) o[k] = v.stringValue ?? v.booleanValue ?? v.integerValue ?? v.doubleValue ?? v.timestampValue ?? null;
  return o;
}

// notícias que já vêm dentro do site (index.html)
async function embedded(env, origin) {
  const r = await env.ASSETS.fetch(new Request(origin + '/'));
  const html = await r.text(), out = { base: [], store: {} };
  const a = html.indexOf('const NEWS_BASE = '), b = html.indexOf(', POD_BASE = ', a);
  if (a >= 0 && b > a) { try { out.base = JSON.parse(html.slice(a + 18, b)); } catch (e) {} }
  const m = /<script type="application\/json" id="ntData">([\s\S]*?)<\/script>/.exec(html);
  if (m) { try { out.store = (JSON.parse(m[1]) || {}).noticias || {}; } catch (e) {} }
  return out;
}

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plain = s => String(s || '').replace(/\[\s*foto\s*\d+\s*\]/gi, ' ').replace(/\s+/g, ' ').trim();
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s);

export async function onRequestGet({ params, request, env }) {
  const url = new URL(request.url), origin = url.origin;
  const id = decodeURIComponent(String(params.id || '')).slice(0, 200);
  let n = null, key = id, img = origin + '/og.jpg';
  try {
    if (id.startsWith('e-')) {
      const E = await embedded(env, origin), s = id.slice(2);
      const x = E.base.find(v => slugOf(v.titulo) === s);
      if (x) { n = x; key = 't:' + x.titulo; if (/^\/[\w\/.-]+\.(jpe?g|png|webp)$/.test(x.capa || '')) img = origin + x.capa; }
    } else if (id.startsWith('c-')) {
      const E = await embedded(env, origin), x = E.store[id.slice(2)];
      if (x) n = x;
    } else if (/^[A-Za-z0-9_-]{4,64}$/.test(id)) {
      n = await fsDoc('noticias/' + id);
      if (n && n.temImg) img = origin + '/capa/' + id + '.jpg';
    }
  } catch (e) { n = null; }
  const dest = origin + '/' + (n ? '#n.' + encodeURIComponent(key) : '#news');
  const title = n ? n.titulo : 'Nó Tático · Notícias';
  const desc = cut(plain(n ? (n.lead || n.texto) : 'Aqui o futebol é mais fácil.'), 190);
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">
<title>${esc(title)} | Nó Tático</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="article"><meta property="og:site_name" content="Nó Tático">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}"><meta property="og:url" content="${esc(url.href)}"><meta property="og:locale" content="pt_BR">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(img)}">
<meta http-equiv="refresh" content="0;url=${esc(dest)}"><link rel="canonical" href="${esc(url.href)}">
</head><body style="background:#111211;color:#f4f6f4;font-family:system-ui,sans-serif;padding:24px">
<p>Abrindo a notícia… <a style="color:#3dff80" href="${esc(dest)}">clique aqui</a> se não abrir sozinha.</p>
<script>location.replace(${JSON.stringify(dest)})</script></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}
