// Friminutt API: leaderboards, who's online, friend invites, open parties ("quick play") and accounts.
// One handler for every route, used by api/index.js on Vercel and by server/dev.js locally.
'use strict';
const crypto = require('crypto');
const store = require('./store');
const { rude } = require('../js/words.js');

const PRES_TTL = 45;              // seconds a heartbeat keeps you "online"
const LOBBY_TTL = 25;
const SLUG = /^[a-z0-9_-]{1,24}$/;
// who someone is online: a username ("jonathan", "cool_kid9") or a guest id ("g_k3m8x2pq")
const ID = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;
const isId = (v) => typeof v === 'string' && v.length >= 3 && v.length <= 16 && ID.test(v);
const isGuest = (v) => isId(v) && v.startsWith('g_');
const isUser = (v) => isId(v) && !v.startsWith('g_');
const RESERVED = new Set(['admin', 'administrator', 'mod', 'moderator', 'taxgames', 'tax_games', 'support', 'staff', 'owner', 'system', 'null', 'undefined', 'guest', 'player']);
const SESS_TTL = 60 * 86400;      // logged in for 60 days
const slug = (v) => (typeof v === 'string' && SLUG.test(v) ? v : '');
const tidyName = (s) => String(s || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
// a name that isn't allowed (js/words.js) comes back empty, so it shows as "Player" or gets refused
const cleanName = (s) => { const n = tidyName(s); return rude(n) ? '' : n; };
// profile picture: "<picture>.<colour>" from the lists in js/profile.js
const cleanPic = (s) => (/^\d{1,2}\.\d{1,2}$/.test(String(s || '')) ? String(s) : '');
const cleanBadge = (s) => String(s || '').replace(/[^a-z0-9_-]/g, '').slice(0, 16);
const num = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
const json = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
const scrypt = (pw, salt) => new Promise((ok, no) => crypto.scrypt(String(pw), salt, 32, (e, k) => (e ? no(e) : ok(k.toString('hex')))));
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

// ---------- traffic stats for the admin page (counted per day, Norwegian time; kept 120 days) ----------
const ST_TTL = 120 * 86400;
const day = (t) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo' }).format(new Date(t || Date.now()));
const cleanRef = (s) => { s = String(s || '').toLowerCase().replace(/^www\./, ''); return /^[a-z0-9.-]{3,60}$/.test(s) ? s : ''; };
async function bump(db, key, member) { await db.zincrby(key, 1, member); await db.expire(key, ST_TTL); }
// the admin password: only its scrypt hash is here (or set ADMIN_PASSWORD in Netlify to use another one)
const ADMIN = { salt: 'ac0d84076609126a1f74c57bb11457d7', h: 'c05da3ae0ec045509aa667b5d3ecaaa3941c655a05afd3741249d624568a6ccc' };

class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const bad = (msg) => { throw new HttpError(400, msg); };

async function limit(db, ip, what, max, secs) {
  const n = await db.incr(`rl:${what}:${ip}`, secs);
  if (n > max) throw new HttpError(429, 'slow down');
}

// a leaderboard member: "@username" for accounts, the lowercased name for guests
async function topList(db, game, mode, lower, n, name, member) {
  const key = `lb:${game}:${mode}`;
  const rows = await db.ztop(key, n);
  const who = await db.mget(rows.map((r) => 'who:' + r.value));
  const list = rows.map((r, i) => {
    const w = json(who[i]) || {};
    return { name: w.name || r.value, u: r.value[0] === '@' ? r.value.slice(1) : '', value: lower ? -r.score : r.score, lvl: w.lvl || 0, badge: w.badge || '', pic: w.pic || '' };
  });
  let rank = 0, mine = null;
  if (name || member) {
    const m = member || name.toLowerCase();
    const r = await db.zrevrank(key, m);
    if (r != null) { rank = r + 1; if (rank > n) { const s = await db.zscore(key, m); mine = { name, u: m[0] === '@' ? m.slice(1) : '', value: lower ? -s : s }; } }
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
    const u = await sessUser(db, b.token);
    const lower = !!b.lower, m = u ? '@' + u : name.toLowerCase(), key = `lb:${game}:${mode}`;
    const prev = await db.zscore(key, m);
    await db.zaddMax(key, lower ? -value : value, m);
    await db.set('who:' + m, JSON.stringify({ name, lvl: num(b.lvl, 0, 999, 0), badge: cleanBadge(b.badge), pic: cleanPic(b.pic) }));
    const res = await topList(db, game, mode, lower, num(q.n, 1, 50, 10), name, m);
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
    const u = String(q.user || '').toLowerCase();
    return topList(db, game, mode, q.lower === '1' || q.lower === 'true', num(q.n, 1, 50, 10), cleanName(q.name), isUser(u) ? '@' + u : '');
  },
  // most coins, accounts only
  async coins(db, q) {
    const u = String(q.user || '').toLowerCase();
    return topList(db, 'coins', 'all', false, num(q.n, 1, 50, 50), '', isUser(u) ? '@' + u : '');
  },
  // one per page opened: page views, games opened, new visitors, where they came from, phone or computer
  async hit(db, q, b, ip) {
    await limit(db, ip, 'hit', 30, 60);
    const d = day();
    await db.incr('st:v:' + d, ST_TTL);
    if (b.first) await db.incr('st:n:' + d, ST_TTL);
    if (slug(b.game)) await bump(db, 'st:g:' + d, b.game);
    const ref = cleanRef(b.ref);
    if (ref) await bump(db, 'st:r:' + d, ref);
    await bump(db, 'st:d:' + d, b.m ? 'phone' : 'computer');
    return { ok: true };
  },

  // ---------- admin page (/admin) ----------
  async 'admin/login'(db, q, b, ip) {
    await limit(db, ip, 'admin', 6, 900);
    const pw = String(b.password || '').slice(0, 200);
    const env = process.env.ADMIN_PASSWORD;
    const a = Buffer.from(await scrypt(pw, ADMIN.salt), 'hex');
    const want = Buffer.from(env ? await scrypt(env, ADMIN.salt) : ADMIN.h, 'hex');
    if (!pw || !crypto.timingSafeEqual(a, want)) throw new HttpError(401, 'Wrong password');
    const token = crypto.randomBytes(24).toString('hex');
    await db.set('adm:' + token, '1', 12 * 3600);
    return { token };
  },
  async 'admin/logout'(db, q, b) { if (/^[a-f0-9]{48}$/.test(String(b.token || ''))) await db.del('adm:' + b.token); return { ok: true }; },
  async 'admin/stats'(db, q, b, ip) {
    await limit(db, ip, 'adminstats', 60, 60);
    const t = String(b.token || '');
    if (!/^[a-f0-9]{48}$/.test(t) || !(await db.get('adm:' + t))) throw new HttpError(401, 'Log in again');
    const now = Date.now();
    // right now
    const codes = await db.zrangebyscore('online', now - PRES_TTL * 1000, '+inf');
    const ps = (await db.mget(codes.map((c) => 'pres:' + c))).map(json).filter(Boolean);
    const players = ps.sort((x, y) => y.t - x.t).map((p) => ({ name: p.name, u: isUser(p.code) ? p.code : '', page: p.page, lvl: p.lvl, pic: p.pic || '', party: !!p.party }));
    // the last 14 days
    const ds = Array.from({ length: 14 }, (_, i) => day(now - i * 86400000));
    const kinds = ['v', 'n', 's', 'peak'];
    const vals = await db.mget(ds.flatMap((d) => kinds.map((k) => `st:${k}:${d}`)));
    const days = [];
    for (let i = 0; i < ds.length; i++) {
      const v = (k) => Number(vals[i * kinds.length + kinds.indexOf(k)]) || 0;
      days.push({ d: ds[i], visitors: await db.zcard('st:u:' + ds[i]), views: v('v'), fresh: v('n'), signups: v('s'), peak: v('peak') });
    }
    // top games, sites and devices: today and the last 7 days
    const top = async (k, n) => {
      const today = (await db.ztop(`st:${k}:${ds[0]}`, n)).map((r) => ({ id: r.value, n: r.score }));
      const week = new Map();
      for (const d of ds.slice(0, 7)) for (const r of await db.ztop(`st:${k}:${d}`, 50)) week.set(r.value, (week.get(r.value) || 0) + r.score);
      return { today, week: [...week].map(([id, n]) => ({ id, n })).sort((x, y) => y.n - x.n).slice(0, n) };
    };
    return {
      now: { count: players.length, players: players.slice(0, 100) },
      days,
      games: await top('g', 12), refs: await top('r', 10), devices: await top('d', 3),
      totals: await (async () => { const onBoard = await db.zcard('lb:coins:all'); return { accounts: Math.max(Number(await db.get('st:accounts')) || 0, onBoard), onBoard }; })(),
      store: db.kind, time: now,
    };
  },

  async feed(db) { return { feed: (await db.lrange('feed', 0, 19)).map(json).filter(Boolean) }; },

  // ---------- presence, friends, invites, open parties ----------
  // every open page sends one of these about every 20 seconds
  async hb(db, q, b, ip) {
    await limit(db, ip, 'hb', 30, 60);
    const code = await ident(db, b);
    const now = Date.now(), name = cleanName(b.name) || 'Player', page = slug(b.page) || 'hub';
    const me = { code, name, page, lvl: num(b.lvl, 0, 999, 0), badge: cleanBadge(b.badge), pic: cleanPic(b.pic), party: null, t: now };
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
    const fr = Array.isArray(b.friends) ? b.friends.map(String).filter(isUser).slice(0, 100) : [];
    const fs = await db.mget(fr.map((c) => 'pres:' + c));
    const friends = {};
    fr.forEach((c, i) => { const f = json(fs[i]); friends[c] = f ? { name: f.name, page: f.page, lvl: f.lvl, pic: f.pic || '', party: f.party } : null; });
    // invites and friend requests waiting for me
    const inbox = (await db.lrange('inbox:' + code, 0, 19)).map(json).filter((m) => m && now - m.t < 90000);
    if (inbox.length) await db.del('inbox:' + code);
    const online = await db.zrangebyscore('online', now - PRES_TTL * 1000, '+inf');
    const d = day(now);
    await db.zadd('st:u:' + d, now, code);
    if (Math.random() < 0.05) await db.expire('st:u:' + d, ST_TTL);
    if (online.length > (Number(await db.get('st:peak:' + d)) || 0)) await db.set('st:peak:' + d, online.length, ST_TTL);
    return { online: online.length, friends, inbox };
  },
  async online(db) {
    const now = Date.now();
    const codes = (await db.zrangebyscore('online', now - PRES_TTL * 1000, '+inf')).slice(-60);
    const ps = (await db.mget(codes.map((c) => 'pres:' + c))).map(json).filter(Boolean);
    return { count: ps.length, players: ps.reverse().map((p) => ({ name: p.name, page: p.page, lvl: p.lvl, badge: p.badge, pic: p.pic || '' })) };
  },
  // a message to another player's inbox: an invite, or "I added you"
  async send(db, q, b, ip) {
    await limit(db, ip, 'send', 20, 60);
    const from = await ident(db, b), to = String(b.to || '').toLowerCase().replace(/^@/, '');
    if (!isId(to) || to === from) bad('bad player');
    const kind = ['invite', 'friend', 'declined'].includes(b.kind) ? b.kind : bad('bad kind');
    if (kind === 'friend') {
      if (isGuest(from)) throw new HttpError(401, 'Log in to add friends');
      if (!isUser(to) || !(await db.get('user:' + to))) throw new HttpError(404, 'Nobody has that username');
    }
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

  // ---------- accounts: username + name + password; progress follows you to any computer ----------
  // username = how friends add you (unique, lowercase). name = what shows on your avatar, the boards and the doc.
  async 'auth/check'(db, q, b, ip) {
    await limit(db, ip, 'check', 60, 60);
    const u = String(q.u || '').toLowerCase();
    const ok = isUser(u) && !RESERVED.has(u) && !rude(u);
    return { ok, rude: isUser(u) && rude(u), free: ok && !(await db.get('user:' + u)) };
  },
  async 'auth/signup'(db, q, b, ip) {
    await limit(db, ip, 'signup', 8, 3600);
    const u = String(b.username || '').trim().toLowerCase().replace(/^@/, '');
    if (!isUser(u)) bad('Usernames are 3 to 16 letters or numbers (an _ in the middle is fine)');
    if (RESERVED.has(u)) throw new HttpError(409, 'That username is taken');
    if (rude(u)) bad("That username isn't allowed. Pick another one.");
    if (rude(tidyName(b.name))) bad("That name isn't allowed. Pick another one.");
    const name = cleanName(b.name) || bad('Pick a name');
    const pw = String(b.password || '');
    if (pw.length < 6) bad('Your password needs at least 6 characters');
    if (pw.length > 200) bad('That password is too long');
    const salt = crypto.randomBytes(16).toString('hex');
    const now = Date.now();
    const rec = { u, name, salt, h: await scrypt(pw, salt), data: obj(b.data), t: now, ct: now };
    if (JSON.stringify(rec.data).length > 96000) rec.data = {};
    // progress brought in from guest play can't be checked, so it starts with at most 3000 coins
    rec.data.coins = Math.min(3000, Math.max(0, Math.floor(Number(rec.data.coins) || 0)));
    if (!(await db.setnx('user:' + u, JSON.stringify(rec)))) throw new HttpError(409, 'That username is taken');
    await db.incr('st:s:' + day(now), ST_TTL);
    await db.incr('st:accounts');
    return session(db, rec);
  },
  async 'auth/login'(db, q, b, ip) {
    await limit(db, ip, 'login', 20, 600);
    const u = String(b.username || '').trim().toLowerCase().replace(/^@/, '');
    const wrong = new HttpError(401, 'Wrong username or password');
    if (!isUser(u)) throw wrong;
    await limit(db, u, 'loginu', 12, 600);
    const rec = json(await db.get('user:' + u));
    if (!rec) throw wrong;
    const h = Buffer.from(await scrypt(String(b.password || ''), rec.salt), 'hex');
    if (!crypto.timingSafeEqual(h, Buffer.from(rec.h, 'hex'))) throw wrong;
    return session(db, rec);
  },
  async 'auth/me'(db, q, b, ip) {
    await limit(db, ip, 'me', 60, 60);
    const rec = await account(db, b.token);
    await db.expire('sess:' + b.token, SESS_TTL);
    return { username: rec.u, name: rec.name, data: rec.data, t: rec.t };
  },
  async 'auth/logout'(db, q, b) {
    if (typeof b.token === 'string' && b.token.length < 80) await db.del('sess:' + b.token);
    return { ok: true };
  },
  async 'account/save'(db, q, b, ip) {
    await limit(db, ip, 'save', 30, 60);
    const rec = await account(db, b.token);
    const data = obj(b.data);
    if (JSON.stringify(data).length > 96000) bad('too big');
    // coins can only go up so fast (an allowance that refills 90 a minute, up to 4000), so editing
    // the browser's save can't put someone at the top of the coins board
    const now = Date.now(), before = Math.max(0, Number(rec.data && rec.data.coins) || 0);
    let allow = Math.min(4000, (rec.allow == null ? 4000 : rec.allow) + ((now - (rec.t || now)) / 60000) * 90);
    let coins = Math.max(0, Math.floor(Number(data.coins) || 0));
    if (coins > before + allow) coins = Math.floor(before + allow);
    allow -= Math.max(0, coins - before);
    data.coins = coins; rec.allow = allow;
    rec.data = data; rec.t = now;
    const name = cleanName(b.name);
    if (name) rec.name = name;
    await db.set('user:' + rec.u, JSON.stringify(rec));
    // the coins leaderboard: accounts only, by the coins they have now
    await db.zadd('lb:coins:all', coins, '@' + rec.u);
    await db.set('who:@' + rec.u, JSON.stringify({ name: rec.name, lvl: num(b.lvl, 0, 999, 0), badge: cleanBadge(data.badge), pic: cleanPic(data.pic) }));
    return { ok: true, t: rec.t, name: rec.name, coins };
  },
};
async function session(db, rec) {
  const token = crypto.randomBytes(24).toString('base64url');
  await db.set('sess:' + token, rec.u, SESS_TTL);
  return { token, username: rec.u, name: rec.name, data: rec.data, t: rec.t };
}
async function sessUser(db, token) {
  if (typeof token !== 'string' || !token || token.length > 80) return null;
  return db.get('sess:' + token);
}
async function account(db, token) {
  const u = await sessUser(db, token);
  const rec = u && json(await db.get('user:' + u));
  if (!rec) throw new HttpError(401, 'Log in again');
  return rec;
}
// the player behind a request: a guest id as is, a username only with that account's login
async function ident(db, b) {
  const id = String(b.id || '').toLowerCase();
  if (isGuest(id)) return id;
  if (isUser(id) && (await sessUser(db, b.token)) === id) return id;
  throw new HttpError(401, 'Log in again');
}

const HEADERS = {
  'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store', 'Content-Type': 'application/json',
};
// path: "/api/score" (or "/.netlify/functions/api/score"); body: raw JSON string. Resolves to { status, headers, body }
// db: a store for this one request (worker.js on Cloudflare); otherwise the shared one from store.js
async function dispatch(method, path, query, rawBody, ip, db) {
  if (method === 'OPTIONS') return { status: 204, headers: HEADERS, body: '' };
  const out = (status, obj) => ({ status, headers: HEADERS, body: JSON.stringify(obj) });
  try {
    const route = String(query.r || path || '').replace(/^.*?\/(api|functions\/api)(\/|$)/, '').replace(/^\/+|\/+$/g, '') || 'health';
    const fn = Object.prototype.hasOwnProperty.call(routes, route) && routes[route];
    if (!fn) return out(404, { error: 'not found' });
    if (rawBody && rawBody.length > 200000) return out(413, { error: 'too big' });
    const body = method === 'POST' ? (typeof rawBody === 'object' && rawBody ? rawBody : json(rawBody || '{}') || {}) : {};
    return out(200, await fn(db || store(), query || {}, body, String(ip || '?').split(',')[0].trim()));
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
