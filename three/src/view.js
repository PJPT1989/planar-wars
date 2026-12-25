// Draws a match: reads the Sim between its 10 Hz steps and turns every unit, building and deposit into
// animated models, effects and sounds. Also the camera, the fog of war and picking with the mouse.
import * as THREE from 'three';
import { Data, CELL, hasUnit, hasBuilding } from './data.js';
import { UNIT, BUILDING, RESOURCE, A_WALK, A_ATTACK, A_WORK, GATHER, BUILD } from './sim.js';
import { shared, loadModel, Batch } from './models.js';
import { World, themeModels } from './world.js';
import { Fx } from './fx.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, rand = (a, b) => a + Math.random() * (b - a), pick = (...a) => a[Math.floor(Math.random() * a.length)];
const FLY = 4.2;
const STRIDE = { worker: 1.5, infantry: 1.75, spear: 1.75, archer: 1.7, caster: 1.5, champion: 2.3, cavalry: 4.4, siege: 2.4, flyer: 5.2 };   // metres per walk cycle
const SCALE = { worker: .95, infantry: 1.05, spear: 1.02, archer: 1, caster: 1.02, champion: 1.42, cavalry: 1.05, siege: 1.05, flyer: 1.0 };
const SWING = { champion: .95, siege: 1.3, archer: .85, caster: .9, cavalry: .75 };
const FALLEN = { lie: 5, fade: 1.6 };
// what the troops are made of decides what flies off them; people and beasts bleed
const MADE = { avishkar_worker: 'spark', avishkar_cavalry: 'spark', avishkar_siege: 'spark', avishkar_flyer: 'spark', avishkar_champion: 'spark', ravnica_siege: 'spark', ravnica_champion: 'chip' };
const bleed = (s) => s.race === 'phyrexia' ? 'oil' : MADE[`${s.race}_${s.role}`] || 'blood';
// what each side shoots; everything not listed is an arrow
const SHOTS = {
  dominaria: { caster: 'magic' }, phyrexia: { archer: 'oil', flyer: 'oil', caster: 'magic', siege: 'gorge', tower: 'oil', hall: 'oil' },
  ravnica: { archer: 'bolt', flyer: 'bolt', tower: 'bolt', hall: 'bolt', caster: 'magic', siege: 'spark' }, avishkar: { archer: 'bullet', flyer: 'bullet', hall: 'bullet', tower: 'aether', caster: 'aether', siege: 'shell' },
};
const FLIGHT = { arrow: [30, .14], bolt: [36, .09], bullet: [62, .01], oil: [19, .16], magic: [21, .04], aether: [26, .04], gorge: [16, .34], spark: [30, .10], shell: [21, .30], heal: [13, .1] };   // speed, height of the arc
const LOOSE = { arrow: ['bow1', 'bow2'], bolt: ['xbow1', 'xbow2'], bullet: ['rifle1', 'rifle2'], oil: ['spit'], magic: ['cast'], aether: ['cast'], gorge: ['fling'], spark: ['sparkgun'], shell: ['cannon'], heal: ['cast'] };
const MELEE = {
  dominaria: { infantry: ['sword1', 'sword2', 'sword3'], spear: ['spear1', 'spear2', 'spear3'], cavalry: ['heavy2', 'heavy3', 'spear1'], champion: ['holyblade'], worker: ['spear1', 'spear3'] },
  phyrexia: { infantry: ['heavy1', 'heavy2', 'sword2'], spear: ['spear1', 'spear2', 'spear3'], cavalry: ['claw1', 'claw2'], champion: ['heavy1', 'heavy2', 'heavy3'], worker: ['claw1', 'claw2'] },
  ravnica: { infantry: ['heavy1', 'sword1', 'sword3'], spear: ['spear1', 'spear2', 'sword2'], champion: ['stone1', 'stone2'], worker: ['spear1', 'spear3'] },
  avishkar: { spear: ['spear1', 'spear2', 'spear3'], cavalry: ['heavy2', 'sword1', 'heavy3'], champion: ['brass1', 'brass2'], worker: ['wrench1', 'wrench2'] },
};
const UP = new THREE.Vector3(0, 1, 0);

export class View {
  constructor(renderer, sim, me, audio) {
    this.sim = sim; this.me = me; this.audio = audio; this.renderer = renderer;
    this.world = new World(renderer, sim.map); this.scene = this.world.scene; this.fx = new Fx(this.scene);
    this.cam = new THREE.PerspectiveCamera(34, 1, 1, 420); this.at = { x: sim.map.size / 2, z: sim.map.size / 2 }; this.zoom = this.zoomTo = 43;
    this.batches = {}; this.st = new Map(); this.fallen = []; this.ruins = []; this.selected = new Set(); this.hover = 0; this.orders = []; this.time = 0;
    this.fowOn = me >= 0; shared.uFowOn.value = this.fowOn ? 1 : 0;
    const n = sim.n;
    this.seen = new Uint8Array(n * n); this.fow = new Float32Array(n * n * 2); this.fowTo = new Float32Array(n * n * 2); this.fowData = new Uint8Array(n * n * 4);
    this.fowTex = new THREE.DataTexture(this.fowData, n, n); this.fowTex.magFilter = this.fowTex.minFilter = THREE.LinearFilter; shared.uFow.value?.dispose?.(); shared.uFow.value = this.fowTex;
    sim.players.forEach((p, i) => shared.uTeams.value[i].set(Data.TEAM_COLORS[p.color % 4]).offsetHSL(0, -.06, 0));
    this.colors = { good: new THREE.Color(.25, 1, .4), foe: new THREE.Color(1, .22, .15), res: new THREE.Color(1, .82, .3), ally: new THREE.Color(1, .9, .3) };
    if (me >= 0) { const h = sim.list.find((e) => e.owner === me && e.role === 'hall'); this.at = { x: h.x, z: h.y + 5 }; }
    this.look(true); this.fogT = 0;
  }

  static models(races) {
    const out = ['gold', 'aether', 'rubble', 'scaffold'];
    for (const r of races) { for (const u of Data.UNIT_ORDER) if (hasUnit(r, u)) out.push(`${r}_${u}`); for (const b of Data.BUILD_ORDER) if (hasBuilding(r, b)) out.push(`${r}_${b}`); }
    return out;
  }

  /** Loads every model of the races in play; report(done, all). */
  async load(report) {
    const names = View.models([...new Set(this.sim.players.map((p) => p.race))]);
    let done = 0;
    await Promise.all(names.map(async (n) => { const m = await loadModel(n); this.batches[n] ||= new Batch(m, this.scene, /_(infantry|worker|spear|archer)$/.test(n) ? 64 : 12); report?.(++done, names.length); }));
    await Promise.all(themeModels(this.sim.map.template.id).map(loadModel)); await this.world.plant();
    this.updateFow(); this.fow.set(this.fowTo);
  }

  setQuality(q) { this.quality = q; this.world.setQuality(q); }

  // --- fog of war ---

  updateFow() {
    const n = this.sim.n, S = this.seen;
    if (!this.fowOn) return;
    for (let i = 0; i < S.length; i++) if (S[i] === 2) S[i] = 1;
    const team = this.sim.team(this.me);
    for (const e of this.sim.list) {
      if (!e.alive || e.owner < 0 || this.sim.team(e.owner) !== team) continue;
      const sight = e.isUnit ? Data.UNITS[e.role].sight : (Data.BUILDINGS[e.role].sight || 6) * (e.complete ? 1 : .5), r = Math.ceil(sight / CELL), cx = Math.floor(e.x / CELL), cy = Math.floor(e.y / CELL), rr = (r + .3) ** 2;
      for (let y = Math.max(0, cy - r); y <= Math.min(n - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(n - 1, cx + r); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= rr) S[y * n + x] = 2;
    }
    for (let i = 0; i < S.length; i++) { this.fowTo[i * 2] = S[i] === 2 ? 1 : 0; this.fowTo[i * 2 + 1] = S[i] ? 1 : 0; }
  }

  blendFow(dt) {
    if (!this.fowOn) return;
    const k = 1 - Math.exp(-dt * 5), a = this.fow, b = this.fowTo, d = this.fowData, n = this.sim.n;
    for (let i = 0; i < a.length; i++) a[i] += (b[i] - a[i]) * k;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {          // softened over the neighbours
      const i = y * n + x, l = x ? i - 1 : i, r = x < n - 1 ? i + 1 : i, u = y ? i - n : i, w = y < n - 1 ? i + n : i;
      for (let q = 0; q < 2; q++) d[i * 4 + q] = (a[i * 2 + q] * .4 + (a[l * 2 + q] + a[r * 2 + q] + a[u * 2 + q] + a[w * 2 + q]) * .15) * 255;
    }
    this.fowTex.needsUpdate = true;
  }

  cellSeen(x, y) { const n = this.sim.n, i = Math.floor(x / CELL), j = Math.floor(y / CELL); return i >= 0 && j >= 0 && i < n && j < n ? this.seen[j * n + i] : 0; }

  /** Lifts the fog for good. */
  reveal() { this.fowOn = false; this.fowData.fill(255); this.fowTex.needsUpdate = true; this.seen.fill(2); }
  canSee(e) { if (!this.fowOn || (e.owner >= 0 && this.sim.team(e.owner) === this.sim.team(this.me))) return true; const s = this.cellSeen(e.x, e.y); return e.isUnit ? s === 2 : s >= 1; }
  watching(x, y) { return !this.fowOn || this.cellSeen(x, y) === 2; }

  // --- camera ---

  look(snap) {
    const S = this.sim.map.size;
    this.at.x = clamp(this.at.x, 4, S - 4); this.at.z = clamp(this.at.z, 6, S + 2); this.zoomTo = clamp(this.zoomTo, 13, 72);
    if (snap) this.zoom = this.zoomTo;
    const z = this.zoom, pitch = lerp(40, 57, clamp((z - 13) / 26) ** .8) * Math.PI / 180, y = this.groundY = lerp(this.groundY ?? 0, this.world.height(this.at.x, this.at.z), .2);
    this.cam.position.set(this.at.x, y + Math.sin(pitch) * z, this.at.z + Math.cos(pitch) * z); this.cam.lookAt(this.at.x, y + .8, this.at.z); this.cam.updateMatrixWorld();
  }

  pan(dx, dz) { this.at.x += dx; this.at.z += dz; }
  lookAt(x, y) { this.at.x = x; this.at.z = y + 2; }

  /** Where the pointer meets the ground, in map metres. */
  ground(px, py) {
    const v = new THREE.Vector3(px / this.w * 2 - 1, 1 - py / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), o = this.cam.position;
    let t = -o.y / Math.min(v.y, -.05);
    for (let k = 0; k < 4; k++) t = (this.world.height(clamp(o.x + v.x * t, 0, this.sim.map.size), clamp(o.z + v.z * t, 0, this.sim.map.size)) - o.y) / Math.min(v.y, -.05);
    return { x: o.x + v.x * t, y: o.z + v.z * t };
  }

  /** Screen place of a thing, `up` metres above its foot: { x, y, k: pixels per metre }. */
  screen(e, up = 0) {
    const s = this.st.get(e.id), x = s?.x ?? e.x, z = s?.z ?? e.y, v = (this._v ||= new THREE.Vector3()).set(x, (s?.y ?? this.world.height(x, z)) + up, z), d = v.distanceTo(this.cam.position);
    v.project(this.cam);
    return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h, k: this.h / (2 * d * Math.tan(this.cam.fov * Math.PI / 360)), ok: v.z < 1 };
  }

  entAt(px, py) {
    let best = null, bd = Infinity;
    for (const e of this.sim.list) {
      if (!e.alive || !this.canSee(e)) continue;
      const s = this.screen(e, e.isUnit ? 1 : e.isBuilding ? e.size * .55 : .5), r = (e.isUnit ? e.radius * 1.3 + .55 : e.size * CELL * .52) * s.k, d = Math.hypot(s.x - px, (s.y - py) * (e.isUnit ? .75 : .85)) - (e.isUnit ? 8 : 0);
      if (d < r && d < bd) { bd = d; best = e; }
    }
    return best;
  }

  entsIn(x0, y0, x1, y1) { return this.sim.list.filter((e) => { if (!e.alive || !this.canSee(e)) return false; const s = this.screen(e, .8); return s.x >= x0 && s.x <= x1 && s.y >= y0 && s.y <= y1; }); }

  mark(x, y, attack) { this.orders.push({ x, y, t: 0, attack }); }

  // --- every frame ---

  /** dt in seconds, alpha 0..1 between the last two steps, `run` false while paused. */
  update(dt, alpha, run = true) {
    this.time += dt; shared.uTime.value = this.time;
    this.zoom += (this.zoomTo - this.zoom) * (1 - Math.exp(-dt * 10));
    this.look();
    this.audio?.listen(this.at.x, this.at.z, this.zoom);
    if ((this.fogT -= dt) <= 0) { this.fogT = .2; this.updateFow(); this.world.flushStains(); }
    this.blendFow(dt);
    const move = run ? dt : 0;
    for (const k in this.batches) this.batches[k].reset();
    this.cam.updateMatrixWorld();
    const fr = (this._fr ||= new THREE.Frustum()).setFromProjectionMatrix((this._m ||= new THREE.Matrix4()).multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse)), ball = this._b ||= new THREE.Sphere();
    this.inView = (x, y, z, r) => { ball.center.set(x, y, z); ball.radius = r; return fr.intersectsSphere(ball); };
    const alive = this._alive = (this._alive || 0) + 1;
    for (const e of this.sim.list) if (e.alive) { this.ent(e, alpha, move); const s = this.st.get(e.id); s.alive = alive; }
    for (const [id, s] of this.st) if (s.alive !== alive) { this.st.delete(id); this.fell(s); }
    this.drawFallen(move);
    if (this.ghost) this.drawGhost();
    this.rings(dt);
    this.fx.update(move);
    for (const k in this.batches) this.batches[k].flush();
    this.world.follow(this.at.x, this.at.z - this.zoom * .12, this.zoom * .98 + 6);
  }

  ent(e, alpha, dt) {
    const x = e.isUnit ? lerp(e.px, e.x, alpha) : e.x, z = e.isUnit ? lerp(e.py, e.y, alpha) : e.y;
    let s = this.st.get(e.id);
    if (!s) {
      s = { e, x, z, y: 0, yaw: e.facing, cat: e.cat, role: e.role, race: e.owner >= 0 ? this.sim.players[e.owner].race : '', owner: e.owner, size: e.size, hp: e.hp, atk: e.atkN, flash: 0, phase: Math.random(), clip: 'idle', t: 0, prev: 0, mix: 0, swing: 9, fx: Math.random(), wasBuilt: e.complete };
      this.st.set(e.id, s);
      if (e.isBuilding) this.world.addStain(x, z, e.size * CELL * (s.race === 'phyrexia' ? 1.15 : .82), s.race === 'phyrexia', s.race === 'phyrexia' ? .95 : 1);
    }
    const seen = this.canSee(e);
    if (e.hp < s.hp - .5) { s.flash = 1; if (seen && e.isUnit && Math.random() < .5) this.fx.puff(bleed(s), x, s.y + 1.2, z, 3, { speed: 1.6 }); }
    s.hp = e.hp; s.flash = Math.max(0, s.flash - dt * 5);
    if (e.atkN !== s.atk) { s.atk = e.atkN; s.swing = 0; s.hitDone = false; if (seen) this.attack(e, s); }
    if (e.isUnit) this.unit(e, s, x, z, dt, seen); else if (e.isBuilding) this.building(e, s, dt, seen); else if (seen) this.deposit(e, s, x, z);
  }

  unit(e, s, x, z, dt, seen) {
    const model = this.batches[`${s.race}_${e.role}`]?.model, moved = Math.hypot(x - s.x, z - s.z), len = SWING[e.role] || .62;
    s.x = x; s.z = z;
    const base = e.flying ? Math.max(0, this.world.height(x, z)) + FLY : this.world.height(x, z);
    s.y = s.y ? s.y + (base - s.y) * Math.min(1, dt * (e.flying ? 3 : 14) + (dt ? 0 : 0)) : base;
    s.yaw += Math.atan2(Math.sin(e.facing - s.yaw), Math.cos(e.facing - s.yaw)) * (1 - Math.exp(-dt * 11));
    s.swing += dt; s.elite = e.elite; s.flying = e.flying;
    if (!model) return;
    const clip = s.swing < len ? 'attack' : e.anim === A_WALK ? 'walk' : e.anim === A_WORK ? 'work' : 'idle', C = model.clips;
    if (clip === 'walk') s.phase = (s.phase + moved / STRIDE[e.role]) % 1; else if (clip === 'work') { const p = s.phase; s.phase = (s.phase + dt / 1.05) % 1; if (p < .5 && s.phase >= .5 && seen) this.toil(e, s); } else if (clip === 'idle') s.phase = (s.phase + dt / (e.flying ? .95 : 3)) % 1;
    if (clip !== s.clip) { s.prev = s.row || 0; s.mix = 1; s.clip = clip; if (clip === 'work') s.phase = .1; }
    s.mix = Math.max(0, s.mix - dt / .16);
    const [first, n] = C[clip]; s.row = first + (clip === 'attack' ? Math.min(1, s.swing / len) : s.phase) * n;
    if (!seen || !this.inView(x, s.y + 1, z, e.flying ? 7 : 4)) return;
    if (clip === 'walk' && dt && (e.role === 'cavalry' || e.role === 'siege') && Math.random() < dt * 7) this.fx.puff('dust', x, s.y + .15, z, 1, { spread: .4 });
    const scale = SCALE[e.role] * (e.elite ? 1.07 : 1);
    this.batches[model.name].add(this.zoom > 46 || this.quality === 0 && this.zoom > 26 ? 1 : 0, x, s.y, z, s.yaw, scale, s.row, s.prev, s.mix * s.mix * (3 - 2 * s.mix), this.team(e.owner) + (e.elite ? 8 : 0) + (e.carry > 0 && e.role === 'worker' ? 16 : 0), s.flash * .8);
  }

  team(owner) { return owner < 0 ? 0 : owner; }

  building(e, s, dt, seen) {
    const b = this.batches[`${s.race}_${e.role}`];
    s.x = e.x; s.z = e.y; s.y = this.world.height(e.x, e.y); s.swing += dt;
    if (!b || !seen) return;
    const m = b.model, near = this.inView(e.x, s.y + 3, e.y, e.size * 2.2 + 3), c = m.clips.idle, dark = s.race === 'phyrexia', watched = this.watching(e.x, e.y);
    if (!e.complete) s.shown = lerp(s.shown ?? e.built, e.built, Math.min(1, dt * 4)); else if (!s.wasBuilt) { s.wasBuilt = true; this.fx.puff(dark ? 'acid' : 'dust', e.x, s.y + 1, e.y, 26, { spread: e.size * .9, speed: 1.6, size: dark ? 1 : 1.4 }); }
    if (!near) return;
    s.phase = (s.phase + dt / 9) % 1;
    const row = c[0] + s.phase * (c[1] > 1 ? c[1] : 0);
    b.add(this.zoom > 58 ? 1 : 0, e.x, s.y, e.y, 0, 1, row, 0, 0, this.team(e.owner), s.flash * .22, e.complete ? 1 : .06 + .94 * (s.shown || 0));
    if (!e.complete) {
      if (!dark) this.batches.scaffold.add(0, e.x, s.y - 2.4 * clamp((e.built - .85) / .15), e.y, 0, e.size * .93, 0, 0, 0, 0);
      else if (dt && Math.random() < dt * 14) this.fx.puff('acid', e.x + rand(-1, 1) * e.size * .8, s.y + e.built * m.height * .8, e.y + rand(-1, 1) * e.size * .8, 1, { speed: .8 });
      return;
    }
    if (!dt || !watched) return;
    const smoke = m.points.smoke, f = e.hp / e.maxHp;
    if (smoke && (e.role !== 'forge' || e.queue.length || Math.random() < .4) && Math.random() < dt * 5) this.fx.puff(dark ? 'oilsmoke' : 'smoke', e.x + smoke[0], s.y + smoke[1], e.y + smoke[2], 1, { spread: .08, size: e.role === 'house' ? .7 : 1.1 });
    if (f < .66) {
      const n = f < .33 ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const a = e.id * 2.3 + i * 2.1, r = e.size * .62, X = e.x + Math.cos(a) * r, Z = e.y + Math.sin(a) * r, Y = s.y + m.height * (.22 + .13 * ((i * 7 + e.id) % 4));
        if (Math.random() < dt * 16) this.fx.puff('fire', X, Y, Z, 1, { spread: .22 });
        if (Math.random() < dt * 3.4) this.fx.puff('black', X, Y + .6, Z, 1, { spread: .2 });
        if (Math.random() < dt * 3) this.fx.puff('ember', X, Y + .3, Z, 1, { spread: .3, speed: .6 });
      }
      if (this.zoom < 60) this.audio?.near('fire', e.x, e.y);
    }
  }

  deposit(e, s, x, z) {
    s.x = x; s.z = z; s.y = this.world.height(x, z);
    if (!this.inView(x, s.y + 1, z, 2)) return;
    const full = Data.RESOURCES[e.role].amount, k = .72 + .42 * Math.sqrt(clamp(e.amount / full));
    this.batches[e.role].add(this.zoom > 58 ? 1 : 0, x, s.y - .05, z, (e.id * 1.7) % 6.28, k, 0, 0, 0, 0);
    if (e.role === 'aether' && Math.random() < .004) this.fx.puff('shard', x, s.y + 1.2, z, 1, { spread: .4, speed: .3, size: .7 });
  }

  /** One stroke of work: chips and a sound. */
  toil(e, s) {
    const f = .85, X = s.x + Math.sin(s.yaw) * f, Z = s.z + Math.cos(s.yaw) * f;
    if (e.order === GATHER) { const r = this.sim.get(e.target); if (r?.role === 'aether') { this.fx.puff('shard', X, s.y + .8, Z, 4, { speed: 1.6 }); this.audio?.at(pick('crystal1', 'crystal2'), X, Z, .32); } else { this.fx.puff('gold', X, s.y + .7, Z, 3, { speed: 1.9 }); this.fx.puff('chip', X, s.y + .7, Z, 3, { speed: 1.7 }); this.audio?.at(pick('pick1', 'pick2', 'pick3'), X, Z, .4); } } else if (e.order === BUILD) {
      if (s.race === 'phyrexia') { this.fx.puff('acid', X, s.y + 1, Z, 4, { speed: 1.2, size: .8 }); this.audio?.at(pick('graft1', 'graft2'), X, Z, .4); } else { this.fx.puff('dust', X, s.y + .9, Z, 2, { size: .5 }); this.audio?.at(s.race === 'avishkar' ? pick('wrench1', 'wrench2') : pick('hammer1', 'hammer2', 'hammer3'), X, Z, .45); if (s.race === 'avishkar') this.fx.puff('spark', X, s.y + 1, Z, 3, { speed: 1.8 }); }
    }
  }

  // --- fighting ---

  attack(e, s) {
    const t = this.sim.get(e.atkTarget), dark = s.race === 'phyrexia', a = this.audio, r = e.role;
    if (!t) return;
    const heal = t.owner === e.owner, ranged = heal || ['archer', 'flyer', 'caster', 'siege', 'tower', 'hall'].includes(r);
    const T = () => { const q = this.st.get(t.id); return new THREE.Vector3(t.x, (q?.y ?? this.world.height(t.x, t.y)) + (t.isBuilding ? 1.6 : t.flying ? 1.4 : 1.15), t.y); };
    if (!ranged) {
      setTimeout(() => {
        const p = T();
        if (t.isBuilding) { const d = Math.hypot(e.x - p.x, e.y - p.z) || 1; p.x += (e.x - p.x) / d * t.radius; p.z += (e.y - p.z) / d * t.radius; }
        this.fx.puff('spark', p.x, p.y, p.z, t.race === 'x' ? 0 : 7, { speed: 3.2 }); this.fx.puff('flash', p.x, p.y, p.z, 1, { size: r === 'champion' ? 1.7 : .7 });
        if (r === 'champion' && s.race === 'dominaria') this.fx.puff('heal', p.x, p.y, p.z, 14, { speed: 2.6 });
        if (r === 'champion' && s.race !== 'dominaria') this.fx.puff('dust', p.x, p.y - .6, p.z, 5, { spread: .4, speed: 1.5 });
        if (t.isBuilding) this.fx.puff('chip', p.x, p.y, p.z, 4, { speed: 2 });
        const S = MELEE[s.race]?.[r];
        if (S) a?.at(pick(...S), p.x, p.z, r === 'champion' ? .75 : .5);
        if (dark && r === 'champion' && Math.random() < .2) a?.at('roar', p.x, p.z, .6);
        if (s.race === 'avishkar' && r === 'cavalry' && Math.random() < .3) a?.at('rev', p.x, p.z, .4);
      }, (SWING[r] || .62) * 400);
      return;
    }
    const m = this.batches[`${s.race}_${r}`]?.model, mz = m?.points.muzzle, from = new THREE.Vector3(s.x, s.y + (e.isBuilding ? 5 : 1.6), s.z);
    if (mz) from.set(mz[0], mz[1], mz[2]).multiplyScalar(e.isUnit ? SCALE[r] : 1).applyAxisAngle(UP, e.isUnit ? e.facing : 0).add(new THREE.Vector3(s.x, s.y, s.z));
    const kind = heal ? 'heal' : SHOTS[s.race]?.[r] || 'arrow', big = r === 'siege', wait = e.isBuilding ? 0 : { archer: 300, caster: 330, siege: 430, flyer: 260 }[r] || 200;
    const n = r === 'hall' || (r === 'tower' && !dark) ? 2 : 1;
    setTimeout(() => {
      if (kind === 'bullet') this.fx.puff('aether', from.x, from.y, from.z, 4, { speed: 1.2, size: .8 });
      if (kind === 'shell' || kind === 'spark') { this.fx.puff('flash', from.x, from.y, from.z, 2, { size: 2 }); this.fx.puff(kind === 'shell' ? 'smoke' : 'magic', from.x, from.y, from.z, kind === 'shell' ? 9 : 14, { speed: 1.6 }); }
      for (let i = 0; i < n; i++) {
        const to = T(); if (n > 1) { to.x += rand(-.4, .4); to.z += rand(-.4, .4); }
        const [v, arc] = FLIGHT[kind];
        this.fx.shoot(kind, from.clone(), to, v * rand(.95, 1.05), arc, () => {
          if (kind === 'arrow') { this.fx.puff('chip', to.x, to.y, to.z, 2, { speed: 1.5 }); if (!i) a?.at('arrowhit', to.x, to.z, .32); }
          if (kind === 'bolt') { this.fx.puff('zap', to.x, to.y, to.z, 6, { speed: 2.4 }); if (!i) a?.at('zaphit', to.x, to.z, .3); }
          if (kind === 'bullet') { this.fx.puff('spark', to.x, to.y, to.z, 5, { speed: 2.6 }); this.fx.puff('aether', to.x, to.y, to.z, 5, { speed: 1.6, size: .7 }); if (!i) a?.at('arrowhit', to.x, to.z, .26); }
          if (kind === 'aether') { this.fx.puff('aether', to.x, to.y, to.z, 18, { speed: 2.6 }); this.fx.puff('flash', to.x, to.y, to.z, 1, { size: 1.4 }); a?.at('magichit', to.x, to.z, .42); }
          if (kind === 'spark') { this.fx.puff('zap', to.x, to.y, to.z, 40, { speed: 6, size: 1.6 }); this.fx.puff('magic', to.x, to.y, to.z, 22, { speed: 3.4, size: 2.2 }); this.fx.puff('flash', to.x, to.y, to.z, 2, { size: 4 }); this.fx.puff('bigdust', to.x, to.y - .6, to.z, 4, { spread: .8 }); this.world.addStain(to.x, to.z, 1.7, false, .7); a?.at('sparkboom', to.x, to.z, .8); this.shake(to.x, to.z, .4); }
          if (kind === 'shell') { this.fx.puff('fire', to.x, to.y, to.z, 16, { speed: 3, size: 1.3 }); this.fx.puff('aether', to.x, to.y, to.z, 14, { speed: 4, size: 1.4 }); this.fx.puff('flash', to.x, to.y, to.z, 2, { size: 4 }); this.fx.puff('bigdust', to.x, to.y - .6, to.z, 6, { spread: .8 }); this.fx.puff('chip', to.x, to.y, to.z, 12, { speed: 4.5, size: 1.4 }); this.world.addStain(to.x, to.z, 1.9, false, .8); a?.at('shell', to.x, to.z, .85); this.shake(to.x, to.z, .5); }
          if (kind === 'oil') { this.fx.puff('acid', to.x, to.y, to.z, 7, { speed: 2 }); this.fx.puff('oil', to.x, to.y, to.z, 4, { speed: 2 }); a?.at('splat', to.x, to.z, .32); }
          if (kind === 'magic') { this.fx.puff('magic', to.x, to.y, to.z, 16, { speed: 2.6 }); this.fx.puff('flash', to.x, to.y, to.z, 1, { size: 1.6 }); a?.at('magichit', to.x, to.z, .42); }
          if (kind === 'heal') { this.fx.puff('heal', to.x, to.y, to.z, 12, { spread: .4, speed: .6 }); a?.at('heal', to.x, to.z, .3); }
          if (kind === 'gorge') { this.fx.puff('acid', to.x, to.y, to.z, 34, { speed: 4.4, size: 2 }); this.fx.puff('bigdust', to.x, to.y - .6, to.z, 6, { spread: .8 }); this.fx.puff('oil', to.x, to.y, to.z, 16, { speed: 4, size: 1.6 }); this.world.addStain(to.x, to.z, 2.2, true, .7); a?.at('boom', to.x, to.z, .85); this.shake(to.x, to.z, .5); }
        });
      }
      a?.at(pick(...LOOSE[kind]), s.x, s.z, big ? .7 : .4);
    }, wait);
  }

  shake(x, z, k) { const d = Math.hypot(x - this.at.x, z - this.at.z); if (d < this.zoom) this.jolt = Math.max(this.jolt || 0, k * (1 - d / this.zoom)); }

  /** Something died since the last frame. */
  fell(s) {
    const { x, z, role } = s, a = this.audio;
    if (s.cat === RESOURCE) { this.fx.puff(role === 'gold' ? 'dust' : 'shard', x, s.y + .5, z, 10, { spread: .5, speed: 1 }); return; }
    if (this.fowOn && s.owner !== this.me && !this.watching(x, z)) return;
    if (s.cat === BUILDING) {
      this.ruins.push({ ...s, t: 0 });
      const w = s.size * CELL / 2;
      this.fx.puff('bigdust', x, s.y + .6, z, 12 + s.size * 6, { spread: w, speed: 1.4 }); this.fx.puff('black', x, s.y + 2, z, 8, { spread: w * .7 }); this.fx.puff('chip', x, s.y + 2, z, 24, { spread: w * .6, speed: 4, size: 1.8 }); this.fx.puff('ember', x, s.y + 1.5, z, 24, { spread: w * .6, speed: 2 });
      a?.at(s.size > 2 ? 'collapse' : 'crumble', x, z, 1); this.shake(x, z, s.size * .22); this.world.addStain(x, z, w * 1.3, false, 1);
      return;
    }
    this.fallen.push({ ...s, t: 0, yaw: s.yaw + rand(-.4, .4) });
    this.fx.puff(bleed(s), x, s.y + 1, z, 9, { speed: 2.4, size: 1.3 });
    const beast = s.race === 'phyrexia' && ['cavalry', 'siege', 'flyer'].includes(role);
    const made = MADE[`${s.race}_${role}`];
    a?.at(made === 'chip' ? 'crumble' : made && role !== 'cavalry' ? pick('die_a1', 'die_a2') : beast ? 'die_beast' : s.race === 'phyrexia' ? pick('die_p1', 'die_p2') : role === 'champion' || role === 'flyer' ? 'die_f' : pick('die_m1', 'die_m2'), x, z, .5);
    setTimeout(() => a?.at('body', x, z, .4), 520);
  }

  drawFallen(dt) {
    this.fallen = this.fallen.filter((c) => {
      c.t += dt;
      const b = this.batches[`${c.race}_${c.role}`]; if (!b || c.t > FALLEN.lie + FALLEN.fade) return false;
      const [f, n] = b.model.clips.die, g = Math.max(this.world.height(c.x, c.z), -.4), drop = c.flying ? clamp(c.t / .75) : 1, k = clamp(c.t / (c.flying ? 1.1 : .95)), fade = clamp((c.t - FALLEN.lie) / FALLEN.fade);
      if (c.flying && drop >= 1 && !c.hit) { c.hit = true; this.fx.puff('dust', c.x, g + .2, c.z, 10, { spread: .6, speed: 1.4 }); }
      if (this.watching(c.x, c.z) && this.inView(c.x, g, c.z, 4)) b.add(this.zoom > 40 ? 1 : 0, c.x, g + (c.y - g) * (1 - drop * drop) - fade * .25, c.z, c.yaw, SCALE[c.role] * (c.elite ? 1.07 : 1), f + k * n, c.row || 0, clamp(1 - c.t / .15), this.team(c.owner) + (c.elite ? 8 : 0), Math.max(0, .5 - c.t * 3), 1, fade * .98);
      return true;
    });
    this.ruins = this.ruins.filter((c) => {
      c.t += dt;
      const b = this.batches[`${c.race}_${c.role}`], f = clamp(c.t / 1.7), g = this.world.height(c.x, c.z), k = c.size / 2 * .95;
      if (c.t > 26) return false;
      if (f < 1 && b) b.add(0, c.x + Math.sin(c.t * 41) * .05, g - f * f * b.model.height * .8, c.z + Math.cos(c.t * 37) * .05, Math.sin(c.t * 7) * .012, 1, b.model.clips.idle[0], 0, 0, this.team(c.owner), 0, 1, f * .75);
      this.batches.rubble.add(0, c.x, g - .6 * (1 - f) * k, c.z, c.size, k, 0, 0, 0, 0, 0, 1, clamp((c.t - 22) / 4) * .98);
      if (dt && c.t < 12 && Math.random() < dt * 3 * (1 - c.t / 12)) this.fx.puff('black', c.x, g + .6, c.z, 1, { spread: c.size * .5 });
      return true;
    });
  }

  drawGhost() {
    const { race, role, cx, cy, ok } = this.ghost, b = this.batches[`${race}_${role}`], w = Data.BUILDINGS[role].size * CELL / 2, x = cx * CELL + w, z = cy * CELL + w, y = this.world.height(x, z);
    b.add(0, x, y + .02, z, 0, 1, b.model.clips.idle[0], 0, 0, this.team(this.me), ok ? .35 : 0, .30 + .7 * clamp(.5 + .5 * Math.sin(this.time * 2) * .12 + .3));
    this.fx.marks.add(x, y + .12, z, -w, ok ? this.colors.good : this.colors.foe, .95);
  }

  rings(dt) {
    const M = this.fx.marks, C = this.colors, sim = this.sim;
    for (const id of new Set([...this.selected, this.hover])) {
      const e = sim.get(id), s = this.st.get(id);
      if (!e?.alive || !s || !this.canSee(e)) continue;
      const r = e.isUnit ? e.radius * SCALE[e.role] + .28 : e.isBuilding ? e.size * CELL * .56 : 1.15, col = e.isResource ? C.res : sim.enemies(this.me, e.owner) ? C.foe : e.owner === this.me ? C.good : C.ally;
      M.add(s.x, this.world.height(s.x, s.z) + .1, s.z, r, col, this.selected.has(id) ? .95 : .4);
      if (this.selected.has(id) && e.isBuilding && e.hasRally && e.owner === this.me) M.add(e.rx, this.world.height(e.rx, e.ry) + .1, e.ry, .6 + .08 * Math.sin(this.time * 5), C.ally, .9);
    }
    this.orders = this.orders.filter((o) => { o.t += dt; const f = o.t / .55; if (f >= 1) return false; for (const k of [1, .5]) M.add(o.x, this.world.height(o.x, o.y) + .12, o.y, Math.max(.12, 1.25 * k * (1 - f)), o.attack ? C.foe : C.good, 1 - f * .6); return true; });
    M.flush();
    if (this.jolt > .01) { this.jolt *= Math.exp(-dt * 7); this.cam.position.x += Math.sin(this.time * 71) * this.jolt * .35; this.cam.position.y += Math.sin(this.time * 83) * this.jolt * .35; this.cam.updateMatrixWorld(); }
  }

  resize(w, h) { this.w = w; this.h = h; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }

  dispose() { this.disposed = true; for (const k in this.batches) this.batches[k].dispose(); this.world.dispose(); this.fowTex.dispose(); }
}
