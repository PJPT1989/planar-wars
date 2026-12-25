// Two or more browsers' worth of pages play one online match, each side played by a computer player:
// node tools/nettest.mjs [picture folder] [game minutes] [map] [guests]. Afterwards every page's copy of the match
// must be the same, a guest that leaves is replaced by the computer, and a host that leaves ends the match.
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../dist/', import.meta.url).pathname, [out = '/tmp/pw3d-net/', minutes = 4, map = 0, guests = 1] = process.argv.slice(2);
const types = { js: 'text/javascript', html: 'text/html', webp: 'image/webp', mp3: 'audio/mpeg', ogg: 'audio/ogg', ttf: 'font/ttf' };
const srv = createServer(async (q, s) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'); try { const b = await readFile(root + u); s.setHeader('content-type', types[u.split('.').pop()] || 'application/octet-stream'); s.end(b); } catch { s.statusCode = 404; s.end(); } }).listen(0);
await mkdir(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-features=WebRtcHideLocalIpsWithMdns', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }), fails = [], pages = [];
const check = (name, ok, info = '') => { console.log(ok ? 'ok  ' : 'FAIL', name, info); if (!ok) fails.push(name); };
const open = async (who, args) => {
  const p = await ctx.newPage(); pages.push(p);
  p.on('console', (m) => { if (m.type() === 'error' || /signalling/.test(m.text())) { fails.push('console'); console.log(who, m.text().slice(0, 500)); } }); p.on('pageerror', (e) => { fails.push('page error'); console.log(who, e.stack); });
  await p.goto(`http://localhost:${srv.address().port}/?hold&q=0&seed=7&pwnet=${args}`);
  await p.waitForFunction('window.ready', null, { timeout: 100000 });
};
const people = +guests + 1;
await open('host', `host=TEST1,start=${people}`);
await pages[0].evaluate((m) => { app.net.setMap(m); for (let i = 1; i < 4; i++) app.net.setSeat(i, 'open'); }, +map);
for (let i = 0; i < guests; i++) await open('guest', 'join=TEST1');
await Promise.all(pages.map((p) => p.waitForFunction('app.match?.online && !app.busy && !app.match.waiting', null, { timeout: 100000 })));
check('everyone is in the match', true);

// nothing is drawn; a timer steps every page, and a computer player gives the orders of its side
await Promise.all(pages.map((p, i) => p.evaluate((host) => {
  const m = app.match, AI = m.constructor.AI, sim = m.sim;
  document.getElementById('loading').hidden = true;
  if (!host) sim.command = (who, c) => app.net.command(c);
  m.bot = new AI(sim, m.me, 1); m.speed = host ? 6 : 1; let last = performance.now();
  window.stepper = setInterval(() => { const t = performance.now(), dt = Math.min(1, (t - last) / 1000), was = sim.time; last = t; if (app.match !== m) return; m.advance(dt, 30); m.bot.update(sim.time - was); }, 60);
}, i === 0)));
const until = (t) => pages[0].waitForFunction((x) => app.match.sim.time > x || app.match.sim.over, t, { timeout: 280000, polling: 200 });
await until(minutes * 60);
await pages[0].evaluate(() => { app.match.advance = () => {}; app.net.send(app.match.sim); });
await new Promise((r) => setTimeout(r, 1500));
const tell = () => { const s = app.match.sim; return { line: JSON.stringify([s.time.toFixed(1), s.players.map((p) => [p.name, p.race, p.team, p.gold, p.aether, p.supply, p.cap, p.tier, Object.keys(p.techs).length, p.alive]), ['hall', 'house', 'barracks', 'worker', 'infantry', 'spear', 'archer'].map((r) => s.list.filter((e) => e.role === r).length), s.list.length, Math.round(s.list.reduce((a, e) => a + e.x + e.y, 0))]), me: app.match.me, bytes: app.net.bytes, mine: s.list.filter((e) => e.owner === app.match.me).length }; };
const told = await Promise.all(pages.map((p) => p.evaluate(tell)));
console.log(told[0].line, 'snapshot', told[0].bytes, 'bytes');
told.slice(1).forEach((t, i) => check(`guest ${i + 1} sees the same match`, t.line === told[0].line, t.line === told[0].line ? '' : t.line));
check('guests give orders', told.slice(1).every((t) => t.mine > 12), told.map((t) => t.mine).join(' '));
for (const [i, p] of pages.entries()) { await p.evaluate(() => { const m = app.match, h = m.sim.list.find((e) => e.owner === m.me && e.role === 'hall') || m.sim.list[0]; clearInterval(window.stepper); m.view.lookAt(h.x, h.y); m.frame(.1); app.draw(.05); }); await p.screenshot({ path: `${out}${i ? 'guest' + i : 'host'}.jpg`, type: 'jpeg', quality: 88 }); }

if (!await pages[0].evaluate(() => app.match.sim.over)) {
  await pages[0].evaluate(() => { delete app.match.advance; });
  if (guests > 1) {
    await pages.pop().close();
    await pages[0].waitForFunction(() => app.match.sim.players.filter((p) => p.ai >= 0).length === 1, null, { timeout: 45000 }); check('the computer takes over from a guest who left', true);
    await pages[0].evaluate(() => app.match.advance(.3)); await pages[1].waitForFunction(() => { app.match.advance(.1); return app.match.sim.players.some((p) => / \(computer\)$/.test(p.name)); }, null, { timeout: 10000 }); check('the other guest is told', true);
  }
  // the host gives up: its people are gone, the match goes on, then ends and everyone is back in the room
  await pages[0].evaluate(() => { app.match.sim.command(app.match.me, { t: 'resign' }); for (let k = 0; k < 12; k++) app.match.advance(.1); });
  await pages[0].evaluate(() => { for (let k = 0; k < 40; k++) app.match.frame(.1); app.draw(.02); }); await pages[0].screenshot({ path: `${out}beaten.jpg`, type: 'jpeg', quality: 88 });
  if (guests > 1) { check('beaten, but the others go on', await pages[0].isVisible('text=Watch the rest')); await pages[0].click('text=Watch the rest'); await pages[0].evaluate((last) => { const s = app.match.sim; s.players.forEach((p, i) => { if (i !== last) s.defeat(i); }); for (let k = 0; k < 12; k++) app.match.advance(.1); for (let k = 0; k < 40; k++) app.match.frame(.1); }, told[1].me); }
  for (const p of pages.slice(1)) await p.evaluate(async () => { for (let k = 0; k < 40; k++) { app.match.frame(.1); await new Promise((r) => setTimeout(r, 20)); } app.draw(.02); }); await pages[1].screenshot({ path: `${out}won.jpg`, type: 'jpeg', quality: 88 });
  check('the last guest wins', await pages[1].isVisible('text=Victory'));
  await Promise.all(pages.map((p) => p.click('text=Back to the room'))); await Promise.all(pages.map((p) => p.waitForFunction('app.match.demo && !app.busy', null, { timeout: 90000 })));
  check('back in the room', (await Promise.all(pages.map((p) => p.isVisible('text=Room TEST1')))).every(Boolean));
  await pages[0].click('text=Leave'); await pages[1].waitForFunction(() => app.net.role === '' && /host left/.test(document.getElementById('title').textContent), null, { timeout: 45000 }); check('the room closes with its host', true);
}
console.log(fails.length ? `NETTEST failed: ${fails.join(', ')}` : 'NETTEST ok');
await b.close(); srv.close(); process.exit(fails.length ? 1 : 0);
