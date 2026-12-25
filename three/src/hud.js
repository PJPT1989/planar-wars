// The interface during a match: resources at the top; map, selection and command card at the bottom;
// life bars drawn over the battlefield; notices, the pause menu and the result.
import { Data, CELL, hasUnit, hasTech, hasBuilding, unitName, buildingName, techName, ageName, costText } from './data.js';
import { IDLE } from './sim.js';
import { WATER, CLIFF, THICKET, PAVING, BRIDGE, RAMP } from './map.js';
import { ICON, techIcon } from './icons.js';
import { portrait } from './portraits.js';

export const KEYS = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'];
const ORDERS = ['Idle', 'Moving', 'Attack-moving', 'Attacking', 'Gathering', 'Returning', 'Building', 'Following'];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const level = (f) => (f > .6 ? '' : f > .3 ? 'mid' : 'low');
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/** A map from above, one point per cell, in the colours of its plane. */
export function mapPicture(map) {
  const n = map.n, t = map.template, c = document.createElement('canvas'), x = c.getContext('2d'), im = x.createImageData(n, n), hex = (h, k = 1) => [1, 3, 5].map((i) => Math.min(255, parseInt(h.slice(i, i + 2), 16) * k));
  c.width = c.height = n;
  const C = { [WATER]: hex(t.water, 1.25), [CLIFF]: hex(t.rock, .8), [THICKET]: hex(t.ground, .52), [PAVING]: hex(t.rock, 1.1), [BRIDGE]: hex(t.rock, 1.1), [RAMP]: hex(t.dirt) }, base = hex(t.ground, .95);
  for (let i = 0; i < n * n; i++) { const q = C[map.cells[i]] || base, k = .94 + .12 * ((i * 7919) % 13) / 13; im.data.set([q[0] * k, q[1] * k, q[2] * k, 255], i * 4); }
  x.putImageData(im, 0, 0);
  return c;
}

export class Hud {
  constructor(m) {
    this.m = m; this.sim = m.sim; this.submenu = ''; this.pings = []; this.t = 0; this.entries = [];
    const el = this.el = document.getElementById('hud'); el.hidden = false;
    el.innerHTML = `<div id="top" class="panel"><span title="Gold">${ICON.gold}<b id="g"></b></span><span title="Aether">${ICON.aether}<b id="a"></b></span><span title="Supply">${ICON.supply}<b id="s"></b></span><span class="age" id="age"></span><span id="clock"></span><button id="mb">Menu</button></div>
      <div id="notes"></div><div id="bottom" class="panel"><canvas id="map" width="320" height="320"></canvas><div id="info"></div><div id="card">${KEYS.map((_, i) => `<button data-i="${i}"></button>`).join('')}</div></div><div id="tip" class="panel" hidden></div><div id="menu" class="mid" hidden></div>`;
    this.$ = (id) => document.getElementById(id);
    this.over = this.$('over'); this.g = this.over.getContext('2d'); this.map = this.$('map'); this.mg = this.map.getContext('2d');
    this.$('mb').onclick = () => this.menu();
    this.buttons = [...el.querySelectorAll('#card button')];
    this.buttons.forEach((b, i) => { b.onclick = (e) => this.press(i, e.shiftKey); b.onmouseenter = () => { this.tipAt = i; this.tip(); }; b.onmouseleave = () => { this.tipAt = -1; this.tip(); }; });
    this.$('info').addEventListener('mousedown', (e) => { const p = e.target.closest('[data-sel],[data-q]'); if (!p) return; if (p.dataset.q) m.issue({ t: 'cancel', id: m.ents()[0].id, i: +p.dataset.q }); else m.select(e.shiftKey ? m.selection.filter((i) => i !== +p.dataset.sel) : [+p.dataset.sel]); });
    const go = (e) => { const r = this.map.getBoundingClientRect(), k = this.sim.map.size / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
    this.map.addEventListener('pointerdown', (e) => {
      const [x, y] = go(e);
      if (e.button === 2) { const ids = m.mine().filter((u) => u.isUnit).map((u) => u.id); if (ids.length) { m.issue({ t: 'move', ids, x, y }); m.view.mark(x, y); m.app.audio.play('order', { gain: .5 }); } } else { this.dragMap = true; this.map.setPointerCapture(e.pointerId); m.view.lookAt(x, y); }
    });
    this.map.addEventListener('pointermove', (e) => { if (this.dragMap) m.view.lookAt(...go(e)); }); this.map.addEventListener('pointerup', () => { this.dragMap = false; }); this.map.addEventListener('contextmenu', (e) => e.preventDefault());
    this.terrain(); this.refresh();
  }

  face(player, role) { const p = this.sim.players[player]; return portrait(p.race, role, Data.TEAM_COLORS[p.color % 4]); }

  dispose() { this.el.innerHTML = ''; this.el.hidden = true; this.g.clearRect(0, 0, this.over.width, this.over.height); }

  // --- command card ---

  /** Twelve slots, each empty or { icon or img, tip, why, run }. */
  list() {
    const out = Array(12).fill(null), { m, sim } = this, me = m.me, race = m.race, mine = m.mine();
    if (!mine.length) return out;
    const tip = (name, sub, c, desc, why = '') => `<b>${esc(name)}</b><em>${esc(sub)}</em>${c ? `<div class="cost">${costText(c)}</div>` : ''}<div class="x">${esc(desc).replace(/\n/g, '<br>')}</div>${why ? `<div class="why">${esc(why)}</div>` : ''}`;
    const units = mine.filter((e) => e.isUnit), workers = units.filter((e) => e.role === 'worker');
    if (units.length) {
      if (this.submenu === 'build' && workers.length) {
        let i = 0;
        for (const r of Data.BUILD_MENU) if (hasBuilding(race, r)) { const why = sim.whyNot(me, 'building', r), d = Data.BUILDINGS[r]; out[i++] = { img: this.face(me, r), tip: tip(buildingName(race, r), d.role, sim.cost(me, 'building', r), d.desc, why), why, on: m.mode === 'build' && m.buildRole === r, run: () => m.beginBuild(r) }; }
        out[11] = { icon: ICON.back, tip: '<b>Back</b>', run: () => { this.submenu = ''; m.setMode(''); } };
        return out;
      }
      if (workers.length) out[0] = { icon: ICON.build, tip: tip('Build', '', null, 'Choose a building, then click where it should stand. Shift keeps placing.'), run: () => { this.submenu = 'build'; } };
      out[4] = { icon: ICON.attack, tip: tip('Attack-move', '', null, 'Click a place: troops walk there and fight whatever they meet.'), on: m.mode === 'amove', run: () => m.setMode('amove') };
      out[5] = { icon: ICON.stop, tip: '<b>Stop</b>', run: () => m.issue({ t: 'stop', ids: units.map((e) => e.id) }) };
      return out;
    }
    const b = mine[0], same = mine.filter((e) => e.role === b.role && e.complete), least = () => same.reduce((x, o) => (o.queue.length < x.queue.length ? o : x));
    if (!b.complete) { out[11] = { icon: ICON.cancel, tip: tip('Cancel construction', '', null, 'Get 75% of the cost back.'), run: () => m.issue({ t: 'cancel', id: b.id }) }; return out; }
    let i = 0;
    for (const r of Data.BUILDINGS[b.role].trains || []) if (hasUnit(race, r)) {
      const why = sim.whyNot(me, 'unit', r), s = sim.stats(me, r), d = Data.UNITS[r];
      out[i++] = { img: this.face(me, r), tip: tip(unitName(race, r) + (s.elite ? ' (elite)' : ''), d.role, sim.cost(me, 'unit', r), `${d.desc}\nLife ${Math.round(s.hp)}, attack ${s.atk}, armour ${s.arm}/${s.parm}. Shift trains five.`, why), why, run: (five) => m.issue({ t: 'train', id: least().id, u: r, n: five ? 5 : 1 }) };
    }
    if (i && b.role !== 'hall') i = Math.max(i, 4);
    const p = sim.players[me];
    for (const k of Data.TECH_ORDER) {
      const d = Data.TECHS[k];
      if (d.at !== b.role || !hasTech(race, k) || p.techs[k] || (d.need && !p.techs[d.need]) || (k === 'tier3' && !p.techs.tier2) || i >= 11) continue;
      const why = sim.whyNot(me, 'tech', k);
      out[i++] = { icon: techIcon(k), tip: tip(techName(race, k), 'Technology', sim.cost(me, 'tech', k), k === 'unique' ? Data.RACES[race].unique_text : d.desc, why), why, run: () => m.issue({ t: 'research', id: least().id, k }) };
    }
    if (b.queue.length) out[11] = { icon: ICON.cancel, tip: tip('Cancel', '', null, 'Takes the last order out of the queue (full refund).'), run: () => m.issue({ t: 'cancel', id: b.id, i: b.queue.length - 1 }) };
    return out;
  }

  refresh() {
    this.entries = this.list();
    this.buttons.forEach((b, i) => {
      const e = this.entries[i], k = e ? (e.img || e.icon) + !!e.why + !!e.on : '';
      if (b._k === k) return;
      b._k = k; b.disabled = !e; b.className = e ? (e.why ? 'no' : '') + (e.on ? ' on' : '') : '';
      b.innerHTML = e ? `${e.img ? `<img src="${e.img}" alt="">` : e.icon}<b>${KEYS[i][3]}</b>` : '';
    });
    this.tip(); this.info();
  }

  press(i, shift) {
    const e = this.entries[i], a = this.m.app.audio;
    if (!e || this.m.paused) return;
    if (e.why) { this.m.refuse(e.why); return; }
    a.play('click', { gain: .5 }); e.run(shift); this.refresh();
  }

  tip() { const e = this.entries[this.tipAt], t = this.$('tip'); t.hidden = !e; if (e && t._h !== e.tip) { t._h = e.tip; t.innerHTML = e.tip; } }

  // --- what is selected ---

  info() {
    const { m, sim } = this, L = m.ents(), box = this.$('info'), col = (o) => (o >= 0 ? Data.TEAM_COLORS[sim.players[o].color % 4] : '#7b6339');
    let h = '';
    const pic = (e) => (e.isResource ? ICON[e.role] : `<img src="${this.face(e.owner, e.role)}" alt="">`);
    if (!L.length) {
      const r = Data.RACES[m.race], idle = sim.list.filter((e) => e.alive && e.owner === m.me && e.role === 'worker' && e.order === IDLE).length;
      h = `<div id="one"><h3>${r.name}</h3><p>${esc(r.motto)}</p><p class="b">${esc(r.bonus_text)}</p>${idle ? `<p class="w">${idle} idle worker${idle > 1 ? 's' : ''} (press period)</p>` : ''}</div>`;
    } else if (L.length > 1) {
      h = `<div class="many">${L.slice(0, 40).map((e) => { const f = e.hp / e.maxHp; return `<div class="por" style="--c:${col(e.owner)}" data-sel="${e.id}">${pic(e)}<div class="hp ${level(f)}"><i style="--w:${Math.round(f * 50) * 2}%"></i></div></div>`; }).join('')}${L.length > 40 ? `<p class="b">+${L.length - 40} more</p>` : ''}</div>`;
    } else {
      const e = L[0], race = e.owner >= 0 ? sim.players[e.owner].race : '', who = e.owner >= 0 ? sim.players[e.owner] : null, f = e.hp / e.maxHp;
      let b = '';
      if (e.isResource) b = `<h3>${Data.RESOURCES[e.role].name}</h3><p>${e.amount} left</p>`;
      else {
        const s = sim.stats(e.owner, e.role);
        b = `<h3>${esc(e.isUnit ? unitName(race, e.role) + (e.elite ? ' (elite)' : '') : buildingName(race, e.role))}</h3><p>${(e.isUnit ? Data.UNITS : Data.BUILDINGS)[e.role].role}, ${Data.RACES[race].name}, ${esc(who.name)}</p><div class="life"><div class="bar ${level(f)}"><i style="--w:${Math.round(f * 100)}%"></i></div>${Math.ceil(e.hp)} / ${Math.round(e.maxHp)}</div>`;
        if (e.isUnit) {
          const bonus = Object.entries(s.bonus).map(([k, v]) => `+${v} vs ${k}`).join(', ');
          b += `<p class="b">Attack ${s.atk} ${s.dmg}, armour ${s.arm}/${s.parm}, speed ${s.speed.toFixed(1)}${s.range > 1 ? `, range ${Math.round(s.range)}` : ''}</p>${bonus ? `<p>Bonus: ${bonus}</p>` : ''}${e.owner === m.me ? `<p class="c">${ORDERS[e.order]}${e.carry ? `, carrying ${e.carry} ${e.carryType}` : ''}</p>` : ''}`;
        } else if (!e.complete) b += `<p class="c">Under construction: ${Math.floor(e.built * 100)}%</p>`;
        else {
          if (s.atk) b += `<p class="b">Attack ${s.atk}, range ${Math.round(s.range)}</p>`;
          const d = Data.BUILDINGS[e.role];
          if (e.owner === m.me && !e.queue.length) b += `<p>${[d.supply ? `Supports ${d.supply} supply.` : '', d.drop ? 'Workers drop resources here.' : ''].join(' ')}</p>`;
          if (e.owner === m.me && e.queue.length) {
            const q0 = e.queue[0];
            b += `<p class="c">${esc(q0.kind === 'unit' ? unitName(race, q0.id) : techName(race, q0.id))}: ${Math.floor(q0.t / q0.total * 100)}%${q0.kind === 'unit' && !q0.reserved ? ' (needs supply)' : ''}</p><div class="que">${e.queue.map((q, i) => `<div class="por" data-q="${i}" title="Click to cancel">${q.kind === 'unit' ? `<img src="${this.face(e.owner, q.id)}" alt="">` : techIcon(q.id)}${i ? '' : `<i style="--w:${Math.round(q.t / q.total * 100)}%"></i>`}</div>`).join('')}</div>`;
          }
        }
      }
      h = `<div class="por" style="--c:${col(e.owner)}">${pic(e)}</div><div id="one">${b}</div>`;
    }
    if (h !== this._info) { this._info = h; box.innerHTML = h; }
  }

  // --- every frame ---

  frame(dt) {
    const { m, sim } = this, p = sim.players[m.me], set = (id, v) => { const e = this.$(id); if (e._v !== v) { e._v = v; e.textContent = v; } };
    set('g', p.gold); set('a', p.aether); set('s', `${p.supply}/${p.cap}`); this.$('s').className = p.supply >= p.cap && p.cap < Data.MAX_SUPPLY ? 'bad' : ''; set('age', ageName(p.race, p.tier)); set('clock', clock(sim.time));
    if ((this.t -= dt) <= 0) { this.t = .2; this.refresh(); this.minimap(); }
    this.pings = this.pings.filter((q) => (q.t += dt) < 3);
    this.overlay();
  }

  /** Life bars of what is hurt or selected, the selection box and the order in hand. */
  overlay() {
    const { g, m, sim } = this, v = m.view, r = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    if (this.over.width !== Math.round(W * r) || this.over.height !== Math.round(H * r)) { this.over.width = Math.round(W * r); this.over.height = Math.round(H * r); }
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H);
    const bar = (x, y, w, h, f, c) => { g.fillStyle = '#000000b8'; g.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2); g.fillStyle = c; g.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, f)), h); };
    for (const e of sim.list) {
      if (!e.alive || e.isResource) continue;
      const sel = (v.selected.has(e.id) && v.selected.size < 9) || v.hover === e.id;
      if ((!sel && e.hp >= e.maxHp - .5 && e.complete) || !v.canSee(e)) continue;
      const hgt = e.isUnit ? ({ cavalry: 3.1, siege: 3.6, flyer: 3.2, champion: 3.4 }[e.role] || 2.6) : Math.min(8, v.batches[`${sim.players[e.owner].race}_${e.role}`]?.model.height || 5) + .4, s = v.screen(e, hgt);
      if (!s.ok || s.x < -40 || s.x > W + 40 || s.y < -10 || s.y > H) continue;
      const w = Math.max(18, (e.isUnit ? 0.75 + e.radius : e.size * 1.35) * s.k), f = e.hp / e.maxHp, foe = sim.enemies(m.me, e.owner);
      bar(s.x, s.y, w, 4, f, foe ? (f > .3 ? '#f0523e' : '#b02a19') : f > .6 ? '#4fdc62' : f > .3 ? '#f5c63d' : '#f0523e');
      if (e.isBuilding && !e.complete) bar(s.x, s.y + 7, w, 3, e.built, '#84cdff');
    }
    if (m.box) { const a = m.press, b = m.mouse, x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(a.x - b.x), h = Math.abs(a.y - b.y); g.fillStyle = '#6dff8b1c'; g.fillRect(x, y, w, h); g.strokeStyle = '#8dffa6d0'; g.lineWidth = 1.5; g.strokeRect(x, y, w, h); }
    if (m.mode && m.mouse.over) { g.font = '700 17px Alegreya, sans-serif'; g.lineWidth = 4; g.strokeStyle = '#000c'; g.fillStyle = m.mode === 'build' ? '#b6ffc0' : '#ff9d8a'; const t = m.mode === 'build' ? buildingName(m.race, m.buildRole) : 'Attack'; g.strokeText(t, m.mouse.x + 18, m.mouse.y - 10); g.fillText(t, m.mouse.x + 18, m.mouse.y - 10); }
  }

  terrain() {
    const n = this.sim.map.n;
    this.ground = mapPicture(this.sim.map);
    this.veil = document.createElement('canvas'); this.veil.width = this.veil.height = n; this.vx = this.veil.getContext('2d'); this.vim = this.vx.createImageData(n, n);
  }

  minimap() {
    const { mg: g, m, sim } = this, N = this.map.width, k = N / sim.map.size, v = m.view, n = sim.n;
    g.imageSmoothingEnabled = true; g.drawImage(this.ground, 0, 0, N, N);
    for (const e of sim.list) if (e.alive && e.isResource) { g.fillStyle = e.role === 'gold' ? '#ffd24d' : '#7fe3ff'; g.fillRect(e.x * k - 2.5, e.y * k - 2.5, 5, 5); }
    for (let i = 0; i < n * n; i++) this.vim.data[i * 4 + 3] = v.seen[i] === 2 ? 0 : v.seen[i] ? 110 : 238;
    this.vx.putImageData(this.vim, 0, 0); g.drawImage(this.veil, 0, 0, N, N);
    for (const e of sim.list) {
      if (!e.alive || e.isResource || !v.canSee(e)) continue;
      const s = e.isBuilding ? e.size * CELL * k : 6; g.fillStyle = '#000'; g.fillRect(e.x * k - s / 2 - 1, e.y * k - s / 2 - 1, s + 2, s + 2); g.fillStyle = Data.TEAM_COLORS[sim.players[e.owner].color % 4]; g.fillRect(e.x * k - s / 2, e.y * k - s / 2, s, s);
    }
    const b = this.$('bottom').getBoundingClientRect().top; g.strokeStyle = '#ffffffd8'; g.lineWidth = 2; g.beginPath();
    for (const [x, y] of [[0, 0], [innerWidth, 0], [innerWidth, b], [0, b]]) { const q = v.ground(x, y); g.lineTo(q.x * k, q.y * k); }
    g.closePath(); g.stroke();
    for (const q of this.pings) { g.strokeStyle = `rgba(255,60,40,${1 - q.t % 1})`; g.lineWidth = 3; g.beginPath(); g.arc(q.x * k, q.y * k, 6 + (q.t % 1) * 28, 0, 6.3); g.stroke(); }
  }

  note(text, cls = '') {
    const box = this.$('notes'), same = [...box.children].find((c) => c.textContent === text);
    if (same) { clearTimeout(same._t); same.remove(); }
    const d = document.createElement('div'); d.textContent = text; d.className = cls; box.append(d);
    while (box.children.length > 4) box.firstChild.remove();
    d._t = setTimeout(() => { d.style.opacity = 0; setTimeout(() => d.remove(), 600); }, 3200);
  }

  alert(x, y) { this.note('You are under attack! (Space to look)', 'alarm'); this.pings.push({ x, y, t: 0 }); }

  // --- waiting, pause and result ---

  wait(on) { const M = this.$('menu'); M.hidden = !on; if (on) M.innerHTML = '<div class="panel menu"><h2>Nearly there</h2><p>Waiting for the other players to load the battlefield.</p></div>'; }

  /** The menu. An online match runs on behind it. */
  menu() {
    const M = this.$('menu'), { m } = this, a = m.app;
    if (m.waiting || m.done) return;
    if (!M.hidden) { M.hidden = true; m.paused = false; return; }
    M.hidden = false; m.paused = true;
    const leave = !m.online ? 'Quit to title' : m.guest ? 'Leave the match' : 'Close the room', note = !m.online ? '' : m.guest ? 'If you leave, the computer takes over your side.' : 'You host this match: if you leave, it ends for everyone.';
    const draw = () => {
      M.innerHTML = `<div class="panel menu"><h2>${m.online ? 'Menu' : 'Paused'}</h2><button class="go" data-k="resume">Resume</button><button data-k="quality">Graphics: ${a.qualityName()}</button><button data-k="sound">Sound: ${a.set.sound ? 'on' : 'off'}</button><button data-k="music">Music: ${a.set.music ? 'on' : 'off'}</button><button data-k="voices">Voices: ${a.set.voices ? 'on' : 'off'}</button><button data-k="quit">${leave}</button>${note ? `<p class="warn">${note}</p>` : ''}<p>${a.help}</p></div>`;
      M.querySelectorAll('button').forEach((b) => { b.onclick = () => { const k = b.dataset.k; a.audio.play('click', { gain: .5 }); if (k === 'resume') this.menu(); else if (k === 'quit') a.leaveMatch(); else { if (k === 'quality') a.setQuality((a.set.quality + 2) % 3, true); else a.toggle(k); draw(); } }; });
    };
    draw();
  }

  result(won) {
    const M = this.$('menu'), S = this.sim, { m } = this, on = !S.over;      // on: the others still fight
    M.hidden = false; this.$('tip').hidden = true; m.paused = false;
    const back = m.online ? (on ? (m.guest ? 'Leave the match' : 'Close the room') : 'Back to the room') : 'Back to title';
    M.innerHTML = `<div class="panel over"><h2>${won ? 'Victory' : 'Defeat'}</h2><p>${on ? 'The war goes on without you.' : `The war lasted ${clock(S.time)}.`}</p><table><tr>${['Player', 'Race', 'Team', 'Trained', 'Killed', 'Lost', 'Razed', 'Gathered', 'Techs'].map((h) => `<th>${h}</th>`).join('')}</tr>${S.players.map((p) => `<tr><td style="--c:${Data.TEAM_COLORS[p.color % 4]}">${esc(p.name)}</td><td>${Data.RACES[p.race].name}</td><td>${p.team + 1}</td>${['trained', 'killed', 'lost', 'razed'].map((k) => `<td>${p.stats[k]}</td>`).join('')}<td>${p.stats.gold + p.stats.aether}</td><td>${p.stats.techs}</td></tr>`).join('')}</table>${on ? '<button class="go" data-k="watch">Watch the rest</button>' : ''}<button class="${on ? '' : 'go'}" data-k="back">${back}</button></div>`;
    M.querySelectorAll('button').forEach((b) => { b.onclick = () => { if (b.dataset.k === 'watch') { M.hidden = true; m.watch(); } else m.app.leaveMatch(); }; });
  }
}
