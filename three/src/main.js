// Start-up, the way between the menus and the matches, and the frame loop.
import * as THREE from 'three';
import { Data } from './data.js';
import { loadTextures, loadGround } from './models.js';
import { Match } from './match.js';
import { Post } from './post.js';
import { Audio } from './audio.js';
import { shoot } from './portraits.js';
import { Menu } from './menu.js';
import { Net, players, inviteCode, testArgs } from './net.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), KEY = 'planar-wars-3d';
const NAMES = ['LOW', 'MEDIUM', 'HIGH'];
const SEATS = [['human', 'dominaria'], ['ai', 'phyrexia'], ['closed', 'random'], ['closed', 'random']].map(([kind, race], team) => ({ kind, race, team, level: 0 }));

class App {
  constructor() {
    this.canvas = $('view');
    this.set = { quality: 2, sound: true, music: true, voices: true, name: 'Commander', skirmish: { map: 0, seats: SEATS }, ...this.read() };
    if (Q.has('q')) this.set.quality = +Q.get('q');
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
    this.post = new Post(r); this.audio = new Audio(this.set);
    this.help = 'Left click selects, drag selects many, double click selects all of a kind. Right click moves, attacks, gathers, builds or sets a rally point. Command keys: Q W E R / A S D F / Z X C V. Ctrl+1 to 9 makes a group. H: town hall, period: idle worker, space: last attack. Arrows or the screen edge move the view, the wheel zooms. L: graphics, M: sound, N: music, +/-: game speed.';
    this.net = new Net({
      lobby: () => { if (this.match?.demo && !this.busy) this.menu.go('multi'); }, status: () => { if (this.menu.shown && this.menu.name === 'multi') this.menu.draw(); },
      start: (cfg) => this.online(cfg), go: () => this.match?.go(), left: () => this.roomClosed() });
    this.menu = new Menu(this);
    const wake = () => this.audio.start(); addEventListener('pointerdown', wake); addEventListener('keydown', wake);
    addEventListener('resize', () => this.resize());
  }

  read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.set)); } catch { /* private window */ } }
  qualityName() { return NAMES[this.set.quality]; }
  toggle(k) { this.set[k] = !this.set[k]; this.save(); this.audio.apply(); }
  setQuality(q, chosen) { this.set.quality = q; if (chosen) this.set.chosen = true; this.save(); this.slow = 0; this.match?.view.setQuality(q); this.resize(); }

  resize() {
    const w = innerWidth, h = innerHeight, q = this.set.quality, ratio = Math.min(devicePixelRatio || 1, [1, 1.25, 2][q], Math.sqrt([1.1e6, 2.6e6, 6.5e6][q] / (w * h)));
    this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h, false);
    if (this.match) { this.match.view.resize(w, h); this.post.setup(this.match.view.scene, this.match.view.cam, q, w, h, ratio); }
  }

  progress(f, note) { $('bar').style.width = `${Math.round(f * 100)}%`; if (note) $('note').textContent = note; }

  async start() {
    this.progress(.05, 'Loading textures');
    await loadTextures();
    if (Q.has('race')) {                                            // a match straight from the address, for tests and pictures
      const rest = [0, 1, 2, 3], n = +(Q.get('count') || 1), foes = (Q.get('foe') || 'phyrexia').split(',');
      await this.play({ map: +(Q.get('map') || 0), seed: +(Q.get('seed') || 7), me: 0, players: rest.slice(0, n + 1).map((i) => ({ name: i ? 'Foe ' + i : 'You', race: i ? foes[(i - 1) % foes.length] : Q.get('race'), team: i, color: [1, 0, 2, 3][i], ai: i ? +(Q.get('level') || 0) : -1, start: [1, 0, 2, 3][i] })) });
    } else await this.title(inviteCode() ? 'multi' : 'main');
    if (testArgs.host || testArgs.join) this.robot();
    if (!Q.has('hold')) this.renderer.setAnimationLoop((t) => this.tick(t));
    window.ready = true;
  }

  /** Replaces the running match; everything is loaded and drawn once behind the loading screen. */
  async run(cfg, note) {
    const L = $('loading'); L.hidden = false; L.style.opacity = 1; this.progress(.1, note); this.busy = true;
    await new Promise((r) => setTimeout(r, 30));
    this.match?.end();
    await loadGround(Data.MAPS[cfg.map].id);
    const m = this.match = new Match(this, cfg);
    await m.view.load((d, n) => this.progress(.1 + .6 * d / n, note));
if (!m.demo) for (const p of cfg.players) await shoot(this.renderer, p.race, Data.TEAM_COLORS[p.color % 4], m.view.scene.environment);
    this.progress(.85, 'Raising the banners'); m.view.setQuality(this.set.quality); this.resize(); m.begin();
    if (m.demo) {                                                  // skip ahead to a proper fight
      const fighting = () => m.sim.list.filter((e) => e.isUnit && e.role !== 'worker' && e.engage).length;
      for (let k = 0; k < 9000 && !m.sim.over && (k < 4500 || k % 20 || fighting() < 14); k++) { for (const a of m.ais) a.update(.1); m.sim.step(); if (k % 400 === 399) await new Promise((r) => setTimeout(r, 0)); }
      m.demoCamera(0); m.view.at = { ...(m.camTo || m.view.at) }; m.view.zoom = m.view.zoomTo; m.view.update(.016, 0);
    }
    await this.renderer.compileAsync?.(m.view.scene, m.view.cam).catch(() => {});
    this.draw(.016); this.progress(1); this.busy = false; this.slow = 0; this.frames = 0;
    L.style.opacity = 0; setTimeout(() => { L.hidden = true; }, 700);
  }

  /** The title's battle: two races on one of the maps, both played by the computer. */
  async title(screen = 'main') {
    this.menu.hide();
    const mix = Data.RACE_ORDER.map((r) => [Math.random(), r]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), fixed = Q.has('seed'), pair = fixed ? ['dominaria', 'phyrexia'] : mix, colors = { phyrexia: 0, dominaria: 1, ravnica: 2, avishkar: 3 };
    await this.run({ map: fixed ? +(Q.get('map') || 0) : Math.floor(Math.random() * 4), seed: fixed ? +Q.get('seed') : 100 + Math.floor(Math.random() * 900), me: -1, players: [0, 1].map((i) => ({ name: 'AB'[i], race: pair[i], team: i, color: colors[pair[i]], ai: 1 })) }, 'Gathering the armies');
    this.audio.music(['title', 'title2', 'title3']);
    this.menu.go(screen);
  }

  /** The title's battle is over: another one, unless someone is reading or waiting in a room. */
  demo() { if (!this.match?.demo || this.busy) return; if (this.menu.name === 'main') this.title(); else setTimeout(() => this.demo(), 6000); }

  async skirmish() {
    const k = this.set.skirmish, list = players(k.seats.map((s) => ({ ...s, name: s.kind === 'human' ? 'You' : '' })));
    await this.play({ map: k.map, seed: 1 + Math.floor(Math.random() * 99999), players: list, me: list.findIndex((p) => p.ai < 0) });
  }

  async play(cfg) {
    this.menu.hide();
    await this.run(cfg, 'Marching to ' + Data.MAPS[cfg.map].name);
    const r = cfg.players[cfg.me].race; this.audio.music([r, r + '2', r + '3']); this.canvas.focus();
  }

  // --- online ---

  async online(cfg) {
    while (this.busy) await new Promise((r) => setTimeout(r, 50));
    await this.play(cfg);
    if (this.net.role) this.net.ready(this.match); else this.title('multi');       // the room closed while this loaded
  }

  /** From a match back to where it was started. */
  leaveMatch() {
    const m = this.match;
    if (!m.online) { this.title(); return; }
    if (m.sim.over) this.net.backToRoom(); else this.net.leave();
    this.title('multi');
  }

  roomClosed() { const m = this.match; if (this.busy) return; if (m?.online && !m.sim.over) this.title('multi'); else if (m?.demo) this.menu.go('multi'); }

  setName(n) { this.set.name = n.trim().slice(0, 16) || 'Commander'; this.save(); }

  tick(t) {
    const dt = Math.min(.1, (t - (this.last ?? t)) / 1000); this.last = t;
    if (this.busy || !this.match) return;
    this.draw(dt);
    // a computer that cannot keep up gets simpler pictures, unless the player chose them
    if (!this.set.chosen && dt > 0 && !document.hidden && this.set.quality > 0) { this.frames++; this.slow = (this.slow || 0) * .985 + dt * .015; if (this.frames > 240 && this.slow > 1 / 32) { this.frames = 0; this.set.quality--; this.save(); this.match.view.setQuality(this.set.quality); this.resize(); this.match.hud?.note('Graphics lowered to ' + this.qualityName() + ' for speed (L changes it)'); } }
  }

  /** ?pwnet=...: plays an online match without a person. */
  robot() {
    const a = testArgs, n = this.net;
    if (a.host) n.host('Host'); else n.join(a.join, 'Guest');
    const wait = setInterval(() => { if (n.isHost && !n.inMatch && n.guests.length + 1 >= +(a.start || 2)) { clearInterval(wait); n.startMatch(); } }, 300);
  }

  draw(dt) { this.renderer.info.reset(); this.match.frame(dt); this.post.render(); }
}

// Browsers stop drawing a page nobody looks at, but a host's match has to go on for the guests.
let clock = performance.now();
const behind = () => { const t = performance.now(), dt = (t - clock) / 1000; clock = t; if (document.hidden && !app.busy && app.match?.online) app.match.advance(Math.min(dt, 2), 20); };
try { new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 100)']))).onmessage = behind; } catch { setInterval(behind, 100); }

const app = window.app = new App();
app.start().catch((e) => { console.error(e); $('note').textContent = 'The game could not start in this browser. It needs WebGL 2 (a current Chrome, Edge, Firefox or Safari).'; });
