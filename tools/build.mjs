// Đóng gói game thành MỘT tệp web tự chạy, không cần mạng hay máy chủ: npm install, rồi npm run build → dist/index.html
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { build, transform } from 'esbuild';

const root = path.resolve(import.meta.dirname, '..'), P = (...a) => path.join(root, ...a), KB = s => Math.round(Buffer.byteLength(s) / 1024) + ' KB';
const TARGET = ['chrome111', 'edge111', 'firefox115', 'safari16.4'];

// Phông chữ: tải một lần rồi cất trong fonts/, các lần build sau không cần mạng
async function fonts(html) {
  const cache = P('fonts/fonts.css'); try { return await fs.readFile(cache, 'utf8'); } catch { }
  const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36', get = async u => { const r = await fetch(u, { headers: { 'user-agent': UA } }); if (!r.ok) throw new Error(`Không tải được phông chữ (${r.status}): ${u}`); return r; };
  const faces = new Map(); for (const [, u] of html.matchAll(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/g)) {
    const css = await (await get(u.replaceAll('&amp;', '&'))).text();
    for (const [, set, body] of css.matchAll(/(?:\/\*\s*([\w-]+)\s*\*\/\s*)?@font-face\s*{([^}]+)}/g)) {
      if (set && !['latin', 'latin-ext', 'vietnamese'].includes(set)) continue; const g = k => body.match(new RegExp(k + ':\\s*([^;]+);'))?.[1].trim(), url = body.match(/url\(([^)]+)\)/)[1];
      const f = faces.get(url) || { url, family: g('font-family'), style: g('font-style'), range: g('unicode-range'), w: [] }; f.w.push(+g('font-weight')); faces.set(url, f);
    }
  }
  let out = ''; for (const f of faces.values()) { const b = Buffer.from(await (await get(f.url)).arrayBuffer()).toString('base64'), lo = Math.min(...f.w), hi = Math.max(...f.w); out += `@font-face{font-family:${f.family};font-style:${f.style};font-weight:${lo === hi ? lo : lo + ' ' + hi};font-display:swap;src:url(data:font/woff2;base64,${b}) format("woff2")${f.range ? `;unicode-range:${f.range}` : ''}}\n`; }
  await fs.mkdir(P('fonts'), { recursive: true }); await fs.writeFile(cache, out); return out;
}

const html = await fs.readFile(P('index.html'), 'utf8'), face = await fonts(html);
const css = (await transform(await fs.readFile(P('css/style.css'), 'utf8'), { loader: 'css', minify: true, target: TARGET })).code;
const js = (await build({ entryPoints: [P('js/main.js')], bundle: true, minify: true, write: false, format: 'iife', target: TARGET, legalComments: 'none', charset: 'utf8' })).outputFiles[0].text.replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--');

// Giấy phép của phần đi kèm: ghi vào cuối trang và để nguyên văn trong licenses.txt
const lic = async f => (await fs.readFile(P('licenses', f), 'utf8')).trim(), mit = await lic('MIT-three.js.txt'), ofl = await Promise.all(['OFL-Alegreya.txt', 'OFL-Charm.txt', 'OFL-Yuji-Boku.txt'].map(lic));

// Chính sách của trang: chỉ đoạn mã khớp mã băm này được chạy, không tải hay gửi gì ra ngoài
if (js.includes('\r')) throw new Error('Mã có ký tự xuống dòng lạ, mã băm sẽ lệch');
const csp = `default-src 'none'; script-src 'sha256-${crypto.createHash('sha256').update(js).digest('base64')}'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'`;

const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#141c33"/><path d="M50 12a24 24 0 1 1-36 0 19.5 19.5 0 1 0 36 0z" fill="#dfe6f2"/><path d="M32 13l3.2 9.8L45 26l-9.8 3.2L32 39l-3.2-9.8L19 26l9.8-3.2z" fill="#7fc0ff"/></svg>`;
const head = `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}">\n<meta name="description" content="Tịch Vân Đài: game đối kháng tiên hiệp 3D chạy thẳng trên trình duyệt, dùng card đồ hoạ của máy bạn.">\n<meta name="theme-color" content="#0c0e14">\n<style>${face}${css}</style>`;
const page = html
  .replace(/^.*(?:claude:search|rel="preconnect"|rel="modulepreload"|rel="stylesheet"|type="importmap").*\n/gm, '')
  .replace('<meta charset="utf-8">', m => `${m}\n<meta http-equiv="Content-Security-Policy" content="${csp}">`)
  .replace('</head>', () => head + '\n</head>')
  .replace(/<script type="module" src="js\/main\.js"><\/script>/, () => `<script>${js}</script>`)
  .replace('</html>', () => `</html>\n<!--\nTrang này đóng gói sẵn three.js và ba phông chữ.\n\n${mit}\n\nPhông chữ theo giấy phép SIL Open Font 1.1 (https://openfontlicense.org):\n${ofl.map(t => t.split('\n')[0]).join('\n')}\n-->\n`);
if (/https?:\/\/(?!www\.w3\.org)[^"'\s]+\.(?:js|css|woff2?)/.test(page.replace(js, '')) || /src="js\//.test(page)) throw new Error('Trang vẫn còn trỏ ra tệp bên ngoài');

await fs.mkdir(P('dist'), { recursive: true }); await fs.writeFile(P('dist/index.html'), page); await fs.writeFile(P('dist/licenses.txt'), ['three.js\n\n' + mit, ...ofl].join('\n\n\n==========\n\n\n') + '\n');
console.log(`dist/index.html ${KB(page)} (mã ${KB(js)}, phông chữ ${KB(face)})`);
