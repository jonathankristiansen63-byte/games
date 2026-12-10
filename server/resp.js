// A small Redis client for Cloudflare Workers (worker.js). Workers can't keep one connection open between
// requests, so each API request gets its own client: it connects on the first command and worker.js
// closes it when the response is sent. Same calls as the stores in server/store.js.
// connect: Cloudflare's connect() from 'cloudflare:sockets' (tests pass a stand-in).

const enc = new TextEncoder(), dec = new TextDecoder();

export function respStore(redisUrl, connect) {
  const u = new URL(redisUrl);
  const tls = u.protocol === 'rediss:';
  let sock = null, writer = null, reader = null, ready = null;
  let buf = new Uint8Array(0), pos = 0;
  let queue = Promise.resolve();

  // ---------- reading replies ----------
  async function more() {
    const { value, done } = await reader.read();
    if (done) throw new Error('redis closed the connection');
    const left = buf.subarray(pos), next = new Uint8Array(left.length + value.length);
    next.set(left); next.set(value, left.length);
    buf = next; pos = 0;
  }
  async function line() {
    for (;;) {
      for (let i = pos; i < buf.length - 1; i++) {
        if (buf[i] === 13 && buf[i + 1] === 10) { const s = dec.decode(buf.subarray(pos, i)); pos = i + 2; return s; }
      }
      await more();
    }
  }
  async function bytes(n) {
    while (buf.length - pos < n + 2) await more();
    const s = dec.decode(buf.subarray(pos, pos + n)); pos += n + 2;
    return s;
  }
  async function reply() {
    const l = await line(), t = l[0], rest = l.slice(1);
    if (t === '+') return rest;
    if (t === '-') throw new Error('redis: ' + rest);
    if (t === ':') return Number(rest);
    if (t === '$') { const n = Number(rest); return n < 0 ? null : bytes(n); }
    if (t === '*') { const n = Number(rest); if (n < 0) return null; const a = []; for (let i = 0; i < n; i++) a.push(await reply()); return a; }
    throw new Error('redis: unexpected reply ' + JSON.stringify(l.slice(0, 20)));
  }

  // ---------- sending commands, one at a time ----------
  function encode(args) {
    const parts = ['*' + args.length + '\r\n'];
    for (const a of args) { const s = String(a); parts.push('$' + enc.encode(s).length + '\r\n' + s + '\r\n'); }
    return enc.encode(parts.join(''));
  }
  async function raw(args) { await writer.write(encode(args)); return reply(); }
  function open() {
    return (ready = ready || (async () => {
      sock = connect({ hostname: u.hostname, port: Number(u.port) || 6379 }, { secureTransport: tls ? 'on' : 'off', allowHalfOpen: false });
      writer = sock.writable.getWriter();
      reader = sock.readable.getReader();
      const user = decodeURIComponent(u.username || ''), pass = decodeURIComponent(u.password || '');
      if (pass) await raw(user && user !== 'default' ? ['AUTH', user, pass] : ['AUTH', pass]);
      const db = Number(u.pathname.slice(1));
      if (db) await raw(['SELECT', db]);
    })());
  }
  function cmd(...args) {
    const run = queue.then(() => open()).then(() => raw(args));
    queue = run.catch(() => {});
    return run;
  }
  const num = (v) => (v == null ? null : Number(v));

  return {
    kind: 'redis',
    get: (k) => cmd('GET', k),
    set: (k, v, ttl) => (ttl ? cmd('SET', k, v, 'EX', ttl) : cmd('SET', k, v)),
    setnx: async (k, v) => (await cmd('SET', k, v, 'NX')) === 'OK',
    del: (k) => cmd('DEL', k),
    mget: async (keys) => (keys.length ? cmd('MGET', ...keys) : []),
    expire: (k, ttl) => cmd('EXPIRE', k, ttl),
    async incr(k, ttl) { const n = await cmd('INCR', k); if (n === 1 && ttl) await cmd('EXPIRE', k, ttl); return n; },
    zaddMax: (k, score, m) => cmd('ZADD', k, 'GT', score, m),
    zadd: (k, score, m) => cmd('ZADD', k, score, m),
    zincrby: async (k, by, m) => num(await cmd('ZINCRBY', k, by, m)),
    async ztop(k, n) {
      const a = (await cmd('ZRANGE', k, 0, n - 1, 'REV', 'WITHSCORES')) || [];
      const out = [];
      for (let i = 0; i < a.length; i += 2) out.push({ value: a[i], score: Number(a[i + 1]) });
      return out;
    },
    zrevrank: (k, m) => cmd('ZREVRANK', k, m),
    zscore: async (k, m) => num(await cmd('ZSCORE', k, m)),
    zcard: (k) => cmd('ZCARD', k),
    zrem: (k, m) => cmd('ZREM', k, m),
    zrangebyscore: (k, min, max) => cmd('ZRANGEBYSCORE', k, min, max),
    zremrangebyscore: (k, min, max) => cmd('ZREMRANGEBYSCORE', k, min, max),
    lpush: (k, v) => cmd('LPUSH', k, v),
    ltrim: (k, a, b) => cmd('LTRIM', k, a, b),
    lrange: (k, a, b) => cmd('LRANGE', k, a, b),
    // after the response: say goodbye and close the socket
    async close() {
      if (!sock) return;
      try { await queue; await writer.write(encode(['QUIT'])); } catch (e) { /* closing anyway */ }
      try { await sock.close(); } catch (e) { /* already closed */ }
    },
  };
}
