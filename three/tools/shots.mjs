// Runs the built game in a browser and takes pictures: node tools/shots.mjs <page query> '<script using app, shot(name)>'
// The draw loop is off (?hold); the script moves time itself with run(seconds) and draw().
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../dist/', import.meta.url).pathname, out = process.env.OUT || '/tmp/pw3d/', [W, H] = (process.env.SIZE || '1600x900').split('x').map(Number);
const types = { js: 'text/javascript', html: 'text/html', webp: 'image/webp', mp3: 'audio/mpeg', ogg: 'audio/ogg', ttf: 'font/ttf' };
const srv = createServer(async (q, s) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html'; try { const b = await readFile(root + u); s.setHeader('content-type', types[u.split('.').pop()] || 'application/octet-stream'); s.end(b); } catch { s.statusCode = 404; s.end(); } }).listen(0);
await mkdir(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.env.DPR || 1) });
let bad = 0;
p.on('console', (m) => { if (/GPU stall|willReadFrequently/.test(m.text())) return; if (m.type() === 'error') bad++; if (m.type() !== 'info') console.log(m.type(), m.text().slice(0, 1800)); });
p.on('pageerror', (e) => { bad++; console.log('PAGE ERROR', e.stack?.slice(0, 900)); }); p.on('response', (r) => { if (r.status() >= 400) { bad++; console.log(r.status(), r.url()); } });
await p.exposeFunction('shot', async (n) => { await writeFile(`${out}${n}.jpg`, await p.screenshot({ type: 'jpeg', quality: 90 })); });
await p.goto(`http://localhost:${srv.address().port}/?hold&${process.argv[2] || ''}`);
await p.waitForFunction('window.ready', null, { timeout: 110000 });
await p.evaluate(() => { const L = document.getElementById('loading'); L.hidden = true; window.wait = (ms) => new Promise((r) => setTimeout(r, ms)); window.draw = (dt = .033) => app.draw(dt); window.play = (s) => { for (let t = 0; t < s; t += .05) app.match.frame(.05); }; window.run = (s) => { const m = app.match; for (let t = 0; t < s; t += .1) { for (const a of m.ais) a.update(.1); m.sim.step(); } }; });
const r = await p.evaluate(`(async () => { ${process.argv[3] || 'draw(); await shot("page")'} })()`);
if (r !== undefined) console.log(JSON.stringify(r));
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
