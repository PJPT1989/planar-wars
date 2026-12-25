// Small drawn icons for resources, orders and technologies.
const S = (body) => `<svg viewBox="0 0 32 32" fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const metal = '#e9edf2', gold = '#f0c14b';
export const ICON = {
  gold: S('<path d="M3 21l5-5 6 5-5 5z" fill="#d89a22" stroke="#6b4508"/><path d="M18 21l5-5 6 5-5 5z" fill="#eeb535" stroke="#6b4508"/><path d="M10 13l6-6 6 6-6 6z" fill="#ffd663" stroke="#6b4508"/><path d="M10 13l6-6v6z" fill="#fff0b4"/>'),
  aether: S('<path d="M16 2l8 12-8 16-8-16z" fill="#3aaef0" stroke="#d9f5ff"/><path d="M16 2l8 12-8 3z" fill="#c9f2ff"/><path d="M16 2L8 14l8 3z" fill="#7ad4fb"/>'),
  supply: S('<path d="M7 15h18v13H7z" fill="#ead9b0" stroke="#4d3520"/><path d="M3 16L16 4l13 12z" fill="#c8553a" stroke="#4d2015"/><path d="M13 20h6v8h-6z" fill="#5b3a20"/>'),
  sword: S(`<path d="M27 4l-2 8L13 23l-4-4L20 7z" fill="${metal}" stroke="#4c525c"/><path d="M6 17l9 9M9 22l-5 5" stroke="#b88337" stroke-width="3"/>`),
  arrow: S(`<path d="M6 26L24 8" stroke="#c09a62" stroke-width="2.6"/><path d="M28 4l-3 10-7-7z" fill="${metal}" stroke="#4c525c"/><path d="M6 26l-3-5M6 26l5 3M9 23l-3-5M9 23l5 3" stroke="#d8483a" stroke-width="2"/>`),
  shield: S(`<path d="M5 5q11-4 22 0v11q-1 9-11 13Q6 25 5 16z" fill="#6f7c92" stroke="${metal}" stroke-width="2"/><path d="M16 4v24M6 13h20" stroke="${gold}" stroke-width="2.4"/>`),
  age: S(`<path d="M4 25V9l6 6 6-11 6 11 6-6v16z" fill="${gold}" stroke="#7a5410"/><circle cx="16" cy="19" r="2.6" fill="#d8483a"/>`),
  pick: S(`<path d="M8 28L20 10" stroke="#a87443" stroke-width="3"/><path d="M8 9q10-8 19 6-9-6-19-6z" fill="${metal}" stroke="#4c525c"/>`),
  elite: S(`<path d="M6 13l10-7 10 7M6 20l10-7 10 7M6 27l10-7 10 7" stroke="${gold}" stroke-width="3.2"/>`),
  tower: S(`<path d="M10 29l1-18H9V4h3v3h3V4h3v3h3V4h3v7h-3l1 18z" fill="#bdb3a0" stroke="#544c40"/><path d="M14 15h4v5h-4z" fill="#3a2d20"/>`),
  star: S(`<path d="M16 2l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="${gold}" stroke="#7a5410"/>`),
  build: S('<path d="M6 16h20v12H6z" fill="#dcc79a" stroke="#4d3520"/><path d="M2 17L16 5l14 12z" fill="#b94f36" stroke="#4d2015"/><path d="M13 20h6v8h-6z" fill="#5b3a20"/>'),
  stop: S('<path d="M11 4h10l7 7v10l-7 7H11l-7-7V11z" fill="#c23a2c" stroke="#ffd9cf" stroke-width="2"/>'),
  attack: S(`<path d="M5 27L25 5M27 27L7 5" stroke="${metal}" stroke-width="3.2"/><path d="M4 20l8 8M28 20l-8 8" stroke="#b88337" stroke-width="3"/>`),
  back: S(`<path d="M21 6L10 16l11 10" stroke="${metal}" stroke-width="4"/>`),
  cancel: S('<path d="M8 8l16 16M24 8L8 24" stroke="#ff6a55" stroke-width="4.4"/>'),
};
const TECH = [['tier', 'age'], ['gold', 'gold'], ['aether', 'aether'], ['carry', 'pick'], ['worker', 'pick'], ['melee', 'sword'], ['ranged', 'arrow'], ['armor', 'shield'], ['elite', 'elite'], ['tower', 'tower']];
export const techIcon = (t) => ICON[(TECH.find(([k]) => t.startsWith(k)) || [0, 'star'])[1]];
