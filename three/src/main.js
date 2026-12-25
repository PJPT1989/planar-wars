// Start-up, the title screen and the frame loop.
import * as THREE from 'three';
import { Data } from './data.js';
import { loadTextures, loadGround } from './models.js';
import { Match } from './match.js';
import { Post } from './post.js';
import { Audio } from './audio.js';
import { shoot } from './portraits.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), KEY = 'planar-wars-3d';
const RACES = ['dominaria', 'phyrexia'], NAMES = ['LOW', 'MEDIUM', 'HIGH'], FOES = ['Karsa', 'Vexil', 'Orden'];

class App {
  constructor() {
    this.canvas = $('view');
    this.set = { quality: 2, sound: true, music: true, voices: true, race: 'dominaria', foe: 'phyrexia', count: 1, level: 0, ...this.read() };
    if (Q.has('q')) this.set.quality = +Q.get('q');
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
    this.post = new Post(r); this.audio = new Audio(this.set);
    this.help = 'Left click selects, drag selects many, double click selects all of a kind. Right click moves, attacks, gathers, builds or sets a rally point. Command keys: Q W E R / A S D F / Z X C V. Ctrl+1 to 9 makes a group. H: town hall, period: idle worker, space: last attack. Arrows or the screen edge move the view, the wheel zooms. L: graphics, M: sound, N: music, +/-: game speed.';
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
    if (Q.has('race')) await this.play({ race: Q.get('race'), foe: Q.get('foe') || 'phyrexia', count: +(Q.get('count') || 1), level: +(Q.get('level') || 0), map: +(Q.get('map') || 0), seed: +(Q.get('seed') || 7) }); else await this.title();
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
    if (!m.demo) for (const r of new Set(cfg.players.map((p) => p.race))) await shoot(this.renderer, r, Data.TEAM_COLORS[cfg.players.find((p) => p.race === r).color], m.view.scene.environment);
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

  demo() { return this.title(); }

  async title() {
    $('title').hidden = true;
    await this.run({ map: 0, seed: Q.has('seed') ? +Q.get('seed') : 100 + Math.floor(Math.random() * 900), me: -1, players: [{ name: 'A', race: 'dominaria', team: 0, color: 1, ai: 1 }, { name: 'B', race: 'phyrexia', team: 1, color: 0, ai: 1 }] }, 'Gathering the armies');
    this.audio.music(['title', 'title2', 'title3']);
    const T = $('title'), s = this.set, opt = (k, list) => `<div class="opts">${list.map(([v, n]) => `<button data-k="${k}" data-v="${v}" class="${String(s[k]) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    const draw = () => {
      T.innerHTML = `<h1>Planar<br>Wars</h1><p class="tag">Two planes, one meadow. Gather, build and bring down every hall that is not yours.</p>
        <div class="setup panel"><div class="row">Your race${opt('race', RACES.map((r) => [r, Data.RACES[r].name]))}</div><div class="row">Enemies${opt('foe', RACES.map((r) => [r, Data.RACES[r].name]))}</div><div class="row">How many${opt('count', [[1, 'One'], [2, 'Two'], [3, 'Three']])}</div><div class="row">Difficulty${opt('level', Data.AI_LEVELS.map((n, i) => [i, n]))}</div><small>${Data.RACES[s.race].blurb} ${Data.RACES[s.race].bonus_text}</small><button class="go">Start the war</button></div>
        <div class="tools"><button data-t="quality">Graphics: ${this.qualityName()}</button><button data-t="sound">Sound: ${s.sound ? 'on' : 'off'}</button><button data-t="music">Music: ${s.music ? 'on' : 'off'}</button><button data-t="help">How to play</button></div><p class="tag" id="how" hidden style="font-size:1.12rem">${this.help}</p>`;
      T.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { this.audio.start(); const k = b.dataset.k, v = b.dataset.v; s[k] = k === 'count' || k === 'level' ? +v : v; this.save(); this.audio.play('tick', { gain: .5 }); draw(); }; });
      T.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => { const k = b.dataset.t; if (k === 'help') { $('how').hidden = !$('how').hidden; return; } if (k === 'quality') this.setQuality((s.quality + 2) % 3, true); else this.toggle(k); draw(); }; });
      T.querySelector('.go').onclick = () => { this.audio.start(); this.audio.play('built', { gain: .6 }); this.play({ race: s.race, foe: s.foe, count: s.count, level: s.level, seed: 1 + Math.floor(Math.random() * 99999) }); };
    };
    draw(); T.hidden = false;
  }

  async play({ race, foe, count, level, seed, map = 0 }) {
    $('title').hidden = true;
    const mine = race === 'phyrexia' ? 0 : 1, rest = [0, 1, 2, 3].filter((c) => c !== mine), players = [{ name: 'You', race, team: 0, color: mine, ai: -1, start: 1 }];
    for (let i = 0; i < count; i++) players.push({ name: FOES[i], race: foe, team: i + 1, color: rest[i], ai: level, start: [0, 2, 3][i] });
    await this.run({ map, seed, me: 0, players }, 'Marching to ' + Data.MAPS[map].name);
    this.audio.music([race, race + '2', race + '3']); this.canvas.focus();
  }

  tick(t) {
    const dt = Math.min(.1, (t - (this.last ?? t)) / 1000); this.last = t;
    if (this.busy || !this.match) return;
    this.draw(dt);
    // a computer that cannot keep up gets simpler pictures, unless the player chose them
    if (!this.set.chosen && dt > 0 && !document.hidden && this.set.quality > 0) { this.frames++; this.slow = (this.slow || 0) * .985 + dt * .015; if (this.frames > 240 && this.slow > 1 / 32) { this.frames = 0; this.set.quality--; this.save(); this.match.view.setQuality(this.set.quality); this.resize(); this.match.hud?.note('Graphics lowered to ' + this.qualityName() + ' for speed (L changes it)'); } }
  }

  draw(dt) { this.renderer.info.reset(); this.match.frame(dt); this.post.render(); }
}

const app = window.app = new App();
app.start().catch((e) => { console.error(e); $('note').textContent = 'The game could not start in this browser. It needs WebGL 2 (a current Chrome, Edge, Firefox or Safari).'; });
