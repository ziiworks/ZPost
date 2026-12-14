// Halaman pratinjau link ZPost (dijalankan di Vercel). Hanya membaca data PUBLIK lewat kunci publik Supabase.
const SB_URL = 'https://jwuuaxblxxsrizlfeymu.supabase.co';
const SB_KEY = 'sb_publishable_Zlv9mW0_xOgSVjdTGMdNyQ_bE2LgGxe';
const DOWNLOAD = 'https://github.com/ziiworks/ZPost/releases/latest';
const WEB = DOWNLOAD;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HANDLE = /^[a-z0-9_]{1,20}$/;

async function sb(path) {
  const r = await fetch(SB_URL + '/rest/v1/' + path, { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY } });
  if (!r.ok) return [];
  return r.json();
}

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = (h) => String(h || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const okUrl = (u) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : '');

function page({ title, desc, image, url, open, web, label }) {
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:site_name" content="ZPost">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
${image ? `<meta property="og:image" content="${esc(image)}">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:image" content="${esc(image)}">` : '<meta name="twitter:card" content="summary">'}
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<style>
html,body{margin:0;height:100%;background:#000;color:#fff;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif}
.w{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;text-align:center}
img{max-width:min(420px,100%);max-height:55vh;object-fit:contain;margin-bottom:20px}
h1{font-size:20px;margin:0 0 6px}p{margin:0 0 22px;color:#aaa;font-size:14px;max-width:420px}
a.b{display:block;width:260px;padding:14px;border-radius:30px;text-decoration:none;font-weight:700;margin:6px 0}
.p{background:#fff;color:#000}.s{background:#222;color:#fff}
small{margin-top:26px;color:#666;letter-spacing:2px;font-weight:800}
</style></head><body><div class="w">
${image ? `<img src="${esc(image)}" alt="">` : ''}
<h1>${esc(title)}</h1><p>${esc(desc)}</p>
<a class="b p" href="${esc(open)}">Open in ZPost</a>
<a class="b s" href="${esc(web)}">${esc(label || 'Open on the web')}</a>
<small>ZPOST</small>
</div></body></html>`;
}

function send(res, html, status = 200) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
  res.end(html);
}

module.exports = { DOWNLOAD, sb, esc, strip, clip, okUrl, page, send, UUID, HANDLE, WEB };
