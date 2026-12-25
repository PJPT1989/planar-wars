// The screens around a match: main menu, skirmish, online rooms, codex and help. They lie over the
// title's battle in #title; go(name) shows one, and every change draws the screen again.
import { Data, hasUnit, hasTech, hasBuilding, unitName, buildingName, techName, costText } from './data.js';
import { MapData } from './map.js';
import { mapPicture } from './hud.js';
import { portrait, shoot } from './portraits.js';
import { canStart, inviteCode, AI_NAMES } from './net.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const RACES = ['random', ...Data.RACE_ORDER], raceName = (r) => (r === 'random' ? 'Random race' : Data.RACES[r].name);
/** The colour each race wears in the codex. */
const CODEX = { phyrexia: Data.TEAM_COLORS[0], dominaria: Data.TEAM_COLORS[1], ravnica: Data.TEAM_COLORS[2], avishkar: Data.TEAM_COLORS[3] };
const TABS = [['races', 'Races'], ['units', 'Troops'], ['buildings', 'Buildings'], ['techs', 'Technologies']];
const HELP = [
  ['Goal', 'Destroy every building and worker of the other teams. Allies share the victory.'],
  ['Economy', 'Workers gather gold from veins and aether from crystals and carry it to your hall or a depot. Houses raise your supply limit, up to 120.'],
  ['Building', 'Select workers, press Build (Q), pick a building and click the ground. More workers build faster. Right click a damaged building with a worker to repair it.'],
  ['Army', 'Every race shares the same roles under its own names, with its own strengths and gaps. Infantry beats spearmen, spearmen stop cavalry, cavalry runs down archers, and siege engines break buildings. Hold the mouse over a troop to read what it is good at.'],
  ['Ages', 'Advance your hall to the second and third age for new buildings, troops and upgrades. Each race has one technology of its own. See the codex.'],
  ['Mouse', 'Left click selects, drag selects many, double click selects all of one kind on the screen. Right click moves, attacks, gathers or sets a rally point. The wheel zooms, the middle button drags the view.'],
  ['Keys', 'Orders: Q W E R / A S D F / Z X C V. A and a click attacks on the way. Ctrl+1 to 9 makes a group, 1 to 9 selects it. H: hall. Period: idle worker. Space: last attack. Arrows or the screen edge move the view. L: graphics, M: sound, N: music, + and -: speed of a skirmish. Escape: menu.'],
];
const pictures = {};
/** A small picture of a map with the four corners marked. */
function picture(i) {
  if (pictures[i]) return pictures[i];
  const map = new MapData(i, 7), c = document.createElement('canvas'), x = c.getContext('2d'), N = 240, k = N / map.n;
  c.width = c.height = N; x.imageSmoothingEnabled = true; x.drawImage(mapPicture(map), 0, 0, N, N);
  for (const r of map.resources) { x.fillStyle = r.type === 'gold' ? '#ffd24d' : '#8fe6ff'; x.fillRect(r.x * k - .5, r.y * k - .5, 4, 4); }
  for (const s of map.starts) { x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 3; x.beginPath(); x.arc((s.x + 2) * k, (s.y + 2) * k, 7, 0, 6.3); x.stroke(); x.fill(); }
  return (pictures[i] = c.toDataURL());
}

export class Menu {
  constructor(app) {
    this.app = app; this.el = document.getElementById('title'); this.name = 'main'; this.tab = 'races';
    this.code = inviteCode();
    this.el.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) { app.audio.start(); app.audio.play(b.classList.contains('go') ? 'click' : 'tick', { gain: .5 }); this.act(b.dataset.do, b.dataset.v); } });
    this.el.addEventListener('change', (e) => { const s = e.target; if (s.dataset.seat !== undefined) this.seat(+s.dataset.seat, s.dataset.k, s.value); else if (s.id === 'name') this.app.setName(s.value); });
    this.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'code') this.act('join'); });
  }

  get shown() { return !this.el.hidden; }
  hide() { this.el.hidden = true; }
  go(name = this.name) { if (name !== this.name) this.el.scrollTop = 0; this.name = name; this.el.hidden = false; this.draw(); }

  draw() {
    const { el } = this, active = document.activeElement, key = active && el.contains(active) ? active.dataset.seat !== undefined ? `[data-seat="${active.dataset.seat}"][data-k="${active.dataset.k}"]` : active.id ? '#' + active.id : active.dataset.do ? `[data-do="${active.dataset.do}"]${active.dataset.v !== undefined ? `[data-v="${active.dataset.v}"]` : ''}` : '' : '', typed = el.querySelector('#code')?.value;
    if (typed !== undefined) this.code = typed;
    const scroll = el.querySelector('.scroll')?.scrollTop;
    el.className = this.name; el.innerHTML = this[this.name]();
    if (scroll) { const s = el.querySelector('.scroll'); if (s) s.scrollTop = scroll; }
    if (key) el.querySelector(key)?.focus();
  }

  // --- screens ---

  main() {
    const s = this.app.set, on = (k) => (s[k] ? 'on' : 'off');
    return `<h1>Planar<br>Wars</h1><p class="tag">Phyrexia, Dominaria, Ravnica and Avishkar at war over four planes. Gather, build and bring down every hall that is not yours.</p>
      <nav><button class="go" data-do="go" data-v="skirmish">Skirmish</button><button data-do="go" data-v="multi">Multiplayer</button><button data-do="codex" data-v="races">Codex</button><button data-do="go" data-v="help">How to play</button></nav>
      <div class="tools"><button data-do="quality">Graphics: ${this.app.qualityName()}</button><button data-do="toggle" data-v="sound">Sound: ${on('sound')}</button><button data-do="toggle" data-v="music">Music: ${on('music')}</button><button data-do="toggle" data-v="voices">Voices: ${on('voices')}</button></div>`;
  }

  maps(chosen, can) {
    const m = Data.MAPS[chosen];
    return `<div class="maps">${Data.MAPS.map((d, i) => `<button data-do="map" data-v="${i}" class="${i === chosen ? 'on' : ''}" ${can ? '' : 'disabled'}><img src="${picture(i)}" alt="">${d.name}</button>`).join('')}</div><p>${m.plane}. ${m.desc}</p>`;
  }

  /** One row per seat. kinds: what a seat can be set to; free(seat): may its race and team be changed here? */
  seats(list, kinds, free, label) {
    const select = (i, k, value, opts) => `<select data-seat="${i}" data-k="${k}" aria-label="Seat ${i + 1} ${k}">${opts.map(([v, n]) => `<option value="${v}" ${String(v) === String(value) ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    return `<div class="seats">${list.map((s, i) => {
      const plays = s.kind === 'human' || s.kind === 'ai', who = s.kind === 'human' || !kinds ? `<b>${esc(label(s, i))}</b>` : select(i, 'kind', s.kind === 'ai' ? s.level : s.kind, kinds);
      const what = !plays ? '<span></span><span></span>' : free(s) ? select(i, 'race', s.race, RACES.map((r) => [r, raceName(r)])) + select(i, 'team', s.team, [0, 1, 2, 3].map((t) => [t, 'Team ' + (t + 1)])) : `<span>${raceName(s.race)}</span><span>Team ${s.team + 1}</span>`;
      return `<i style="background:${plays ? Data.TEAM_COLORS[i] : '#4448'}"></i>${who}${what}<small>${plays && s.race !== 'random' ? Data.RACES[s.race].bonus_text : ''}</small>`;
    }).join('')}</div>`;
  }

  levels() { return Data.AI_LEVELS.map((n, i) => [i, `Computer: ${n}`]); }

  skirmish() {
    const k = this.app.set.skirmish, ok = canStart(k.seats);
    return `<div class="panel sheet"><h2>Skirmish</h2>${this.maps(k.map, true)}${this.seats(k.seats, [...this.levels(), ['closed', 'Closed']], () => true, () => 'You')}
      <p class="${ok ? '' : 'warn'}">${ok ? 'Players on the same team are allies. The last team standing wins.' : 'Put at least two players on different teams.'}</p>
      <div class="foot"><button data-do="go" data-v="main">Back</button><button class="go" data-do="start" ${ok ? '' : 'disabled'}>Start the war</button></div></div>`;
  }

  multi() {
    const n = this.app.net;
    if (n.role) return this.room();
    return `<div class="panel sheet small"><h2>Multiplayer</h2><p>One of you opens a room and shares its code, the others join with it. Free seats can go to the computer, so you can fight side by side against it, against each other, or both.</p>
      <label>Your name<input id="name" maxlength="16" value="${esc(this.app.set.name)}" autocomplete="off"></label>
      <button class="go" data-do="host">Open a room</button>
      <div class="join"><input id="code" maxlength="8" placeholder="Room code" value="${esc(this.code)}" autocomplete="off" spellcheck="false"><button data-do="join">Join</button></div>
      <p class="say" role="status">${esc(n.status)}</p><div class="foot"><button data-do="go" data-v="main">Back</button></div></div>`;
  }

  room() {
    const n = this.app.net, ok = canStart(n.seats);
    if (!n.seats.length) return `<div class="panel sheet small"><h2>Room ${esc(n.code)}</h2><p class="say" role="status">${esc(n.status)}</p><div class="foot"><button data-do="leave">Cancel</button></div></div>`;
    return `<div class="panel sheet"><h2>Room ${esc(n.code)}</h2><div class="head"><p class="say" role="status">${esc(n.status)}</p><button data-do="copy">Copy code</button></div>${this.maps(n.map, n.isHost)}
      ${this.seats(n.seats, n.isHost ? [['open', 'Open for a friend'], ...this.levels(), ['closed', 'Closed']] : null, (s) => (s.kind === 'human' ? s.peer === n.id : n.isHost), (s, i) => (s.kind === 'human' ? s.name + (s.peer === n.id ? ' (you)' : '') : s.kind === 'ai' ? `${AI_NAMES[i]} (${Data.AI_LEVELS[s.level]})` : s.kind === 'open' ? 'Open' : 'Closed'))}
      <p class="${ok ? '' : 'warn'}">${!ok ? 'Put at least two players on different teams.' : n.isHost ? 'Start when everyone is in. Open seats stay empty.' : 'The host picks the map and starts the match.'}</p>
      <div class="foot"><button data-do="leave">Leave</button>${n.isHost ? `<button class="go" data-do="startnet" ${ok ? '' : 'disabled'}>Start the war</button>` : ''}</div></div>`;
  }

  help() { return `<div class="panel sheet"><h2>How to play</h2><dl>${HELP.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><div class="foot"><button data-do="go" data-v="main">Back</button></div></div>`; }

  codex() {
    const t = this.tab, face = (r, k) => { const p = portrait(r, k, CODEX[r]); return `<span class="por">${p ? `<img src="${p}" alt="">` : ''}</span>`; }, stat = { hp: 'life', atk: 'attack', arm: 'armour', parm: 'pierce armour', speed: 'speed', heal: 'healing', range: 'range', splash: 'splash', cd: 's between hits' };
    let body;
    if (t === 'races') {
      body = `<div class="races">${Data.RACE_ORDER.map((r) => { const d = Data.RACES[r]; return `<section style="--c:${CODEX[r]}"><h3>${d.name}</h3><em>${d.motto}</em><p>${d.blurb}</p><p><b>Bonus.</b> ${d.bonus_text}</p><p><b>${techName(r, 'unique')}.</b> ${d.unique_text}</p><p><b>Lacks.</b> ${d.missing.map((k) => Data.UNITS[k]?.role || Data.TECH_TEMPLATE[k]).join(', ')}.</p><p><b>Ages.</b> ${d.ages.join(', ')}.</p><div class="faces">${Data.UNIT_ORDER.filter((k) => hasUnit(r, k)).map((k) => `<span title="${esc(unitName(r, k))}">${face(r, k)}</span>`).join('')}</div></section>`; }).join('')}</div>`;
    } else {
      const [order, has, name, from] = { units: [Data.UNIT_ORDER, hasUnit, unitName, Data.UNITS], buildings: [Data.BUILD_ORDER, hasBuilding, buildingName, Data.BUILDINGS], techs: [Data.TECH_ORDER, hasTech, techName, Data.TECHS] }[t];
      const facts = (d) => [costText(d.cost || {}), d.hp ? `${d.hp} life` : '', d.atk ? `${d.atk} attack` : '', d.range > 1 ? `${d.range} range` : '', d.time ? `${d.time} s` : ''].filter((x) => x && x !== 'free').join(' &middot; ').replace(/&middot;/g, '/');
      const mods = (r, k) => Object.entries(Data.RACES[r].mods[k] || {}).map(([m, v]) => `${v > 0 ? '+' : ''}${v} ${stat[m] || m}`).join(', ');
      body = `<table class="tpl"><thead><tr><th></th>${Data.RACE_ORDER.map((r) => `<th style="--c:${CODEX[r]}">${Data.RACES[r].name}</th>`).join('')}</tr></thead><tbody>${order.map((k) => `<tr><th><b>${t === 'techs' ? Data.TECH_TEMPLATE[k] : from[k].role}</b><small>${from[k].desc}</small><small class="facts">${facts(from[k])}</small></th>${Data.RACE_ORDER.map((r) => (has(r, k) ? `<td><div>${t === 'techs' ? '' : face(r, k)}<span>${name(r, k)}${t === 'techs' ? (k === 'unique' ? `<small>${Data.RACES[r].unique_text}</small>` : '') : `<small>${mods(r, k)}</small>`}</span></div></td>` : '<td class="none">Not available</td>')).join('')}</tr>`).join('')}</tbody></table>`;
    }
    return `<div class="panel sheet wide"><div class="head"><h2>Codex</h2><div class="opts">${TABS.map(([k, n]) => `<button data-do="codex" data-v="${k}" class="${k === t ? 'on' : ''}">${n}</button>`).join('')}</div><button data-do="go" data-v="main">Back</button></div><div class="scroll" tabindex="0">${body}</div></div>`;
  }

  // --- what the buttons do ---

  act(what, v) {
    const { app } = this, { net, set } = app;
    switch (what) {
      case 'go': if (v === 'main') net.status = ''; this.go(v); break;
      case 'codex': this.tab = v; this.go('codex'); this.el.querySelector('.scroll').scrollTop = 0; this.faces(); break;
      case 'quality': app.setQuality((set.quality + 2) % 3, true); this.draw(); break;
      case 'toggle': app.toggle(v); this.draw(); break;
      case 'map': if (net.role) net.setMap(+v); else { set.skirmish.map = +v; app.save(); this.draw(); } break;
      case 'start': app.skirmish(); break;
      case 'host': net.host(set.name); break;
      case 'join': this.code = this.el.querySelector('#code').value; net.join(this.code, set.name); break;
      case 'copy': net.copyCode(); break;
      case 'leave': net.leave(); this.go('multi'); break;
      case 'startnet': net.startMatch(); break;
    }
  }

  seat(i, k, v) {
    const { net, set } = this.app, s = (net.role ? net.seats : set.skirmish.seats)[i];
    if (k === 'kind') { const ai = /^\d$/.test(v), kind = ai ? 'ai' : v, level = ai ? +v : s.level; if (net.role) net.setSeat(i, kind, level); else Object.assign(s, { kind, level }); } else {
      const race = k === 'race' ? v : s.race, team = k === 'team' ? +v : s.team;
      if (net.role) net.pick(i, race, team); else Object.assign(s, { race, team });
    }
    if (!net.role) { this.app.save(); this.draw(); }
  }

  /** The codex's pictures, race by race; the first time their models have to load. */
  async faces() {
    if (this.posing) return;
    this.posing = true;
    for (const r of Data.RACE_ORDER) { if (this.name !== 'codex' || !this.shown) break; const env = this.app.match.view.scene.environment; if (await shoot(this.app.renderer, r, CODEX[r], env, () => !this.app.busy)) { this.app.draw(0); if (this.name === 'codex' && this.shown) this.draw(); } }
    this.posing = false;
  }
}
