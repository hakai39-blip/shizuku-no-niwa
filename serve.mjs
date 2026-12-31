// 手元確認用サーバー:  node serve.mjs  → 同じWi-Fiのスマホからも開ける
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), port = +process.env.PORT || 5230;
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
http.createServer((q, s) => {
  let p; try { p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); } catch { s.writeHead(400).end(); return; }
  if (p !== root && !p.startsWith(root + path.sep)) { s.writeHead(403).end(); return; }
  if (p.endsWith(path.sep) || p === root) p = path.join(p, 'index.html');
  if (!T[path.extname(p)]) { s.writeHead(404).end(); return; }
  fs.readFile(p, (e, b) => e ? s.writeHead(404).end('not found') : s.writeHead(200, { 'content-type': T[path.extname(p)], 'cache-control': 'no-cache' }).end(b));
}).listen(port, () => { console.log(`このPC:   http://localhost:${port}/`); for (const l of Object.values(os.networkInterfaces()).flat()) if (l.family === 'IPv4' && !l.internal) console.log(`スマホ:   http://${l.address}:${port}/`); });
