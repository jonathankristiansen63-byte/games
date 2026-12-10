// Tax Games on Cloudflare: one Worker serves the site's files and runs the API (/api/*).
// Settings are in wrangler.jsonc. Add REDIS_URL as a secret in the Worker's settings (Variables and Secrets).
// Without it the API keeps data in memory, which Cloudflare forgets often: fine for a test, not for players.
import { connect } from 'cloudflare:sockets';
import core from './server/core.js';
import { respStore } from './server/resp.js';

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname !== '/api' && !url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);

    const db = env.REDIS_URL ? respStore(env.REDIS_URL, connect) : null;
    const body = req.method === 'POST' ? await req.text() : '';
    const ip = req.headers.get('cf-connecting-ip') || '?';
    const r = await core.dispatch(req.method, url.pathname, Object.fromEntries(url.searchParams), body, ip, db);
    if (db) ctx.waitUntil(db.close());
    return new Response(r.status === 204 ? null : r.body, { status: r.status, headers: r.headers });
  },
};
