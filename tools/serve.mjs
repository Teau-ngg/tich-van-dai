// Máy chủ tĩnh nhỏ, chỉ dành cho chính máy này: npm start chạy bản build trong dist, npm run dev chạy thẳng mã nguồn
import http from 'node:http'; import fs from 'node:fs/promises'; import path from 'node:path';
const PORT = 8137, HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]), dist = process.argv[2] === 'dist';
const root = await fs.realpath(path.resolve(import.meta.dirname, '..', dist ? 'dist' : '')).catch(() => null);
if (!root) { console.error('Chưa có bản build, hãy chạy npm run build trước.'); process.exit(1); }
const GAME = /^\/(?:index\.html$|js\/|css\/)/, open = p => !p.split('/').some(x => x.startsWith('.')) && (dist || GAME.test(p)); // không mở tệp ẩn như .git, .env; khi chạy mã nguồn thì chỉ mở đúng phần trình duyệt cần
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
const send = (s, code, body, type = T['.txt']) => { s.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'cross-origin-resource-policy': 'same-origin' }); s.end(body); };
http.createServer(async (q, s) => {
  if (!HOSTS.has(q.headers.host)) return send(s, 403, 'Chỉ mở được qua localhost'); // tên miền lạ trỏ về máy này (DNS rebinding)
  if (q.method !== 'GET' && q.method !== 'HEAD') return send(s, 405, '405');
  try {
    let p = path.posix.normalize(decodeURIComponent(q.url.split('?')[0])); if (p === '/') p = '/index.html';
    if (!open(p)) throw 0; const f = await fs.realpath(path.join(root, p)); if (!f.startsWith(root + path.sep) || !open(f.slice(root.length).replaceAll(path.sep, '/'))) throw 0; // gỡ hết liên kết rồi xét lại lần nữa
    send(s, 200, q.method === 'HEAD' ? '' : await fs.readFile(f), T[path.extname(f)] || 'application/octet-stream');
  } catch { send(s, 404, '404'); }
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}`));
