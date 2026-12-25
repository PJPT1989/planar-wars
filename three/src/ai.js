// A computer player. It plays through the same Sim.command calls as a person: keeps its workers busy,
// builds houses in time, follows a build order for its race, trains a mixed army, researches, defends
// its base and attacks in growing waves. Ported from the Godot game's ai.gd.
import { Data, CELL, hasBuilding } from './data.js';
import { IDLE, MOVE, AMOVE, ATTACK, GATHER, RETURN, BUILD } from './sim.js';
import { rng } from './map.js';

const THINK = [1.6, 1.0, 0.6], WORKERS = [11, 17, 22], FIRST_ATTACK = [600, 360, 240], WAVE_SIZE = [16, 14, 12];
const MIX = { infantry: 3, spear: 2, archer: 3, cavalry: 3, siege: 1, flyer: 2, caster: 1, champion: 1 };
const TECHS = ['gold1', 'aether1', 'melee1', 'ranged1', 'armor1', 'worker_armor', 'elite_spear', 'elite_archer', 'elite_infantry', 'gold2', 'aether2', 'carry', 'melee2', 'ranged2',
  'armor2', 'tower_range', 'unique', 'elite_cavalry', 'elite_flyer', 'elite_siege', 'elite_caster', 'melee3', 'ranged3', 'armor3', 'tower_fortify'];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class AI {
  constructor(sim, player, level) {
    this.sim = sim; this.me = player; this.level = Math.min(2, Math.max(0, level)); this.p = sim.players[player]; this.race = this.p.race;
    this.rng = rng(sim.map.seed * 7 + player * 131 + 5);
    this.t = this.rng.f() * THINK[this.level]; this.wave = 0; this.attacking = false;
    this.nextAttack = FIRST_ATTACK[this.level] + this.rng.r(-30, 30);
    const h = sim.list.find((e) => e.owner === player && e.role === 'hall');
    this.home = { x: h.x, y: h.y };
    const m = sim.map.size / 2, d = Math.hypot(m - h.x, m - h.y);
    this.rally = { x: h.x + (m - h.x) / d * 14, y: h.y + (m - h.y) / d * 14 };
    const L = this.level;
    this.plan = ['barracks', 'house', L > 0 ? 'forge' : 'house', L > 0 ? 'barracks' : '', L === 2 ? 'tower' : '', 'tier2', 'sanctum', 'stable', 'workshop', L === 2 ? 'barracks' : '', 'tier3', L > 0 ? 'sanctum' : '']
      .filter((x) => x && (x.startsWith('tier') || hasBuilding(this.race, x)));
  }

  update(dt) {
    if (!this.p.alive || this.sim.over || (this.t -= dt) > 0) return;
    this.t = THINK[this.level];
    this.my = []; this.drops = []; this.foes = [];
    for (const e of this.sim.list) {
      if (!e.alive) continue;
      if (e.owner === this.me) { this.my.push(e); if (e.isBuilding && e.complete && Data.BUILDINGS[e.role].drop) this.drops.push(e); } else if (e.isUnit && e.role !== 'worker' && this.sim.enemies(this.me, e.owner)) this.foes.push(e);
    }
    this.economy(); this.supply(); this.followPlan(); this.train(); this.research(); this.war();
  }

  mine(role) { return this.my.filter((e) => e.alive && e.role === role); }
  cmd(c) { this.sim.command(this.me, c); }
  can(kind, id) { return !this.sim.whyNot(this.me, kind, id); }
  wantsAge() { return !!this.plan[0]?.startsWith('tier'); }

  economy() {
    const p = this.p, workers = this.mine('worker'), want = WORKERS[this.level] + (p.tier - 1) * 4;
    for (const h of this.mine('hall')) if (h.complete && workers.length + this.sim.queued(this.me, 'worker') < want && h.queue.length < 2) this.cmd({ t: 'train', id: h.id, u: 'worker' });
    let g = 0, a = 0;
    for (const w of workers) if (w.order === GATHER || w.order === RETURN) { if (w.carryType === 'gold') g++; else a++; }
    for (const w of workers) {
      if (w.order !== IDLE) continue;
      const rich = (k, o) => p[k] > 800 && p[o] < 200, type = rich('gold', 'aether') ? 'aether' : rich('aether', 'gold') || g <= a * 1.5 ? 'gold' : 'aether', other = type === 'gold' ? 'aether' : 'gold';
      const r = this.resource(type, w) || this.resource(other, w) || this.resource(type, w, 999, true) || this.resource(other, w, 999, true);      // a long walk beats standing about
      if (r) { this.cmd({ t: 'target', ids: [w.id], id: r.id }); if (r.role === 'gold') g++; else a++; }
    }
    // a depot next to deposits far from any drop-off
    const ng = !!this.resource('gold', this.home, 999), na = !!this.resource('aether', this.home, 999);
    const used = this.mine('depot').filter((d) => this.sim.list.some((e) => e.alive && e.isResource && d.edge(e.x, e.y) < 12)).length;
    if (used < 4 && (!ng || !na || this.rng.f() < 0.1) && this.mine('depot').every((d) => d.complete)) {
      const r = this.resource(ng === na ? '' : ng ? 'aether' : 'gold', this.home, 999, true);
      if (r) this.buildNear('depot', r, 3, 6);
    }
  }

  /** A deposit close to a drop-off or, with `far`, the closest one that is not. */
  resource(type, from, radius = 60, far = false) {
    let best = null, bd = Infinity;
    for (const e of this.sim.list) {
      if (!e.alive || !e.isResource || (type && e.role !== type)) continue;
      const dd = this.drops.reduce((m, d) => Math.min(m, d.edge(e.x, e.y)), 999);
      if (far ? dd < 12 : dd > 12) continue;
      const d = dist(e, from) + (far ? 0 : dd * 0.5);
      if (d < bd && d < radius && !this.foes.some((f) => f.alive && dist(f, e) < 10)) { bd = d; best = e; }
    }
    return best;
  }

  supply() {
    const p = this.p;
    if (p.cap >= Data.MAX_SUPPLY) return;
    const producers = this.my.filter((e) => e.isBuilding && Data.BUILDINGS[e.role].trains).length, pending = this.mine('house').filter((h) => !h.complete).length * 8;
    if (p.cap + pending - p.supply < 3 + producers * 2 && p.gold >= 60) this.buildNear('house', this.home, 6, 14);
  }

  followPlan() {
    const step = this.plan[0], p = this.p;
    if (!step) return;
    if (step.startsWith('tier')) {
      if (p.techs[step]) { this.plan.shift(); return; }
      if (p.researching[step]) return;
      const h = this.mine('hall').find((e) => e.complete);
      if (h && this.can('tech', step)) { this.cmd({ t: 'research', id: h.id, k: step }); this.plan.shift(); }
      return;
    }
    const tier = 'tier' + Data.BUILDINGS[step].tier;
    if (this.can('building', step)) { if (this.buildNear(step, this.home, 6, 16)) this.plan.shift(); } else if (p.tier < Data.BUILDINGS[step].tier && !p.researching[tier] && !p.techs[tier]) this.plan.unshift(tier);
  }

  /** Places a building on a free spot between rmin and rmax cells away and sends a worker. */
  buildNear(role, at, rmin, rmax) {
    if (!this.can('building', role)) return false;
    const size = Data.BUILDINGS[role].size, cx = Math.floor(at.x / CELL), cy = Math.floor(at.y / CELL), h = Math.trunc(size / 2), m = this.sim.n / 2, spots = [];
    for (let y = -rmax; y <= rmax; y++) for (let x = -rmax; x <= rmax; x++) {
      const d = Math.hypot(x, y);
      if (d >= rmin && d <= rmax) { const X = cx + x - h, Y = cy + y - h; spots.push([X, Y, role === 'tower' ? Math.hypot(X - m, Y - m) : Math.hypot(X - cx, Y - cy)]); }
    }
    spots.sort((a, b) => a[2] - b[2]);
    const start = this.rng.i(0, Math.min(10, spots.length - 1));
    for (let k = 0; k < spots.length; k++) {
      const [X, Y] = k < 12 ? spots[(k + start) % spots.length] : spots[k];
      if (!this.roomy(role, X, Y, size)) continue;
      const w = this.builder({ x: (X + 0.5) * CELL, y: (Y + 0.5) * CELL });
      if (!w) return false;
      this.cmd({ t: 'build', ids: [w.id], b: role, cx: X, cy: Y });
      return true;
    }
    return false;
  }

  /** Leaves a lane around buildings and keeps them off the deposits. */
  roomy(role, cx, cy, size) {
    const s = this.sim, m = s.map;
    for (let y = -2; y < size + 2; y++) for (let x = -2; x < size + 2; x++) {
      const X = cx + x, Y = cy + y, inner = x >= -1 && y >= -1 && x <= size && y <= size;
      if (!m.inside(X, Y)) { if (inner) return false; continue; }
      const id = s.occ[m.idx(X, Y)];
      if (id && (inner || s.get(id)?.isResource)) return false;
    }
    return s.canPlace(role, cx, cy);
  }

  builder(at) {
    let best = null, bd = Infinity;
    for (const w of this.mine('worker')) if (w.order !== BUILD) { const d = dist(w, at) + (w.carry > 5 ? 8 : 0); if (d < bd) { bd = d; best = w; } }
    return best;
  }

  train() {
    const p = this.p, reserve = this.wantsAge() ? 300 : 0;
    for (const b of this.my) {
      if (!b.alive || !b.isBuilding || !b.complete || b.role === 'hall' || !Data.BUILDINGS[b.role].trains || b.queue.length >= (this.level ? 2 : 1) || p.gold < reserve + 60) continue;
      const opts = [];
      let total = 0;
      for (const u of Data.BUILDINGS[b.role].trains) {
        if (!this.can('unit', u)) continue;
        let w = MIX[u] || 1;
        const n = this.sim.count(this.me, u);
        if (u === 'siege' && n >= 3) w = 0;
        if ((u === 'champion' || u === 'caster') && n >= 4) w = 0.2;
        if (w) { opts.push([u, w]); total += w; }
      }
      if (!opts.length) continue;
      let roll = this.rng.f() * total;
      const pick = opts.find(([, w]) => (roll -= w) <= 0) || opts[0];
      this.cmd({ t: 'train', id: b.id, u: pick[0] });
      if (!b.hasRally) this.cmd({ t: 'rally', ids: [b.id], ...this.rally });
    }
  }

  research() {
    const g = this.p.gold;
    if ((this.level === 0 && this.rng.f() < 0.5) || g < 250 || (this.wantsAge() && g < 600)) return;
    for (const t of TECHS) if (this.can('tech', t)) { const b = this.mine(Data.TECHS[t].at).find((e) => e.complete && !e.queue.length); if (b) { this.cmd({ t: 'research', id: b.id, k: t }); return; } }
  }

  war() {
    const army = this.my.filter((e) => e.alive && e.isUnit && e.role !== 'worker'), blds = this.my.filter((e) => e.alive && e.isBuilding), sim = this.sim, p = this.p;
    const near = this.foes.filter((e) => e.alive && blds.some((b) => b.edge(e.x, e.y) < 14));
    if (near.length) {
      const x = near.reduce((s, e) => s + e.x, 0) / near.length, y = near.reduce((s, e) => s + e.y, 0) / near.length;
      const ids = army.filter((u) => (u.order === IDLE || u.order === MOVE || (!this.attacking && u.order === AMOVE) || dist(u, this.home) < 40) && u.order !== ATTACK && !u.engage).map((u) => u.id);
      if (ids.length) this.cmd({ t: 'amove', ids, x, y });
      return;
    }
    const supply = army.reduce((s, u) => s + Data.UNITS[u.role].supply, 0);
    if (!this.attacking) {
      const broke = p.gold < 80 && supply >= 6;
      if (sim.time >= this.nextAttack && (supply >= WAVE_SIZE[this.level] + Math.min(this.wave * 3, 18) || broke || (p.supply >= p.cap - 2 && p.cap >= Data.MAX_SUPPLY - 10))) { this.attacking = true; this.wave++; } else {
        const ids = army.filter((u) => u.order === IDLE && !u.engage && dist(u, this.rally) > 8).map((u) => u.id);
        if (ids.length) this.cmd({ t: 'move', ids, ...this.rally });
        return;
      }
    }
    let tgt = null, bd = Infinity;
    for (const e of sim.list) if (e.alive && e.isBuilding && sim.enemies(this.me, e.owner)) { const d = dist(e, this.home) + (e.role === 'tower' ? 20 : 0); if (d < bd) { bd = d; tgt = e; } }
    if (!tgt) tgt = sim.list.find((e) => e.alive && e.role === 'worker' && sim.enemies(this.me, e.owner));      // the last ones hide somewhere
    if (!tgt) { this.attacking = false; return; }
    const ids = army.filter((u) => u.order === IDLE || u.order === MOVE || (u.order === AMOVE && Math.hypot(u.gx - tgt.x, u.gy - tgt.y) > 6)).map((u) => u.id);
    if (ids.length) this.cmd({ t: 'amove', ids, x: tgt.x, y: tgt.y });
    if (supply < 5) { this.attacking = false; this.nextAttack = sim.time + [150, 90, 60][this.level]; }
  }
}
