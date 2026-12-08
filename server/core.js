// Friminutt API: leaderboards, who's online, friend invites, open parties ("quick play") and synced accounts.
// One handler for every route, used by api/index.js on Vercel and by server/dev.js locally.
'use strict';
const crypto = require('crypto');
const store = require('./store');

const PRES_TTL = 45;              // seconds a heartbeat keeps you "online"
const LOBBY_TTL = 25;
const SLUG = /^[a-z0-9_-]{1,24}$/;
const CODE = /^[A-Z0-9]{8}$/;
const slug = (v) => (typeof v === 'string' && SLUG.test(v) ? v : '');
const cleanName = (s) => String(s || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
const cleanBadge = (s) => String(s || '').replace(/[^a-z0-9_-]/g, '').slice(0, 16);
const num = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
const json = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const rid = (n, alpha) => Array.from(crypto.randomBytes(n), (b) => alpha[b % alpha.length]).join('');
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const bad = (msg) => { throw new HttpError(400, msg); };

async function limit(db, ip, what, max, secs) {
  const n = await db.incr(`rl:${what}:${ip}`, secs);
  if (n > max) throw new HttpError(429, 'slow down');
}

async function topList(db, game, mode, lower, n, name) {
  const key = `lb:${game}:${mode}`;
  const rows = await db.ztop(key, n);
  const who = await db.mget(rows.map((r) => 'who:' + r.value));
  const list = rows.map((r, i) => {
    const w = json(who[i]) || {};
    return { name: w.name || r.value, value: lower ? -r.score : r.score, lvl: w.lvl || 0, badge: w.badge || '' };
  });
  let rank = 0, mine = null;
  if (name) {
    const m = name.toLowerCase();
    const r = await db.zrevrank(key, m);
    if (r != null) { rank = r + 1; if (rank > n) { const s = await db.zscore(key, m); mine = { name, value: lower ? -s : s }; } }
  }
  return { list, rank, mine, total: await db.zcard(key) };
}

const routes = {
  async health(db) { return { ok: true, store: db.kind, time: Date.now() }; },

  // ---------- leaderboards ----------
  async score(db, q, b, ip) {
    await limit(db, ip, 'score', 40, 60);
    const game = String(b.game || ''), mode = String(b.mode || ''), name = cleanName(b.name);
    if (!SLUG.test(game) || !SLUG.test(mode)) bad('bad board');
    if (!name) bad('no name');
    const value = Number(b.value);
    if (!Number.isFinite(value) || Math.abs(value) > 1e15) bad('bad value');
    const lower = !!b.lower, m = name.toLowerCase(), key = `lb:${game}:${mode}`;
    const prev = await db.zscore(key, m);
    await db.zaddMax(key, lower ? -value : value, m);
    await db.set('who:' + m, JSON.stringify({ name, lvl: num(b.lvl, 0, 999, 0), badge: cleanBadge(b.badge) }));
    const res = await topList(db, game, mode, lower, num(q.n, 1, 50, 10), name);
    const improved = prev == null || (lower ? -value : value) > prev;
    if (improved && res.rank && res.rank <= 10) {
      await db.lpush('feed', JSON.stringify({ name, game, mode, value, rank: res.rank, lvl: num(b.lvl, 0, 999, 0), t: Date.now() }));
      await db.ltrim('feed', 0, 39);
    }
    return Object.assign(res, { improved });
  },
  async scores(db, q) {
    const game = String(q.game || ''), mode = String(q.mode || '');
    if (!SLUG.test(game) || !SLUG.test(mode)) bad('bad board');
    return topList(db, game, mode, q.lower === '1' || q.lower === 'true', num(q.n, 1, 50, 10), cleanName(q.name));
  },
  async feed(db) { return { feed: (await db.lrange('feed', 0, 19)).map(json).filter(Boolean) }; },

  // ---------- presence, friends, invites, open parties ----------
  // every open page sends one of these about every 20 seconds
  async hb(db, q, b, ip) {
    await limit(db, ip, 'hb', 30, 60);
    const code = String(b.code || '');
    if (!CODE.test(code)) bad('bad code');
    const now = Date.now(), name = cleanName(b.name) || 'Player', page = slug(b.page) || 'hub';
    const me = { code, name, page, lvl: num(b.lvl, 0, 999, 0), badge: cleanBadge(b.badge), party: null, t: now };
    // an open party: others can find it with quick play
    const p = b.party;
    if (p && slug(p.game) && p.open) {
      me.party = { game: p.game, size: num(p.size, 1, 12, 1), max: num(p.max, 2, 12, 6) };
      await db.set(`lobby:${p.game}:${code}`, JSON.stringify(Object.assign({ code, name, lvl: me.lvl }, me.party, { t: now })), LOBBY_TTL);
      await db.zadd('lobbies:' + p.game, now, code);
    } else if (slug(b.closed)) {
      await db.del(`lobby:${b.closed}:${code}`);
      await db.zrem('lobbies:' + b.closed, code);
    }
    await db.set('pres:' + code, JSON.stringify(me), PRES_TTL);
    await db.zadd('online', now, code);
    if (Math.random() < 0.2) await db.zremrangebyscore('online', '-inf', now - PRES_TTL * 1000);
    // friends' status
    const fr = Array.isArray(b.friends) ? b.friends.map(String).filter((c) => CODE.test(c)).slice(0, 60) : [];
    const fs = await db.mget(fr.map((c) => 'pres:' + c));
    const friends = {};
    fr.forEach((c, i) => { const f = json(fs[i]); friends[c] = f ? { name: f.name, page: f.page, lvl: f.lvl, party: f.party } : null; });
    // invites and friend requests waiting for me
    const inbox = (await db.lrange('inbox:' + code, 0, 19)).map(json).filter((m) => m && now - m.t < 90000);
    if (inbox.length) await db.del('inbox:' + code);
    const online = await db.zrangebyscore('online', now - PRES_TTL * 1000, '+inf');
    return { online: online.length, friends, inbox };
  },
  async online(db) {
    const now = Date.now();
    const codes = (await db.zrangebyscore('online', now - PRES_TTL * 1000, '+inf')).slice(-60);
    const ps = (await db.mget(codes.map((c) => 'pres:' + c))).map(json).filter(Boolean);
    return { count: ps.length, players: ps.reverse().map((p) => ({ name: p.name, page: p.page, lvl: p.lvl, badge: p.badge })) };
  },
  // a message to another player's inbox: an invite, or "I added you"
  async send(db, q, b, ip) {
    await limit(db, ip, 'send', 20, 60);
    const to = String(b.to || ''), from = String(b.from || '');
    if (!CODE.test(to) || !CODE.test(from)) bad('bad code');
    const kind = ['invite', 'friend', 'declined'].includes(b.kind) ? b.kind : bad('bad kind');
    const msg = { kind, from, name: cleanName(b.name) || 'Player', game: slug(b.game), t: Date.now() };
    await db.lpush('inbox:' + to, JSON.stringify(msg));
    await db.ltrim('inbox:' + to, 0, 19);
    await db.expire('inbox:' + to, 120);
    return { ok: true };
  },
  async lobbies(db, q) {
    const game = String(q.game || '');
    if (!SLUG.test(game)) bad('bad game');
    const now = Date.now();
    await db.zremrangebyscore('lobbies:' + game, '-inf', now - LOBBY_TTL * 1000);
    const codes = await db.zrangebyscore('lobbies:' + game, now - LOBBY_TTL * 1000, '+inf');
    const ls = (await db.mget(codes.map((c) => `lobby:${game}:${c}`))).map(json).filter((l) => l && l.size < l.max);
    return { lobbies: ls.sort((a, b) => b.size - a.size) };
  },

  // ---------- accounts: progress that follows you to other computers ----------
  async 'account/create'(db, q, b, ip) {
    await limit(db, ip, 'acct', 5, 3600);
    const id = rid(8, ALPHA), secret = rid(12, ALPHA);
    await db.set('acct:' + id, JSON.stringify({ h: sha(secret), data: b.data && typeof b.data === 'object' ? b.data : {}, t: Date.now() }));
    return { id, secret, t: Date.now() };
  },
  async 'account/load'(db, q, b, ip) {
    await limit(db, ip, 'login', 30, 600);
    const a = await auth(db, b);
    return { data: a.data, t: a.t };
  },
  async 'account/save'(db, q, b, ip) {
    await limit(db, ip, 'save', 30, 60);
    const a = await auth(db, b);
    const data = b.data && typeof b.data === 'object' ? b.data : bad('no data');
    if (JSON.stringify(data).length > 96000) bad('too big');
    a.data = data; a.t = Date.now();
    await db.set('acct:' + String(b.id).toUpperCase(), JSON.stringify(a));
    return { ok: true, t: a.t };
  },
};
async function auth(db, b) {
  const id = String(b.id || '').toUpperCase(), secret = String(b.secret || '').toUpperCase();
  if (!CODE.test(id) || !/^[A-Z0-9]{12}$/.test(secret)) throw new HttpError(401, 'bad login');
  const a = json(await db.get('acct:' + id));
  if (!a || a.h !== sha(secret)) throw new HttpError(401, 'bad login');
  return a;
}

const HEADERS = {
  'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store', 'Content-Type': 'application/json',
};
// path: "/api/score" (or "/.netlify/functions/api/score"); body: raw JSON string. Resolves to { status, headers, body }
async function dispatch(method, path, query, rawBody, ip) {
  if (method === 'OPTIONS') return { status: 204, headers: HEADERS, body: '' };
  const out = (status, obj) => ({ status, headers: HEADERS, body: JSON.stringify(obj) });
  try {
    const route = String(query.r || path || '').replace(/^.*?\/(api|functions\/api)(\/|$)/, '').replace(/^\/+|\/+$/g, '') || 'health';
    const fn = Object.prototype.hasOwnProperty.call(routes, route) && routes[route];
    if (!fn) return out(404, { error: 'not found' });
    if (rawBody && rawBody.length > 200000) return out(413, { error: 'too big' });
    const body = method === 'POST' ? (typeof rawBody === 'object' && rawBody ? rawBody : json(rawBody || '{}') || {}) : {};
    return out(200, await fn(store(), query || {}, body, String(ip || '?').split(',')[0].trim()));
  } catch (e) {
    if (e instanceof HttpError) return out(e.code, { error: e.message });
    console.error(e);
    return out(500, { error: 'server error' });
  }
}

// plain Node http (server/dev.js)
async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  let raw = '';
  if (req.method === 'POST') raw = await new Promise((ok) => { let s = ''; req.on('data', (c) => { s += c; if (s.length > 200001) req.destroy(); }); req.on('end', () => ok(s)); req.on('error', () => ok('')); });
  const r = await dispatch(req.method, url.pathname, Object.fromEntries(url.searchParams), raw, req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress));
  res.writeHead(r.status, r.headers);
  res.end(r.body);
}
module.exports = { dispatch, handle, routes };
