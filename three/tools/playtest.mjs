// Plays the built game in a browser with mouse and keyboard, then lets a computer player finish the
// match: node tools/playtest.mjs [picture folder]. Ends with "PLAYTEST ok" or a list of what failed.
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../dist/', import.meta.url).pathname, out = process.argv[2] || '/tmp/pw3d-test/';
const types = { js: 'text/javascript', html: 'text/html', webp: 'image/webp', mp3: 'audio/mpeg', ogg: 'audio/ogg', ttf: 'font/ttf' };
const srv = createServer(async (q, s) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'); try { const b = await readFile(root + u); s.setHeader('content-type', types[u.split('.').pop()] || 'application/octet-stream'); s.end(b); } catch { s.statusCode = 404; s.end(); } }).listen(0);
await mkdir(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), fails = [];
const check = (name, ok, info = '') => { console.log(ok ? 'ok  ' : 'FAIL', name, info); if (!ok) fails.push(name); };
p.on('console', (m) => { if (m.type() === 'error') { fails.push('console error'); console.log('error', m.text().slice(0, 600)); } }); p.on('pageerror', (e) => { fails.push('page error'); console.log(e.stack); });
p.on('response', (r) => { if (r.status() >= 400) { fails.push('missing file'); console.log(r.status(), r.url()); } });

await p.goto(`http://localhost:${srv.address().port}/?hold&q=0&seed=7`);
await p.waitForFunction('window.ready', null, { timeout: 60000 });
const ev = (f, a) => p.evaluate(f, a);
// time stands still between the steps; play(s) runs the game without drawing, pic(n) draws once
await ev(() => { document.getElementById('loading').hidden = true; window.play = (s) => { for (let t = 0; t < s; t += .1) app.match.frame(.1); }; window.mine = (r) => app.match.sim.list.filter((e) => e.alive && e.owner === 0 && e.role === r); });
const play = (s) => ev((x) => window.play(x), s), pic = async (n) => { await ev(() => app.draw(.02)); await p.screenshot({ path: `${out}${n}.jpg`, type: 'jpeg', quality: 88 }); };
const at = (role, i = 0) => ev(([r, k]) => { const e = window.mine(r)[k]; return app.match.view.screen(e, e.isUnit ? 1 : 1.5); }, [role, i]);

await pic('title');
await p.click('text=Codex'); await p.waitForFunction('!app.menu.posing', null, { timeout: 60000 }); await p.click('button:has-text("Troops")'); await pic('codex');
check('the codex shows every race', await ev(() => [...document.querySelectorAll('.tpl tbody tr:first-child img')].filter((i) => i.naturalWidth).length === 4));
await p.click('text=Back'); await p.click('text=Skirmish'); await p.click('text=Ravnican Canals');
await p.selectOption('[data-seat="2"][data-k="kind"]', '1'); await p.selectOption('[data-seat="0"][data-k="race"]', 'avishkar'); await p.selectOption('[data-seat="1"][data-k="race"]', 'ravnica');
for (const i of [1, 2]) await p.selectOption(`[data-seat="${i}"][data-k="team"]`, '0');
check('one team cannot start', await p.isDisabled('text=Start the war')); await p.selectOption('[data-seat="1"][data-k="team"]', '1'); await pic('skirmish');
await p.selectOption('[data-seat="2"][data-k="kind"]', 'closed');
await p.click('text=Start the war');
await p.waitForFunction('app.match && !app.match.demo && !app.busy', null, { timeout: 60000 });
await ev(() => { document.getElementById('loading').hidden = true; });
await play(.3);
check('the match that was chosen', await ev(() => app.match.sim.players.map((x) => x.race).join() === 'avishkar,ravnica' && app.match.cfg.map === 1));

let s = await at('worker'); await p.mouse.click(s.x, s.y);
check('click selects a worker', await ev(() => app.match.mine()[0]?.role === 'worker'));
await p.keyboard.press('q'); await p.keyboard.press('q');
check('build mode', await ev(() => app.match.mode === 'build'));
const spot = await ev(() => { const m = app.match, r = 'house'; for (let y = 120; y < 480; y += 12) for (let x = 300; x < 1000; x += 12) { const c = m.buildCell(x, y); if (m.sim.canPlace(r, c.x, c.y) && m.view.canSee({ x: c.x * 2, y: c.y * 2, owner: 1 })) return { x, y }; } });
await p.mouse.move(spot.x, spot.y); await play(.2); await pic('ghost');
await p.mouse.click(spot.x, spot.y); await play(3);
check('a house is being built', await ev(() => window.mine('house').length === 1));
await pic('building'); await play(45);
check('the house is finished', await ev(() => window.mine('house')[0]?.complete === true));

await p.keyboard.press('h'); await play(.3);
check('H selects the hall', await ev(() => app.match.mine()[0]?.role === 'hall'));
await p.keyboard.press('q'); await play(.4); await p.hover('#card button >> nth=0'); await pic('hall');
check('training', await ev(() => window.mine('hall')[0].queue.length === 1), await ev(() => document.getElementById('info').innerText.replace(/\n/g, ' | ')));
const gold = await ev(() => { const m = app.match, h = window.mine('hall')[0], g = m.sim.list.filter((e) => e.role === 'gold').sort((a, c) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(c.x - h.x, c.y - h.y))[0]; m.view.lookAt((h.x + g.x) / 2, (h.y + g.y) / 2); m.frame(.1); return m.view.screen(g, .5); });
await p.mouse.click(gold.x, gold.y, { button: 'right' }); await play(.2);
check('rally point on the gold', await ev(() => window.mine('hall')[0].hasRally));
await ev(() => app.match.view.lookAt(window.mine('hall')[0].x, window.mine('hall')[0].y)); await play(.2);
await p.mouse.move(20, 60); await p.mouse.down(); await p.mouse.move(700, 300, { steps: 3 }); await p.mouse.move(1260, 500); await play(.1); await pic('drag'); await p.mouse.up(); await play(.1);
check('dragging selects several', await ev(() => app.match.mine().filter((e) => e.isUnit).length > 1), await ev(() => app.match.selection.length));
const before = await ev(() => app.match.sim.players[0].gold);
await ev(() => { const m = app.match, h = window.mine('hall')[0], g = m.sim.list.filter((e) => e.role === 'gold').sort((a, c) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(c.x - h.x, c.y - h.y))[0]; m.select(window.mine('worker').map((e) => e.id)); m.view.lookAt((h.x + g.x) / 2, (h.y + g.y) / 2); });
await play(.1); const g2 = await ev(() => { const h = window.mine('hall')[0], m = app.match, g = m.sim.list.filter((e) => e.role === 'gold').sort((a, c) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(c.x - h.x, c.y - h.y))[0]; return m.view.screen(g, .5); });
await p.mouse.click(g2.x, g2.y, { button: 'right' }); await play(40);
check('workers bring gold home', await ev((x) => app.match.sim.players[0].gold > x, before), await ev(() => app.match.sim.players[0].gold));
await pic('gathering');

await p.keyboard.press('Control+1'); await p.keyboard.press('h'); await p.keyboard.press('1');
check('control groups', await ev(() => app.match.mine().every((e) => e.role === 'worker') && app.match.mine().length > 3));
const r = await p.locator('#map').boundingBox(); await p.mouse.click(r.x + 10, r.y + 10);
check('the map moves the view', await ev(() => app.match.view.at.x < 20));
await p.keyboard.press('Escape'); await pic('menu');
check('Escape pauses', await ev(() => { const t = app.match.sim.time; window.play(1); return app.match.sim.time === t; }));
await p.click('text=Resume'); check('Resume', await ev(() => !app.match.paused));

// a computer player takes over and the match runs to its end
const end = await ev(async () => { const m = app.match, AI = m.ais[0].constructor; m.ais.push(new AI(m.sim, 0, 2)); const t0 = performance.now(); let worst = 0, peak = 0; while (!m.done && m.sim.time < 3000) { const t = performance.now(); for (let k = 0; k < 5; k++) { for (const a of m.ais) a.update(.1); m.sim.step(); } m.frame(.1); worst = Math.max(worst, performance.now() - t); peak = Math.max(peak, m.sim.list.length); if (m.overT < 0 && m.sim.time > 600 && !window.mid && m.sim.list.filter((e) => e.engage && m.view.canSee(e)).length > 20) { window.mid = 1; const e = m.sim.list.find((x) => x.engage && m.view.canSee(x)); m.view.lookAt(e.x, e.y); for (let k = 0; k < 20; k++) m.frame(.05); app.draw(.02); } } return { min: m.sim.time / 60, won: m.sim.players[0].alive, sec: (performance.now() - t0) / 1000, worst, peak, done: m.done }; });
check('the match ends', end.done, JSON.stringify(end)); await pic('result');
check('result table', await p.isVisible('text=The war lasted'));
await p.click('text=Back to title'); await p.waitForFunction('app.match.demo && !app.busy', null, { timeout: 60000 });
check('back at the title', await p.isVisible('text=Skirmish'));
console.log(fails.length ? `PLAYTEST failed: ${fails.join(', ')}` : 'PLAYTEST ok');
await b.close(); srv.close(); process.exit(fails.length ? 1 : 0);
