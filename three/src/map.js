// One match's map, laid out from a template (Data.MAPS) and a seed: a grid of 80 x 80 cells of 2 m
// with what is on each cell, its height, the four start spots and where gold and aether lie.
// Ported from the Godot game's map_data.gd.
import { Data, CELL } from './data.js';

export const GROUND = 0, WATER = 1, CLIFF = 2, THICKET = 3, BRIDGE = 4, RAMP = 5, PAVING = 6;
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Small seeded random numbers: the same seed gives the same map on every computer. */
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { f, r: (lo, hi) => lo + (hi - lo) * f(), i: (lo, hi) => lo + Math.floor(f() * (hi - lo + 1)) };
}

export class MapData {
  constructor(index, seed) {
    this.index = index; this.seed = seed; this.template = Data.MAPS[index]; this.shape = this.template.shape;
    const n = this.n = Data.MAP_CELLS;
    this.rng = rng(seed);
    this.cells = new Uint8Array(n * n); this.heights = new Float32Array(n * n); this.vheights = new Float32Array((n + 1) ** 2);
    this.resources = []; this.props = [];
    const e = n - 14;
    this.starts = [[10, 10], [e, e], [e, 10], [10, e]].map(([x, y]) => ({ x, y }));
    ({ open: () => this.open(), river: () => this.river(), canyon: () => this.canyon(), ring: () => this.ring() })[this.shape]();
    this.starts.forEach((_, i) => this.clearBase(i));
    this.baseResources(); this.expansions(); this.connect(); this.finishHeights(); this.scatter();
  }

  get size() { return this.n * CELL; }
  idx(x, y) { return y * this.n + x; }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.n && y < this.n; }
  cell(x, y) { return this.inside(x, y) ? this.cells[y * this.n + x] : CLIFF; }
  walkable(x, y) { if (!this.inside(x, y)) return false; const t = this.cells[y * this.n + x]; return t === GROUND || t >= BRIDGE; }
  put(x, y, k) { if (this.inside(x, y)) this.cells[y * this.n + x] = k; }

  /** Ground height at a point in metres (bilinear over the grid corners). */
  height(px, py) {
    const n = this.n, fx = px / CELL, fy = py / CELL, x = clamp(Math.floor(fx), 0, n - 1), y = clamp(Math.floor(fy), 0, n - 1);
    const tx = clamp(fx - x, 0, 1), ty = clamp(fy - y, 0, 1), w = n + 1, v = this.vheights, i = y * w + x;
    return (v[i] * (1 - tx) + v[i + 1] * tx) * (1 - ty) + (v[i + w] * (1 - tx) + v[i + w + 1] * tx) * ty;
  }

  startCentre(i) { return { x: this.starts[i].x + 2, y: this.starts[i].y + 2 }; }
  toCentre(i) { const s = this.startCentre(i), dx = this.n / 2 - s.x, dy = this.n / 2 - s.y, l = Math.hypot(dx, dy); return { x: dx / l, y: dy / l }; }
  farFromStarts(x, y, d) { return this.starts.every((_, i) => { const s = this.startCentre(i); return Math.hypot(x - s.x, y - s.y) >= d; }); }

  blob(cx, cy, radius, kind, rough = 0.35) {
    const r = Math.ceil(radius * (1 + rough)) + 1, phase = this.rng.f() * TAU, wob = this.rng.r(2, 4);
    for (let y = Math.floor(cy) - r; y <= cy + r; y++) for (let x = Math.floor(cx) - r; x <= cx + r; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, a = Math.atan2(dy, dx);
      const lim = radius * (1 + rough * Math.sin(a * wob + phase) * 0.6 + rough * 0.4 * Math.sin(a * 2 * wob + phase * 1.7));
      if (Math.hypot(dx, dy) <= lim) this.put(x, y, kind);
    }
  }

  /** `count` blobs of `kind`, each where `ok(x, y)` allows. */
  blobs(count, margin, ok, lo, hi, kind, rough) {
    const n = this.n, R = this.rng;
    for (let k = 0; k < count; k++) for (let t = 0; t < 30; t++) {
      const x = R.r(margin, n - margin), y = R.r(margin, n - margin);
      if (ok(x, y)) { this.blob(x, y, R.r(lo, hi), kind, rough); break; }
    }
  }

  open() {
    const n = this.n;
    this.blobs(7, 8, (x, y) => this.farFromStarts(x, y, 20), 2.2, 4.2, WATER);
    this.blobs(26, 2, (x, y) => this.farFromStarts(x, y, 15), 1.2, 3.2, THICKET, 0.5);
    for (let k = 0; k < n; k++) for (const e of [0, n - 1]) if (this.rng.f() < 0.7) { this.put(k, e, THICKET); this.put(e, k, THICKET); }
  }

  river() {
    const n = this.n, mid = n / 2, R = this.rng;
    this.cells.fill(PAVING);
    for (let k = 0; k < n; k++) {
      const wob = Math.round(Math.sin(k * 0.21 + R.f() * 0.2) * 1.2);
      for (let w = -2; w < 2; w++) { this.put(k, mid + w + wob, WATER); this.put(mid + w - wob, k, WATER); }
    }
    this.blob(mid, mid, 4.5, WATER, 0.1);
    for (const along of [11, 26, n - 29, n - 14]) for (let arm = 0; arm < 2; arm++) for (let w = -4; w < 5; w++) for (let b = 0; b < 3; b++) {
      const [x, y] = arm ? [mid + w, along + b] : [along + b, mid + w];
      if (this.cell(x, y) === WATER) this.put(x, y, BRIDGE);
    }
    for (let k = 0; k < 30; k++) for (let t = 0; t < 30; t++) {
      const x = R.r(3, n - 3), y = R.r(3, n - 3);
      if (!this.farFromStarts(x, y, 14) || Math.abs(x - mid) <= 6 || Math.abs(y - mid) <= 6) continue;
      const sx = R.i(1, 3), sy = R.i(1, 3);
      for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) this.put(Math.floor(x) + i, Math.floor(y) + j, THICKET);
      break;
    }
    for (let k = 0; k < 10; k++) {
      const px = R.r(4, n - 4), py = R.r(4, n - 4), r = R.r(2, 4);
      for (let y = Math.floor(py - r); y < Math.floor(py + r); y++) for (let x = Math.floor(px - r); x < Math.floor(px + r); x++) if (this.cell(x, y) === PAVING) this.put(x, y, GROUND);
    }
  }

  canyon() {
    const n = this.n, H = 3.2, r = 21, h = this.heights;
    this.starts.forEach((_, i) => {
      const s = this.startCentre(i), cx = s.x < n / 2 ? 0 : n, cy = s.y < n / 2 ? 0 : n;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const px = x + 0.5 - cx, py = y + 0.5 - cy, edge = Math.min(r + 4 - Math.max(Math.abs(px), Math.abs(py)), (r + 9) * 1.12 - Math.hypot(px, py));
        if (edge > 1) h[this.idx(x, y)] = H; else if (edge > -1) { this.put(x, y, CLIFF); h[this.idx(x, y)] = H * 0.5; }
      }
      const sx = cx ? -1 : 1, sy = cy ? -1 : 1;
      for (const [dx, dy] of [[sx, 0], [0, sy]]) for (let step = 0; step < 40; step++) {
        const px = cx + sx * r * 0.55 + dx * step, py = cy + sy * r * 0.55 + dy * step;
        for (let w = -2; w < 3; w++) { const x = Math.trunc(px + Math.abs(dy) * w), y = Math.trunc(py + Math.abs(dx) * w); if (this.inside(x, y) && this.cell(x, y) === CLIFF) { this.put(x, y, RAMP); h[this.idx(x, y)] = H * 0.5; } }
        const x = Math.trunc(px), y = Math.trunc(py);
        if (step > 4 && this.inside(x, y) && this.cell(x, y) === GROUND && h[this.idx(x, y)] === 0) break;
      }
    });
    this.blobs(18, 4, (x, y) => h[this.idx(Math.floor(x), Math.floor(y))] === 0 && this.cell(Math.floor(x), Math.floor(y)) === GROUND && this.farFromStarts(x, y, 26), 1, 2.4, THICKET, 0.6);
    this.blob(n / 2 + this.rng.r(-3, 3), n / 2 + this.rng.r(-3, 3), 3, WATER, 0.3);
  }

  ring() {
    const n = this.n, R = this.rng;
    this.starts.forEach((_, i) => {
      const s = this.startCentre(i), c = this.toCentre(i), g = Math.atan2(c.y, c.x) + R.r(-0.6, 0.6), gaps = [g + 0.9, g - 0.9];
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const dx = x + 0.5 - s.x, dy = y + 0.5 - s.y, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
        if (d > 15 && d < 18.5 && !gaps.some((q) => Math.abs(Math.atan2(Math.sin(a - q), Math.cos(a - q))) < 0.22)) this.put(x, y, THICKET);
      }
    });
    const mid = (x, y) => Math.hypot(x - n / 2, y - n / 2);
    this.blobs(8, 6, (x, y) => this.farFromStarts(x, y, 22) && mid(x, y) > 8, 1.6, 3, WATER);
    this.blobs(14, 2, (x, y) => this.farFromStarts(x, y, 21) && mid(x, y) > 9, 1, 2.2, THICKET, 0.6);
  }

  clearBase(i) {
    const s = this.startCentre(i), h = this.heights[this.idx(s.x, s.y)], canyon = this.shape === 'canyon';
    for (let y = s.y - 10; y <= s.y + 10; y++) for (let x = s.x - 10; x <= s.x + 10; x++) {
      if (!this.inside(x, y) || Math.hypot(x + 0.5 - s.x, y + 0.5 - s.y) >= 10.5) continue;
      const t = this.cell(x, y);
      if (t === WATER || t === THICKET) this.put(x, y, this.shape === 'river' ? PAVING : GROUND);
      if (!canyon) { if (t === CLIFF) this.put(x, y, GROUND); this.heights[this.idx(x, y)] = h; }
    }
  }

  /** Gold and aether next to each base: a vein row on one side, crystals on the other. */
  baseResources() {
    this.starts.forEach((_, i) => {
      const s = this.startCentre(i), c = this.toCentre(i), a0 = Math.atan2(c.x, -c.y) + this.rng.r(-0.3, 0.3), a1 = Math.atan2(-c.x, c.y) + this.rng.r(-0.3, 0.3);
      this.cluster('gold', s.x + Math.cos(a0) * 7.5, s.y + Math.sin(a0) * 7.5, 8);
      this.cluster('aether', s.x + Math.cos(a1) * 7.5, s.y + Math.sin(a1) * 7.5, 7);
    });
  }

  cluster(type, cx, cy, count) {
    const o = [];
    for (let y = -3; y < 4; y++) for (let x = -3; x < 4; x++) o.push([x, y]);
    o.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    let placed = 0;
    for (const [dx, dy] of o) {
      if (placed >= count) break;
      const x = Math.trunc(cx) + dx, y = Math.trunc(cy) + dy;
      if (!this.walkable(x, y) || this.isResource(x, y) || this.inStart(x, y, 1)) continue;
      this.resources.push({ type, x, y }); placed++;
    }
  }

  isResource(x, y) { return this.resources.some((r) => r.x === x && r.y === y); }
  inStart(x, y, pad) { return this.starts.some((s) => x >= s.x - pad && x < s.x + 4 + pad && y >= s.y - pad && y < s.y + 4 + pad); }

  /** Deposits away from the bases, richer in the middle, so armies have something to fight over. */
  expansions() {
    const m = this.n / 2, R = this.rng, river = this.shape === 'river';
    [[0, -24], [0, 24], [-24, 0], [24, 0]].forEach(([dx, dy], k) => {
      const x = m + dx + R.r(-3, 3), y = m + dy + R.r(-3, 3);
      this.clearDisc(x, y, 4); this.cluster(k % 2 ? 'aether' : 'gold', x, y, 5);
    });
    const count = this.shape === 'ring' ? 8 : 5, gx = river ? m + 10 : m + 6 + R.r(-2, 2), gy = river ? m + 10 : m + 6 + R.r(-2, 2), a = river ? m - 10 : m - 6;
    this.clearDisc(gx, gy, 3.5); this.cluster('gold', gx, gy, count);
    this.clearDisc(a, a, 3.5); this.cluster('aether', a, a, count);
  }

  clearDisc(px, py, r) {
    for (let y = Math.floor(py - r) - 1; y < py + r + 2; y++) for (let x = Math.floor(px - r) - 1; x < px + r + 2; x++) {
      if (!this.inside(x, y) || Math.hypot(x + 0.5 - px, y + 0.5 - py) > r) continue;
      const t = this.cell(x, y);
      if (t === THICKET || t === WATER) this.put(x, y, this.shape === 'river' ? PAVING : GROUND);
    }
  }

  /** If a base cannot walk to the middle, a path is cut straight through. */
  connect() {
    const n = this.n;
    let mx = n / 2 + 6, my = n / 2 + 6;
    if (!this.walkable(mx, my)) { mx = n / 2 + 8; my = n / 2 + 2; }
    for (const s of this.starts) {
      if (this.flood(s.x + 5, s.y + 2).has(this.idx(mx, my))) continue;
      const ax = s.x + 2, ay = s.y + 2, steps = Math.trunc(Math.hypot(mx - ax, my - ay));
      for (let k = 0; k <= steps; k++) for (const [ox, oy] of [[0, 0], [1, 0], [0, 1]]) {
        const x = Math.trunc(ax + (mx - ax) * k / steps) + ox, y = Math.trunc(ay + (my - ay) * k / steps) + oy, t = this.cell(x, y);
        if (this.inside(x, y)) this.put(x, y, t === WATER ? BRIDGE : t === CLIFF ? RAMP : t === THICKET ? GROUND : t);
      }
    }
  }

  flood(x0, y0) {
    const seen = new Set(), st = [[x0, y0]];
    while (st.length) {
      const [x, y] = st.pop(), i = this.idx(x, y);
      if (!this.walkable(x, y) || seen.has(i)) continue;
      seen.add(i); st.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    return seen;
  }

  finishHeights() {
    const n = this.n, h = this.heights;
    for (let i = 0; i < n * n; i++) if (this.cells[i] === WATER) h[i] = Math.min(h[i], 0) - 0.9;
    for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) {
      let s = 0, c = 0;
      for (const [a, b] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) if (this.inside(x + a, y + b)) { s += h[this.idx(x + a, y + b)]; c++; }
      this.vheights[y * (n + 1) + x] = s / Math.max(c, 1);
    }
  }

  /** Trees, ruins, pipes or spires on the thicket cells, boulders on cliffs, loose decoration. */
  scatter() {
    const n = this.n, R = this.rng, kind = this.template.tree;
    const add = (k, x, y, s0, s1, a = 0.15) => this.props.push({ kind: k, x: (x + R.r(a, 1 - a)) * CELL, y: (y + R.r(a, 1 - a)) * CELL, s: R.r(s0, s1), rot: R.f() * TAU });
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const t = this.cell(x, y);
      if (t === THICKET) for (let k = 0; k < (kind === 'ruin' ? 1 : 2); k++) add(kind, x, y, 0.8, 1.25);
      else if (t === CLIFF) { if (R.f() < 0.6) add('boulder', x, y, 0.9, 1.6, 0.2); }
      else if ((t === GROUND || t === PAVING) && R.f() < 0.025 && !this.inStart(x, y, 1) && !this.isResource(x, y)) add(R.f() < 0.5 ? 'pebble' : 'shrub', x, y, 0.6, 1.2, 0);
    }
  }
}
