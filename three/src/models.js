// Loads the Blender models (public/assets/models), and draws any number of each with one call.
// One material serves them all: colours come with the model, a texture array adds stone courses,
// shingles, planks and so on, and the bones are read from the texture made by anim.js.
import * as THREE from 'three';
import { bake } from './anim.js';

/** Values every material shares. */
export const shared = {
  uTime: { value: 0 }, uTeams: { value: [0, 1, 2, 3].map(() => new THREE.Color()) }, uDetA: { value: null }, uDetN: { value: null },
  uFow: { value: null }, uMap: { value: 160 }, uFowOn: { value: 0 }, uSunDir: { value: new THREE.Vector3(.5, .7, .4) }, uHaze: { value: new THREE.Color(0x9fb6c8) },
};

/** Fog of war for every material: seen, remembered (dull and dark) or never seen (dark). */
export const FOW = /* glsl */`
uniform sampler2D uFow; uniform float uMap, uFowOn;
vec3 fow(vec3 c, vec3 w){
  vec2 f = texture2D(uFow, w.xz / uMap).rg;
  float edge = uMap > 1e5 ? 1. : smoothstep(-5., 3., min(min(w.x, w.z), uMap - max(w.x, w.z)));
  float seen = mix(1., smoothstep(.15, .85, f.r), uFowOn), known = mix(1., smoothstep(.1, .8, f.g), uFowOn);
  float l = dot(c, vec3(.25, .6, .15));
  c = mix(mix(vec3(l), c, .45) * vec3(.36, .39, .46), c, seen);
  return mix(vec3(.008, .010, .014), c, known * edge);
}`;

const VERT_HEAD = /* glsl */`
attribute vec4 aMat, aCol; attribute vec3 aInfo; attribute vec2 aUv;
attribute vec4 iPos, iAnim, iLook;
uniform highp sampler2D uBones; uniform vec2 uBoneSize; uniform float uTime, uHeight, uCarry;
varying vec3 vCol, vWorld, vLocal; varying vec4 vMatr; varying vec2 vUvm; flat varying vec3 vInfo; flat varying vec4 vLook;
mat4 bones(float row){
  float x = (aInfo.x * 3. + .5) / uBoneSize.x, y = (row + .5) / uBoneSize.y, d = 1. / uBoneSize.x;
  vec4 a = textureLod(uBones, vec2(x, y), 0.), b = textureLod(uBones, vec2(x + d, y), 0.), c = textureLod(uBones, vec2(x + 2. * d, y), 0.);
  return mat4(a.x, b.x, c.x, 0., a.y, b.y, c.y, 0., a.z, b.z, c.z, 0., a.w, b.w, c.w, 1.);
}
mat4 skin(){ return iAnim.z > .001 ? bones(iAnim.x) * (1. - iAnim.z) + bones(iAnim.y) * iAnim.z : bones(iAnim.x); }
mat3 turn(float a){ float s = sin(a), c = cos(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }`;
const VERT_POS = /* glsl */`
  mat4 sk = skin(); mat3 yaw = turn(iPos.w);
  vec3 lp = (sk * vec4(position, 1.)).xyz;
  if (abs(aInfo.x - uCarry) < .5 && iLook.x < 15.5) lp = vec3(0., 1., 0.);      // the load shows only while carrying
  vLocal = lp; vec3 transformed = yaw * (lp * iAnim.w) + iPos.xyz; vWorld = transformed; vLook = iLook; vInfo = aInfo;`;

const FRAG_HEAD = /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uDetA, uDetN; uniform vec3 uTeams[4]; uniform float uTime, uHeight, uTile;
varying vec3 vCol, vWorld, vLocal; varying vec4 vMatr; varying vec2 vUvm; flat varying vec3 vInfo; flat varying vec4 vLook;
float hash(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
/** Buildings under construction grow from the ground; the dead and the ruined crumble away. */
float cutaway(){
  float n = vn(vLocal * 3.1) * .6 + vn(vLocal * 9.) * .4;
  if (vLook.z < .999) { float top = vLook.z * (uHeight + .8) - .25 + (n - .5) * .7; if (vLocal.y > top) discard; return smoothstep(.22, 0., top - vLocal.y); }
  if (vLook.w > .001 && n < vLook.w * 1.05) discard;
  return 0.;
}`;

let depthMat;
function patch(mat, model, shadow) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, model.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD);
    if (shadow) {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', VERT_POS);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD).replace('#include <map_fragment>', 'cutaway();');
      return;
    }
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', VERT_POS + `
      vec3 objectNormal = yaw * (mat3(sk) * normal); vCol = aCol.rgb * aCol.rgb; vMatr = vec4(aMat.xy, aCol.a, iLook.y); vUvm = aUv;`).replace('#include <begin_vertex>', '');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD + FOW)
      .replace('#include <map_fragment>', /* glsl */`
        float rawEdge = cutaway();
        float layer = vInfo.z, flag = vInfo.y;
        vec2 q = vec2(vUvm.x, -vUvm.y) / uTile;
        vec4 da = texture(uDetA, vec3(q, layer)); vec3 dn = texture(uDetN, vec3(q, layer)).xyz;
        vec3 team = uTeams[int(mod(vLook.x, 8.) + .5)], base = vCol; vec3 glow = vec3(0.);
        if (flag == 1.) base = base * team; else if (flag == 4.) base = mix(base, team * .55, .72);
        else if (flag == 2.) { float f = .82 + .18 * sin(uTime * 2.3 + vWorld.x * 1.7 + vWorld.z); glow = base * base * 1.9 * f + base * .25; }
        else if (flag == 3.) { base = team; glow = team * 1.5 * (.85 + .15 * sin(uTime * 2.)); }
        else if (flag == 5.) glow = base * (.45 + .35 * vn(vec3(vWorld.xz * 2.2, vWorld.y * 2. - uTime * .7)));
        base *= da.rgb * 2.;
        if (mod(vLook.x, 16.) > 7.5) { float shine = smoothstep(.93, 1., sin(vWorld.x * 1.3 + vWorld.y * 2.6 + vWorld.z - uTime * 2.2)); base = mix(base, vec3(1., .82, .42), .06 + .22 * shine); }
        float ao = vMatr.z; base *= mix(.52, 1., ao); glow *= mix(.6, 1., ao);
        glow += rawEdge * vec3(1., .62, .25) * .5;
        diffuseColor.rgb = mix(base, vec3(1.), clamp(vMatr.w, 0., 1.) * .55); glow += max(vMatr.w, 0.) * vec3(.35, .1, .06);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vMatr.x + dn.z - .5, .06, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMatr.y;')
      .replace('#include <normal_fragment_maps>', /* glsl */`{
        vec3 dp1 = dFdx(vViewPosition), dp2 = dFdy(vViewPosition); vec2 d1 = dFdx(vUvm), d2 = dFdy(vUvm);
        vec3 a1 = cross(dp2, normal), a2 = cross(normal, dp1), tt = a1 * d1.x + a2 * d2.x, bb = a1 * d1.y + a2 * d2.y;
        float inv = inversesqrt(max(max(dot(tt, tt), dot(bb, bb)), 1e-12)); vec2 nn = dn.xy * 2. - 1.;
        normal = normalize(normal * sqrt(max(1. - dot(nn, nn), .1)) - (tt * nn.x + bb * nn.y) * inv);
      }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = glow;')
      .replace('#include <aomap_fragment>', `
        reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao;
        { float rim = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.); reflectedLight.indirectDiffuse += rim * uRim * vec3(.55, .62, .75) * ao; }`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = fow(gl_FragColor.rgb, vWorld);')
      .replace('uniform float uTime, uHeight, uTile;', 'uniform float uTime, uHeight, uTile, uRim;');
  };
  mat.customProgramCacheKey = () => (shadow ? 'model-shadow' : 'model');
  return mat;
}

/** Many copies of one model. Each frame: reset(), add(...) per copy, then flush(). */
export class Batch {
  constructor(model, scene, max = 64) {
    this.model = model; this.max = 0; this.scene = scene; this.n = [0, 0];
    const mk = (lod) => {
      const g = new THREE.InstancedBufferGeometry(), src = model.lods[lod];
      for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
      g.setIndex(src.index); g.instanceCount = 0;
      const m = new THREE.Mesh(g, model.material);
      m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = model.depth; m.matrixAutoUpdate = false; m.visible = false;
      scene.add(m);
      return m;
    };
    this.meshes = [mk(0), mk(1)];
    this.grow(max);
  }

  grow(max) {
    this.data = [0, 1].map((l) => {
      const old = this.data?.[l], a = [new Float32Array(max * 4), new Float32Array(max * 4), new Float32Array(max * 4)];
      a.forEach((x, i) => {
        if (old) x.set(old[i]);
        const at = new THREE.InstancedBufferAttribute(x, 4); at.setUsage(THREE.DynamicDrawUsage);
        this.meshes[l].geometry.dispose(); this.meshes[l].geometry.setAttribute(['iPos', 'iAnim', 'iLook'][i], at);
      });
      return a;
    });
    this.max = max;
  }

  reset() { this.n[0] = this.n[1] = 0; }

  /** look: team (+8 for elite, +16 when carrying), flash, built 0..1, crumbled 0..1. rowB and mix blend two poses. */
  add(lod, x, y, z, yaw, scale, rowA, rowB, mix, team, flash = 0, built = 1, gone = 0) {
    if (this.n[lod] >= this.max) this.grow(this.max * 2);
    const i = this.n[lod]++ * 4, [p, a, k] = this.data[lod];
    p[i] = x; p[i + 1] = y; p[i + 2] = z; p[i + 3] = yaw; a[i] = rowA; a[i + 1] = rowB; a[i + 2] = mix; a[i + 3] = scale; k[i] = team; k[i + 1] = flash; k[i + 2] = built; k[i + 3] = gone;
  }

  flush() {
    this.meshes.forEach((m, l) => {
      const n = this.n[l], g = m.geometry;
      m.visible = n > 0; g.instanceCount = n;
      if (n) for (const k of ['iPos', 'iAnim', 'iLook']) { const a = g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
    });
  }

  dispose() { for (const m of this.meshes) { this.scene.remove(m); m.geometry.dispose(); } }
}

export const textures = {};
async function picture(url) {
  const im = new Image(); im.src = url; await im.decode();
  return im;
}
async function stack(url) {
  const im = await picture(url), w = im.width, layers = im.height / w, c = document.createElement('canvas');
  c.width = w; c.height = im.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
  const t = new THREE.DataArrayTexture(new Uint8Array(x.getImageData(0, 0, w, im.height).data.buffer), w, w, layers);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
export async function loadTextures(base = 'assets/textures/') {
  const flat = async (n) => { const t = new THREE.Texture(await picture(base + n)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
  [textures.detA, textures.detN, textures.leaf, textures.grass] = await Promise.all([stack(base + 'detail_a.webp'), stack(base + 'detail_n.webp'), flat('leaf.webp'), flat('grass.webp')]);
  shared.uDetA.value = textures.detA; shared.uDetN.value = textures.detN;
}

/** The ground pictures of one map; the last map's are let go. */
export async function loadGround(id, base = 'assets/textures/') {
  if (textures.ground === id) return;
  const n = id === 'meadows' ? 'ground' : 'ground_' + id, [a, b] = await Promise.all([stack(`${base}${n}_a.webp`), stack(`${base}${n}_n.webp`)]);
  textures.groundA?.dispose(); textures.groundN?.dispose();
  textures.groundA = a; textures.groundN = b; textures.ground = id;
}

const cache = {};
/** { lods, bones, clips, points, height, material } of a model. */
export function loadModel(name) {
  return cache[name] ||= (async () => {
    const r = await fetch(`assets/models/${name}.bin`);
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    let buf = await r.arrayBuffer();
    // some servers unpack .gz themselves: look at the first two bytes
    const b = new Uint8Array(buf, 0, 2);
    if (b[0] === 0x1f && b[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    return build(name, buf);
  })();
}

function build(name, buf) {
  const hl = new DataView(buf).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), at0 = 4 + hl;
  const lods = info.lods.map((l) => {
    const n = l.verts, u8 = new Uint8Array(buf, at0 + l.at, n * 24), u16 = new Uint16Array(buf.slice(at0 + l.at, at0 + l.at + n * 24)), g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), inf = new Uint8Array(n * 4), uv = new Float32Array(n * 2), col = new Uint8Array(n * 4), mat = new Uint8Array(n * 4), i16 = new Int16Array(u16.buffer);
    for (let i = 0; i < n; i++) {
      const o = i * 24, w = i * 12;
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = l.lo[k] + u16[w + k] * l.step; nor[i * 4 + k] = (u8[o + 8 + k] << 24) >> 24; }
      inf[i * 4] = u8[o + 6]; inf[i * 4 + 1] = u8[o + 7]; inf[i * 4 + 2] = u8[o + 11]; uv[i * 2] = i16[w + 6] / 512; uv[i * 2 + 1] = i16[w + 7] / 512;
      for (let k = 0; k < 4; k++) { col[i * 4 + k] = u8[o + 16 + k]; mat[i * 4 + k] = u8[o + 20 + k]; }
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aInfo', new THREE.BufferAttribute(inf, 4));
    g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(mat, 4, true));
    const ia = at0 + l.at + n * 24, end = ia + l.tris * 3 * (l.wide ? 4 : 2), I = buf.slice(ia, end);
    g.setIndex(new THREE.BufferAttribute(l.wide ? new Uint32Array(I) : new Uint16Array(I), 1));
    return g;
  });
  const bones = bake(name, info.bones), hi = info.lods[0].hi, building = !/_(worker|infantry|spear|archer|cavalry|siege|flyer|caster|champion)$/.test(name);
  const model = {
    name, lods, info, clips: bones.clips, points: info.points, height: hi[1], hi, lo: info.lods[0].lo,
    uniforms: { uBones: { value: bones.texture }, uBoneSize: { value: new THREE.Vector2(info.bones.length * 3, bones.rows) }, uHeight: { value: hi[1] }, uTile: { value: building ? 2 : 1 }, uRim: { value: building ? .05 : .22 }, uCarry: { value: info.bones.findIndex((b) => b[0] === 'carry') } },
  };
  model.material = patch(new THREE.MeshStandardMaterial({ envMapIntensity: 1 }), model, false);
  model.depth = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), model, true);
  return model;
}
