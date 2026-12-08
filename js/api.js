// Friminutt API client. Finds the server (config.js, or /api on this site), then get/post JSON with a timeout.
// Everything that uses it falls back to this browser when there's no server or no internet.
(function () {
  'use strict';
  const timed = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
  const bases = [];
  if (window.FRIMINUTT_API) bases.push(String(window.FRIMINUTT_API).replace(/\/+$/, ''));
  if (location.protocol.startsWith('http')) bases.push(location.origin);
  let base = null, store = '';
  const A = {
    get on() { return !!base; },
    get store() { return store; },
    // resolves true when a server answered
    ready: (async () => {
      for (const b of bases) {
        try {
          const r = await timed(fetch(b + '/api/health', { cache: 'no-store' }), 4000);
          if (r.ok) { const j = await r.json(); if (j && j.ok) { base = b; store = j.store; return true; } }
        } catch (e) { /* try the next one */ }
      }
      return false;
    })(),
    async get(route, q) {
      if (!(await A.ready)) throw new Error('offline');
      const qs = q ? '?' + new URLSearchParams(q).toString() : '';
      const r = await timed(fetch(base + '/api/' + route + qs, { cache: 'no-store' }), 7000);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(j.error || 'HTTP ' + r.status), { status: r.status });
      return j;
    },
    async post(route, body) {
      if (!(await A.ready)) throw new Error('offline');
      const r = await timed(fetch(base + '/api/' + route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }), 7000);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(j.error || 'HTTP ' + r.status), { status: r.status });
      return j;
    },
    // fire-and-forget that survives closing the tab
    beacon(route, body) {
      if (!base) return false;
      try { return navigator.sendBeacon(base + '/api/' + route, JSON.stringify(body)); } catch (e) { return false; }
    },
  };
  window.Api = A;
})();
