// Máy chủ tĩnh nhỏ: npm start chạy bản build trong dist, npm run dev chạy thẳng mã nguồn
import http from 'node:http'; import fs from 'node:fs/promises'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..', process.argv[2] || '');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
http.createServer(async (q, s) => {
  try {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
    const f = path.join(root, p); if (!f.startsWith(root)) throw 0;
    const b = await fs.readFile(f);
    s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); s.end(b);
  } catch { s.writeHead(404); s.end('404'); }
}).listen(8137, '127.0.0.1', () => console.log('http://localhost:8137'));
