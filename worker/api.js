// The journal's small API: likes, readers' pins and comments.
// Data lives in the D1 database "where-journal" (binding DB).
//
// Privacy, by design:
// - Visitors are anonymous. The browser makes up a random id the first time and
//   keeps it, so one person can't like a thing twice. No name, email or IP is stored.
// - A reader's pin is the city Cloudflare already knows from the connection,
//   rounded to one decimal place (about 10 km). Never an exact location.
// - Comments ask for an optional nickname only.
//
// The comment inbox (/api/admin/*) answers only behind Cloudflare Access, which
// checks it is Seabilwe. Until Access is set up (ACCESS_TEAM_DOMAIN and ACCESS_AUD),
// the inbox says so and does nothing.

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex',
};

const KEY_RE = /^[a-z0-9][a-z0-9:/_-]{0,79}$/;
const VISITOR_RE = /^[a-zA-Z0-9-]{16,64}$/;
const ENTRY_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;
const LINK_RE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|ru|cn|xyz|top|info|biz)\b)/i;

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
const fail = (message, status = 400) => json({ error: message }, status);

async function body(request) {
  const type = request.headers.get('Content-Type') || '';
  if (!type.includes('application/json')) return null;
  const text = await request.text();
  if (text.length > 8000) return null;
  try { return JSON.parse(text); } catch { return null; }
}

// Writes come only from the site itself.
function sameSite(request) {
  const origin = request.headers.get('Origin');
  if (!origin) return false;
  const host = new URL(request.url).host;
  try { return new URL(origin).host === host; } catch { return false; }
}

async function rateLimited(env, request, bucket) {
  if (!env.WRITE_LIMIT) return false;
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const { success } = await env.WRITE_LIMIT.limit({ key: `${bucket}:${ip}` });
  return !success;
}

export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '');
  if (!env.DB) return fail('The journal database is not connected.', 503);

  try {
    if (path === '/api/likes') return request.method === 'GET' ? getLikes(url, env) : postLike(request, env);
    if (path === '/api/pins') return request.method === 'GET' ? getPins(url, request, env) : postPin(request, env);
    if (path === '/api/pins/here' && request.method === 'GET') return json(placeOf(request));
    if (path === '/api/comments') return request.method === 'GET' ? getComments(url, env) : postComment(request, env);
    if (path.startsWith('/api/admin/')) return admin(request, env, path);
    return fail('Not found', 404);
  } catch (err) {
    console.error(err);
    return fail('Something went wrong. Please try again.', 500);
  }
}

// ------------------------------------------------------------------ likes

async function getLikes(url, env) {
  const keys = (url.searchParams.get('keys') || '').split(',').filter((k) => KEY_RE.test(k)).slice(0, 60);
  const visitor = url.searchParams.get('visitor') || '';
  const out = {};
  for (const k of keys) out[k] = { n: 0, mine: false };
  if (!keys.length) return json(out);
  const marks = keys.map(() => '?').join(',');
  const counts = await env.DB.prepare(`SELECT key, COUNT(*) AS n FROM likes WHERE key IN (${marks}) GROUP BY key`).bind(...keys).all();
  for (const r of counts.results) out[r.key].n = r.n;
  if (VISITOR_RE.test(visitor)) {
    const mine = await env.DB.prepare(`SELECT key FROM likes WHERE visitor = ? AND key IN (${marks})`).bind(visitor, ...keys).all();
    for (const r of mine.results) out[r.key].mine = true;
  }
  return json(out);
}

async function postLike(request, env) {
  if (request.method !== 'POST') return fail('Method not allowed', 405);
  if (!sameSite(request)) return fail('Not allowed', 403);
  if (await rateLimited(env, request, 'like')) return fail('Slow down a little, then try again.', 429);
  const b = await body(request);
  if (!b || !KEY_RE.test(b.key || '') || !VISITOR_RE.test(b.visitor || '')) return fail('Bad request');
  if (b.on) {
    await env.DB.prepare('INSERT OR IGNORE INTO likes (key, visitor) VALUES (?, ?)').bind(b.key, b.visitor).run();
  } else {
    await env.DB.prepare('DELETE FROM likes WHERE key = ? AND visitor = ?').bind(b.key, b.visitor).run();
  }
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM likes WHERE key = ?').bind(b.key).first();
  return json({ key: b.key, n: row.n, mine: !!b.on });
}

// ------------------------------------------------------------------ pins

function placeOf(request) {
  const cf = request.cf || {};
  const lat = Number(cf.latitude);
  const lon = Number(cf.longitude);
  if (!cf.city || !Number.isFinite(lat) || !Number.isFinite(lon)) return { found: false };
  return {
    found: true,
    city: String(cf.city).slice(0, 60),
    country: String(cf.country || '').slice(0, 2),
    lat: Math.round(lat * 10) / 10,
    lon: Math.round(lon * 10) / 10,
  };
}

async function getPins(url, request, env) {
  const rows = await env.DB.prepare(
    'SELECT city, country, ROUND(AVG(lat), 1) AS lat, ROUND(AVG(lon), 1) AS lon, COUNT(*) AS n FROM pins GROUP BY city, country ORDER BY n DESC LIMIT 500'
  ).all();
  const total = rows.results.reduce((s, r) => s + r.n, 0);
  const visitor = url.searchParams.get('visitor') || '';
  let mine = null;
  if (VISITOR_RE.test(visitor)) {
    mine = await env.DB.prepare('SELECT city, country FROM pins WHERE visitor = ?').bind(visitor).first();
  }
  return json({ total, places: rows.results, mine });
}

async function postPin(request, env) {
  if (request.method !== 'POST') return fail('Method not allowed', 405);
  if (!sameSite(request)) return fail('Not allowed', 403);
  if (await rateLimited(env, request, 'pin')) return fail('Slow down a little, then try again.', 429);
  const b = await body(request);
  if (!b || !VISITOR_RE.test(b.visitor || '')) return fail('Bad request');
  if (b.remove) {
    await env.DB.prepare('DELETE FROM pins WHERE visitor = ?').bind(b.visitor).run();
    return json({ removed: true });
  }
  const place = placeOf(request);
  if (!place.found) return fail("We couldn't tell your city from your connection.", 422);
  await env.DB.prepare(
    'INSERT INTO pins (visitor, city, country, lat, lon) VALUES (?, ?, ?, ?, ?) ON CONFLICT(visitor) DO UPDATE SET city = excluded.city, country = excluded.country, lat = excluded.lat, lon = excluded.lon'
  ).bind(b.visitor, place.city, place.country, place.lat, place.lon).run();
  return json({ pinned: true, city: place.city, country: place.country });
}

// ------------------------------------------------------------------ comments

async function getComments(url, env) {
  const entry = url.searchParams.get('entry') || '';
  if (!ENTRY_RE.test(entry)) return fail('Bad request');
  const rows = await env.DB.prepare(
    "SELECT id, kind, name, body, reply, created_at FROM comments WHERE entry = ? AND status = 'published' ORDER BY created_at ASC LIMIT 300"
  ).bind(entry).all();
  return json({ entry, items: rows.results });
}

async function postComment(request, env) {
  if (request.method !== 'POST') return fail('Method not allowed', 405);
  if (!sameSite(request)) return fail('Not allowed', 403);
  if (await rateLimited(env, request, 'comment')) return fail('Slow down a little, then try again.', 429);
  const b = await body(request);
  if (!b) return fail('Bad request');
  // A hidden field people never see, and a minimum time on the page: both catch bots.
  if (b.website) return json({ ok: true });
  if (typeof b.opened !== 'number' || Date.now() - b.opened < 3000) return json({ ok: true });

  const entry = String(b.entry || '');
  const kind = b.kind === 'question' ? 'question' : 'comment';
  const name = String(b.name || '').trim().slice(0, 40) || null;
  const text = String(b.text || '').trim();
  if (!ENTRY_RE.test(entry)) return fail('Bad request');
  if (text.length < 2) return fail('Please write a little more.');
  if (text.length > 1500) return fail('Please keep it under 1,500 characters.');

  const settings = await loadSettings(env);
  let status = 'waiting';
  const blocked = settings.blocked_words.split(',').map((w) => w.trim().toLowerCase()).filter(Boolean);
  const lower = `${name || ''} ${text}`.toLowerCase();
  if (blocked.some((w) => lower.includes(w))) status = 'spam';
  else if (settings.hold_links === '1' && LINK_RE.test(text)) status = 'held';

  await env.DB.prepare('INSERT INTO comments (entry, kind, name, body, status) VALUES (?, ?, ?, ?, ?)')
    .bind(entry, kind, name, text, status).run();
  return json({ ok: true });
}

async function loadSettings(env) {
  const rows = await env.DB.prepare('SELECT key, value FROM settings').all();
  const s = { hold_links: '1', blocked_words: '' };
  for (const r of rows.results) s[r.key] = r.value;
  return s;
}

// ------------------------------------------------------------------ inbox (admin)

async function admin(request, env, path) {
  const who = await accessUser(request, env);
  if (who === null) return fail('The inbox is not switched on yet.', 503);
  if (!who) return fail('Not signed in', 401);
  if (request.method !== 'GET' && !sameSite(request)) return fail('Not allowed', 403);

  if (path === '/api/admin/comments' && request.method === 'GET') {
    const status = new URL(request.url).searchParams.get('status') || 'waiting';
    const statuses = status === 'waiting' ? ['waiting', 'held'] : [status];
    const marks = statuses.map(() => '?').join(',');
    const rows = await env.DB.prepare(
      `SELECT id, entry, kind, name, body, status, reply, created_at FROM comments WHERE status IN (${marks}) ORDER BY created_at DESC LIMIT 200`
    ).bind(...statuses).all();
    const counts = await env.DB.prepare('SELECT status, COUNT(*) AS n FROM comments GROUP BY status').all();
    return json({ items: rows.results, counts: Object.fromEntries(counts.results.map((r) => [r.status, r.n])), user: who });
  }
  if (path === '/api/admin/comments' && request.method === 'POST') {
    const b = await body(request);
    const id = Number(b?.id);
    if (!Number.isInteger(id)) return fail('Bad request');
    const actions = { publish: 'published', hide: 'hidden', spam: 'spam', restore: 'waiting' };
    const status = actions[b.action];
    if (!status) return fail('Bad request');
    const reply = typeof b.reply === 'string' && b.reply.trim() ? b.reply.trim().slice(0, 3000) : null;
    await env.DB.prepare("UPDATE comments SET status = ?, reply = COALESCE(?, reply), decided_at = datetime('now') WHERE id = ?")
      .bind(status, reply, id).run();
    return json({ ok: true });
  }
  if (path === '/api/admin/settings') {
    if (request.method === 'POST') {
      const b = await body(request);
      if (b && typeof b.hold_links === 'boolean') {
        await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('hold_links', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(b.hold_links ? '1' : '0').run();
      }
      if (b && typeof b.blocked_words === 'string') {
        await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('blocked_words', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(b.blocked_words.slice(0, 2000)).run();
      }
    }
    return json(await loadSettings(env));
  }
  return fail('Not found', 404);
}

// Cloudflare Access puts a signed token on every request it lets through.
// Returns the signed-in email, '' when the token is missing or wrong,
// or null when Access has not been set up for the inbox yet.
let certCache = null;
async function accessUser(request, env) {
  const team = env.ACCESS_TEAM_DOMAIN;
  const aud = env.ACCESS_AUD;
  if (!team || !aud) return null;
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) return '';
  const [h, p, s] = token.split('.');
  if (!h || !p || !s) return '';
  const header = JSON.parse(b64text(h));
  const payload = JSON.parse(b64text(p));
  const now = Math.floor(Date.now() / 1000);
  const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!auds.includes(aud) || payload.exp < now || payload.iss !== `https://${team}`) return '';
  if (!certCache || certCache.at < Date.now() - 3600_000) {
    const res = await fetch(`https://${team}/cdn-cgi/access/certs`);
    certCache = { at: Date.now(), keys: (await res.json()).keys };
  }
  const jwk = certCache.keys.find((k) => k.kid === header.kid);
  if (!jwk) return '';
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64bytes(s), new TextEncoder().encode(`${h}.${p}`));
  return ok ? String(payload.email || '') : '';
}

function b64bytes(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '='));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
function b64text(s) { return new TextDecoder().decode(b64bytes(s)); }
