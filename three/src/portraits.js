// Portraits for the command card: every model photographed once in the player's colours.
import * as THREE from 'three';
import { Data, hasUnit, hasBuilding } from './data.js';
import { loadModel, Batch, shared } from './models.js';

const got = {};
/** A picture as a data URL; color: the player's, as given to shoot(). */
export const portrait = (race, role, color) => got[`${race}_${role}_${color}`] || '';

/** Photographs a race in a colour; false when that is done already. may(): still wanted once the models are here? */
export async function shoot(renderer, race, color, environment, may = () => true) {
  if (got[race + color]) return false;
  const N = 384, M = 192, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 100), out = document.createElement('canvas'), x = out.getContext('2d');
  out.width = out.height = M; x.imageSmoothingQuality = 'high';
  scene.environment = environment; scene.environmentIntensity = .8;
  const sun = new THREE.DirectionalLight(0xfff0d8, 3.6), rim = new THREE.DirectionalLight(0x9fc0ff, 1.6); sun.position.set(3, 5, 6); rim.position.set(-5, 4, -4); scene.add(sun, rim);
  const roles = [...Data.UNIT_ORDER.filter((r) => hasUnit(race, r)), ...Data.BUILD_ORDER.filter((r) => hasBuilding(race, r))], models = await Promise.all(roles.map((r) => loadModel(`${race}_${r}`)));
  if (!may() || got[race + color]) return false;
  got[race + color] = 1;
  const keep = { on: shared.uFowOn.value, map: shared.uMap.value, team: shared.uTeams.value[0].clone(), tone: renderer.toneMapping, ratio: renderer.getPixelRatio(), size: renderer.getSize(new THREE.Vector2()) };
  shared.uFowOn.value = 0; shared.uMap.value = 1e6; shared.uTeams.value[0].set(color);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setPixelRatio(1); renderer.setSize(N, N, false); renderer.setClearColor(0, 0);
  roles.forEach((role, i) => {
    const m = models[i], b = new Batch(m, scene, 1), unit = !!Data.UNITS[role], c = m.clips.idle, beast = /cavalry|siege|flyer/.test(role), big = role === 'siege' || role === 'flyer';
    b.add(0, 0, 0, 0, unit ? (beast ? .75 : .42) : .5, 1, c[0], 0, 0, 0); b.flush();
    if (unit) { const y = beast ? (big ? 1.35 : 1.5) : 1.55, d = beast ? (big ? 9.5 : 7) : 3.7; cam.position.set(0, y + d * .16, d); cam.lookAt(0, y, 0); } else { const h = m.height, r = Math.max(h, m.hi[0] * 2.1), d = r * 2.75; cam.position.set(0, h * .5 + d * .42, d * .9); cam.lookAt(0, h * .44, 0); }
    renderer.setRenderTarget(null); renderer.render(scene, cam);
    x.clearRect(0, 0, M, M); x.drawImage(renderer.domElement, 0, 0, N, N, 0, 0, M, M); got[`${race}_${role}_${color}`] = out.toDataURL('image/webp', .9);
    b.dispose();
  });
  shared.uFowOn.value = keep.on; shared.uMap.value = keep.map; shared.uTeams.value[0].copy(keep.team); renderer.toneMapping = keep.tone; renderer.setPixelRatio(keep.ratio); renderer.setSize(keep.size.x, keep.size.y, false);
  return true;
}
