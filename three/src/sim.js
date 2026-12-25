// The match itself, without any drawing: players, units, buildings and deposits, and the rules that
// move them. Players change it only through command(player, cmd), the same for the person and the
// computer players. It steps at a fixed 10 Hz (STEP). Ported from the Godot game's sim.gd.
import { Data, CELL, hasUnit, hasTech, hasBuilding, ageName, buildingName, techName } from './data.js';
import { MapData, BRIDGE, RAMP } from './map.js';

export const STEP = 0.1;
export const UNIT = 0, BUILDING = 1, RESOURCE = 2;
export const IDLE = 0, MOVE = 1, AMOVE = 2, ATTACK = 3, GATHER = 4, RETURN = 5, BUILD = 6, FOLLOW = 7;
export const A_IDLE = 0, A_WALK = 1, A_ATTACK = 2, A_WORK = 3;
const BUCKET = 8, QUEUE_MAX = 6, NONE = -999;
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const rand = (a, b) => a + Math.random() * (b - a);

/** Anything on the map that has an id: a unit, a building or a deposit. */
export class Ent {
  constructor(id, cat, role, owner) {
    Object.assign(this, { id, cat, role, owner, x: 0, y: 0, px: 0, py: 0, facing: 0, hp: 1, maxHp: 1, radius: 0.5, alive: true, flying: false, elite: false,
      order: IDLE, target: 0, gx: 0, gy: 0, engage: 0, path: [], pathI: 0, pgx: NONE, pgy: NONE, repathT: 0, stuckT: 0, cd: 0, scanT: 0, anim: A_IDLE,
      atkN: 0, atkTarget: 0, carry: 0, carryType: '', gatherT: 0, resTarget: 0, lastHit: -99,
      cx: 0, cy: 0, size: 1, built: 1, complete: true, queue: [], rx: 0, ry: 0, hasRally: false, amount: 0 });
  }
  get isUnit() { return this.cat === UNIT; }
  get isBuilding() { return this.cat === BUILDING; }
  get isResource() { return this.cat === RESOURCE; }
  /** Distance from a point to this thing's edge. */
  edge(x, y) {
    if (this.cat === UNIT) return Math.max(0, dist(x, y, this.x, this.y) - this.radius);
    const x0 = this.cx * CELL, y0 = this.cy * CELL, s = this.size * CELL;
    return Math.hypot(Math.max(x0 - x, 0, x - x0 - s), Math.max(y0 - y, 0, y - y0 - s));
  }
}

export class Sim {
  /** players: [{ name, race, team, color, ai (-1 for a person), start }] */
  constructor(mapIndex, seed, cfg, onEvent = () => {}) {
    this.map = new MapData(mapIndex, seed);
    this.emit = onEvent;
    const n = this.n = this.map.n;
    this.occ = new Int32Array(n * n); this.solid = new Uint8Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) this.solid[y * n + x] = this.map.walkable(x, y) ? 0 : 1;
    this.g = new Float32Array(n * n); this.from = new Int32Array(n * n); this.mark = new Int32Array(n * n); this.stamp = 0;
    this.ents = new Map(); this.list = []; this.nextId = 1; this.time = 0; this.over = false; this.winner = -1;
    this.buckets = new Map(); this.cache = {}; this.checkT = 0; this.alertT = {};
    this.players = cfg.map((c, i) => ({ index: i, name: c.name || 'Player', race: c.race, team: c.team ?? i, color: c.color ?? i, ai: c.ai ?? -1, start: c.start ?? i,
      gold: Data.START_GOLD, aether: Data.START_AETHER, supply: 0, cap: 0, tier: 1, techs: {}, researching: {}, alive: true,
      stats: { trained: 0, killed: 0, lost: 0, gold: 0, aether: 0, built: 0, razed: 0, techs: 0 } }));
    for (const r of this.map.resources) {
      const e = this.make(RESOURCE, r.type, -1);
      e.cx = r.x; e.cy = r.y; e.x = e.px = (r.x + 0.5) * CELL; e.y = e.py = (r.y + 0.5) * CELL; e.radius = 0.8;
      e.amount = Data.RESOURCES[r.type].amount;
      if (this.map.shape === 'ring' && dist(r.x, r.y, n / 2, n / 2) < 14) e.amount = Math.trunc(e.amount * 1.5);
      e.hp = e.maxHp = e.amount;
      this.occupy(e, true);
    }
    this.players.forEach((p, i) => {
      const s = this.map.starts[p.start], hall = this.placeBuilding(i, 'hall', s.x, s.y, true), m = this.map.size / 2, d = dist(m, m, hall.x, hall.y);
      const ux = (m - hall.x) / d, uy = (m - hall.y) / d;
      for (let k = 0; k < 5; k++) this.spawn(i, 'worker', hall.x + ux * 5.5 + uy * (k - 2) * 1.2, hall.y + uy * 5.5 - ux * (k - 2) * 1.2).facing = Math.atan2(ux, uy);
      this.spawn(i, hasUnit(p.race, 'cavalry') ? 'cavalry' : 'spear', hall.x + ux * 8, hall.y + uy * 8);
    });
    this.recount();
  }

  make(cat, role, owner) { const e = new Ent(this.nextId++, cat, role, owner); this.ents.set(e.id, e); this.list.push(e); return e; }
  get(id) { return this.ents.get(id); }
  team(p) { return this.players[p]?.team ?? -1; }
  enemies(a, b) { return a >= 0 && b >= 0 && a !== b && this.team(a) !== this.team(b); }

  // --- numbers ---

  /** A unit's or building's numbers for a player, with race changes and researched techs. */
  stats(player, role) {
    const per = this.cache[player] ||= {};
    if (per[role]) return per[role];
    const p = this.players[player], rd = Data.RACES[p.race], isB = !!Data.BUILDINGS[role], b = isB ? Data.BUILDINGS[role] : Data.UNITS[role];
    const s = { hp: b.hp, atk: b.atk || 0, cd: b.cd || 1, range: b.range || 0, arm: b.arm || 0, parm: b.parm || 0, speed: b.speed || 0, sight: b.sight || 8, bonus: b.bonus || {},
      air: !!b.air, splash: b.splash || 0, heal: b.heal || 0, minrange: b.minrange || 0, dmg: b.dmg || 'pierce', cls: b.cls || ['building'],
      gather_g: 1, gather_a: 1, carry: Data.CARRY, regen: 0, train: 1, elite: false };
    for (const [k, v] of Object.entries(rd.mods[role] || {})) s[k] += v;
    let hp = 0, speed = 0;
    const fx = [], bonus = rd.bonus;
    if (bonus.regen && !isB) s.regen += bonus.regen;
    hp += bonus['hp%']?.[role] || 0;
    s.range += bonus.range?.[role] || 0;
    if (bonus['gather_a%'] && role === 'worker') s.gather_a += bonus['gather_a%'] / 100;
    for (const t in p.techs) {
      const td = Data.TECHS[t];
      fx.push(...(td.fx || []));
      if (td.elite === role) { s.elite = true; for (const e of Data.ELITE_FX) fx.push({ ...e, roles: [role] }); }
      if (t === 'unique') fx.push(...rd.unique_fx);
    }
    for (const f of fx) {
      if (!(f.roles.includes(role) || (f.roles.includes('*') && !isB) || (f.roles.includes('*b') && isB))) continue;
      if (f.stat === 'hp%' || f.stat === 'bhp%') hp += f.add;
      else if (f.stat === 'speed%') speed += f.add;
      else if (f.stat.endsWith('%')) s[f.stat.slice(0, -1)] += f.add / 100;
      else s[f.stat] += f.add;
    }
    s.hp *= 1 + hp / 100; s.speed *= 1 + speed / 100;
    return per[role] = s;
  }

  cost(player, kind, id) {
    const R = Data.RACES[this.players[player].race];
    if (kind === 'unit') return id === 'worker' && R.bonus.worker_cost ? { ...Data.UNITS[id].cost, g: R.bonus.worker_cost } : { ...Data.UNITS[id].cost };
    if (kind === 'building') return { ...Data.BUILDINGS[id].cost };
    const c = { ...Data.TECHS[id].cost }, pct = R.bonus['tech_cost%'] || 0;
    for (const k in c) c[k] = Math.round(c[k] * (1 + pct / 100));
    return c;
  }

  pay(player, c, sign = 1) { const p = this.players[player]; p.gold -= (c.g || 0) * sign; p.aether -= (c.a || 0) * sign; }

  invalidate(player) {
    delete this.cache[player];
    for (const e of this.list) {
      if (e.owner !== player || !e.alive || e.isResource) continue;
      const s = this.stats(player, e.role), ratio = e.hp / Math.max(e.maxHp, 1);
      e.maxHp = s.hp;
      if (e.isBuilding && !e.complete) continue;
      e.hp = s.hp * ratio; e.elite = s.elite;
    }
  }

  /** Why a player cannot train, build or research something right now ('' when they can). */
  whyNot(player, kind, id) {
    const p = this.players[player], race = p.race, no = 'Not available to ' + Data.RACES[race].name;
    if (kind === 'unit') {
      if (!hasUnit(race, id)) return no;
      if (p.tier < Data.UNITS[id].tier) return 'Needs the ' + ageName(race, Data.UNITS[id].tier);
    } else if (kind === 'building') {
      if (!hasBuilding(race, id)) return no;
      if (p.tier < Data.BUILDINGS[id].tier) return 'Needs the ' + ageName(race, Data.BUILDINGS[id].tier);
    } else {
      if (!hasTech(race, id)) return no;
      if (p.techs[id]) return 'Already researched';
      if (p.researching[id]) return 'Being researched';
      const td = Data.TECHS[id];
      if (p.tier < td.tier) return 'Needs the ' + ageName(race, td.tier);
      if (td.need && !p.techs[td.need]) return 'Needs ' + techName(race, td.need);
      if (id === 'tier2' && !this.hasComplete(player, 'barracks')) return 'Needs a ' + buildingName(race, 'barracks');
      if (id === 'tier3' && !['sanctum', 'stable', 'workshop'].some((b) => this.hasComplete(player, b))) return 'Needs a second-age building';
    }
    const c = this.cost(player, kind, id);
    if (p.gold < (c.g || 0)) return 'Not enough gold';
    return p.aether < (c.a || 0) ? 'Not enough aether' : '';
  }

  hasComplete(player, role) { return this.list.some((e) => e.owner === player && e.alive && e.isBuilding && e.complete && e.role === role); }

  canPlace(role, cx, cy) {
    const s = Data.BUILDINGS[role].size, m = this.map;
    if (!m.inside(cx, cy)) return false;
    const h0 = m.heights[m.idx(cx, cy)];
    for (let y = cy; y < cy + s; y++) for (let x = cx; x < cx + s; x++) {
      if (!m.walkable(x, y) || this.occ[m.idx(x, y)] || Math.abs(m.heights[m.idx(x, y)] - h0) > 0.1) return false;
      const t = m.cell(x, y);
      if (t === BRIDGE || t === RAMP) return false;
    }
    const x0 = cx * CELL + 0.2, y0 = cy * CELL + 0.2, w = s * CELL - 0.4;
    for (const e of this.near(x0 + w / 2, y0 + w / 2, s * CELL)) if (e.alive && !e.flying && e.x >= x0 && e.y >= y0 && e.x < x0 + w && e.y < y0 + w && e.order !== BUILD) return false;
    return true;
  }

  // --- commands ---

  command(player, cmd) {
    const P = this.players[player];
    if (this.over || !P?.alive) return;
    const mine = (cmd.ids || []).map((i) => this.ents.get(i)).filter((e) => e && e.alive && e.owner === player), units = mine.filter((e) => e.isUnit);
    const b = cmd.id !== undefined ? this.ents.get(cmd.id) : null;
    switch (cmd.t) {
      case 'move': case 'amove': this.groupMove(units, cmd.x, cmd.y, cmd.t === 'amove' ? AMOVE : MOVE); break;
      case 'target': if (b?.alive) for (const e of units) this.smart(e, b); break;
      case 'stop': for (const e of units) this.setOrder(e, IDLE); break;
      case 'build': {
        const workers = units.filter((e) => e.role === 'worker'), why = this.whyNot(player, 'building', cmd.b);
        if (!workers.length || why || !this.canPlace(cmd.b, cmd.cx, cmd.cy)) { this.notice(player, why || 'Cannot build there.'); return; }
        this.pay(player, this.cost(player, 'building', cmd.b));
        const nb = this.placeBuilding(player, cmd.b, cmd.cx, cmd.cy, false);
        for (const w of workers) this.setOrder(w, BUILD, nb.id);
        break;
      }
      case 'train':
        if (!b || b.owner !== player || !b.isBuilding || !b.complete || !(Data.BUILDINGS[b.role].trains || []).includes(cmd.u)) return;
        for (let k = 0; k < (cmd.n || 1); k++) {
          if (b.queue.length >= QUEUE_MAX) return;
          const why = this.whyNot(player, 'unit', cmd.u);
          if (why) { this.notice(player, why); return; }
          this.pay(player, this.cost(player, 'unit', cmd.u));
          b.queue.push({ kind: 'unit', id: cmd.u, t: 0, total: Data.UNITS[cmd.u].time, reserved: false });
        }
        break;
      case 'research': {
        if (!b || b.owner !== player || !b.complete || Data.TECHS[cmd.k].at !== b.role || b.queue.length >= QUEUE_MAX) return;
        const why = this.whyNot(player, 'tech', cmd.k);
        if (why) { this.notice(player, why); return; }
        this.pay(player, this.cost(player, 'tech', cmd.k));
        P.researching[cmd.k] = true;
        b.queue.push({ kind: 'tech', id: cmd.k, t: 0, total: Data.TECHS[cmd.k].time, reserved: false });
        break;
      }
      case 'cancel': {
        if (!b || b.owner !== player) return;
        if (!b.complete) {
          const c = this.cost(player, 'building', b.role);
          for (const k in c) c[k] = Math.trunc(c[k] * 0.75);
          this.pay(player, c, -1); this.kill(b); return;
        }
        const i = cmd.i ?? b.queue.length - 1, q = b.queue[i];
        if (!q) return;
        this.pay(player, this.cost(player, q.kind, q.id), -1);
        if (q.kind === 'tech') delete P.researching[q.id];
        b.queue.splice(i, 1);
        break;
      }
      case 'rally': for (const e of mine) if (e.isBuilding) { e.rx = cmd.x; e.ry = cmd.y; e.hasRally = true; } break;
      case 'resign': this.defeat(player); break;
    }
  }

  notice(p, text) { this.emit({ t: 'notice', p, text }); }

  setOrder(u, order, target = 0, gx = 0, gy = 0) {
    u.order = order; u.target = target; u.gx = gx; u.gy = gy; u.engage = 0;
    u.path = []; u.pathI = 0; u.pgx = u.pgy = NONE; u.repathT = 0; u.stuckT = 0;
    if (order === GATHER && target) u.resTarget = target;
  }

  /** Right click on something: attack, gather, build or repair, drop off, or follow. */
  smart(u, t) {
    if (t.isResource) { if (u.role === 'worker') this.setOrder(u, GATHER, t.id); else this.setOrder(u, MOVE, 0, t.x, t.y); return; }
    if (this.enemies(u.owner, t.owner)) { if (this.canHit(u, t)) this.setOrder(u, ATTACK, t.id); else this.setOrder(u, MOVE, 0, t.x, t.y); return; }
    if (t.isBuilding && u.role === 'worker' && t.owner === u.owner) {
      if (!t.complete || t.hp < t.maxHp) { this.setOrder(u, BUILD, t.id); return; }
      if (u.carry > 0 && Data.BUILDINGS[t.role].drop) { this.setOrder(u, RETURN, t.id); return; }
    }
    if (t.isUnit && t !== u) { this.setOrder(u, FOLLOW, t.id); return; }
    const a = this.approach(u, t); this.setOrder(u, MOVE, 0, a.x, a.y);
  }

  groupMove(units, x, y, order) {
    const n = units.length;
    if (!n) return;
    let cx = 0, cy = 0, spread = 0;
    for (const u of units) { cx += u.x / n; cy += u.y / n; }
    for (const u of units) spread = Math.max(spread, dist(u.x, u.y, cx, cy));
    const cols = Math.ceil(Math.sqrt(n)), d = dist(x, y, cx, cy) || 1, dx = d === 1 && x === cx ? 0 : (x - cx) / d, dy = d === 1 && y === cy ? 1 : (y - cy) / d;
    [...units].sort((a, b) => (a.x - b.x) * -dy + (a.y - b.y) * dx).forEach((u, i) => {
      let ox, oy;
      if (spread < 6) { ox = u.x - cx; oy = u.y - cy; } else {
        const k = ((i % cols) - (cols - 1) / 2) * 1.6, r = Math.trunc(i / cols) * 1.6;
        ox = -dy * k - dx * r; oy = dx * k - dy * r;
      }
      let gx = n > 1 ? x + ox : x, gy = n > 1 ? y + oy : y;
      if (!u.flying && !this.map.walkable(Math.floor(gx / CELL), Math.floor(gy / CELL))) { gx = x; gy = y; }
      this.setOrder(u, order, 0, gx, gy);
    });
  }

  // --- buildings and units ---

  placeBuilding(player, role, cx, cy, done) {
    const b = this.make(BUILDING, role, player), s = this.stats(player, role);
    b.cx = cx; b.cy = cy; b.size = Data.BUILDINGS[role].size; b.radius = b.size * CELL / 2;
    b.x = b.px = cx * CELL + b.radius; b.y = b.py = cy * CELL + b.radius;
    b.maxHp = s.hp; b.complete = done; b.built = done ? 1 : 0; b.hp = done ? s.hp : Math.max(1, s.hp * 0.08);
    this.occupy(b, true);
    for (const e of this.list) if (e.isUnit && e.alive && !e.flying && Math.abs(e.x - b.x) < b.radius + e.radius && Math.abs(e.y - b.y) < b.radius + e.radius) { const p = this.freeSpot(b, e.x, e.y, 0.3); e.x = e.px = p.x; e.y = e.py = p.y; }
    if (done) this.recount();
    return b;
  }

  spawn(player, role, x, y) {
    const u = this.make(UNIT, role, player), s = this.stats(player, role), d = Data.UNITS[role];
    u.x = u.px = x; u.y = u.py = y; u.hp = u.maxHp = s.hp; u.radius = d.radius; u.flying = !!d.fly; u.elite = s.elite; u.scanT = Math.random() * 0.5;
    return u;
  }

  occupy(e, on) {
    for (let y = e.cy; y < e.cy + e.size; y++) for (let x = e.cx; x < e.cx + e.size; x++) if (this.map.inside(x, y)) {
      const i = this.map.idx(x, y);
      this.occ[i] = on ? e.id : 0; this.solid[i] = on || !this.map.walkable(x, y) ? 1 : 0;
    }
  }

  /** The closest free cell beside a building or deposit. */
  freeSpot(b, fx, fy, jitter = 0) {
    let best = null, bd = Infinity;
    const s = b.size, m = this.map;
    for (let r = 1; r < 6 && !best; r++) for (let y = -r; y < s + r; y++) for (let x = -r; x < s + r; x++) {
      const cx = b.cx + x, cy = b.cy + y;
      if ((x >= 0 && x < s && y >= 0 && y < s) || !m.walkable(cx, cy) || this.occ[m.idx(cx, cy)]) continue;
      const px = (cx + 0.5) * CELL, py = (cy + 0.5) * CELL, d = dist(px, py, fx, fy);
      if (d < bd) { bd = d; best = { x: px, y: py }; }
    }
    best ||= { x: fx, y: fy };
    return { x: best.x + rand(-jitter, jitter), y: best.y + rand(-jitter, jitter) };
  }

  approach(u, t) { return t.isUnit ? { x: t.x, y: t.y } : this.freeSpot(t, u.x, u.y); }

  recount() {
    for (const p of this.players) p.supply = p.cap = 0;
    for (const e of this.list) {
      if (!e.alive || e.owner < 0) continue;
      const p = this.players[e.owner];
      if (e.isUnit) p.supply += Data.UNITS[e.role].supply;
      else if (e.complete) { p.cap += Data.BUILDINGS[e.role].supply || 0; for (const q of e.queue) if (q.reserved) p.supply += Data.UNITS[q.id].supply; }
    }
    for (const p of this.players) p.cap = Math.min(p.cap, Data.MAX_SUPPLY);
  }

  // --- stepping ---

  /** Sorts the units into squares, so that near() only looks at the neighbours. */
  sort() {
    this.buckets.clear();
    for (const e of this.list) if (e.alive && e.isUnit) { const k = Math.floor(e.x / BUCKET) * 1000 + Math.floor(e.y / BUCKET), b = this.buckets.get(k); if (b) b.push(e); else this.buckets.set(k, [e]); }
  }

  step() {
    if (this.over) return;
    this.time += STEP;
    this.sort();
    for (const e of [...this.list]) if (e.alive) { if (e.isUnit) this.unit(e); else if (e.isBuilding) this.building(e); }
    this.separate();
    this.list = this.list.filter((e) => e.alive || (this.ents.delete(e.id), false));
    if ((this.checkT -= STEP) <= 0) { this.checkT = 1; this.recount(); this.checkVictory(); }
  }

  unit(u) {
    u.px = u.x; u.py = u.y;
    const s = this.stats(u.owner, u.role);
    if (s.regen > 0 && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + s.regen * STEP);
    u.cd -= STEP; u.anim = A_IDLE;
    const t = u.target ? this.ents.get(u.target) : null;
    switch (u.order) {
      case IDLE: this.idle(u, s); break;
      case MOVE: if (this.walk(u, u.gx, u.gy, s.speed, 0.4)) this.setOrder(u, IDLE); break;
      case FOLLOW: if (!t?.alive) this.setOrder(u, IDLE); else if (dist(u.x, u.y, t.x, t.y) > 3) this.walk(u, t.x, t.y, s.speed, 2.5); break;
      case AMOVE:
        if (u.engage) {
          const e = this.ents.get(u.engage);
          if (e?.alive && dist(u.x, u.y, e.x, e.y) <= s.sight + 4) { this.fight(u, e, s); return; }
          u.engage = 0; u.pgx = NONE;
        }
        if ((u.scanT -= STEP) <= 0) { u.scanT = 0.5; const e = this.findEnemy(u, s.sight); if (e) { u.engage = e.id; return; } }
        if (this.walk(u, u.gx, u.gy, s.speed, 0.6)) this.setOrder(u, IDLE);
        break;
      case ATTACK: if (!t?.alive) { this.setOrder(u, IDLE); u.scanT = 0; } else this.fight(u, t, s); break;
      case GATHER: this.gather(u, s); break;
      case RETURN: this.deliver(u, s); break;
      case BUILD: this.build(u, s); break;
    }
  }

  idle(u, s) {
    if (u.engage) {
      const t = this.ents.get(u.engage);
      if (t?.alive && dist(u.x, u.y, t.x, t.y) < s.sight + 3) { this.fight(u, t, s); return; }
      u.engage = 0;
      if ((u.gx || u.gy) && dist(u.x, u.y, u.gx, u.gy) > 2) { this.walk(u, u.gx, u.gy, s.speed, 0.8); return; }
    }
    if (s.heal > 0 && this.heal(u, s)) return;
    if ((u.scanT -= STEP) > 0) return;
    u.scanT = 0.6;
    if (u.role === 'worker') return;
    const t = this.findEnemy(u, s.sight);
    if (t) { u.engage = t.id; u.gx = u.x; u.gy = u.y; }
  }

  heal(u, s) {
    if (u.cd > 0) return false;
    let best = null, worst = 0.999;
    for (const o of this.near(u.x, u.y, 6)) if (o !== u && o.alive && o.owner === u.owner && o.hp / o.maxHp < worst && o.role !== 'siege') { worst = o.hp / o.maxHp; best = o; }
    if (!best) return false;
    best.hp = Math.min(best.maxHp, best.hp + s.heal * 2);
    u.cd = 1.5; u.anim = A_ATTACK; u.atkN++; u.atkTarget = best.id; u.facing = Math.atan2(best.x - u.x, best.y - u.y);
    return true;
  }

  canHit(a, t) { return t.alive && !t.isResource && (!t.flying || (a.owner >= 0 && this.stats(a.owner, a.role).air)); }

  /** The closest enemy to attack: troops that fight back first, then workers, then buildings. */
  findEnemy(u, radius) {
    let best = null, bs = Infinity;
    const siege = u.role === 'siege';
    for (const o of this.near(u.x, u.y, radius)) {
      if (!o.alive || !this.enemies(u.owner, o.owner) || !this.canHit(u, o)) continue;
      const d = dist(u.x, u.y, o.x, o.y), sc = d + (o.role === 'worker' ? 4 : 0) + (siege ? 6 : 0);
      if (d <= radius && sc < bs) { bs = sc; best = o; }
    }
    if (best && !siege) return best;
    for (const b of this.list) {
      if (!b.alive || !b.isBuilding || !this.enemies(u.owner, b.owner)) continue;
      const d = b.edge(u.x, u.y), sc = d + (siege ? 0 : 6);
      if (d <= radius * 0.7 && sc < bs) { bs = sc; best = b; }
    }
    return best;
  }

  near(x, y, r) {
    const out = [], x1 = Math.floor((x + r) / BUCKET), y1 = Math.floor((y + r) / BUCKET);
    for (let i = Math.floor((x - r) / BUCKET); i <= x1; i++) for (let j = Math.floor((y - r) / BUCKET); j <= y1; j++) { const b = this.buckets.get(i * 1000 + j); if (b) for (const e of b) out.push(e); }
    return out;
  }

  inRange(a, t, s) {
    const reach = s.range + a.radius + (t.isUnit ? t.radius : 0.25);
    return t.edge(a.x, a.y) <= reach && (s.minrange <= 0 || dist(a.x, a.y, t.x, t.y) >= s.minrange);
  }

  /** Where to walk to reach something: keeps the last goal while it still fits. */
  aim(u, t, fits) { return u.pgx > -900 && fits ? { x: u.pgx, y: u.pgy } : this.approach(u, t); }

  fight(u, t, s) {
    if (!this.canHit(u, t)) { this.setOrder(u, IDLE); return; }
    if (this.inRange(u, t, s)) {
      u.facing = Math.atan2(t.x - u.x, t.y - u.y); u.path = []; u.pgx = NONE;
      if (u.cd <= 0) this.attack(u, t, s);
      u.anim = u.cd > s.cd - 0.45 ? A_ATTACK : A_IDLE;
    } else { const a = t.isUnit ? t : this.aim(u, t, t.edge(u.pgx, u.pgy) < 2.5); this.walk(u, a.x, a.y, s.speed, 0.1); }
  }

  attack(u, t, s) {
    u.cd = s.cd; u.atkN++; u.atkTarget = t.id;
    if (s.splash > 0) for (const o of this.near(t.x, t.y, s.splash + 1.5)) if (o !== t && o.alive && this.enemies(u.owner, o.owner) && dist(o.x, o.y, t.x, t.y) <= s.splash + o.radius && this.canHit(u, o)) this.damage(u, o, s, 0.6);
    this.damage(u, t, s, 1);
  }

  damage(a, t, s, mult) {
    const ts = t.owner >= 0 ? this.stats(t.owner, t.role) : {}, arm = s.dmg === 'pierce' ? ts.parm : s.dmg === 'magic' ? 0 : ts.arm;
    let d = Math.max(1, s.atk - (arm || 0));
    for (const c of t.isUnit ? ts.cls : ['building']) d += s.bonus[c] || 0;
    if (t.isBuilding && s.dmg === 'pierce') d *= 0.5;
    t.hp -= d * mult; t.lastHit = this.time;
    if (t.owner >= 0 && !(this.time - this.alertT[t.owner] <= 12)) { this.alertT[t.owner] = this.time; this.emit({ t: 'alert', p: t.owner, x: t.x, y: t.y }); }
    if (t.hp <= 0) { const st = this.players[a.owner].stats; st.killed++; if (t.isBuilding) st.razed++; this.kill(t); return; }
    if (t.isUnit && t.role !== 'worker' && (t.order === IDLE || t.order === FOLLOW) && !t.engage && this.canHit(t, a)) { t.engage = a.id; if (!t.gx && !t.gy) { t.gx = t.x; t.gy = t.y; } }
  }

  kill(e) {
    if (!e.alive) return;
    e.alive = false;
    if (!e.isUnit) { this.occupy(e, false); for (const q of e.queue) if (q.kind === 'tech') delete this.players[e.owner].researching[q.id]; }
    if (e.owner >= 0 && e.isUnit) this.players[e.owner].stats.lost++;
    this.recount();
  }

  // --- walking ---

  /** Moves a unit toward a point along a grid path. True once within `arrive` metres. */
  walk(u, x, y, speed, arrive) {
    if (dist(u.x, u.y, x, y) <= arrive) return true;
    u.repathT -= STEP;
    if (u.flying) { this.toward(u, x, y, speed); return dist(u.x, u.y, x, y) <= arrive; }
    if (!u.path.length || u.stuckT > 1.2 || (dist(u.pgx, u.pgy, x, y) > 1 && u.repathT <= 0)) this.makePath(u, x, y);
    const p = u.path, L = p.length;
    if (u.pathI >= L) {
      if (L && dist(p[L - 1].x, p[L - 1].y, x, y) > arrive + 1) return true;      // unreachable: stop where the path ends
      this.toward(u, x, y, speed);
      return dist(u.x, u.y, x, y) <= arrive;
    }
    const w = p[u.pathI], bx = u.x, by = u.y;
    this.toward(u, w.x, w.y, speed);
    if (dist(u.x, u.y, w.x, w.y) < 0.5 || (u.pathI < L - 1 && this.los(u.x, u.y, p[u.pathI + 1]))) u.pathI++;
    u.stuckT = dist(u.x, u.y, bx, by) < speed * STEP * 0.25 ? u.stuckT + STEP : Math.max(0, u.stuckT - STEP);
    return false;
  }

  toward(u, x, y, speed) {
    const dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy);
    if (d < 0.001) return;
    const k = Math.min(d, speed * STEP) / d, turn = Math.atan2(dx, dy) - u.facing;
    u.facing += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.5; u.anim = A_WALK;
    const nx = u.x + dx * k, ny = u.y + dy * k, S = this.map.size;
    if (u.flying) { u.x = Math.min(S - 1, Math.max(1, nx)); u.y = Math.min(S - 1, Math.max(1, ny)); } else if (this.free(nx, ny)) { u.x = nx; u.y = ny; } else if (this.free(nx, u.y)) u.x = nx; else if (this.free(u.x, ny)) u.y = ny;
  }

  free(x, y) { const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); return this.map.inside(cx, cy) && !this.solid[cy * this.n + cx]; }

  makePath(u, x, y) {
    u.pgx = x; u.pgy = y; u.repathT = 0.6; u.stuckT = 0; u.path = []; u.pathI = 0;
    const cell = (v) => Math.floor(v / CELL), open = (a, b) => this.map.inside(a, b) && !this.solid[b * this.n + a];
    let fx = cell(u.x), fy = cell(u.y), tx = cell(x), ty = cell(y);
    if (!open(fx, fy)) { [fx, fy] = this.nearestOpen(fx, fy, fx, fy); u.x = (fx + 0.5) * CELL; u.y = (fy + 0.5) * CELL; }
    if (!open(tx, ty)) [tx, ty] = this.nearestOpen(tx, ty, fx, fy);
    const ids = fx === tx && fy === ty ? [] : this.astar(fx, fy, tx, ty);
    if (!ids.length) { u.path = [{ x, y }]; return; }
    u.path = ids.map((i) => ({ x: (i % this.n + 0.5) * CELL, y: (Math.floor(i / this.n) + 0.5) * CELL }));
    if (ids[ids.length - 1] === cell(y) * this.n + cell(x)) u.path[u.path.length - 1] = { x, y };
  }

  nearestOpen(cx, cy, tx, ty) {
    for (let r = 1; r < 12; r++) {
      let best = null, bd = Infinity;
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
        if (Math.max(Math.abs(x), Math.abs(y)) !== r || !this.map.inside(cx + x, cy + y) || this.solid[(cy + y) * this.n + cx + x]) continue;
        const d = dist(cx + x, cy + y, tx, ty);
        if (d < bd) { bd = d; best = [cx + x, cy + y]; }
      }
      if (best) return best;
    }
    return [cx, cy];
  }

  /** Cells from start (not included) to goal, or to the reachable cell closest to it. Corners are never cut. */
  astar(fx, fy, tx, ty) {
    const n = this.n, S = this.solid, G = this.g, F = this.from, M = this.mark, open = ++this.stamp, shut = ++this.stamp, heap = [], prio = [];
    const h = (x, y) => { const a = Math.abs(x - tx), b = Math.abs(y - ty); return a + b - 0.5858 * Math.min(a, b); };
    const push = (i, f) => { let k = heap.length; heap.push(i); prio.push(f); while (k) { const p = (k - 1) >> 1; if (prio[p] <= f) break; heap[k] = heap[p]; prio[k] = prio[p]; k = p; } heap[k] = i; prio[k] = f; };
    const pop = () => {
      const top = heap[0], i = heap.pop(), f = prio.pop(), L = heap.length;
      if (L) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= L) break; if (c + 1 < L && prio[c + 1] < prio[c]) c++; if (prio[c] >= f) break; heap[k] = heap[c]; prio[k] = prio[c]; k = c; } heap[k] = i; prio[k] = f; }
      return top;
    };
    const s = fy * n + fx, goal = ty * n + tx;
    G[s] = 0; F[s] = -1; M[s] = open; push(s, h(fx, fy));
    let near = s, nd = h(fx, fy);
    while (heap.length) {
      const i = pop();
      if (M[i] === shut) continue;
      M[i] = shut;
      if (i === goal) { near = i; break; }
      const x = i % n, y = (i - x) / n, d = h(x, y);
      if (d < nd) { nd = d; near = i; }
      for (let oy = -1; oy < 2; oy++) for (let ox = -1; ox < 2; ox++) {
        if (!ox && !oy) continue;
        const X = x + ox, Y = y + oy, j = Y * n + X;
        if (X < 0 || Y < 0 || X >= n || Y >= n || S[j] || M[j] === shut || (ox && oy && (S[y * n + X] || S[Y * n + x]))) continue;
        const g = G[i] + (ox && oy ? 1.4142 : 1);
        if (M[j] === open && g >= G[j]) continue;
        G[j] = g; F[j] = i; M[j] = open; push(j, g + h(X, Y));
      }
    }
    const out = [];
    for (let i = near; i !== s && i >= 0; i = F[i]) out.push(i);
    return out.reverse();
  }

  los(x, y, p) {
    const dx = p.x - x, dy = p.y - y, steps = Math.trunc(Math.hypot(dx, dy) / (CELL * 0.4)) + 1;
    for (let k = 1; k <= steps; k++) if (!this.free(x + dx * k / steps, y + dy * k / steps)) return false;
    return true;
  }

  /** Pushes overlapping units apart; those standing still give way to those that walk. */
  separate() {
    for (const [k, arr] of this.buckets) {
      const near = [];
      for (let ox = -1; ox < 2; ox++) for (let oy = -1; oy < 2; oy++) { const b = this.buckets.get(k + ox * 1000 + oy); if (b) near.push([b, !ox && !oy]); }
      for (const a of arr) if (a.alive) for (const [b, same] of near) for (const o of b) {
        if (o === a || !o.alive || o.flying !== a.flying || (same && o.id < a.id)) continue;
        let dx = a.x - o.x, dy = a.y - o.y;
        const min = (a.radius + o.radius) * (a.flying ? 0.75 : 1.15);
        if (dx > min || dx < -min || dy > min || dy < -min) continue;
        let d = Math.hypot(dx, dy);
        if (d >= min) continue;
        if (d < 0.001) { dx = rand(-1, 1); dy = rand(-1, 1); d = Math.hypot(dx, dy) || 1; }
        const am = a.anim === A_WALK, om = o.anim === A_WALK, wa = am && !om ? 0.2 : om && !am ? 0.8 : 0.5, p = (min - Math.min(d, min)) / d * 0.5;
        this.nudge(a, dx * p * wa, dy * p * wa); this.nudge(o, -dx * p * (1 - wa), -dy * p * (1 - wa));
      }
    }
  }

  nudge(u, x, y) { if (u.flying || this.free(u.x + x, u.y + y)) { u.x += x; u.y += y; } }

  // --- economy ---

  gather(u, s) {
    let r = this.ents.get(u.target);
    if (!r?.alive) {
      r = this.nearestResource(u.carryType, u.x, u.y, 14);
      if (!r) { this.setOrder(u, u.carry > 0 ? RETURN : IDLE); return; }
      u.target = u.resTarget = r.id; u.pgx = NONE;
    }
    if (u.carryType !== r.role) { u.carry = 0; u.carryType = r.role; }
    if (!this.touching(u, r)) { const a = this.aim(u, r, dist(u.pgx, u.pgy, r.x, r.y) < 2.5); this.walk(u, a.x, a.y, s.speed, 0.2); return; }
    u.facing = Math.atan2(r.x - u.x, r.y - u.y); u.anim = A_WORK;
    u.gatherT += STEP * Data.RESOURCES[r.role].rate * (r.role === 'gold' ? s.gather_g : s.gather_a);
    while (u.gatherT >= 1 && r.alive) { u.gatherT--; u.carry++; r.hp = --r.amount; if (r.amount <= 0) this.kill(r); }
    if (u.carry >= s.carry) { this.setOrder(u, RETURN); u.resTarget = r.id; }
  }

  touching(u, t) { return t.edge(u.x, u.y) <= u.radius + 1.15; }

  nearestResource(type, x, y, radius) {
    let best = null, bd = radius;
    for (const e of this.list) if (e.alive && e.isResource && (!type || e.role === type)) { const d = dist(e.x, e.y, x, y); if (d < bd) { bd = d; best = e; } }
    return best;
  }

  nearestDrop(player, x, y) {
    let best = null, bd = Infinity;
    for (const e of this.list) if (e.alive && e.owner === player && e.isBuilding && e.complete && Data.BUILDINGS[e.role].drop) { const d = e.edge(x, y); if (d < bd) { bd = d; best = e; } }
    return best;
  }

  deliver(u, s) {
    let b = this.ents.get(u.target);
    if (!b?.alive || !b.complete || b.owner !== u.owner) {
      b = this.nearestDrop(u.owner, u.x, u.y);
      if (!b) { this.setOrder(u, IDLE); return; }
      u.target = b.id; u.pgx = NONE;
    }
    if (!this.touching(u, b)) { const a = this.aim(u, b, b.edge(u.pgx, u.pgy) < 2.5); this.walk(u, a.x, a.y, s.speed, 0.2); return; }
    const p = this.players[u.owner];
    if (u.carryType) { p[u.carryType] += u.carry; p.stats[u.carryType] += u.carry; if (u.carry) this.emit({ t: 'delivered', p: u.owner, id: u.id, x: u.x, y: u.y }); }
    u.carry = 0;
    let r = this.ents.get(u.resTarget);
    if (!r?.alive) r = this.nearestResource(u.carryType, u.x, u.y, 20);
    if (r) this.setOrder(u, GATHER, r.id); else this.setOrder(u, IDLE);
  }

  build(u, s) {
    const b = this.ents.get(u.target);
    if (!b?.alive || (b.complete && b.hp >= b.maxHp)) {
      const drop = b?.alive && Data.BUILDINGS[b.role].drop;
      this.setOrder(u, IDLE);
      if (drop) { const r = this.nearestResource('', u.x, u.y, 12); if (r) this.setOrder(u, GATHER, r.id); } else {
        const o = this.list.find((e) => e.alive && e.isBuilding && e.owner === u.owner && !e.complete && dist(e.x, e.y, u.x, u.y) < 16);
        if (o) this.setOrder(u, BUILD, o.id);
      }
      return;
    }
    if (!this.touching(u, b)) { const a = this.aim(u, b, b.edge(u.pgx, u.pgy) < 2.5); this.walk(u, a.x, a.y, s.speed, 0.2); return; }
    u.facing = Math.atan2(b.x - u.x, b.y - u.y); u.anim = A_WORK;
    const total = Data.BUILDINGS[b.role].time, add = STEP / total;
    if (b.complete) { b.hp = Math.min(b.maxHp, b.hp + b.maxHp * add * 0.5); return; }
    b.built = Math.min(1, b.built + add); b.hp = Math.min(b.maxHp, b.hp + b.maxHp * add * 0.92);
    if (b.built >= 1) {
      b.complete = true; b.hp = Math.max(b.hp, b.maxHp * 0.98); this.players[b.owner].stats.built++; this.recount();
      this.emit({ t: 'built', id: b.id, p: b.owner, role: b.role });
    }
  }

  building(b) {
    if (!b.complete) return;
    const s = this.stats(b.owner, b.role), p = this.players[b.owner];
    if (s.atk > 0 && (b.cd -= STEP) <= 0) {
      let t = this.ents.get(b.engage);
      if (!t?.alive || b.edge(t.x, t.y) > s.range + t.radius) {
        t = this.near(b.x, b.y, s.range + b.radius + 2).find((o) => o.alive && this.enemies(b.owner, o.owner) && this.canHit(b, o) && b.edge(o.x, o.y) <= s.range + o.radius);
        b.engage = t ? t.id : 0;
      }
      if (t) this.attack(b, t, s);
    }
    const q = b.queue[0];
    if (!q) return;
    if (q.kind === 'unit' && !q.reserved) {
      const need = Data.UNITS[q.id].supply;
      if (p.supply + need > p.cap) { if (Math.trunc(this.time * 10) % 150 === 0) this.notice(b.owner, `Need more supply: build a ${buildingName(p.race, 'house')}.`); return; }
      q.reserved = true; p.supply += need;
    }
    q.t += STEP * (q.kind === 'unit' ? s.train : 1);
    if (q.t < q.total) return;
    b.queue.shift();
    if (q.kind === 'unit') {
      const at = b.hasRally ? this.freeSpot(b, b.rx, b.ry, 0.4) : this.freeSpot(b, b.x, b.y + b.radius + 2, 0.4), u = this.spawn(b.owner, q.id, at.x, at.y);
      p.stats.trained++;
      this.emit({ t: 'trained', id: u.id, p: b.owner, role: q.id });
      if (b.hasRally) {
        const r = this.ents.get(this.occ[Math.floor(b.ry / CELL) * this.n + Math.floor(b.rx / CELL)]);
        if (r?.isResource && u.role === 'worker') this.setOrder(u, GATHER, r.id); else this.setOrder(u, MOVE, 0, b.rx + rand(-1, 1), b.ry + rand(-1, 1));
      }
      this.recount();
    } else {
      delete p.researching[q.id]; p.techs[q.id] = true; p.stats.techs++;
      if (Data.TECHS[q.id].age) p.tier = Data.TECHS[q.id].age;
      this.invalidate(b.owner);
      this.emit({ t: 'researched', p: b.owner, k: q.id });
    }
  }

  // --- victory ---

  checkVictory() {
    this.players.forEach((p, i) => { if (p.alive && !this.list.some((e) => e.alive && e.owner === i && (e.isBuilding || e.role === 'worker'))) this.defeat(i); });
    const teams = new Set(this.players.filter((p) => p.alive).map((p) => p.team));
    if (teams.size <= 1 && !this.over) { this.over = true; this.winner = [...teams][0] ?? -1; this.emit({ t: 'over', team: this.winner }); }
  }

  defeat(i) {
    const p = this.players[i];
    if (!p.alive) return;
    p.alive = false;
    for (const e of [...this.list]) if (e.alive && e.owner === i) this.kill(e);
    this.emit({ t: 'defeated', p: i }); this.checkT = 0;
  }

  count(player, role) { let n = 0; for (const e of this.list) if (e.alive && e.owner === player && e.role === role) n++; return n; }
  queued(player, id) { let n = 0; for (const e of this.list) if (e.alive && e.owner === player && e.isBuilding) for (const q of e.queue) if (q.id === id) n++; return n; }
}
