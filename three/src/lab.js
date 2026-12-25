// A bench for looking at models while making them; not part of the game. See tools/lab.mjs.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadTextures, loadModel, Batch, shared } from './models.js';

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 200);
r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.style.margin = 0; document.body.append(r.domElement);
scene.background = new THREE.Color(0x4a5d3a);
scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .45;
const sun = new THREE.DirectionalLight(0xfff0d8, 3.2); sun.position.set(-14, 26, 16); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, far: 80 }); scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x5a7040, roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
shared.uFow.value = new THREE.DataTexture(new Uint8Array([255, 255, 0, 255]), 1, 1); shared.uFow.value.needsUpdate = true; shared.uMap.value = 1e6;
['#3d6fd6', '#cf3a34', '#e0a526', '#8b4fc8'].forEach((c, i) => shared.uTeams.value[i].set(c));
const ready = loadTextures();
const made = [];
/** items: [{ model, x, z, yaw, clip, t, team, scale, lod, built, gone }] */
window.show = async ({ w = 1400, h = 700, items, eye, look = [0, 1, 0], fov = 24, time = 1 }) => {
  await ready;
  made.splice(0).forEach((b) => b.dispose());
  shared.uTime.value = time;
  r.setSize(w, h); cam.aspect = w / h; cam.fov = fov; cam.position.set(...eye); cam.lookAt(...look); cam.updateProjectionMatrix();
  for (const i of items) {
    const m = await loadModel(i.model), b = new Batch(m, scene, 1), c = m.clips[i.clip || 'idle'] || m.clips.idle, row = c[0] + (i.t || 0) * c[1];
    b.add(i.lod || 0, i.x || 0, i.y || 0, i.z || 0, (i.yaw || 0) * Math.PI / 180, i.scale || 1, row, row, 0, i.team || 0, 0, i.built ?? 1, i.gone || 0); b.flush(); made.push(b);
  }
  r.render(scene, cam);
};
window.labReady = true;
