// Movement of every troop. Models (tools/blender) come with a list of bones; here each clip is a
// function of time that turns them. bake() samples all clips of a model into rows of bone matrices,
// which become a texture the graphics card reads, so a thousand soldiers cost no work per frame.
import * as THREE from 'three';

const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos;
const s01 = (t) => t * t * (3 - 2 * t);
/** Value at t through [[time, value], ...], easing in and out of each. */
const key = (t, k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const [a, x] = k[i - 1], [b, y] = k[i]; return x + (y - x) * s01((t - a) / (b - a)); } return k[k.length - 1][1]; };
const keys = (t, times, rows) => rows[0].map((_, j) => key(t, times.map((x, i) => [x, rows[i][j]])));

export const CLIPS = { idle: 24, walk: 24, attack: 28, work: 24, die: 20 };

// --- two legs. Angles in degrees; x < 0 swings a limb forward ---

/** Arms at rest for each way of fighting. `w` is where the weapon points: 0 up, 90 forward. */
const HOLD = {
  sword: { armR: [-18, 0, 3], foreR: [-62, 0, 0], w: 38, armL: [-30, 0, -3], foreL: [-55, -48, 0] },
  great: { armR: [-28, 0, 14], foreR: [-58, 0, 0], w: 24, armL: [-34, 0, -20], foreL: [-62, 0, -14] },
  spear: { armR: [-24, 0, 3], foreR: [-58, 0, 0], w: 0, armL: [-28, 0, -3], foreL: [-58, -48, 0] },
  bow: { armR: [-10, 0, 3], foreR: [-40, 0, 0], w: 0, armL: [-34, 0, -2], foreL: [-30, 0, 0] },
  staff: { armR: [-26, 0, 0], foreR: [-60, 0, 0], w: 4, armL: [-30, 0, -3], foreL: [-66, 0, -10] },
  tool: { armR: [-14, 0, 2], foreR: [-70, 0, 0], w: -28, armL: [6, 0, -2], foreL: [-22, 0, 0] },
  gun: { armR: [6, 0, -2], foreR: [-78, 0, 0], w: 28, armL: [-34, 0, -24], foreL: [-62, 0, -30] },
  bars: { armR: [-52, 0, -8], foreR: [-24, 0, 0], w: 60, armL: [-52, 0, 8], foreL: [-24, 0, 0] },
  claw: { armR: [-22, 0, -14], foreR: [-58, 0, 0], w: 50, armL: [-22, 0, 14], foreL: [-58, 0, 0] },
  lance: { armR: [-14, 0, 3], foreR: [-66, 0, 0], w: 18, armL: [-20, 0, -3], foreL: [-60, -40, 0] },
};

function stand(style, t, o = {}) {
  const h = HOLD[style], b = sin(t * TAU), lean = o.lean || 0;
  return {
    pelvis: [0, 0, 0, 0, -.012 + .008 * b, 0], torso: [lean + 2 + 1.2 * b, 0, 0], head: [-lean * .7 - 1.5 * b, 14 * sin(t * TAU) * (o.look ?? .5), 0],
    armR: [h.armR[0] + 1.5 * b, h.armR[1], h.armR[2]], foreR: h.foreR, armL: [h.armL[0] + 1.5 * b, h.armL[1], h.armL[2]], foreL: h.foreL, aim: h.w,
    thighR: [-6, 0, -4], shinR: [8, 0, 3], thighL: [6, 0, 5], shinL: [4, 0, -3], cape: [4 + 2 * b, 0, 0], wing: [8 + 3 * b, 12], jaw: 4 + 3 * b, tail: [0, 8 * b, 0],
  };
}

function stride(style, t, o = {}) {
  const p = stand(style, 0, o), a = t * TAU, L = o.step || 34, f = (q) => ({ thigh: -L * sin(q) - 4, shin: 10 + 52 * Math.max(0, sin(q + 1.15)) ** 1.4 });
  const r = f(a), l = f(a + PI), sw = o.swing ?? .5;
  p.thighR = [r.thigh, 0, 0]; p.shinR = [r.shin, 0, 0]; p.thighL = [l.thigh, 0, 0]; p.shinL = [l.shin, 0, 0];
  p.pelvis = [0, 6 * sin(a), 2 * cos(a), 0, -.03 + .035 * cos(a * 2), 0]; p.torso = [(o.lean || 0) + 7, -11 * sin(a), 0]; p.head = [-(o.lean || 0) * .8 - 5, 5 * sin(a), 0];
  p.armR = [p.armR[0] + 24 * sw * sin(a), 0, p.armR[2]]; p.armL = [p.armL[0] - 24 * sw * sin(a), 0, p.armL[2]]; p.aim += 5 * cos(a * 2);
  p.cape = [20 + 5 * cos(a * 2), 0, 0]; p.wing = [14 + 5 * cos(a * 2), 16];
  return p;
}

const STRIKE = {
  // [time], torso (x, y), armR (x, y, z), foreR, weapon direction, armL x, foreL x, step forward
  sword: [[0, .24, .44, .62, 1], [[0, 10, -18, 0, 3, -62, 38, -30, -55, 0], [-10, 42, -150, 0, -34, -60, -30, -34, -60, 0], [20, -40, -82, 0, 26, -12, 112, 8, -46, 1], [18, -44, -44, 0, 34, -20, 124, 10, -46, 1], [0, 10, -18, 0, 3, -62, 38, -30, -55, 0]]],
  great: [[0, .3, .5, .66, 1], [[0, 0, -28, 0, 14, -58, 24, -34, -62, 0], [-22, 16, -168, 0, 22, -46, -46, -162, -52, 0], [30, -8, -70, 0, 18, -10, 104, -66, -14, 1], [30, -8, -52, 0, 18, -14, 118, -50, -18, 1], [0, 0, -28, 0, 14, -58, 24, -34, -62, 0]]],
  spear: [[0, .22, .42, .6, 1], [[0, 0, -24, 0, 3, -58, 0, -28, -58, 0], [-4, 46, 34, 0, -20, -92, 84, -46, -48, 0], [16, -34, -74, 0, 4, -8, 92, 6, -52, 1], [16, -34, -72, 0, 4, -10, 92, 6, -52, 1], [0, 0, -24, 0, 3, -58, 0, -28, -58, 0]]],
  tool: [[0, .32, .52, .62, 1], [[14, 8, -30, 0, 2, -60, 0, -30, -50, 0], [-8, 24, -160, 0, 6, -50, -40, -120, -50, 0], [36, -10, -66, 0, 14, -8, 108, -56, -18, .4], [35, -10, -64, 0, 14, -10, 106, -54, -20, .4], [14, 8, -30, 0, 2, -60, 0, -30, -50, 0]]],
};
STRIKE.claw = [[0, .22, .42, .6, 1], [[8, 0, -22, 0, -14, -58, 50, -22, -58, 0], [-4, 38, -110, 0, -60, -80, 0, -30, -80, 0], [28, -38, -84, 0, 24, -14, 86, -60, -40, 1], [28, -30, -50, 0, 28, -24, 90, -84, -30, 1], [8, 0, -22, 0, -14, -58, 50, -22, -58, 0]]];
STRIKE.lance = [[0, .25, .45, .7, 1], [[0, 0, -14, 0, 3, -66, 18, -20, -60, 0], [-6, 26, 20, 0, -18, -96, 92, -20, -60, 0], [14, -22, -52, 0, -4, -26, 97, -20, -60, 1], [12, -20, -48, 0, -4, -32, 97, -20, -60, 1], [0, 0, -14, 0, 3, -66, 18, -20, -60, 0]]];

function strike(style, t, o = {}) {
  const p = stand(style === 'tool' ? 'tool' : style, 0, o), [T, R] = STRIKE[style], v = keys(t, T, R), lean = o.lean || 0;
  p.torso = [v[0] + lean, v[1], 0]; p.head = [-v[0] * .6 - lean * .7, -v[1] * .7, 0]; p.armR = [v[2], v[3], v[4]]; p.foreR = [v[5], 0, 0]; p.aim = v[6];
  p.armL = [v[7], 0, p.armL[2]]; p.foreL = [v[8], p.foreL[1], 0];
  const st = v[9]; p.pelvis = [0, 0, 0, 0, -.05 * st - .02, .14 * st];
  p.thighL = [6 - 40 * st, 0, 5]; p.shinL = [4 + 34 * st, 0, -3]; p.thighR = [-6 + 26 * st, 0, -4]; p.shinR = [8 + 8 * st, 0, 3];
  p.cape = [6 + 16 * st, 0, 0]; p.wing = [key(t, [[0, 8], [.25, 34], [.45, -14], [1, 8]]), 10]; p.jaw = 26 * st;
  return p;
}

function shoot(t, o = {}) {
  const p = stand('bow', 0, o), d = key(t, [[0, 0], [.14, .5], [.3, 1], [.36, 1], [.42, .25], [.7, .2], [1, 0]]), up = key(t, [[0, 0], [.18, 1], [.6, 1], [1, 0]]);
  p.torso = [-4 * up, 58 * up, 0]; p.head = [2, -56 * up, 0];
  p.armL = [-34 - 58 * up, 0, 10 + 48 * up]; p.foreL = [-30 + 26 * up, 0, 0]; p.off = [-(-34 - 58 * up) - (-30 + 26 * up), 0, 0].map((v, i) => (i ? 0 : v * .98)); p.off[2] = -58 * up;
  p.armR = [-10 - 66 * up, 0, -8 - 52 * d * up + 30 * up]; p.foreR = [-40 - 84 * d * up, 0, 0];
  p.thighL = [6 - 18 * up, 0, 5 + 6 * up]; p.thighR = [-6 + 14 * up, 0, -4 - 6 * up]; p.jaw = 34 * up;
  return p;
}

/** Crossbows and rifles: up to the shoulder, a kick, down again. */
function aim(t, o = {}) {
  const p = stand('gun', 0, o), up = key(t, [[0, 0], [.2, 1], [.66, 1], [1, 0]]), kick = key(t, [[0, 0], [.31, 0], [.35, 1], [.6, 0]]), h = HOLD.gun;
  p.torso = [6 * up - 9 * kick, -16 * up, 0]; p.head = [4 * up, 12 * up, 5 * up];
  p.armR = [h.armR[0] - 44 * up + 10 * kick, 0, -2 + 14 * up]; p.foreR = [-78 - 22 * up, 0, 0]; p.aim = 28 + 62 * up - 9 * kick;
  p.armL = [-34 - 46 * up + 8 * kick, 0, -24 - 8 * up]; p.foreL = [-62 + 34 * up, 0, -30 + 14 * up];
  p.thighL = [6 - 20 * up, 0, 5]; p.shinL = [4 + 12 * up, 0, -3]; p.thighR = [-6 + 16 * up, 0, -6]; p.pelvis = [0, 0, 0, 0, -.03 * up, -.05 * kick];
  return p;
}

function cast(t, o = {}) {
  const p = stand('staff', 0, o), u = key(t, [[0, 0], [.25, 1], [.42, 1], [1, 0]]), f = key(t, [[.22, 0], [.4, 1], [.62, 1], [1, 0]]);
  p.torso = [-10 * u + 18 * f, 18 * u - 24 * f, 0]; p.armR = [-26 - 96 * u + 20 * f, 0, -10 - 10 * u]; p.foreR = [-60 + 40 * u, 0, 0]; p.aim = 4 - 16 * u + 60 * f;
  p.armL = [-30 - 50 * u, 0, 6 + 30 * u]; p.foreL = [-66 + 40 * u, 0, -10]; p.pelvis = [0, 0, 0, 0, -.02, .06 * f]; p.head = [-8 * u, 0, 0];
  return p;
}

function hammer(t, o) { return strike('tool', t, o); }

function fall(style, t, o = {}) {
  const p = stand(style, 0, o), k = key(t, [[0, 0], [.22, .22], [.62, 1], [.72, .95], [.82, 1]]), kn = key(t, [[0, 0], [.3, 1], [.7, .3], [1, .15]]);
  p.pelvis = [-84 * k, 10 * k, 8 * k, 0, -(o.sink ?? .8) * k, -.35 * k]; p.torso = [-6 * k + 16 * kn, 14 * k, 0]; p.head = [18 * kn - 8 * k, 22 * k, 0];
  p.thighR = [-46 * kn - 4 * k, 0, -10 * k]; p.shinR = [78 * kn, 0, 0]; p.thighL = [-30 * kn - 22 * k, 0, 12 * k]; p.shinL = [70 * kn + 24 * k, 0, 0];
  p.armR = [-60 * kn - 10, 0, -62 * k]; p.foreR = [-46 + 26 * k, 0, 0]; p.aim = 30 - 30 * k; p.armL = [-50 * kn, 0, 66 * k]; p.foreL = [-40 + 24 * k, 0, 0]; p.cape = [-4 * k, 0, 0]; p.wing = [-6 * k, 30 * k];
  return p;
}

// --- four legs ---

const LEG = { fR: 0, fL: PI, bR: PI, bL: 0 };
function trot(t, o = {}) {
  const a = t * TAU, p = {}, G = o.gallop, S = o.step || 30;
  for (const k in LEG) {
    const q = a + (G ? { fR: 0, fL: .7, bR: PI + .3, bL: PI + 1 }[k] : LEG[k]), back = k[0] === 'b', u = Math.max(0, sin(q + 1.2)) ** 1.3;
    p[k] = [-S * sin(q) - (back ? 2 : 0), 0, 0]; p[k + '2'] = [(back ? 1 : 1) * (6 + u * (o.lift || 58)), 0, 0];
  }
  p.body = [G ? 5 * sin(a + .6) : 1.5 * sin(a * 2), 0, 0, 0, (G ? .07 * sin(a + 1.4) : .03 * cos(a * 2)), 0];
  p.neck = [(o.neck || 0) + (G ? -6 * sin(a + .2) : 3 * sin(a * 2)), 0, 0]; p.head = [(G ? 5 : 2) * sin(a + .5), 0, 0]; p.tail = [G ? 34 : 18, 8 * sin(a), 0]; p.jaw = 10 + 6 * sin(a);
  p.torso = p.rider = [G ? 12 - 5 * sin(a + .6) : 4, 0, 0]; p.rhead = [-6, 0, 0];
  return p;
}
function graze(t, o = {}) {
  const b = sin(t * TAU), p = { body: [0, 0, 0, 0, .006 * b, 0], neck: [(o.neck || 0) + 3 * b, 10 * sin(t * TAU + 1) * .6, 0], head: [2 * b, 0, 0], tail: [0, 14 * b, 6 * b], jaw: 5 + 4 * b };
  for (const k in LEG) { p[k] = [k === 'bL' ? -6 : 0, 0, 0]; p[k + '2'] = [k === 'bL' ? 12 : 0, 0, 0]; }
  p.rider = [1.2 * b, 0, 0]; p.rhead = [0, 14 * b, 0];
  return p;
}
function bite(t, o = {}) {
  const p = graze(0, o), u = key(t, [[0, 0], [.2, -1], [.42, 1], [.58, .9], [1, 0]]), r = Math.max(0, u), c = Math.max(0, -u);
  p.body = [-12 * r + 8 * c, 0, 0, 0, .1 * r - .1 * c, .35 * r - .18 * c]; p.neck = [(o.neck || 0) - 18 * c + 26 * r, 0, 0]; p.head = [-22 * c + 6 * r, 0, 0]; p.jaw = key(t, [[0, 5], [.3, 46], [.46, 4], [1, 5]]);
  p.fR = [-52 * r + 10 * c, 0, 0]; p.fR2 = [50 * r, 0, 0]; p.fL = [-36 * r + 10 * c, 0, 0]; p.fL2 = [44 * r, 0, 0]; p.bR = [22 * r, 0, 0]; p.bL = [26 * r, 0, 0]; p.tail = [30 * r, 0, 0];
  return p;
}
function topple(t, o = {}) {
  const k = key(t, [[0, 0], [.25, .15], [.65, 1], [.76, .94], [.86, 1]]), f = key(t, [[0, 0], [.4, 1], [1, .5]]), p = { body: [6 * f, 0, 82 * k, .2 * k, -(o.drop ?? .72) * k, 0], neck: [(o.neck || 0) + 20 * f, 0, 14 * k], head: [10 * f, 0, 0], tail: [20, 0, 0], jaw: 30 * f };
  for (const q in LEG) { p[q] = [(q[0] === 'f' ? -30 : 24) * f, 0, 0]; p[q + '2'] = [48 * f, 0, 0]; }
  p.rider = [-10, 0, 30 * k]; p.rhead = [0, 0, 20 * k]; p.wing = [40 - 60 * k, 20 * k];
  return p;
}
const seat = (p, r) => { for (const k of ['armR', 'foreR', 'armL', 'foreL', 'aim', 'cape', 'off']) if (r[k] !== undefined) p[k] = r[k]; if (r.torso) p.rider = [(p.rider?.[0] || 0) + r.torso[0] * .7, r.torso[1], 0]; if (r.head) p.rhead = r.head; return p; };

// --- wings ---

const flap = (p, t, amp = 1, bias = 0) => { p.wing = [bias + 34 * amp * sin(t * TAU), 0]; p.wing2 = [22 * amp * sin(t * TAU - 1.1) + 6, 0]; return p; };
function hover(t, o = {}) {
  const b = sin(t * TAU), p = { body: [-6, 0, 0, 0, -.09 * b, 0], neck: [(o.neck || 0) + 3 * b, 0, 0], head: [2 * b, 0, 0], tail: [24 + 4 * b, 0, 0], jaw: 4, rider: [2 + 2 * b, 0, 0], rhead: [0, 0, 0] };
  for (const k in LEG) { p[k] = [k[0] === 'f' ? -26 + 4 * b : 24 + 5 * b, 0, 0]; p[k + '2'] = [k[0] === 'f' ? 62 : 40, 0, 0]; }
  return flap(p, t * 1, 1, 6);
}
function glide(t, o = {}) {
  const p = hover(t, o), a = t * TAU;
  p.body = [6, 0, 0, 0, -.08 * sin(a), 0]; for (const k in LEG) { p[k] = [k[0] === 'f' ? -44 + 12 * sin(a) : 36 - 10 * sin(a), 0, 0]; p[k + '2'] = [k[0] === 'f' ? 84 : 34, 0, 0]; }
  return flap(p, t, 1.1, 4);
}
function swoop(t, o = {}) {
  const p = hover(t, o), r = key(t, [[0, 0], [.22, -1], [.42, 1], [.6, .8], [1, 0]]);
  p.body = [16 * r, 0, 0, 0, -.2 * Math.max(0, r), .3 * r]; p.neck = [(o.neck || 0) + 22 * r, 0, 0]; p.jaw = key(t, [[0, 4], [.26, 44], [.55, 40], [1, 4]]); p.wing = [r < 0 ? -38 * r : 20 * r, 0]; p.wing2 = [-10 * r, 0];
  return p;
}
function plunge(t, o = {}) { const p = topple(t, { ...o, drop: .72 }); p.wing = [30 * sin(t * 20) * (1 - t) - 20 * t, 34 * t]; p.wing2 = [40 * t, 0]; return p; }

// --- on wheels ---

/** Cannons: wheels roll with the ground covered, the barrel jumps back when it fires. */
const cart = {
  idle: (t) => { const b = sin(t * TAU); return { body: [0, 0, 0, 0, .004 * b, 0], barrel: [1.2 * b, 0, 0], rider: [1.5 * b, 7 * b, 0], wheelF: [0, 0, 0], wheelB: [0, 0, 0] }; },
  walk: (t) => { const a = t * TAU; return { body: [.8 * sin(a * 2), 0, .7 * sin(a), 0, .014 * cos(a * 3), 0], barrel: [1.5 * sin(a * 2 + 1), 0, 0], rider: [2 * sin(a * 2), 0, 1.5 * sin(a)], wheelF: [360 * t, 0, 0], wheelB: [360 * t, 0, 0] }; },
  attack: (t) => { const c = key(t, [[0, 0], [.28, 1], [.33, 0]]), r = key(t, [[0, 0], [.32, 0], [.37, 1], [.85, 0]]), q = sin(t * 90) * c; return { body: [-3.5 * r, 0, .5 * q, 0, .02 * r, -.2 * r], barrel: [-5 * c - 9 * r + q, 0, 0, 0, 0, -.2 * r], rider: [8 * r, 0, 0], wheelF: [-20 * r, 0, 0], wheelB: [-20 * r, 0, 0] }; },
  die: (t) => { const k = key(t, [[0, 0], [.35, .4], [.7, 1], [.8, .92], [.9, 1]]); return { body: [4 * k, 8 * k, 13 * k, 0, -.26 * k, 0], barrel: [26 * k, 14 * k, 0], rider: [30 * k, 0, 46 * k, .2 * k, -.35 * k, -.2 * k], wheelF: [30 * k, 16 * k, 34 * k, 0, -.05 * k, 0], wheelB: [0, -14 * k, -30 * k, 0, 0, 0] }; },
};
/** The aethercycle: leans into its speed and rears up to strike. */
const cycle = {
  idle: (t) => { const p = cart.idle(t); p.body = [0, 0, 5, 0, .006 * sin(t * TAU * 4), 0]; return p; },
  walk: (t) => { const a = t * TAU; return { body: [-1.5 + sin(a), 0, 3 * sin(a), 0, .025 * Math.abs(sin(a * 1.5)), 0], wheelF: [720 * t, 0, 0], wheelB: [720 * t, 0, 0], rider: [16, 0, 0], rhead: [-10, 0, 0] }; },
  attack: (t) => { const r = key(t, [[0, 0], [.25, 1], [.48, -.35], [1, 0]]); return { body: [-20 * Math.max(0, r), 14 * r, 8 * r, 0, .2 * Math.max(0, r), .25 * Math.max(0, -r)], wheelF: [180 * t, 0, 0], wheelB: [0, 0, 0], rider: [0, 0, 0] }; },
  die: (t) => { const k = key(t, [[0, 0], [.2, .12], [.6, 1], [.72, .93], [.82, 1]]); return { body: [0, 26 * k, 78 * k, .1 * k, -.38 * k, .5 * k], wheelF: [240 * s01(t), 0, 0], wheelB: [180 * s01(t), 0, 0], rider: [-10 * k, 0, 24 * k, .1 * k, 0, 0], rhead: [0, 0, 20 * k] }; },
};
/** Thopters beat both pairs of wings quickly, one after the other. */
const beat = (p, t, n = 3, amp = 26) => { p.wing = [6 + amp * sin(t * TAU * n), 0]; p.wing2 = [4 + amp * sin(t * TAU * n + 2.4), 0]; return p; };
const CANNON = { ...cart, work: cart.idle };

// --- who moves how ---

const T = (style, attack, o = {}) => ({ idle: (t) => stand(style, t, o), walk: (t) => stride(style, t, o), attack: attack || ((t) => strike(style, t, o)), work: (t) => hammer(t, o), die: (t) => fall(style, t, o) });
export const MOVES = {
  dominaria_worker: T('tool'), dominaria_infantry: T('sword'), dominaria_spear: T('spear'), dominaria_archer: T('bow', (t) => shoot(t)), dominaria_caster: T('staff', (t) => cast(t), { step: 22 }),
  dominaria_champion: T('great', null, { step: 22, swing: .2 }),
  dominaria_cavalry: {
    idle: (t) => seat(graze(t), stand('lance', t)), walk: (t) => seat(trot(t, { gallop: 1, step: 38 }), stride('lance', t, { swing: .1 })),
    attack: (t) => seat(bite(t, {}), strike('lance', t)), work: (t) => graze(t), die: (t) => seat(topple(t), fall('lance', t)),
  },
  dominaria_flyer: { idle: (t) => seat(hover(t), stand('lance', t)), walk: (t) => seat(glide(t), stand('lance', 0)), attack: (t) => seat(swoop(t), strike('lance', t)), work: hover, die: (t) => seat(plunge(t), fall('lance', t)) },
  phyrexia_worker: T('claw', null, { lean: 24, step: 26 }), phyrexia_infantry: T('sword', null, { lean: 8 }), phyrexia_spear: T('spear', null, { lean: 14 }), phyrexia_archer: T('bow', (t) => shoot(t, { lean: 10 }), { lean: 16, step: 26 }),
  phyrexia_champion: T('great', null, { lean: 10, step: 26, swing: .3 }),
  phyrexia_cavalry: { idle: (t) => graze(t), walk: (t) => trot(t, { gallop: 1, step: 42, lift: 50 }), attack: (t) => bite(t), work: graze, die: (t) => topple(t, { drop: .5 }) },
  phyrexia_siege: { idle: (t) => graze(t), walk: (t) => trot(t, { step: 20, lift: 34 }), attack: (t) => { const p = graze(0), r = key(t, [[0, 0], [.25, -1], [.4, 1], [.55, .8], [1, 0]]); p.body = [-6 * r, 0, 0, 0, -.08 * Math.abs(r), -.25 * r]; p.arm = [key(t, [[0, 0], [.25, 34], [.4, -96], [.55, -88], [1, 0]]), 0, 0]; p.jaw = 34 * Math.abs(r); p.head = [-12 * r, 0, 0]; return p; }, work: graze, die: (t) => { const k = key(t, [[0, 0], [.3, .2], [.8, 1]]), p = topple(t); p.body = [10 * k, 0, 12 * k, 0, -.75 * k, 0]; for (const q in LEG) { p[q] = [(q[0] === 'f' ? -58 : 58) * k, 0, 0]; p[q + '2'] = [(q[0] === 'f' ? 40 : -40) * k, 0, 0]; } return p; } },
  phyrexia_flyer: { idle: (t) => hover(t), walk: (t) => glide(t), attack: (t) => swoop(t), work: hover, die: (t) => plunge(t) },
  ravnica_worker: T('tool'), ravnica_infantry: T('sword'), ravnica_spear: T('spear'), ravnica_archer: T('gun', (t) => aim(t)), ravnica_caster: T('staff', (t) => cast(t), { step: 22 }),
  ravnica_champion: T('great', null, { step: 20, swing: .3 }), ravnica_siege: CANNON,
  avishkar_worker: T('tool', null, { step: 30, sink: .42 }), avishkar_spear: T('spear'), avishkar_archer: T('gun', (t) => aim(t)), avishkar_caster: T('staff', (t) => cast(t), { step: 24 }), avishkar_champion: T('great', null, { step: 20, swing: .3 }), avishkar_siege: CANNON,
  avishkar_cavalry: { idle: (t) => seat(cycle.idle(t), stand('bars', t)), walk: (t) => seat(cycle.walk(t), stand('bars', t)), attack: (t) => seat(cycle.attack(t), strike('sword', t)), work: cycle.idle, die: (t) => seat(cycle.die(t), fall('sword', t)) },
  avishkar_flyer: { idle: (t) => beat(hover(t), t), walk: (t) => beat(glide(t), t), attack: (t) => { const p = beat(hover(0), t), r = key(t, [[0, 0], [.22, .4], [.3, 1], [.7, 0]]); p.body = [12 * r, 0, 0, 0, .08 * r, -.18 * r]; return p; }, work: hover, die: (t) => { const p = plunge(t), k = s01(Math.min(1, t * 1.2)); p.body = [20 * k, 120 * k, 40 * k, 0, -.75 * k, 0]; return p; } },
  ravnica_flyer: { idle: (t) => seat(hover(t), stand('gun', t)), walk: (t) => seat(glide(t), stand('gun', 0)), attack: (t) => seat(hover(t), aim(t)), work: hover, die: (t) => seat(plunge(t), fall('gun', t)) },
};

/** Buildings: flags wave, wheels turn, hearts beat, for as long as the building stands. */
function machine(t) {
  const a = t * TAU, beat = Math.max(0, sin(a * 2)) ** 3 + .6 * Math.max(0, sin(a * 2 - .9)) ** 5;
  return { spin: [0, 360 * t, 0], spinx: [360 * t, 0, 0], spinz: [0, 0, 360 * t], back: [0, -360 * t, 0], sway: [2.5 * sin(a), 0, 3 * cos(a)], nod: [10 * sin(a), 0, 0], nod2: [10 * sin(a + 2), 0, 0], bob: [0, 0, 0, 0, .12 * sin(a), 0], heart: [0, 0, 0, 0, 0, 0, 1 + .09 * beat], claw: [0, 26 * sin(a), 0], claw2: [0, -26 * sin(a + 1), 0] };
}

const M = new THREE.Matrix4(), R = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), D = PI / 180;
/** All clips of a model as rows of bone matrices: { texture, clips: { name: [first row, frames] }, rows }. */
export function bake(name, bones) {
  const troop = MOVES[name], list = troop ? CLIPS : bones.length > 1 ? { idle: 96 } : { idle: 1 }, clips = {}, n = bones.length;
  let rows = 0;
  for (const c in list) { clips[c] = [rows, list[c]]; rows += list[c] + 1; }
  const data = new Uint16Array(n * 3 * rows * 4), half = THREE.DataUtils.toHalfFloat, mats = bones.map(() => new THREE.Matrix4());
  for (const c in list) for (let f = 0; f <= list[c]; f++) {
    const t = f / list[c], pose = troop ? troop[c](t) : machine(t), arm = (pose.armR?.[0] || 0) + (pose.foreR?.[0] || 0) + (pose.torso?.[0] || pose.rider?.[0] || 0);
    bones.forEach(([bone, parent, x, y, z], b) => {
      let v = pose[bone];
      if (bone === 'weapon' && pose.aim !== undefined) v = [pose.aim - arm, 0, 0];
      const w = bone.match(/^wing([RL])(2?)$/);
      if (w) { const s = w[1] === 'R' ? 1 : -1, q = w[2] ? pose.wing2 || [0, 0] : pose.wing || [0, 0]; v = [0, s * -(q[1] || 0), -s * q[0]]; }
      if (typeof v === 'number') v = [v, 0, 0];
      // wheels turn at their own speed: "spinz3" three times as fast, and so on
      if (!v && !troop) { const q = bone.match(/^([a-z]+?2?)(?:_(-?\d+))?$/); if (q && pose[q[1]]) { const k = Number(q[2]) || 1; v = /^(spin|back)/.test(q[1]) ? pose[q[1]].map((u) => u * k) : pose[q[1]]; } }
      const m = mats[b];
      m.identity();
      if (v) {
        E.set(v[0] * D, v[1] * D, v[2] * D); R.makeRotationFromEuler(E);
        if (v[6]) R.scale({ x: v[6], y: v[6], z: v[6] });
        m.makeTranslation(x + (v[3] || 0), y + (v[4] || 0), z + (v[5] || 0)).multiply(R).multiply(M.makeTranslation(-x, -y, -z));
      }
      if (parent >= 0) m.premultiply(mats[parent]);
      const e = m.elements, o = ((clips[c][0] + f) * n + b) * 12;
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) data[o + r * 4 + k] = half(e[k * 4 + r]);
    });
  }
  const texture = new THREE.DataTexture(data, n * 3, rows, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter; texture.needsUpdate = true;
  return { texture, clips, rows };
}
