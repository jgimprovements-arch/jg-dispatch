// jg-link-preview/src/index.js
// Cloudflare Worker — returns a product/link preview (thumbnail image + title)
// for a URL. The browser can't do this itself (cross-origin fetch + the retail
// pages block it), so the platform calls this worker when a PM pastes a product
// link into a material selection.
//
// GET  /?url=<encoded url>
// POST { "url": "<url>" }
// → { ok, url, image, title, site }
//
// "image" is the page's og:image (its main product photo) when present, with
// twitter:image and the first large <img> as fallbacks, else null.
//
// No secrets, no deps.

const ALLOWED_ORIGINS = [
  'https://jgimprovements-arch.github.io',
  'http://localhost:5500',
  'http://127.0.0.1:5500',
];

function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : '';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  };
}

function json(request, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(request) },
  });
}

// Pull a meta tag's content by property/name, case-insensitive, either attr order.
function metaContent(html, key) {
  const patterns = [
    new RegExp('<meta[^>]+(?:property|name)=["\']' + key + '["\'][^>]+content=["\']([^"\']+)["\']', 'i'),
    new RegExp('<meta[^>]+content=["\']([^"\']+)["\'][^>]+(?:property|name)=["\']' + key + '["\']', 'i'),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m && m[1]) return m[1].trim();
  }
  return null;
}

function decodeEntities(s) {
  if (!s) return s;
  return s
    .replace(/&amp;/g, '&').replace(/&#38;/g, '&')
    .replace(/&quot;/g, '"').replace(/&#34;/g, '"')
    .replace(/&#39;/g, "'").replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}

// Resolve a possibly-relative image URL against the page URL.
function absolutize(imgUrl, pageUrl) {
  if (!imgUrl) return null;
  try { return new URL(imgUrl, pageUrl).href; } catch (_) { return imgUrl; }
}

async function preview(targetUrl) {
  // Validate + normalize.
  let u;
  try { u = new URL(targetUrl); } catch (_) { return { ok: false, error: 'invalid url' }; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return { ok: false, error: 'unsupported scheme' };

  let resp;
  try {
    resp = await fetch(u.href, {
      headers: {
        // Look like a normal browser so retail sites return full HTML with og tags.
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'follow',
      cf: { cacheTtl: 3600, cacheEverything: true },
    });
  } catch (e) {
    return { ok: false, error: 'fetch failed: ' + (e.message || String(e)), url: u.href };
  }
  if (!resp.ok) return { ok: false, error: 'http ' + resp.status, url: u.href };

  const ctype = resp.headers.get('content-type') || '';
  // If the link itself is an image, use it directly as the thumbnail.
  if (ctype.startsWith('image/')) {
    return { ok: true, url: u.href, image: u.href, title: u.hostname, site: u.hostname };
  }
  if (!ctype.includes('html')) {
    return { ok: true, url: u.href, image: null, title: u.hostname, site: u.hostname };
  }

  // Read only the head-ish portion — og tags live near the top; cap the read.
  const buf = await resp.arrayBuffer();
  const slice = buf.byteLength > 300000 ? buf.slice(0, 300000) : buf;
  const html = new TextDecoder('utf-8').decode(slice);

  let image = metaContent(html, 'og:image')
    || metaContent(html, 'og:image:url')
    || metaContent(html, 'twitter:image')
    || metaContent(html, 'twitter:image:src');

  // Fallback: a large-looking <img> with a product-ish src.
  if (!image) {
    const imgs = [...html.matchAll(/<img[^>]+src=["\']([^"\']+)["\']/gi)].map((m) => m[1]);
    image = imgs.find((src) => /\.(jpg|jpeg|png|webp)(\?|$)/i.test(src) && !/sprite|icon|logo|pixel|1x1|blank/i.test(src)) || null;
  }

  let title = metaContent(html, 'og:title') || metaContent(html, 'twitter:title');
  if (!title) {
    const t = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (t && t[1]) title = t[1].trim();
  }

  return {
    ok: true,
    url: u.href,
    image: absolutize(decodeEntities(image), u.href),
    title: decodeEntities(title) || u.hostname,
    site: u.hostname.replace(/^www\./, ''),
  };
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }
    const reqUrl = new URL(request.url);
    if (reqUrl.pathname === '/health') {
      return json(request, { ok: true, service: 'jg-link-preview', version: 'v1' });
    }

    let target = null;
    if (request.method === 'GET') {
      target = reqUrl.searchParams.get('url');
    } else if (request.method === 'POST') {
      try { const b = await request.json(); target = b && b.url; } catch (_) { /* ignore */ }
    } else {
      return json(request, { ok: false, error: 'GET or POST only' }, 405);
    }
    if (!target) return json(request, { ok: false, error: 'url required' }, 400);

    try {
      const result = await preview(target);
      return json(request, result, result.ok ? 200 : 200); // always 200 so the UI can show a graceful fallback
    } catch (err) {
      return json(request, { ok: false, error: err.message || String(err) }, 200);
    }
  },
};