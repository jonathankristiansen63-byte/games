// Friminutt storage: Redis when REDIS_URL is set, otherwise an in-memory stand-in with the same calls
// (handy for local testing; it forgets everything when the server stops).
'use strict';

function redisStore(url) {
  const { createClient } = require('redis');
  const client = createClient({ url, socket: { connectTimeout: 8000, reconnectStrategy: (n) => Math.min(n * 200, 3000) } });
  client.on('error', (e) => console.error('[redis]', e.message));
  let ready = null;
  const c = () => (ready = ready || client.connect().then(() => client)).catch((e) => { ready = null; throw e; });
  return {
    kind: 'redis',
    async get(k) { return (await c()).get(k); },
    async set(k, v, ttl) { return (await c()).set(k, v, ttl ? { EX: ttl } : undefined); },
    // set only if missing: true when it was set
    async setnx(k, v) { return (await (await c()).set(k, v, { NX: true })) === 'OK'; },
    async del(k) { return (await c()).del(k); },
    async mget(keys) { return keys.length ? (await c()).mGet(keys) : []; },
    async expire(k, ttl) { return (await c()).expire(k, ttl); },
    async incr(k, ttl) { const r = await c(); const n = await r.incr(k); if (n === 1 && ttl) await r.expire(k, ttl); return n; },
    // keeps the higher score if the member is already there
    async zaddMax(k, score, member) { return (await c()).zAdd(k, { score, value: member }, { GT: true }); },
    async zadd(k, score, member) { return (await c()).zAdd(k, { score, value: member }); },
    async zincrby(k, by, member) { return (await c()).zIncrBy(k, by, member); },
    async ztop(k, n) { return (await c()).zRangeWithScores(k, 0, n - 1, { REV: true }); }, // [{value, score}]
    async zrevrank(k, m) { return (await c()).zRevRank(k, m); },
    async zscore(k, m) { return (await c()).zScore(k, m); },
    async zcard(k) { return (await c()).zCard(k); },
    async zrem(k, m) { return (await c()).zRem(k, m); },
    async zrangebyscore(k, min, max) { return (await c()).zRangeByScore(k, min, max); },
    async zremrangebyscore(k, min, max) { return (await c()).zRemRangeByScore(k, min, max); },
    async lpush(k, v) { return (await c()).lPush(k, v); },
    async ltrim(k, a, b) { return (await c()).lTrim(k, a, b); },
    async lrange(k, a, b) { return (await c()).lRange(k, a, b); },
  };
}

function memoryStore() {
  const kv = new Map(), exp = new Map(), zs = new Map(), ls = new Map();
  const alive = (k) => { const e = exp.get(k); if (e && e < Date.now()) { kv.delete(k); zs.delete(k); ls.delete(k); exp.delete(k); return false; } return true; };
  const z = (k) => { alive(k); if (!zs.has(k)) zs.set(k, new Map()); return zs.get(k); };
  const sorted = (k) => Array.from(z(k), ([value, score]) => ({ value, score })).sort((a, b) => b.score - a.score || (a.value < b.value ? 1 : -1));
  const l = (k) => { alive(k); if (!ls.has(k)) ls.set(k, []); return ls.get(k); };
  const num = (x) => (x === '-inf' ? -Infinity : x === '+inf' ? Infinity : Number(x));
  return {
    kind: 'memory',
    async get(k) { return alive(k) && kv.has(k) ? kv.get(k) : null; },
    async set(k, v, ttl) { kv.set(k, String(v)); if (ttl) exp.set(k, Date.now() + ttl * 1000); else exp.delete(k); return 'OK'; },
    async setnx(k, v) { if (alive(k) && kv.has(k)) return false; kv.set(k, String(v)); return true; },
    async del(k) { kv.delete(k); zs.delete(k); ls.delete(k); exp.delete(k); return 1; },
    async mget(keys) { return keys.map((k) => (alive(k) && kv.has(k) ? kv.get(k) : null)); },
    async expire(k, ttl) { exp.set(k, Date.now() + ttl * 1000); return 1; },
    async incr(k, ttl) { const n = (Number(alive(k) && kv.get(k)) || 0) + 1; kv.set(k, String(n)); if (n === 1 && ttl) exp.set(k, Date.now() + ttl * 1000); return n; },
    async zaddMax(k, score, m) { const s = z(k); if (!s.has(m) || score > s.get(m)) s.set(m, score); return 1; },
    async zadd(k, score, m) { z(k).set(m, score); return 1; },
    async zincrby(k, by, m) { const s = z(k); s.set(m, (s.get(m) || 0) + by); return s.get(m); },
    async ztop(k, n) { return sorted(k).slice(0, n); },
    async zrevrank(k, m) { const i = sorted(k).findIndex((r) => r.value === m); return i < 0 ? null : i; },
    async zscore(k, m) { const s = z(k); return s.has(m) ? s.get(m) : null; },
    async zcard(k) { return z(k).size; },
    async zrem(k, m) { return z(k).delete(m) ? 1 : 0; },
    async zrangebyscore(k, min, max) { return sorted(k).reverse().filter((r) => r.score >= num(min) && r.score <= num(max)).map((r) => r.value); },
    async zremrangebyscore(k, min, max) { const s = z(k); let n = 0; for (const [m, sc] of s) if (sc >= num(min) && sc <= num(max)) { s.delete(m); n++; } return n; },
    async lpush(k, v) { return l(k).unshift(String(v)); },
    async ltrim(k, a, b) { ls.set(k, l(k).slice(a, b + 1)); return 'OK'; },
    async lrange(k, a, b) { return l(k).slice(a, b < 0 ? undefined : b + 1); },
  };
}

let shared = null;
module.exports = function store() {
  if (shared) return shared;
  const url = process.env.REDIS_URL || process.env.KV_URL || process.env.UPSTASH_REDIS_URL || '';
  shared = url ? redisStore(url) : memoryStore();
  return shared;
};
