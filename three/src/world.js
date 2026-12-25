// The battlefield: ground, water, trees, grass, rocks, sun and sky. Everything is laid out from the
// map the rules use, only finer: heights and borders are smoothed so the 2 m cells do not show.
import * as THREE from 'three';
import { CELL } from './data.js';
import { WATER, THICKET, CLIFF, PAVING, RAMP, BRIDGE, rng } from './map.js';
import { shared, textures, loadModel, Batch, FOW } from './models.js';

const F = 4, STEP_M = CELL / F, OUT = 24;                      // fine points per cell, metres apart, metres of land beyond the map
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** What each map is dressed in: its thickets, loose rocks and small things, the land beyond the border, grass, sun and water. */
export const THEMES = {
  meadows: { thicket: ['oak1', 'oak2', 'oak3'], leaves: true, rock: 'boulder', pebble: 'pebbles', shrub: ['stump', 'pebbles', 'pebbles', 'pebbles'], grass: 34000, sun: 3.3, sky: .62, foam: 1 },
  canals: { thicket: ['ruin1', 'ruin2', 'ruin3', 'ruin4', 'ruin1', 'ruin3'], square: true, rock: 'boulder', pebble: 'pebbles', shrub: ['lamppost'], beyond: 'city', edges: ['quay', 'bridge'], far: ['city1', 'city2', 'city3', 'city4'], grass: 26000, sun: 3.4, sky: 1.0, foam: .35, water: '#46788a', sat: .9 },
  canyon: { thicket: ['pipe1', 'pipe2', 'pipe3', 'redrock', 'cactus'], rock: 'redrock', rockSize: 1.35, pebble: 'redpebbles', shrub: ['drybush', 'drybush', 'cactus'], beyond: 'rocks', far: ['mesa1', 'mesa2'], more: ['redrock', 'cactus'], grass: 0, sun: 3.4, sky: .7, foam: .6, sat: .66, light: 1.05 },
  mirrex: { thicket: ['spire1', 'spire2', 'spire3', 'spire1', 'crag'], rock: 'crag', pebble: 'scrap', shrub: ['shards'], beyond: 'rocks', far: ['bigspire'], more: ['spire1', 'spire3', 'crag'], grass: 0, sun: 3.8, sky: 1.15, foam: 0, sat: .72, light: 1.25, rough: .52 },
};
/** Every model a map needs. */
export const themeModels = (id) => { const t = THEMES[id]; return [...new Set([...t.thicket, t.rock, t.pebble, ...t.shrub, ...(t.far || []), ...(t.more || []), ...(t.edges || [])])]; };

/** Smooth random hills and patches, -1..1. */
function makeNoise(seed) {
  const r = rng(seed), P = new Uint8Array(512), G = Array.from({ length: 256 }, () => r.f() * 2 - 1);
  for (let i = 0; i < 512; i++) P[i] = Math.floor(r.f() * 256);
  const at = (x, y) => G[P[(P[x & 255] + y) & 511]], q = (t) => t * t * (3 - 2 * t);
  const n = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = q(x - i), v = q(y - j); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
  return (x, y, o = 3) => { let s = 0, a = 1, t = 0; for (let k = 0; k < o; k++) { s += a * n(x + k * 17.3, y - k * 9.1); t += a; a *= .5; x *= 2.03; y *= 2.03; } return s / t; };
}

function blur(a, w, r, times = 2) {
  let src = a, dst = new Float32Array(a.length);
  for (let k = 0; k < times * 2; k++) {
    const s = k % 2 ? w : 1, t = k % 2 ? 1 : w;
    for (let j = 0; j < w; j++) { let sum = 0; for (let i = -r; i <= r; i++) sum += src[j * t + clamp(i, 0, w - 1) * s]; for (let i = 0; i < w; i++) { dst[j * t + i * s] = sum / (2 * r + 1); sum += src[j * t + Math.min(w - 1, i + r + 1) * s] - src[j * t + Math.max(0, i - r) * s]; } }
    [src, dst] = [dst, src === a ? new Float32Array(a.length) : src];
  }
  return src;
}

const patchFow = (s) => {
  Object.assign(s.uniforms, shared);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;\n' + FOW).replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = fow(gl_FragColor.rgb, vWorld);');
};

export class World {
  constructor(renderer, map) {
    this.map = map; this.theme = THEMES[map.template.id]; this.scene = new THREE.Scene(); this.size = map.size; this.renderer = renderer;
    this.noise = makeNoise(map.seed + 11); this.batches = [];
    shared.uMap.value = this.size;
    this.light();
    this.fields();
    this.ground();
    this.water();
  }

  light() {
    const t = this.map.template, s = this.scene;
    s.background = new THREE.Color(0x05070a);
    // a small sky just for reflections and soft light
    const sky = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(t.sky_top) }, b: { value: new THREE.Color(t.sky_horizon) }, g: { value: new THREE.Color(t.ground).multiplyScalar(.55) } },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec3 d; uniform vec3 a, b, g; void main(){ float y = normalize(d).y; vec3 c = y > 0. ? mix(b * 1.15, a, pow(y, .5)) : mix(b * .7, g, smoothstep(0., .25, -y)); c += vec3(1., .9, .7) * 3. * pow(max(dot(normalize(d), normalize(vec3(-.5, .75, .5))), 0.), 60.); gl_FragColor = vec4(c, 1.); }',
    }));
    sky.add(dome);
    const pm = new THREE.PMREMGenerator(this.renderer);
    s.environment = pm.fromScene(sky, .02).texture; s.environmentIntensity = this.theme.sky; pm.dispose();
    const sun = this.sun = new THREE.DirectionalLight(new THREE.Color(t.sun), this.theme.sun);
    this.sunDir = new THREE.Vector3(-.52, .78, .42).normalize();
    shared.uSunDir.value.copy(this.sunDir);
    sun.castShadow = true; sun.shadow.bias = -.0005; sun.shadow.normalBias = .05; sun.shadow.radius = 2.2;
    s.add(sun, sun.target);
  }

  /** Smooth height, water depth and ground kinds at every 0.5 m. */
  fields() {
    const m = this.map, n = m.n, W = this.W = n * F + 1, N = this.noise, built = !!this.theme.edges;    // canals have straight walls
    const mask = (kinds, r, times) => {
      const a = new Float32Array(W * W);
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) a[y * W + x] = kinds.includes(m.cells[Math.min(n - 1, y / F | 0) * n + Math.min(n - 1, x / F | 0)]) ? 1 : 0;
      return blur(a, W, r, times);
    };
    const wet = built ? mask([WATER], 1, 1) : mask([WATER], 3, 2), wood = mask([THICKET], 3, 2), cliff = mask([CLIFF], 2, 2), paved = mask([PAVING, BRIDGE], 1, 1), ramp = mask([RAMP], 3, 2);
    // worn earth round the start spots and the deposits
    const worn = new Float32Array(W * W), dab = (cx, cy, r, k) => { for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(W - 1, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, cx + r); x++) worn[y * W + x] = Math.max(worn[y * W + x], k * (1 - Math.hypot(x - cx, y - cy) / r)); };
    for (const r of m.resources) dab((r.x + .5) * F, (r.y + .5) * F, 2.3 * F, 1.25);
    const base = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) base[y * W + x] = m.heights[Math.min(n - 1, y / F | 0) * n + Math.min(n - 1, x / F | 0)] < -.5 ? 0 : m.heights[Math.min(n - 1, y / F | 0) * n + Math.min(n - 1, x / F | 0)];
    const smooth = blur(base, W, 2, 2);
    this.h = new Float32Array(W * W); this.kind = new Float32Array(W * W * 4);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, wx = x * STEP_M, wy = y * STEP_M, a = N(wx * .11, wy * .11), b = N(wx * .33 + 50, wy * .33);
      const w = wet[i] + (built ? 0 : b * .09), edge = built ? ss(.5, .95, w) : ss(.28, .75, w);
      this.h[i] = smooth[i] + (a * .16 + b * .05) * (built ? .25 : 1) * (1 - ss(.02, .3, wet[i])) - 1.25 * edge + cliff[i] * (b * .5 + .1);
      const dry = ss(.05, .55, N(wx * .045 + 9, wy * .045 + 3) + b * .3), k = i * 4;
      this.kind[k] = dry * .85; this.kind[k + 1] = clamp(ss(.25, .75, worn[i] + b * .3) + ss(.35, .9, wood[i] + b * .25) * .75 + ramp[i] * .9 + (built ? 0 : ss(.12, .3, w) * .5) + ss(.5, .75, N(wx * .09 - 30, wy * .09)) * .55);
      this.kind[k + 2] = ss(.2, .6, cliff[i] + b * .15); this.kind[k + 3] = ss(.3, .6, paved[i] + b * .1) * (built ? 1 - .95 * ss(.12, .3, N(wx * .06 + 40, wy * .06 - 7) + b * .06) : 1);
      if (built) this.kind[k] = Math.max(this.kind[k], ss(.2, .6, paved[i])) * 1.4;           // small setts where the flagstones are gone
    }
    this.wet = wet;
  }

  height(x, z) {
    const W = this.W, u = clamp(x / STEP_M, 0, W - 1.001), v = clamp(z / STEP_M, 0, W - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, h = this.h, o = j * W + i;
    return (h[o] * (1 - a) + h[o + 1] * a) * (1 - b) + (h[o + W] * (1 - a) + h[o + W + 1] * a) * b;
  }

  ground() {
    const W = this.W, pad = Math.round(OUT / 2), X = [];           // beyond the map: coarse strips of the edge carried on
    for (let i = pad; i > 0; i--) X.push(-i * 2);
    for (let i = 0; i < W; i++) X.push(i * STEP_M);
    for (let i = 1; i <= pad; i++) X.push(this.size + i * 2);
    const n = X.length, pos = new Float32Array(n * n * 3), kind = new Float32Array(n * n * 4), idx = new Uint32Array((n - 1) ** 2 * 6);
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
      const x = X[i], z = X[j], ci = clamp(Math.round(x / STEP_M), 0, W - 1), cj = clamp(Math.round(z / STEP_M), 0, W - 1), o = cj * W + ci, away = Math.max(-x, -z, x - this.size, z - this.size, 0);
      pos[k * 3] = x; pos[k * 3 + 1] = away ? Math.max(this.h[o], 0) + this.noise(x * .07, z * .07) * Math.min(2, away * .15) : this.h[o]; pos[k * 3 + 2] = z;
      for (let q = 0; q < 4; q++) kind[k * 4 + q] = this.kind[o * 4 + q];
    }
    for (let j = 0, k = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.set((i + j) % 2 ? [a, a + n, a + 1, a + 1, a + n, a + n + 1] : [a, a + n, a + n + 1, a, a + n + 1, a + 1], k); k += 6; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aKind', new THREE.BufferAttribute(kind, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
    // where buildings stand the ground is worn (red) or, near Phyrexia, soaked in oil (green)
    this.stain = new Float32Array(160 * 160 * 2); this.stainData = new Uint8Array(160 * 160 * 4);
    this.stainTex = new THREE.DataTexture(this.stainData, 160, 160); this.stainTex.magFilter = this.stainTex.minFilter = THREE.LinearFilter; this.stainTex.needsUpdate = true;
    const mat = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: .8 });
    this.groundU = { uGA: { value: textures.groundA }, uGN: { value: textures.groundN }, uStain: { value: this.stainTex }, uLook: { value: new THREE.Vector4(this.theme.sat ?? 1, this.theme.light ?? 1, this.theme.rough ?? .95, this.theme.edges ? 1 : 0) } };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.groundU);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aKind; varying vec4 vKind; varying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = position; vKind = aKind; vN = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
        precision highp sampler2DArray; uniform sampler2DArray uGA, uGN; uniform sampler2D uStain; uniform vec4 uLook; varying vec4 vKind; varying vec3 vN; vec3 gN; float gR;
        float h2(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
        float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
        void ground(float layer, float w, float scale, inout vec4 c, inout vec3 n, inout float top){
          if (w < .004) return;
          // two sizes of the same picture, mixed by a slow noise, hide the repeats
          vec2 p = vWorld.xz / scale, q = mat2(.8, .6, -.6, .8) * vWorld.xz / (scale * 1.73); float k = smoothstep(.35, .65, vn2(vWorld.xz * .11 + layer * 7.)); if (uLook.w > .5 && layer == 4.) k = 0.;       // laid in one direction
          vec3 a = mix(texture(uGA, vec3(p, layer)).rgb, texture(uGA, vec3(q, layer)).rgb, k), b = mix(texture(uGN, vec3(p, layer)).rgb, texture(uGN, vec3(q, layer)).rgb, k);
          float h = w * (.35 + b.z); w *= smoothstep(-.28, .06, h - top + .1); top = max(top, h);
          c.rgb = mix(c.rgb, a * a, clamp(w, 0., 1.)); n.xy = mix(n.xy, b.xy * 2. - 1., clamp(w, 0., 1.));
        }`)
        .replace('#include <map_fragment>', /* glsl */`
          vec4 c = vec4(0.); vec3 n = vec3(0., 0., 1.); float top = 0.; vec4 st = texture2D(uStain, vWorld.xz / uMap);
          float big = vn2(vWorld.xz * .035), mid = vn2(vWorld.xz * .16);
          { vec3 a = mix(texture(uGA, vec3(vWorld.xz / 5., 0.)).rgb, texture(uGA, vec3(mat2(.8, .6, -.6, .8) * vWorld.xz / 8.3, 0.)).rgb, smoothstep(.3, .7, mid)), far = textureLod(uGA, vec3(vWorld.xz / 5., 0.), 6.).rgb; c.rgb = mix(far * far, a * a, .62); n.xy = texture(uGN, vec3(vWorld.xz / 5., 0.)).xy * 2. - 1.; top = .45; }
          ground(1., vKind.x * .7, 5., c, n, top);
          c.rgb *= mix(vec3(.80, .86, .74), vec3(1.16, 1.10, 1.0), big) * mix(.88, 1.1, mid);
          ground(2., max(vKind.y, st.r), 4.5, c, n, top);
          ground(3., max(vKind.z, smoothstep(.75, .6, vN.y)), 6., c, n, top);
          ground(4., vKind.w * (1. - .75 * st.r), 5., c, n, top);
          ground(5., smoothstep(-.10, -.42, vWorld.y), 5., c, n, top);
          c.rgb = mix(vec3(dot(c.rgb, vec3(.3, .59, .11))), c.rgb, uLook.x) * uLook.y;
          c.rgb *= mix(1., .45, smoothstep(-.35, -1.1, vWorld.y));
          float wetEdge = smoothstep(-.02, -.30, vWorld.y); c.rgb *= 1. - .3 * wetEdge; gR = mix(uLook.z, .45, wetEdge);
          { float o = st.g + (vn2(vWorld.xz * 1.3) - .5) * .55 + (vn2(vWorld.xz * 4.) - .5) * .25; float oil = smoothstep(.42, .60, o), rim = smoothstep(.22, .46, o);
            float vein = smoothstep(.09, .0, abs(vn2(vWorld.xz * .9 + 3.) - .5)) * oil;
            c.rgb = mix(c.rgb, c.rgb * vec3(.40, .34, .36) + .006, rim); c.rgb = mix(c.rgb, vec3(.020, .017, .020) + c.rgb * .10, oil); c.rgb += vein * vec3(.10, .012, .014);
            gR = mix(gR, .28 + .3 * mid, oil); n.xy *= mix(1., .55, oil); }
          gN = normalize(vN + vec3(n.x, 0., -n.y) * mix(.62, 1.05, clamp(vKind.y + vKind.z + vKind.w, 0., 1.)));
          diffuseColor.rgb = c.rgb;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;')
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gN, 0.)).xyz);');
      patchFow(s);          // last, so that vWorld is declared before the functions above
    };
    const mesh = this.groundMesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.frustumCulled = false; this.scene.add(mesh);
  }

  water() {
    const t = this.map.template, W = this.W, deep = new Float32Array(this.h);
    if (!this.map.cells.includes(WATER)) return;
    const ht = new THREE.DataTexture(Uint16Array.from(deep, (v) => THREE.DataUtils.toHalfFloat(v)), W, W, THREE.RedFormat, THREE.HalfFloatType); ht.minFilter = ht.magFilter = THREE.LinearFilter; ht.needsUpdate = true;
    const g = new THREE.PlaneGeometry(this.size, this.size).rotateX(-Math.PI / 2).translate(this.size / 2, -.34, this.size / 2);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...shared, uH: { value: ht }, uC: { value: new THREE.Color(this.theme.water || t.water) }, uSky: { value: new THREE.Color(t.sky_horizon) }, uFoam: { value: this.theme.foam } },
      vertexShader: 'varying vec3 vWorld; void main(){ vWorld = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */`varying vec3 vWorld; uniform sampler2D uH; uniform vec3 uC, uSky, uSunDir; uniform float uFoam; uniform float uTime; ${FOW}
        float h2(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
        float wave(vec2 p){ return vn(p * 1.1 + uTime * vec2(.25, .12)) * .6 + vn(p * 2.7 - uTime * vec2(.2, .34)) * .3 + vn(p * 6.1 + uTime * vec2(-.4, .3)) * .12; }
        void main(){
          vec2 p = vWorld.xz; float d = vWorld.y - texture2D(uH, p / uMap).r; if (d < .0) discard;
          float e = .12, a = wave(p); vec3 n = normalize(vec3((a - wave(p + vec2(e, 0.))) * 1.5, 1., (a - wave(p + vec2(0., e))) * 1.5)), v = normalize(cameraPosition - vWorld);
          float fr = .03 + .75 * pow(1. - max(dot(n, v), 0.), 4.), sp = pow(max(dot(reflect(-uSunDir, n), v), 0.), 220.);
          vec3 c = mix(uC * 1.1 + vec3(.02, .07, .06) * min(uFoam * 1.6, 1.), uC * .32, smoothstep(.05, .75, d)); c = mix(c, uSky * .8, fr) + sp * vec3(6., 5.4, 4.4);
          if (uFoam == 0.) { float q = vn(p * .8 + vec2(vn(p * 1.7 + uTime * .1), uTime * .06) * 1.6), film = smoothstep(.12, .0, abs(q - .5)); c += (uSky * .22 + vec3(.05, .04, .09) * sin(q * 40. + vec3(0., 2., 4.))) * film * .55 + uSky * .05; }    // oil: a film of colours
          float foam = smoothstep(.17, .02, d + (vn(p * 3. + uTime * .35) - .5) * .16) * .55 + smoothstep(.03, .0, abs(d - .16 - .05 * sin(uTime * .9 + vn(p * .7) * 6.)) ) * .22 * vn(p * 5.);
          foam *= uFoam; c = mix(c, vec3(.86, .9, .88), foam);
          gl_FragColor = vec4(fow(c, vWorld), clamp(smoothstep(0., .5, d) * .62 + .28 + foam * .5 + fr, 0., .96));
        }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 1; this.scene.add(mesh);
  }

  /** Trees, ruins, rocks and grass; waits for their models. */
  async plant() {
    const T = this.theme, names = themeModels(this.map.template.id), models = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await loadModel(n)])));
    const R = rng(this.map.seed + 77), N = 5, side = this.size / N, leaves = Array.from({ length: N * N * 3 }, () => []), B = {}, S = this.size;
    for (const n of names) this.batches.push(B[n] = new Batch(models[n], this.scene, 64));
    const some = (list) => list[Math.floor(R.f() * list.length)];
    const put = (x, z, s, yaw) => {
      const v = Math.floor(R.f() * T.thicket.length), y = this.height(x, z);
      B[T.thicket[v]].add(T.leaves ? 1 : 0, x, y, z, yaw, s, 0, 0, 0, 0);
      if (T.leaves) leaves[(clamp(z / side | 0, 0, N - 1) * N + clamp(x / side | 0, 0, N - 1)) * 3 + v].push([x, y, z, s, yaw, R.f()]);
    };
    for (const p of this.map.props) {
      const y = this.height(p.x, p.y);
      if (p.kind === this.map.template.tree) {
        if (T.square) put((Math.floor(p.x / CELL) + .5) * CELL, (Math.floor(p.y / CELL) + .5) * CELL, .94 + p.s * .08, Math.floor(p.rot) * Math.PI / 2);
        else if (this.wet[Math.round(p.y / STEP_M) * this.W + Math.round(p.x / STEP_M)] < .3) put(p.x, p.y, p.s * .92, p.rot);
      } else if (p.kind === 'boulder') B[T.rock].add(0, p.x, y, p.y, p.rot, p.s * (T.rockSize || 1), 0, 0, 0, 0);
      else if (p.kind === 'pebble') B[T.pebble].add(0, p.x, y, p.y, p.rot, p.s * 1.1, 0, 0, 0, 0); else B[some(T.shrub)].add(0, p.x, y, p.y, p.rot, p.s, 0, 0, 0, 0);
    }
    if (T.edges) this.walls(B[T.edges[0]], B[T.edges[1]]);
    // the land beyond the border: woods, a city or rocks; lower and farther off on the camera's side
    const out = (s, a, b) => [[a, -b], [a, S + b], [-b, a], [S + b, a]][s];
    if (T.beyond === 'city') {
      for (let s = 0; s < 4; s++) for (let row = 0; row < 3; row++) for (let a = -OUT + 4; a < S + OUT - 4;) {
        const n = some(row ? T.far : ['city1', 'city4', 'city3']), w = models[n].hi[0] * 2, near = s === 1 ? 7 : 2.6, [x, z] = out(s, a + w / 2, near + row * 6.5);
        if (s < 2 || (a > 0 && a < S)) B[n].add(1, x, (s === 1 ? -2.5 : 0) + R.r(-1, .5), z, [0, Math.PI, Math.PI / 2, -Math.PI / 2][s], R.r(.92, 1.1), 0, 0, 0, 0);
        a += w + R.r(-.2, .5);
      }
    } else for (let k = 0; k < (T.leaves ? 520 : 300); k++) {
      const s = Math.floor(R.f() * 4), big = !T.leaves && k % 4 === 0, a = R.r(-OUT + 2, S + OUT - 2), [x, z] = out(s, a, big ? R.r(s === 1 ? 11 : 6, 18) : R.r(1, 15));
      if (T.leaves) put(x, z, R.r(.9, 1.4), R.f() * 6.28); else B[some(big ? T.far : T.more)].add(big ? 1 : 0, x, this.height(x, z) - (big && s === 1 ? 3 : 0), z, R.f() * 6.28, big ? R.r(.6, 1.05) : R.r(.9, 1.9), 0, 0, 0, 0);
    }
    for (const b of this.batches) b.flush();
    this.leafMeshes = leaves.map((list, i) => list.length ? this.leaves(models[T.thicket[i % 3]], list) : null).filter(Boolean);
    this.grass();
  }

  /** Stone walls where the canals meet the street, balustrades where they pass under a bridge. */
  walls(quay, bridge) {
    const m = this.map;
    for (let y = 0; y < m.n; y++) for (let x = 0; x < m.n; x++) {
      if (m.cell(x, y) !== WATER) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (m.inside(x + dx, y + dy) && m.cell(x + dx, y + dy) !== WATER) (m.cell(x + dx, y + dy) === BRIDGE ? bridge : quay).add(0, (x + .5 + dx / 2) * CELL, 0, (y + .5 + dy / 2) * CELL, Math.atan2(-dx, -dy), 1, 0, 0, 0, 0);
    }
  }

  leaves(model, list) {
    const g = this.leafGeo ||= {}, key = model.name;
    if (!g[key]) {
      const r = rng(31 + model.name.charCodeAt(3)), pos = [], nor = [], uv = [], idx = [], shade = [], V = THREE.Vector3;
      for (const p in model.points) if (p.startsWith('leaf')) {
        const [x, y, z, rad] = model.points[p], c = new V(x, y, z);
        for (let k = 0; k < 15; k++) {
          const d = new V(r.r(-1, 1), r.r(-.55, 1), r.r(-1, 1)).normalize(), q = c.clone().addScaledVector(d, rad * r.r(.35, .8)), n = d.clone().add(new V(r.r(-.7, .7), r.r(0, .9), r.r(-.7, .7))).normalize();
          const u = new V().crossVectors(n, new V(0, 1, 0.01)).normalize().applyAxisAngle(n, r.f() * 6.28), v = new V().crossVectors(n, u), s = rad * r.r(.62, .85), o = pos.length / 3;
          for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            const w = q.clone().addScaledVector(u, a * s).addScaledVector(v, b * s).addScaledVector(n, -.18 * s * (a * a + b * b));
            pos.push(w.x, w.y, w.z); const m = w.clone().sub(c).normalize().lerp(new V(w.x, w.y - 1.8, w.z).normalize(), .4).normalize(); nor.push(m.x, m.y, m.z); uv.push((a + 1) / 2, (b + 1) / 2); shade.push(clamp(.42 + .58 * ss(-.7, .9, d.y) * (.55 + .45 * clamp((y - 1.2) / 3)), 0, 1));
          }
          idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
        }
      }
      const b = g[key] = new THREE.BufferGeometry();
      b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); b.setAttribute('aShade', new THREE.Float32BufferAttribute(shade, 1)); b.setIndex(idx);
    }
    if (!this.leafMat) {
      const wind = `{ vec4 q = instanceMatrix * vec4(transformed, 1.); transformed.x += sin(uTime * 1.3 + q.x * .5 + q.z * .3) * .035 * transformed.y * .5; transformed.z += cos(uTime * 1.7 + q.z * .6 + uv.x * 3.) * .03; vWorld = (instanceMatrix * vec4(transformed, 1.)).xyz; }`;
      const mk = (m) => { m.onBeforeCompile = (s) => { patchFow(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aShade; varying float vShade; uniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvShade = aShade; ${wind}`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vShade;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vShade * 1.25;')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse += diffuseColor.rgb * vec3(.10, .11, .03) * vShade;'); }; return m; };
      this.leafMat = mk(new THREE.MeshLambertMaterial({ map: textures.leaf, alphaTest: .45, side: THREE.DoubleSide }));
      this.leafDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: textures.leaf, alphaTest: .45, side: THREE.DoubleSide });
    }
    const m = new THREE.InstancedMesh(g[key], this.leafMat, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    list.forEach(([x, y, z, s, yaw, t], i) => { M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(up, yaw), new THREE.Vector3(s, s, s)); m.setMatrixAt(i, M); m.setColorAt(i, c.setRGB(.82 + .5 * t, .92 + .18 * t, .62 + .25 * (1 - t))); });
    m.castShadow = true; m.receiveShadow = true; m.customDepthMaterial = this.leafDepth; m.computeBoundingSphere(); this.scene.add(m);
    return m;
  }

  grass() {
    const R = rng(this.map.seed + 5), N = 8, side = this.size / N, lists = Array.from({ length: N * N }, () => []);
    for (let k = 0; k < this.theme.grass; k++) {
      const x = R.r(0, this.size), z = R.r(0, this.size), i = Math.round(z / STEP_M) * this.W + Math.round(x / STEP_M), bare = Math.max(this.kind[i * 4 + 1], this.kind[i * 4 + 2], this.kind[i * 4 + 3]), h = this.h[i];
      if (h < -.12 || R.f() < bare * 1.5 || R.f() > .35 + .65 * ss(-.35, .4, this.noise(x * .2 + 70, z * .2))) continue;
      const dry = this.kind[i * 4], kind = R.f() < .05 ? 3 : R.f() < dry ? 2 : R.f() < .5 ? 0 : 1;
      lists[(z / side | 0) * N + (x / side | 0)].push([x, this.height(x, z) - .03, z, R.r(.55, 1.05), R.f() * 3.14, kind, dry]);
    }
    const p = [], uv = [], idx = [];
    for (let k = 0; k < 2; k++) { const c = Math.cos(k * 1.57), s = Math.sin(k * 1.57), o = k * 4; for (const [a, b] of [[-.5, 0], [.5, 0], [.5, .62], [-.5, .62]]) { p.push(a * c, b, a * s); uv.push(a + .5, b / .62); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const mat = new THREE.MeshLambertMaterial({ map: textures.grass, alphaTest: .4, side: THREE.DoubleSide });
    mat.onBeforeCompile = (s) => {
      patchFow(s); s.uniforms.uStain = this.groundU.uStain;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iAt; attribute vec3 iKind; uniform float uTime, uMap; uniform sampler2D uStain; varying vec3 vTint; varying float vUp;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2((uv.x + iKind.y) * .25, uv.y); vTint = mix(vec3(.80, .92, .72), vec3(1.05, 1.0, .85), iKind.z); vUp = uv.y;')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
        .replace('#include <begin_vertex>', `vec4 st = texture2D(uStain, iAt.xz / uMap); float k = iAt.w * (1. - smoothstep(.25, .6, max(st.r, st.g))); float c = cos(iKind.x), s = sin(iKind.x);
          vec3 transformed = vec3(c * position.x - s * position.z, position.y, s * position.x + c * position.z) * k; float w = sin(uTime * 1.6 + iAt.x * .35 + iAt.z * .22) + .4 * sin(uTime * 3.7 + iAt.x * 1.7); transformed.x += w * .07 * uv.y; transformed.z += w * .04 * uv.y; transformed += iAt.xyz; vWorld = transformed;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint; varying float vUp;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vTint * mix(.42, 1.12, vUp);').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    this.tufts = lists.filter((l) => l.length).map((l) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
      g.setAttribute('iAt', new THREE.InstancedBufferAttribute(Float32Array.from(l.flatMap((q) => q.slice(0, 4))), 4)); g.setAttribute('iKind', new THREE.InstancedBufferAttribute(Float32Array.from(l.flatMap((q) => q.slice(4))), 3)); g.instanceCount = l.length;
      const c = l.reduce((a, q) => [a[0] + q[0] / l.length, a[1] + q[2] / l.length], [0, 0]); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(c[0], 0, c[1]), side * .85);
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.n = l.length; this.scene.add(m);
      return m;
    });
  }

  /** Wears the ground round a building; `oil` for Phyrexia. Call flushStains() after a round of these. */
  addStain(x, z, r, oil, k = 1) {
    const s = 160 / this.size, cx = x * s, cy = z * s, R = r * s, q = oil ? 1 : 0;
    for (let j = Math.max(0, Math.floor(cy - R)); j <= Math.min(159, cy + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(159, cx + R); i++) {
      const d = Math.hypot(i + .5 - cx, j + .5 - cy) / R, o = (j * 160 + i) * 2 + q, v = k * clamp((1 - d) * 1.9);
      if (v > this.stain[o]) { this.stain[o] = v; this.stainDirty = true; }
    }
  }

  flushStains() {
    if (!this.stainDirty) return;
    this.stainDirty = false;
    for (let i = 0; i < 160 * 160; i++) { this.stainData[i * 4] = this.stain[i * 2] * 255; this.stainData[i * 4 + 1] = this.stain[i * 2 + 1] * 255; }
    this.stainTex.needsUpdate = true;
  }

  setQuality(q) {
    const size = [1024, 2048, 4096][q];
    this.sun.castShadow = q > 0; this.sun.shadow.mapSize.set(size, size); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    for (const m of this.tufts || []) { m.geometry.instanceCount = Math.floor(m.userData.n * [.35, .75, 1][q]); }
  }

  /** Keeps the sun's shadow map on what the camera sees, moving in whole texels so edges do not crawl. */
  follow(x, z, reach) {
    const s = this.sun, c = s.shadow.camera, r = Math.ceil(reach / 6) * 6, texel = 2 * r / s.shadow.mapSize.x;
    if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 260; c.updateProjectionMatrix(); }
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), this.sunDir).normalize(), up = new THREE.Vector3().crossVectors(this.sunDir, right), p = new THREE.Vector3(x, 0, z);
    const a = Math.round(p.dot(right) / texel) * texel, b = Math.round(p.dot(up) / texel) * texel, d = p.dot(this.sunDir);
    s.target.position.copy(right).multiplyScalar(a).addScaledVector(up, b).addScaledVector(this.sunDir, d); s.position.copy(s.target.position).addScaledVector(this.sunDir, 120); s.target.updateMatrixWorld();
  }

  dispose() {
    this.scene.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); });
    this.scene.environment?.dispose(); this.stainTex.dispose(); this.sun.shadow.map?.dispose();
  }
}
