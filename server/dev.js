// Local test server: the games + the API on one port. `node server/dev.js` then open http://localhost:3000
// Without REDIS_URL it keeps scores in memory. To test with your Redis, put REDIS_URL=... in server/.env (never commit it).
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

try {
  for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch (e) { /* no .env */ }

const { handle } = require('./core');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.txt': 'text/plain', '.wasm': 'application/wasm' };
const port = Number(process.env.PORT) || 3000;

http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/api' || p.startsWith('/api/')) return handle(req, res);
  let file = path.normalize(path.join(ROOT, p.endsWith('/') ? p + 'index.html' : p));
  try { if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html'); } catch (e) { /* not found below */ }
  if (!file.startsWith(ROOT) || file.includes(path.sep + '.') || file.includes(path.sep + 'server' + path.sep) || file.includes('node_modules')) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) {
      // like Netlify: a missing page gets 404.html
      if (path.extname(file) && path.extname(file) !== '.html') { res.writeHead(404); return res.end('not found'); }
      return fs.readFile(path.join(ROOT, '404.html'), (e2, page) => { res.writeHead(404, { 'Content-Type': 'text/html' }); res.end(e2 ? 'not found' : page); });
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).listen(port, () => console.log(`Tax Games on http://localhost:${port}  (storage: ${process.env.REDIS_URL ? 'redis' : 'memory'})`));
