// Pictures of models while making them: node tools/lab.mjs out.png '<json for show() in src/lab.js>' [more pairs]
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('..', import.meta.url).pathname;
await build({ entryPoints: [root + 'src/lab.js'], bundle: true, format: 'esm', outfile: root + 'build/lab.js', logLevel: 'error' });
const srv = createServer(async (q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  try { if (u === '/') { s.setHeader('content-type', 'text/html'); s.end('<!doctype html><script type="module" src="/lab.js"></script>'); return; } s.setHeader('content-type', u.endsWith('.js') ? 'text/javascript' : 'application/octet-stream'); s.end(await readFile(u === '/lab.js' ? root + 'build/lab.js' : root + 'public' + u)); } catch { s.statusCode = 404; s.end(); }
}).listen(0);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1500, height: 900 } });
p.on('console', (m) => { if (m.type() !== 'info' && !/GPU stall/.test(m.text())) console.log(m.text().slice(0, 1500)); }); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto(`http://localhost:${srv.address().port}/`);
await p.waitForFunction('window.labReady');
const a = process.argv.slice(2);
for (let i = 0; i < a.length; i += 2) {
  await p.evaluate((o) => window.show(o), JSON.parse(a[i + 1]));
  const url = await p.evaluate(() => document.querySelector('canvas').toDataURL('image/jpeg', .92));
  await writeFile(a[i], Buffer.from(url.split(',')[1], 'base64'));
}
await b.close(); srv.close();
