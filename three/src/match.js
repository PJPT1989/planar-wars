// One running match: steps the Sim and the computer players, and turns the mouse and keyboard into
// commands. Left click or drag selects, right click orders; the command card's keys are
// Q W E R / A S D F / Z X C V; see HELP in main.js for the rest.
import { Data, CELL, techName, buildingName } from './data.js';
import { Sim, STEP, IDLE } from './sim.js';
import { AI } from './ai.js';
import { View } from './view.js';
import { Hud, KEYS } from './hud.js';
import { apply } from './snapshot.js';

const ROLE_RANK = ['champion', 'caster', 'flyer', 'siege', 'cavalry', 'infantry', 'spear', 'archer', 'worker'];

export class Match {
  static AI = AI;
  /** cfg: { map, seed, players, me (-1 for the title's demo), online, guest (the host runs the Sim) } */
  constructor(app, cfg) {
    this.app = app; this.cfg = cfg; this.me = cfg.me; this.demo = cfg.me < 0; this.online = !!cfg.online; this.guest = !!cfg.guest; this.net = cfg.online ? app.net : null; this.snaps = []; this.waiting = this.online;
    this.sim = new Sim(cfg.map, cfg.seed, cfg.players, (e) => { this.event(e); if (this.online && !this.guest) this.net.forward(this.sim, e); });
    this.ais = this.guest ? [] : this.sim.players.filter((p) => p.ai >= 0).map((p) => new AI(this.sim, p.index, p.ai));
    this.view = new View(app.renderer, this.sim, this.me, this.demo ? null : app.audio);
    this.acc = 0; this.alpha = 0; this.speed = 1; this.paused = false; this.selection = []; this.groups = {}; this.mode = ''; this.overT = -1; this.mouse = { x: -1, y: -1, over: false }; this.keys = new Set(); this.lastClick = 0; this.lastGroup = [0, 0];
    this.race = this.me >= 0 ? this.sim.players[this.me].race : '';
    const n = 160 / 1; app.audio.dark = (x, z) => { const s = this.view.world.stain, i = Math.min(159, Math.max(0, z | 0)) * n + Math.min(159, Math.max(0, x | 0)); return s[i * 2 + 1] > .3 ? 1 : 0; };
    app.audio.quiet = this.demo; app.audio.map = Data.MAPS[cfg.map].id;
  }

  begin() { if (!this.demo) { this.hud = new Hud(this); this.bind(); if (this.waiting) this.hud.wait(true); } }

  /** Online: everyone has loaded. */
  go() { this.waiting = false; this.acc = 0; this.hud?.wait(false); }

  issue(cmd) { if (this.me < 0) return; if (this.guest) this.net.command(cmd); else this.sim.command(this.me, cmd); }

  // --- online ---

  /** Host: an order from a guest, for the side that is theirs. */
  guestCommand(peer, cmd) { const i = this.cfg.players.findIndex((p) => p.peer === peer); if (i >= 0 && this.sim.players[i].ai < 0 && !this.waiting && cmd && typeof cmd === 'object') this.sim.command(i, cmd); }

  /** Host: a computer player takes over from someone who left. */
  peerLeft(peer) {
    const p = this.sim.players[this.cfg.players.findIndex((x) => x.peer === peer)];
    if (!p || p.ai >= 0 || !p.alive) return;
    const e = { t: 'notice', p: -1, text: `${p.name} left. The computer takes over.` };
    p.ai = 1; p.name += ' (computer)'; this.ais.push(new AI(this.sim, p.index, 1)); this.event(e); this.net.forward(this.sim, e);
  }

  /** Runs the match for dt seconds, whether or not anything is drawn. */
  advance(dt, most = 6) {
    if (this.waiting) return;
    this.acc += dt * this.speed;
    if (this.guest) {                            // plays the host's snapshots back at an even pace, a little faster when they pile up
      if (this.snaps.length > 8) this.snaps.splice(0, this.snaps.length - 2);
      if (this.snaps.length > 2) this.acc += dt * .2;
      while (this.acc >= STEP && this.snaps.length) { apply(this.sim, this.snaps.shift()); this.acc -= STEP; }
      this.acc = Math.min(this.acc, STEP);
    } else {
      let k = 0;
      while (this.acc >= STEP && k < most) { for (const a of this.ais) a.update(STEP); this.sim.step(); this.acc -= STEP; k++; if (this.online) this.net.send(this.sim); }
      if (k >= most) this.acc = 0;
    }
    this.alpha = this.acc / STEP;
  }

  frame(dt) {
    if (!this.paused || this.online) this.advance(Math.min(dt, .25));
    const v = this.view;
    if (this.demo) { this.demoCamera(dt); v.update(dt, this.alpha); return; }
    this.selection = this.selection.filter((id) => { const e = this.sim.get(id); return e?.alive && (e.owner === this.me || v.canSee(e)); });
    v.selected = new Set(this.selection);
    this.cameraKeys(dt);
    const m = this.mouse, on = m.over && !this.paused;
    v.ghost = null;
    if (this.mode === 'build' && on) { const c = this.buildCell(m.x, m.y); v.ghost = { race: this.race, role: this.buildRole, cx: c.x, cy: c.y, ok: this.sim.canPlace(this.buildRole, c.x, c.y) }; }
    v.hover = on && !this.box ? v.entAt(m.x, m.y)?.id || 0 : 0;
    v.update(dt, this.alpha, !this.paused);
    if (this.overT >= 0 && (this.overT += dt) > 2.2 && !this.done) { this.done = true; const won = this.won(); this.app.audio.play(won ? 'win' : 'lose', { gain: .8, late: 3 }); this.hud.result(won); }
    this.hud.frame(dt);
  }

  won() { return this.sim.over ? this.sim.winner === this.sim.team(this.me) : this.sim.players[this.me].alive; }

  /** Beaten, but the others fight on: look around freely until it ends. */
  watch() { this.watching = true; this.done = false; this.overT = -1; this.select([]); this.view.reveal(); }

  /** The title's camera drifts over the busiest part of a battle between two computer players. */
  demoCamera(dt) {
    const v = this.view, t = v.time;
    if ((this.camT = (this.camT ?? 0) - dt) <= 0) {
      this.camT = 9;
      const u = this.sim.list.filter((e) => e.isUnit && e.role !== 'worker'), hot = u.filter((e) => e.engage || this.sim.get(e.target)?.isBuilding), list = hot.length > 3 ? hot : this.sim.list.filter((e) => e.isBuilding);
      let best = null, bn = -1;
      for (let k = 0; k < 12; k++) { const e = list[Math.floor(Math.random() * list.length)]; if (!e) continue; const n = list.filter((o) => Math.hypot(o.x - e.x, o.y - e.y) < 12).length; if (n > bn) { bn = n; best = e; } }
      if (best) this.camTo = { x: best.x - 7, z: best.y + 3 };
    }
    if (this.camTo) { const k = 1 - Math.exp(-dt * .45); v.at.x += (this.camTo.x - v.at.x) * k + Math.sin(t * .11) * dt * .5; v.at.z += (this.camTo.z - v.at.z) * k; }
    v.zoomTo = 27 + 3 * Math.sin(t * .13);
  }

  cameraKeys(dt) {
    const k = this.keys, m = this.mouse;
    let x = (k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0), z = (k.has('ArrowDown') ? 1 : 0) - (k.has('ArrowUp') ? 1 : 0);
    if (m.inside && !this.panning && document.hasFocus()) { if (m.x <= 3) x--; else if (m.x >= innerWidth - 4) x++; if (m.y <= 3) z--; else if (m.y >= innerHeight - 4) z++; }
    if (!x && !z) return;
    const s = this.view.zoom * 1.05 * dt / Math.hypot(x, z); this.view.pan(x * s, z * s);
  }

  bind() {
    const c = this.app.canvas, stop = this.unbind = new AbortController(), o = { signal: stop.signal };
    const at = (e) => { this.mouse = { x: e.clientX, y: e.clientY, over: e.target === c, inside: true }; };
    addEventListener('pointermove', (e) => {
      const p = this.mouse; at(e);
      if (this.panning) { const k = this.view.zoom * .0013; this.view.pan(-(e.clientX - p.x) * k, -(e.clientY - p.y) * k); }
      if (this.press && !this.box && Math.hypot(e.clientX - this.press.x, e.clientY - this.press.y) > 7) this.box = true;
    }, o);
    document.addEventListener('pointerleave', () => { this.mouse.inside = false; }, o);
    c.addEventListener('pointerdown', (e) => {
      at(e); c.focus(); if (this.paused || this.done || this.waiting) return;
      c.setPointerCapture(e.pointerId);
      if (e.button === 1) { this.panning = true; e.preventDefault(); return; }
      if (e.button === 2) { if (this.mode) this.setMode(''); else this.order(e.clientX, e.clientY, false); return; }
      if (e.button) return;
      if (this.mode === 'build') { this.place(e.clientX, e.clientY, e.shiftKey); return; }
      if (this.mode === 'amove') { this.order(e.clientX, e.clientY, true); if (!e.shiftKey) this.setMode(''); return; }
      this.press = { x: e.clientX, y: e.clientY };
    }, o);
    addEventListener('pointerup', (e) => {
      if (e.button === 1) this.panning = false;
      if (e.button || !this.press) return;
      const p = this.press, box = this.box; this.press = null; this.box = false;
      if (box) this.boxSelect(Math.min(p.x, e.clientX), Math.min(p.y, e.clientY), Math.max(p.x, e.clientX), Math.max(p.y, e.clientY), e.shiftKey); else { const t = performance.now(); this.click(e.clientX, e.clientY, e.shiftKey, t - this.lastClick < 320); this.lastClick = t; }
    }, o);
    c.addEventListener('contextmenu', (e) => e.preventDefault(), o);
    addEventListener('wheel', (e) => { if (e.target === c) this.view.zoomTo *= Math.exp(Math.sign(e.deltaY) * Math.min(.14, Math.abs(e.deltaY) * .0014)); }, { ...o, passive: true });
    addEventListener('keydown', (e) => { if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); if (e.repeat) return; this.keys.add(e.code); this.key(e); }, o);
    addEventListener('keyup', (e) => this.keys.delete(e.code), o);
    addEventListener('blur', () => { this.keys.clear(); this.mouse.inside = false; this.panning = false; }, o);
  }

  key(e) {
    const c = e.code, h = this.hud, a = this.app, hall = () => this.sim.list.find((x) => x.alive && x.owner === this.me && x.role === 'hall');
    if (this.done) return;
    if (c === 'Escape' || c === 'F10') { e.preventDefault(); if (c === 'Escape' && this.mode) this.setMode(''); else if (c === 'Escape' && h.submenu && !this.paused) { h.submenu = ''; h.refresh(); } else h.menu(); return; }
    if (c === 'KeyL') { a.setQuality((a.set.quality + 2) % 3, true); h.note('Graphics: ' + a.qualityName()); return; }
    if (c === 'KeyM' && !e.ctrlKey) { a.toggle('sound'); h.note(a.set.sound ? 'Sound on' : 'Sound off'); return; }
    if (c === 'KeyN' && !e.ctrlKey) { a.toggle('music'); h.note(a.set.music ? 'Music on' : 'Music off'); return; }
    if (this.paused) return;
    const d = c.match(/^Digit(\d)$/);
    if (d) {
      const n = d[1];
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); this.groups[n] = [...this.selection]; h.note(`Group ${n} set`); } else if (this.groups[n]) {
        this.select(this.groups[n].filter((id) => this.sim.get(id)?.alive)); this.say('select');
        if (this.lastGroup[0] === n && performance.now() - this.lastGroup[1] < 400 && this.selection.length) { const f = this.sim.get(this.selection[0]); this.view.lookAt(f.x, f.y); }
        this.lastGroup = [n, performance.now()];
      }
      return;
    }
    if (c === 'KeyH') { const x = hall(); if (x) { this.select([x.id]); this.view.lookAt(x.x, x.y); } return; }
    if (c === 'Period' || c === 'Home') { this.idleWorker(); return; }
    if (c === 'Space') { if (this.lastAlert) this.view.lookAt(this.lastAlert.x, this.lastAlert.y); return; }
    if (/^(Equal|NumpadAdd|Minus|NumpadSubtract)$/.test(c)) { if (this.online) { h.note('Online matches run at normal speed'); return; } this.speed = Math.min(3, Math.max(.5, this.speed * (/Equal|Add/.test(c) ? 1.5 : 1 / 1.5))); if (Math.abs(this.speed - 1) < .1) this.speed = 1; h.note(`Speed x${this.speed.toFixed(1)}`); return; }
    const i = KEYS.indexOf(c); if (i >= 0 && !e.ctrlKey && !e.metaKey) h.press(i, e.shiftKey);
  }

  setMode(m) { this.mode = m; document.body.className = m; this.hud.refresh(); }

  // --- selecting ---

  ents() { return this.selection.map((id) => this.sim.get(id)).filter((e) => e?.alive); }
  mine() { return this.ents().filter((e) => e.owner === this.me); }

  select(ids) { this.selection = ids; if (this.mode && !this.mine().some((e) => e.isUnit)) this.mode = document.body.className = ''; this.hud.submenu = ''; this.hud.refresh(); }

  say(event) { const roles = this.mine().filter((e) => e.isUnit).map((e) => e.role), r = ROLE_RANK.find((x) => roles.includes(x)); if (r) this.app.audio.say(this.race, r, event); }

  click(x, y, add, twice) {
    const e = this.view.entAt(x, y), a = this.app.audio;
    if (!e) { if (!add) this.select([]); return; }
    if (twice && e.owner === this.me) this.select(this.view.entsIn(0, 0, innerWidth, innerHeight).filter((o) => o.owner === this.me && o.role === e.role).map((o) => o.id));
    else if (add && e.owner === this.me) { const s = this.mine().map((o) => o.id); this.select(s.includes(e.id) ? s.filter((i) => i !== e.id) : [...s, e.id]); return; } else this.select([e.id]);
    a.play('tick', { gain: .5 }); if (e.owner === this.me && e.isUnit) this.say('select');
  }

  boxSelect(x0, y0, x1, y1, add) {
    const all = this.view.entsIn(x0, y0, x1, y1).filter((e) => e.owner === this.me), u = all.filter((e) => e.isUnit), ids = (u.length ? u : all.filter((e) => e.isBuilding)).map((e) => e.id);
    if (ids.length || !add) this.select(add ? [...new Set([...this.selection, ...ids])] : ids);
    if (u.length) { this.app.audio.play('tick', { gain: .5 }); this.say('select'); }
  }

  idleWorker() {
    const idle = this.sim.list.filter((e) => e.alive && e.owner === this.me && e.role === 'worker' && e.order === IDLE);
    if (!idle.length) { this.hud.note('No idle workers'); return; }
    const e = idle[(idle.findIndex((w) => w.id === this.selection[0]) + 1) % idle.length];
    this.select([e.id]); this.view.lookAt(e.x, e.y);
  }

  // --- ordering ---

  order(px, py, attack) {
    const mine = this.mine(), units = mine.filter((e) => e.isUnit), t = this.view.entAt(px, py), g = this.view.ground(px, py), a = this.app.audio;
    if (!mine.length) return;
    a.play('order', { gain: .55 });
    if (!units.length) { const at = t?.isResource ? t : g; this.issue({ t: 'rally', ids: mine.map((e) => e.id), x: at.x, y: at.y }); this.view.mark(at.x, at.y); return; }
    const ids = units.map((e) => e.id), foe = t && this.sim.enemies(this.me, t.owner);
    if (t && !(attack && t.owner === this.me)) {
      this.issue(attack && !foe ? { t: 'amove', ids, x: t.x, y: t.y } : { t: 'target', ids, id: t.id }); this.view.mark(t.x, t.y, foe); this.say(foe ? 'attack' : 'move');
      return;
    }
    this.issue({ t: attack ? 'amove' : 'move', ids, x: g.x, y: g.y }); this.view.mark(g.x, g.y, attack); this.say(attack ? 'attack' : 'move');
  }

  buildCell(px, py) { const g = this.view.ground(px, py), s = Data.BUILDINGS[this.buildRole].size; return { x: Math.floor((g.x - s + 1) / CELL), y: Math.floor((g.y - s + 1) / CELL) }; }

  beginBuild(role) {
    const why = this.sim.whyNot(this.me, 'building', role);
    if (why) { this.refuse(why); return; }
    this.buildRole = role; this.setMode('build');
  }

  place(px, py, keep) {
    const c = this.buildCell(px, py), why = this.sim.whyNot(this.me, 'building', this.buildRole);
    if (!this.sim.canPlace(this.buildRole, c.x, c.y)) { this.refuse('Cannot build there.'); return; }
    if (why) { this.refuse(why); this.setMode(''); return; }
    this.issue({ t: 'build', ids: this.mine().filter((e) => e.role === 'worker').map((e) => e.id), b: this.buildRole, cx: c.x, cy: c.y });
    this.app.audio.play('place', { gain: .8 }); this.app.audio.say(this.race, 'worker', 'move');
    if (!keep) { this.hud.submenu = ''; this.setMode(''); }
  }

  refuse(why) { this.hud.note(why); this.app.audio.play('error', { gain: .5 }); }

  // --- what the Sim reports ---

  event(e) {
    const h = this.hud, a = this.app.audio;
    if (!h) { if (e.t === 'over') setTimeout(() => this.app.demo(), 6000); return; }
    const mine = e.p === this.me;
    switch (e.t) {
      case 'notice': if (mine) this.refuse(e.text); else if (e.p < 0) h.note(e.text); break;
      case 'alert': if (mine) { this.lastAlert = { x: e.x, y: e.y }; h.alert(e.x, e.y); a.play(`alarm_${this.race}`, { gain: .6 }); } break;
      case 'trained': if (mine) { a.play('trained', { gain: .35 }); a.say(this.race, e.role, 'ready'); } break;
      case 'built': if (mine) { h.note(`${buildingName(this.race, e.role)} finished.`); a.play('built', { gain: .6 }); } break;
      case 'delivered': if (mine) a.at('coins', e.x, e.y, .28); break;
      case 'researched': if (mine) { h.note(`${techName(this.race, e.k)} researched.`); a.play(Data.TECHS[e.k].age ? 'age' : 'research', { gain: .7 }); } break;
      case 'defeated': h.note(mine ? 'You have been defeated.' : `${this.sim.players[e.p].name} has been defeated.`); if (!mine) a.play('bell', { gain: .5 }); else if (this.overT < 0) this.overT = 0; break;
      case 'over': this.sim.over = true; this.sim.winner = e.team; if (this.overT < 0) this.overT = 0; break;
    }
  }

  end() { this.unbind?.abort(); document.body.className = ''; this.hud?.dispose(); this.view.dispose(); }
}
