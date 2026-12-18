// Minimal static server for local preview: node serve.mjs [port] [folder, default site]
// Like GitHub Pages, it sends text files gzip-compressed, so download sizes measured here match the live site.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
const root = process.argv[3] ? normalize(process.argv[3]) : join(fileURLToPath(new URL('.', import.meta.url)), 'site');
const port = Number(process.argv[2]) || 5173;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.xml': 'application/xml' };
createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = normalize(join(root, p));
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(file), type = TYPES[extname(file)] || 'application/octet-stream';
    if (/^(text|application\/(json|xml)|image\/svg)/.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      res.writeHead(200, { 'Content-Type': type, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' }).end(gzipSync(body, { level: 6 }));
    } else res.writeHead(200, { 'Content-Type': type }).end(body);
  } catch {
    // like GitHub Pages: an address that does not exist shows site/404.html
    const page = await readFile(join(root, '404.html')).catch(() => 'Not found');
    res.writeHead(404, { 'Content-Type': typeof page === 'string' ? 'text/plain' : TYPES['.html'] }).end(page);
  }
}).listen(port, () => console.log(`SahelTech preview: http://localhost:${port}`));
