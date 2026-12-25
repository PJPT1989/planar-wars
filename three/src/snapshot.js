// The whole match in a few kilobytes: what the host of an online match sends its guests ten times
// a second, and how a guest's own Sim is made to match it. Anything the view or the interface reads
// from a unit, a building or a player on a guest has to travel here.
import { Data } from './data.js';
import { UNIT, BUILDING, RESOURCE } from './sim.js';

const P = 200;                                   // places are sent in steps of 5 mm
const PLAYER = ['gold', 'aether', 'supply', 'cap', 'tier', 'techs', 'researching', 'alive', 'stats', 'ai', 'name'];
const CARRY = ['', 'gold', 'aether'];
const angle = (a) => Math.round((((a / 6.283185307) % 1) + 1) % 1 * 255), u16 = (v) => Math.max(0, Math.min(65535, Math.ceil(v)));

export function pack(sim) {
  const text = new TextEncoder().encode(JSON.stringify(sim.players.map((p) => PLAYER.map((k) => p[k]))));
  let size = 16 + text.length;
  for (const e of sim.list) if (e.alive) size += e.isResource ? 7 : e.isUnit ? 28 : 32 + e.queue.length * 8;
  const d = new DataView(new ArrayBuffer(size));
  let o = 0;
  const b = (v) => d.setUint8(o++, v), h = (v) => { d.setUint16(o, v); o += 2; }, w = (v) => { d.setUint32(o, v); o += 4; }, f = (v) => { d.setFloat32(o, v); o += 4; };
  f(sim.time); b(sim.over ? 1 : 0); b(sim.winner + 1); h(text.length); new Uint8Array(d.buffer, o, text.length).set(text); o += text.length;
  for (const e of sim.list) {
    if (!e.alive) continue;
    b(e.cat + 1); w(e.id);
    if (e.isResource) { h(u16(e.amount)); continue; }
    b((e.isUnit ? Data.UNIT_ORDER : Data.BUILD_ORDER).indexOf(e.role)); b(e.owner); h(u16(e.hp)); h(u16(e.maxHp)); b(e.atkN & 255); w(e.atkTarget);
    if (e.isUnit) {
      h(u16(e.x * P)); h(u16(e.y * P)); b(angle(e.facing)); b(e.order); w(e.target);
      b(e.anim | (e.elite ? 4 : 0) | (e.carry > 0 ? 8 : 0) | Math.max(0, CARRY.indexOf(e.carryType)) << 4);
    } else {
      b(e.cx); b(e.cy); b(Math.floor(e.built * 255)); b((e.complete ? 1 : 0) | (e.hasRally ? 2 : 0) | (e.elite ? 4 : 0)); h(u16(e.rx * P)); h(u16(e.ry * P));
      b(e.queue.length);
      for (const q of e.queue) { const tech = q.kind === 'tech'; b((tech ? 1 : 0) | (q.reserved ? 2 : 0)); b((tech ? Data.TECH_ORDER : Data.UNIT_ORDER).indexOf(q.id)); b(Math.min(255, q.t / q.total * 255)); f(q.total); }
    }
  }
  return new Uint8Array(d.buffer, 0, o);
}

/** Makes a guest's Sim match a snapshot; what is missing from it has died. */
export function apply(sim, bytes) {
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let o = 0;
  const b = () => d.getUint8(o++), h = () => { o += 2; return d.getUint16(o - 2); }, w = () => { o += 4; return d.getUint32(o - 4); }, f = () => { o += 4; return d.getFloat32(o - 4); };
  sim.time = f(); sim.over = b() === 1; sim.winner = b() - 1;
  const n = h(), list = JSON.parse(new TextDecoder().decode(bytes.subarray(o, o + n))); o += n;
  list.forEach((v, i) => {
    const p = sim.players[i], had = p && Object.keys(p.techs).length;
    if (!p) return;
    PLAYER.forEach((k, j) => { p[k] = v[j]; });
    if (Object.keys(p.techs).length !== had) delete sim.cache[i];
  });
  const seen = new Set();
  while (o < d.byteLength) {
    const cat = b() - 1, id = w(); seen.add(id);
    let e = sim.ents.get(id);
    if (cat === RESOURCE) { const a = h(); if (e) e.amount = e.hp = a; continue; }
    const role = (cat === UNIT ? Data.UNIT_ORDER : Data.BUILD_ORDER)[b()], owner = b(), fresh = !e;
    if (fresh) { sim.nextId = id; e = sim.make(cat, role, owner); }
    e.hp = h(); e.maxHp = h(); e.atkN = b(); e.atkTarget = w();
    if (cat === UNIT) {
      const x = h() / P, y = h() / P;
      e.px = fresh ? x : e.x; e.py = fresh ? y : e.y; e.x = x; e.y = y;
      e.facing = b() / 255 * 6.283185307; e.order = b(); e.target = w();
      const g = b(); e.anim = g & 3; e.elite = !!(g & 4); e.carry = g & 8 ? Data.CARRY : 0; e.carryType = CARRY[g >> 4];
      if (fresh) { e.radius = Data.UNITS[role].radius; e.flying = !!Data.UNITS[role].fly; }
    } else if (cat === BUILDING) {
      e.cx = b(); e.cy = b(); e.built = b() / 255;
      const g = b(); e.complete = !!(g & 1); e.hasRally = !!(g & 2); e.elite = !!(g & 4); e.rx = h() / P; e.ry = h() / P;
      if (fresh) { e.size = Data.BUILDINGS[role].size; e.radius = e.size * Data.CELL / 2; e.x = e.px = e.cx * Data.CELL + e.radius; e.y = e.py = e.cy * Data.CELL + e.radius; sim.occupy(e, true); }
      e.queue = Array.from({ length: b() }, () => { const k = b(), tech = !!(k & 1), q = b(), t = b() / 255, total = f(); return { kind: tech ? 'tech' : 'unit', id: (tech ? Data.TECH_ORDER : Data.UNIT_ORDER)[q], t: t * total, total, reserved: !!(k & 2) }; });
    }
  }
  sim.list = sim.list.filter((e) => { if (seen.has(e.id)) return true; e.alive = false; if (!e.isUnit) sim.occupy(e, false); sim.ents.delete(e.id); return false; });
  sim.sort();
}

/** Squeezes a snapshot to about a third; browsers without the means for it send it as it is. */
async function through(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }
export const squeeze = (bytes) => through(bytes, new CompressionStream('deflate-raw'));
export const unsqueeze = (bytes) => through(bytes, new DecompressionStream('deflate-raw'));
