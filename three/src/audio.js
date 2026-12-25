// The game's sound: recordings (public/assets/audio, cut by tools/gen_audio.py) placed on the battlefield
// round the camera, the troops' voices, and the music. Files are fetched after the first click.
import SOUNDS from './sounds.json';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// how soon the same kind of sound may play again (seconds), so a big battle does not turn to mush
const GAP = { sword: .07, spear: .07, heavy: .08, claw: .08, bow: .06, arrowhit: .08, spit: .08, splat: .09, pick: .1, crystal: .12, hammer: .1, graft: .14, body: .12, die_m: .16, die_p: .2, die_f: .2, die_beast: .4, alarm_dominaria: 8, alarm_phyrexia: 8, alarm_ravnica: 8, alarm_avishkar: 8, xbow: .06, rifle: .06, zaphit: .08, stone: .15, brass: .15, die_a: .2, wrench: .1, rev: 1.5, holyblade: .15, roar: 3 };
const BEASTS = ['cavalry', 'siege', 'flyer'];

export class Audio {
  constructor(settings) {
    this.set = settings; this.buffers = {}; this.last = {}; this.loops = {}; this.ear = { x: 0, z: 0, zoom: 40 }; this.playing = 0; this.queue = []; this.fire = 0;
  }

  /** Browsers allow sound only after a click or key: call this from one, as often as you like. */
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; }
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(), gain = (g, to) => { const n = c.createGain(); n.gain.value = g; n.connect(to); return n; };
    const limit = c.createDynamicsCompressor(); limit.threshold.value = -13; limit.ratio.value = 5; limit.attack.value = .004; limit.release.value = .2; limit.connect(c.destination);
    this.out = gain(this.set.sound ? .9 : 0, limit); this.world = gain(.58, this.out); this.ui = gain(.8, this.out); this.voice = gain(this.set.voices ? .95 : 0, this.out);
    this.musicEl = new window.Audio(); this.musicEl.addEventListener('ended', () => this.next()); this.musicGain = gain(0, limit); c.createMediaElementSource(this.musicEl).connect(this.musicGain);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { c.suspend(); this.musicEl.pause(); } else { c.resume(); if (this.set.music && this.queue.length) this.musicEl.play().catch(() => {}); } });
    ['click', 'order', 'tick', 'error', 'place', 'coins', 'built', 'trained'].forEach((n) => this.load(n));
    this.apply();
    if (this.queue.length) this.next(0);
    // the rest in the background, so that the first battle is not silent
    (async () => { for (const n of Object.keys(SOUNDS)) if (SOUNDS[n]?.len) await this.load(n); })();
  }

  apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(this.set.sound ? .9 : 0, t, .05); this.voice.gain.setTargetAtTime(this.set.voices ? .95 : 0, t, .05); this.musicGain.gain.setTargetAtTime(this.set.music && this.set.sound ? .42 : 0, t, .3);
    if (!this.set.music) this.musicEl.pause(); else if (this.queue.length && this.musicEl.src) this.musicEl.play().catch(() => {});
  }

  load(name, url = `assets/audio/${name}.mp3`) {
    return this.buffers[name] ||= fetch(url).then((r) => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.arrayBuffer(); }).then((b) => new Promise((ok, no) => this.ctx.decodeAudioData(b, ok, no))).catch((e) => { console.warn('sound', e?.message || name); return null; });
  }

  listen(x, z, zoom) { this.ear = { x, z, zoom }; this.tend(); }

  /** Plays a one-off unless its file arrives too late to make sense. */
  play(name, { gain = 1, rate = 1, pan = 0, cut = 0, to = this.ui, late = .4 } = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const c = this.ctx, asked = c.currentTime;
    this.load(name).then((b) => {
      if (!b || c.currentTime - asked > late) return;
      const s = c.createBufferSource(), g = c.createGain(); let end = g;
      s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g);
      if (cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; end = end.connect(f); }
      if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); end = end.connect(p); }
      end.connect(to); this.playing++; s.onended = () => { end.disconnect(); this.playing--; }; s.start();
    });
  }

  /** A sound somewhere on the map: quieter and duller away from the middle of the view and from high up. */
  at(name, x, z, gain = 1) {
    if (!this.ctx) return;
    const { ear } = this, dx = x - ear.x, d = Math.hypot(dx, z - ear.z), reach = 10 + ear.zoom * .55, key = name.replace(/\d$/, ''), t = this.ctx.currentTime;
    if (d > reach * 2.4 || (this.playing > 26 && gain < .6) || t - (this.last[key] ?? -9) < (GAP[key] || .05)) return;
    this.last[key] = t;
    this.play(name, { to: this.world, gain: gain * (1 / (1 + (d / reach) ** 2.4)) * (1.15 - .5 * clamp((ear.zoom - 13) / 60)), pan: dx / (reach * 1.8), rate: .93 + Math.random() * .14, cut: d > reach * .6 ? 9000 / (1 + d / reach) : 0 });
  }

  /** Something burning near the camera keeps the fire loop up. */
  near(_, x, z) { const d = Math.hypot(x - this.ear.x, z - this.ear.z); this.fire = Math.max(this.fire, 1 / (1 + (d / 18) ** 2)); }

  loop(name) {
    const c = this.ctx;
    return this.loops[name] ||= (() => {
      const g = c.createGain(); g.gain.value = 0; g.connect(this.world);
      this.load(name).then((b) => { if (!b) return; const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = SOUNDS.pad; s.loopEnd = SOUNDS.pad + SOUNDS[name].loop; s.connect(g); s.start(0, SOUNDS.pad); });
      return g.gain;
    })();
  }

  /** Surroundings: each map its own, or Phyrexia's drone where its oil lies and all over Mirrex. */
  tend() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, high = 1 - .55 * clamp((this.ear.zoom - 13) / 60), dark = this.map === 'mirrex' ? 1 : this.dark ? this.dark(this.ear.x, this.ear.z) : 0;
    const own = { meadows: 'amb_meadow', canals: 'amb_canals', canyon: 'amb_canyon' }[this.map];
    for (const n of ['amb_meadow', 'amb_canals', 'amb_canyon']) if (n === own || this.loops[n]) this.loop(n).setTargetAtTime(this.quiet || n !== own ? 0 : .5 * high * (1 - dark), t, .5);
    this.loop('amb_phyrexia').setTargetAtTime(this.quiet ? 0 : .42 * high * dark, t, .5); this.loop('fire').setTargetAtTime(this.quiet ? 0 : this.fire * .7, t, .3);
    this.fire = Math.max(0, this.fire - .02);
  }

  /** The troops answer: speech, or for Phyrexia's beasts the recorded animals. */
  say(race, role, event) {
    if (!this.ctx || !this.set.voices) return;
    const t = this.ctx.currentTime;
    if (t - (this.lastSay ?? -9) < (event === 'ready' ? 1.6 : .7)) return;
    this.lastSay = t;
    if (race === 'phyrexia' && BEASTS.includes(role)) { this.play(`beast_${role}_${event === 'select' && Math.random() < .5 ? 'select2' : event}`, { to: this.voice, gain: .6, late: .8 }); return; }
    const n = event === 'ready' ? 0 : Math.floor(Math.random() * 3), name = `${race}_${role}_${event}${n}`;
    this.load(name, `voices/${name}.ogg`); this.play(name, { to: this.voice, gain: .9, late: .8 });
  }

  /** Plays these tracks in turn, starting anywhere. */
  music(tracks) { this.queue = tracks; this.track = Math.floor(Math.random() * tracks.length); if (this.ctx) { this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, .4); setTimeout(() => this.next(0), 900); } }
  next(step = 1) { this.track = (this.track + step) % this.queue.length; this.musicEl.src = `music/${this.queue[this.track]}.ogg`; if (this.set.music) this.musicEl.play().catch(() => {}); this.apply(); }
}
