// Stands in for the redis package on Cloudflare (see "alias" in wrangler.jsonc).
// worker.js passes its own Redis client (server/resp.js), so this is never used there.
module.exports = {
  createClient() { throw new Error('On Cloudflare, worker.js connects to Redis with server/resp.js'); },
};
