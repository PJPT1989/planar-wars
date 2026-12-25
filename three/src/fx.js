// Effects: one pool of soft particles for smoke, dust, fire, sparks and magic; arrows; and flat
// marks on the ground (selection rings, order markers, scorches).
import * as THREE from 'three';
import { shared, FOW } from './models.js';

const MAX = 2600, rand = (a, b) => a + Math.random() * (b - a);
// size from, to; life; rise m/s; drag; colour from, to; alpha; add 0 (covers) .. 1 (glows)
export const KIND = {
  dust: { s: [.35, 1.3], life: [.7, 1.2], up: .5, col: ['#a8946c', '#8f8263'], a: .34, add: 0 },
  bigdust: { s: [1.2, 4.2], life: [1.6, 3.2], up: 1.1, col: ['#9a8c78', '#7d746a'], a: .62, add: 0 },
  smoke: { s: [.35, 1.9], life: [2.6, 4.2], up: 1.15, col: ['#6f6a66', '#9b9894'], a: .32, add: 0 },
  black: { s: [.6, 2.8], life: [1.8, 3.2], up: 1.7, col: ['#2a2522', '#4c4744'], a: .55, add: 0 },
  oilsmoke: { s: [.4, 2.1], life: [2.4, 4], up: 1.2, col: ['#1c2a20', '#4a5a50'], a: .4, add: 0 },
  fire: { s: [.95, .15], life: [.45, .85], up: 2.4, col: ['#ffb347', '#e2380c'], a: .95, add: .9, glow: 2.6 },
  ember: { s: [.09, .03], life: [.8, 1.6], up: 2.2, col: ['#ffc15e', '#ff5a1a'], a: 1, add: 1, glow: 4 },
  spark: { s: [.10, .02], life: [.18, .42], up: 0, g: 9, col: ['#ffe9b0', '#ff9a3c'], a: 1, add: 1, glow: 5 },
  flash: { s: [.5, 1.1], life: [.10, .16], up: 0, col: ['#ffe9c0', '#ffb060'], a: .7, add: 1, glow: 1.6 },
  blood: { s: [.10, .24], life: [.35, .6], up: 0, g: 9, col: ['#7a1410', '#4d0d0b'], a: .85, add: 0 },
  oil: { s: [.10, .26], life: [.35, .65], up: 0, g: 9, col: ['#14100f', '#1f1a1a'], a: .95, add: 0 },
  acid: { s: [.28, .06], life: [.25, .5], up: 0, g: 3, col: ['#8dffb4', '#1fae58'], a: .9, add: .7, glow: 1.6 },
  magic: { s: [.34, .04], life: [.3, .6], up: .2, col: ['#cdeaff', '#4aa0ff'], a: .9, add: 1, glow: 2.4 },
  aether: { s: [.28, .04], life: [.25, .55], up: .2, col: ['#c8fff6', '#22c8d8'], a: .9, add: 1, glow: 2.4 },
  zap: { s: [.12, .02], life: [.15, .38], up: 0, g: 5, col: ['#e6f3ff', '#6aa8ff'], a: 1, add: 1, glow: 5 },
  heal: { s: [.16, .05], life: [.6, 1.1], up: 1.3, col: ['#fff2b8', '#8df0a0'], a: 1, add: 1, glow: 2.2 },
  gold: { s: [.07, .03], life: [.25, .5], up: 0, g: 9, col: ['#ffe08a', '#e0a030'], a: 1, add: .6, glow: 2.4 },
  chip: { s: [.09, .07], life: [.3, .55], up: 0, g: 11, col: ['#a8a094', '#7b756c'], a: 1, add: 0 },
  shard: { s: [.09, .02], life: [.35, .7], up: 0, g: 7, col: ['#d4f3ff', '#49b7ff'], a: 1, add: .9, glow: 2.8 },
  leaf: { s: [.12, .12], life: [2, 4], up: -.35, col: ['#8a9a3a', '#6d7a2c'], a: .9, add: 0 },
};
const C = {}; for (const k in KIND) C[k] = KIND[k].col.map((c) => new THREE.Color(c));

export class Fx {
  constructor(scene) {
    this.list = []; this.scene = scene; this.arrows = [];
    const g = this.geo = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new Float32Array(MAX * 4); this.c = new Float32Array(MAX * 4); this.b = new Float32Array(MAX * 3);
    for (const [n, d, w] of [['iP', this.a, 4], ['iC', this.c, 4], ['iB', this.b, 3]]) { const at = new THREE.InstancedBufferAttribute(d, w); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, at); }
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: shared,
      vertexShader: /* glsl */`attribute vec4 iP, iC; attribute vec3 iB; varying vec2 q; varying vec4 vC; varying vec3 vB, vWorld;
        void main(){ q = position.xy; vC = iC; vB = iB; vWorld = iP.xyz; float s = sin(iB.y), c = cos(iB.y); vec4 v = viewMatrix * vec4(iP.xyz, 1.); v.xy += mat2(c, s, -s, c) * position.xy * iP.w; gl_Position = projectionMatrix * v; }`,
      fragmentShader: /* glsl */`varying vec2 q; varying vec4 vC; varying vec3 vB, vWorld; ${FOW}
        float h2(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
        void main(){ float r = length(q); if (r > 1.) discard; float n = vn(q * 1.7 + vB.z * 40.) * .65 + vn(q * 4.3 + vB.z * 17.) * .35;
          float a = smoothstep(1., .15, r + (n - .5) * .9 * (1. - vB.x * .5)) * vC.a; vec3 c = fow(vC.rgb * (.72 + .5 * n + .1 * q.y), vWorld); gl_FragColor = vec4(c * a, a * (1. - vB.x)); }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);

    const ag = new THREE.CylinderGeometry(.022, .022, .85, 4).rotateX(Math.PI / 2), am = new THREE.MeshLambertMaterial({ color: 0xc9b083 });
    this.arrowMesh = new THREE.InstancedMesh(ag, am, 400); this.arrowMesh.frustumCulled = false; this.arrowMesh.count = 0; scene.add(this.arrowMesh);
    this.marks = new Marks(scene);
  }

  /** n particles of a kind; o: spread (m), speed, dir [x, y, z], size, color. */
  puff(kind, x, y, z, n = 1, o = {}) {
    const K = KIND[kind];
    for (let i = 0; i < n && this.list.length < MAX; i++) {
      const sp = o.spread || 0, v = o.speed || 0, a = Math.random() * 6.283, u = rand(-.2, 1), w = Math.sqrt(Math.max(0, 1 - u * u)), k = o.size || 1;
      this.list.push({ k: K, c: C[kind], x: x + rand(-sp, sp), y: y + rand(-sp, sp) * .5, z: z + rand(-sp, sp), vx: w * Math.cos(a) * v + (o.dir?.[0] || 0), vy: u * v + K.up * rand(.7, 1.3) + (o.dir?.[1] || 0), vz: w * Math.sin(a) * v + (o.dir?.[2] || 0), t: 0, life: rand(...K.life), s: k * rand(.8, 1.25), r: Math.random() * 6.283, seed: Math.random(), spin: rand(-.6, .6) });
    }
  }

  /** Something that flies from a to b on an arc, then calls done. */
  shoot(kind, from, to, speed, arc, done) { const d = from.distanceTo(to); this.arrows.push({ kind, from, to, t: 0, dur: Math.max(.08, d / speed), arc: d * arc, done, last: from.clone() }); }

  update(dt) {
    let n = 0;
    const { a, b, c } = this, P = new THREE.Vector3(), M = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), Q = new THREE.Quaternion(), F = new THREE.Vector3(0, 0, 1);
    let arrows = 0;
    this.arrows = this.arrows.filter((s) => {
      s.t += dt;
      const t = Math.min(1, s.t / s.dur);
      P.lerpVectors(s.from, s.to, t); P.y += Math.sin(t * Math.PI) * s.arc;
      if ((s.kind === 'arrow' || s.kind === 'bolt') && arrows < 400) { const d = P.clone().sub(s.last); if (d.lengthSq() > 1e-6) (s.q ||= new THREE.Quaternion()).setFromUnitVectors(F, d.normalize()); M.compose(P, s.q || Q, one); this.arrowMesh.setMatrixAt(arrows++, M); }
      if (s.kind === 'oil') this.puff('acid', P.x, P.y, P.z, 2, { spread: .08, size: 1 });
      if (s.kind === 'gorge') { this.puff('acid', P.x, P.y, P.z, 3, { spread: .2, size: 2 }); this.puff('oilsmoke', P.x, P.y, P.z, 1, { size: .7 }); }
      if (s.kind === 'magic') this.puff('magic', P.x, P.y, P.z, 3, { spread: .1 });
      if (s.kind === 'aether') this.puff('aether', P.x, P.y, P.z, 3, { spread: .1 });
      if (s.kind === 'bolt') this.puff('zap', P.x, P.y, P.z, 1, { spread: .05 });
      if (s.kind === 'bullet') for (let k = 0; k < 4; k++) this.puff('aether', s.last.x + (P.x - s.last.x) * k / 4, s.last.y + (P.y - s.last.y) * k / 4, s.last.z + (P.z - s.last.z) * k / 4, 1, { size: .42 });
      if (s.kind === 'spark') { this.puff('magic', P.x, P.y, P.z, 4, { spread: .2, size: 1.7 }); this.puff('zap', P.x, P.y, P.z, 4, { spread: .3, speed: 2 }); }
      if (s.kind === 'shell') { this.puff('aether', P.x, P.y, P.z, 3, { spread: .1, size: 1.3 }); this.puff('smoke', P.x, P.y, P.z, 1, { size: .6 }); }
      if (s.kind === 'heal') this.puff('heal', P.x, P.y, P.z, 2, { spread: .12 });
      s.last.copy(P);
      if (t < 1) return true;
      s.done?.(); return false;
    });
    this.arrowMesh.count = arrows; this.arrowMesh.instanceMatrix.needsUpdate = true;
    this.list = this.list.filter((p) => {
      p.t += dt;
      if (p.t >= p.life) return false;
      const K = p.k, f = p.t / p.life, drag = Math.exp(-dt * (K.g ? .6 : 1.4));
      p.vx *= drag; p.vz *= drag; p.vy = K.g ? p.vy - K.g * dt : p.vy * Math.exp(-dt * .35);
      p.x += (p.vx + (K.up > .8 ? .5 : 0)) * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.spin * dt;
      const i = n++, e = 1 - (1 - f) ** 2, g = K.glow || 1, al = K.a * Math.min(1, f * 9) * (1 - f) ** (K.add > .5 ? .6 : 1.1);
      a[i * 4] = p.x; a[i * 4 + 1] = p.y; a[i * 4 + 2] = p.z; a[i * 4 + 3] = p.s * (K.s[0] + (K.s[1] - K.s[0]) * e);
      c[i * 4] = (p.c[0].r + (p.c[1].r - p.c[0].r) * f) * g; c[i * 4 + 1] = (p.c[0].g + (p.c[1].g - p.c[0].g) * f) * g; c[i * 4 + 2] = (p.c[0].b + (p.c[1].b - p.c[0].b) * f) * g; c[i * 4 + 3] = al;
      b[i * 3] = K.add; b[i * 3 + 1] = p.r; b[i * 3 + 2] = p.seed;
      return true;
    });
    this.geo.instanceCount = n; this.mesh.visible = n > 0;
    for (const k of ['iP', 'iC', 'iB']) { const at = this.geo.attributes[k]; at.clearUpdateRanges(); at.addUpdateRange(0, n * at.itemSize); at.needsUpdate = true; }
  }
}

/** Rings and marks drawn flat on the ground, refilled every frame. */
class Marks {
  constructor(scene) {
    const g = this.geo = new THREE.InstancedBufferGeometry(), max = 500;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
    this.p = new Float32Array(max * 4); this.c = new Float32Array(max * 4); this.n = 0; this.max = max;
    for (const [k, d] of [['iP', this.p], ['iC', this.c]]) { const at = new THREE.InstancedBufferAttribute(d, 4); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at); }
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40, uniforms: shared,
      vertexShader: 'attribute vec4 iP, iC; varying vec2 q; varying vec4 vC; varying float vR; void main(){ q = position.xz * 1.15; vC = iC; vR = iP.w; gl_Position = projectionMatrix * viewMatrix * vec4(iP.xyz + position * abs(iP.w) * 1.15, 1.); }',
      fragmentShader: /* glsl */`varying vec2 q; varying vec4 vC; varying float vR; uniform float uTime;
        void main(){ float r = vR > 0. ? length(q) : max(abs(q.x), abs(q.y)), w = clamp(.10 / abs(vR), .02, .14), d = abs(r - (1. - w));
          float a = smoothstep(w, w * .35, d) + smoothstep(1., .3, r) * .10 * step(r, 1.); float ang = atan(q.y, q.x);
          if (vR < 0.) a *= smoothstep(.45, .55, max(abs(q.x), abs(q.y)) > 0. ? min(abs(q.x), abs(q.y)) : 0.) * .8 + .2; else a *= .78 + .22 * smoothstep(-.2, .2, sin(ang * 6. + uTime * 1.5));
          gl_FragColor = vec4(vC.rgb * 1.3, a * vC.a); if (gl_FragColor.a < .01) discard; }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; scene.add(this.mesh);
  }

  /** r > 0 a ring of that radius, r < 0 a square of that half size. */
  add(x, y, z, r, color, alpha = 1) {
    if (this.n >= this.max) return;
    const i = this.n++ * 4;
    this.p.set([x, y, z, r], i); this.c.set([color.r, color.g, color.b, alpha], i);
  }

  flush() { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; this.geo.attributes.iP.needsUpdate = this.geo.attributes.iC.needsUpdate = true; this.n = 0; }
}
