// Online matches with friends. One player hosts a room and runs the whole match (the Sim and the
// computer players); the others join with its code, see the match through snapshots ten times a
// second and send the host their commands. Browsers talk peer to peer over WebRTC, everyone to the
// host. To find each other they swap a few messages through a channel named after the room: the
// shop page's window.AetherSignal, or a BroadcastChannel between tabs of one browser.
import { Data } from './data.js';
import { pack, squeeze, unsqueeze } from './snapshot.js';

const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', PREFIX = 'pw3-';      // apart from the Godot game's rooms
const FORWARD = ['notice', 'alert', 'trained', 'built', 'delivered', 'researched', 'defeated', 'over'];
export const AI_NAMES = ['Karsa', 'Vexil', 'Orden', 'Mirel'];

function outer() { try { if (window.parent !== window && window.parent.location.href) return window.parent; } catch { /* another site's frame */ } return null; }
function param(name, own) {
  for (const w of own ? [window] : [window, outer()]) { try { const v = w && new URLSearchParams(w.location.search).get(name); if (v) return v; } catch { /* not ours */ } }
  return '';
}
/** ?pwnet=host=CODE,start=2,bot and ?pwnet=join=CODE,bot play an online match by themselves (tools/nettest.mjs). */
export const testArgs = Object.fromEntries(param('pwnet', true).split(',').filter(Boolean).map((a) => a.split('=')).map(([k, v]) => [k, v ?? '1']));
const clean = (c) => c.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
export const inviteCode = () => clean(param('room'));

/** Turns seats (people, computer players, closed) into the players of a match, in shuffled corners. */
export function players(seats) {
  const mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, starts = mix([0, 1, 2, 3]);
  return seats.map((s, i) => ({ s, i })).filter(({ s }) => s.kind === 'human' || s.kind === 'ai').map(({ s, i }, k) => ({
    name: s.kind === 'human' ? s.name || 'You' : `${AI_NAMES[i]} (${Data.AI_LEVELS[s.level]})`, race: s.race === 'random' ? Data.RACE_ORDER[Math.floor(Math.random() * 4)] : s.race,
    team: s.team, color: i, ai: s.kind === 'human' ? -1 : s.level, start: starts[k], peer: s.peer || 0 }));
}
/** A match needs at least two sides. */
export const canStart = (seats) => new Set(seats.filter((s) => s.kind === 'human' || s.kind === 'ai').map((s) => s.team)).size > 1;

/** The channel two browsers use to find each other; outgoing messages leave in batches five times a second. */
class Signal {
  constructor(room, heard) {
    const deliver = (m) => { try { for (const one of JSON.parse(m)) heard(JSON.parse(one)); } catch { /* not a message of ours */ } }, shop = outer()?.AetherSignal;
    if (shop && (!Object.keys(testArgs).length || testArgs.sig)) this.ch = shop.open(PREFIX + room, deliver);
    else { const bc = new BroadcastChannel('planar-room:' + PREFIX + room); bc.onmessage = (e) => deliver(e.data); this.ch = { send: (m) => bc.postMessage(m), close: () => bc.close(), ready: () => true }; }
    this.out = [];
    this.timer = setInterval(() => { if (this.out.length && this.ch.ready()) { this.ch.send(JSON.stringify(this.out)); this.out = []; } }, 200);
  }
  get ready() { return this.ch.ready(); }
  send(m) { this.out.push(JSON.stringify(m)); }
  close() { clearInterval(this.timer); this.ch.close(); }
}

export class Net {
  /** `on` hears: lobby, status, start(cfg), go, left(reason). */
  constructor(on) { this.on = on; this.role = ''; this.status = ''; this.map = 0; this.reset(); }

  reset() { this.seats = []; this.conns = new Map(); this.inMatch = false; this.match = null; this.loaded = new Set(); this.goWait = -1; this.joinWait = 0; this.code = ''; }
  get isHost() { return this.role === 'host'; }
  say(s) { this.status = s; this.on.status(s); }

  // --- rooms ---

  host(name) {
    this.leave();
    this.role = 'host'; this.id = 1; this.name = name;
    this.code = testArgs.host && testArgs.host !== '1' ? testArgs.host : Array.from({ length: 5 }, () => CODE[Math.floor(Math.random() * CODE.length)]).join('');
    this.seats = [['human', 1], ['open', 0], ['ai', 0], ['closed', 0]].map(([kind, peer], i) => ({ kind, peer, name: peer ? name : '', race: 'random', team: i, level: 1 }));
    this.sig = new Signal(this.code, (m) => this.signal(m));
    this.beat(); this.say('Room open. Share the code with your friends.'); this.on.lobby();
  }

  join(code, name) {
    this.leave();
    code = clean(code);
    if (!code) { this.say('Type the room code first.'); return; }
    this.role = 'guest'; this.id = 2 + Math.floor(Math.random() * 2147483000); this.code = code; this.name = name;
    this.sig = new Signal(code, (m) => this.signal(m));
    this.joinWait = 20; this.helloT = 0;
    this.beat(); this.say(`Looking for room ${code}...`); this.on.lobby();
  }

  leave() {
    this.sig?.close(); this.sig = null; clearInterval(this.timer);
    for (const c of this.conns.values()) { c.gone = true; c.pc.close(); }
    this.reset(); this.role = ''; this.status = '';
  }

  fail(reason) { if (!this.role) return; this.leave(); this.status = reason; this.on.left(reason); }

  beat() {                                       // waits that run whatever the page is showing
    this.timer = setInterval(() => {
      if (this.role === 'guest' && this.joinWait > 0) {
        this.joinWait -= .25; this.helloT -= .25;
        if (this.helloT <= 0 && this.sig.ready && !this.conns.has(1)) { this.helloT = 1; this.sig.send({ t: 'hello', f: this.id, o: 1 }); }
        if (this.joinWait <= 0) { this.fail(this.conns.has(1) ? 'Found the room, but could not connect to the host. One of your networks blocks direct connections.' : `No room ${this.code} found. Check the code, and that the host is still in the room.`); return; }
      }
      if (this.goWait > 0 && (this.goWait -= .25) <= 0) this.go();
      // a browser that vanished without a word closes its channels only after a long while
      for (const [id, c] of [...this.conns]) if (c.open && performance.now() - c.heard > 30000) this.lost(id, c); else if (c.open) this.to(id, { t: 'ping' });
    }, 250);
  }

  // --- finding each other ---

  async signal(m) {
    if (!this.role || m.f === this.id || m.o !== this.id) return;
    try {
      if (m.t === 'hello' && this.isHost) {
        const full = !this.seats.some((s) => s.kind === 'open');
        if (this.conns.has(m.f) && this.conns.get(m.f).pc.connectionState !== 'failed') return;
        if (this.inMatch || full) { this.sig.send({ t: 'busy', f: 1, o: m.f, full: !this.inMatch }); return; }
        const c = this.connect(m.f);
        c.rel = c.pc.createDataChannel('r'); c.fast = c.pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 });
        this.wire(m.f, c, c.rel); this.wire(m.f, c, c.fast);
        await c.pc.setLocalDescription(await c.pc.createOffer());
        this.sig?.send({ t: 'sdp', f: 1, o: m.f, d: c.pc.localDescription });
      } else if (m.t === 'sdp') {
        let c = this.conns.get(m.f);
        if (!c) {
          if (this.isHost || m.f !== 1) return;
          c = this.connect(1);
          c.pc.ondatachannel = (e) => { c[e.channel.label === 'r' ? 'rel' : 'fast'] = e.channel; this.wire(1, c, e.channel); };
        }
        await c.pc.setRemoteDescription(m.d);
        for (const i of c.ice.splice(0)) await c.pc.addIceCandidate(i);
        if (m.d.type === 'offer') { await c.pc.setLocalDescription(await c.pc.createAnswer()); this.sig?.send({ t: 'sdp', f: this.id, o: m.f, d: c.pc.localDescription }); }
      } else if (m.t === 'ice') {
        // a candidate can overtake the offer it belongs to
        const c = this.conns.get(m.f);
        if (!c) { if (!this.isHost && m.f === 1) (this.early ||= []).push(m.c); return; }
        if (c.pc.remoteDescription) await c.pc.addIceCandidate(m.c); else c.ice.push(m.c);
      } else if (m.t === 'busy' && !this.isHost) this.fail(m.full ? 'That room is full.' : 'A match is already running in that room. Try again after it.');
    } catch (e) { console.warn('signalling', e.message); }
  }

  connect(id) {
    const c = { pc: new RTCPeerConnection(ICE), ice: this.early || [], open: false, heard: performance.now(), seq: 0 };
    this.early = null;
    c.pc.onicecandidate = (e) => { if (e.candidate && this.sig) this.sig.send({ t: 'ice', f: this.id, o: id, c: e.candidate }); };
    c.pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(c.pc.connectionState)) this.lost(id, c); };
    this.conns.set(id, c);
    return c;
  }

  wire(id, c, ch) {
    ch.binaryType = 'arraybuffer';
    const opened = () => {
      if (ch.label !== 'r' || c.open) return;
      c.open = true; c.heard = performance.now();
      if (!this.isHost) { this.joinWait = 8; this.say('Connected, joining the room...'); this.to(1, { t: 'join', name: this.name }); }
    };
    ch.onopen = opened; if (ch.readyState === 'open') opened();
    ch.onclose = () => this.lost(id, c);
    ch.onmessage = (e) => { c.heard = performance.now(); if (typeof e.data !== 'string') { if (!this.isHost) this.snapshot(c, new Uint8Array(e.data)); return; } let m; try { m = JSON.parse(e.data); } catch { return; } this.message(id, m); };
  }

  lost(id, c) {
    if (c.gone || this.conns.get(id) !== c) return;
    c.gone = true; c.pc.close(); this.conns.delete(id);
    if (!this.isHost) { this.fail('The host left the room.'); return; }
    const s = this.seats.find((x) => x.kind === 'human' && x.peer === id);
    if (!s) return;
    Object.assign(s, { kind: 'open', peer: 0, name: '' });
    this.gone = [...(this.gone || []), id];
    this.match?.peerLeft(id); this.loaded.delete(id); if (this.goWait > 0) this.mark(1);
    this.push();
  }

  to(id, m) { const c = this.conns.get(id); if (c?.rel?.readyState === 'open') c.rel.send(JSON.stringify(m)); }
  get guests() { return this.seats.filter((s) => s.kind === 'human' && s.peer > 1).map((s) => s.peer); }
  all(m) { for (const id of this.guests) this.to(id, m); }

  // --- the room ---

  push() { if (this.isHost) { this.all({ t: 'lobby', seats: this.seats, map: this.map }); this.on.lobby(); } }
  setMap(m) { if (this.isHost) { this.map = m; this.push(); } }
  /** Host: what a seat holds ('open', 'ai' with a level, 'closed'); a person's seat stays theirs. */
  setSeat(i, kind, level = 1) { const s = this.seats[i]; if (this.isHost && i > 0 && s.kind !== 'human') { Object.assign(s, { kind, level }); this.push(); } }
  pick(i, race, team) { if (this.isHost) this.give(1, i, race, team); else this.to(1, { t: 'pick', i, race, team }); }
  give(id, i, race, team) {
    const s = this.seats[i];
    if (!s || !((s.kind === 'human' && s.peer === id) || (id === 1 && s.kind === 'ai'))) return;
    if (race === 'random' || Data.RACE_ORDER.includes(race)) s.race = race;
    if ([0, 1, 2, 3].includes(team)) s.team = team;
    this.push();
  }

  message(id, m) {
    if (this.isHost) {
      if (m.t === 'join') {
        if (this.inMatch) { this.to(id, { t: 'kick', why: 'A match is already running in that room. Try again after it.' }); return; }
        const s = this.seats.find((x) => x.kind === 'human' && x.peer === id) || this.seats.find((x) => x.kind === 'open');
        if (!s) { this.to(id, { t: 'kick', why: 'That room is full.' }); return; }
        Object.assign(s, { kind: 'human', peer: id, name: String(m.name || 'Commander').slice(0, 16) }); this.push();
      } else if (m.t === 'pick') this.give(id, m.i, m.race, m.team);
      else if (m.t === 'loaded') this.mark(id);
      else if (m.t === 'cmd') this.match?.guestCommand(id, m.c);
      return;
    }
    if (m.t === 'lobby') { this.joinWait = 0; this.seats = m.seats; this.map = m.map; this.status = `In room ${this.code}.`; this.on.lobby(); } else if (m.t === 'kick') this.fail(m.why);
    else if (m.t === 'start') { this.inMatch = true; this.queue = []; this.on.start(this.mine(m.cfg)); } else if (m.t === 'go') this.on.go();
    else if (m.t === 'event') this.match?.event(m.e);
  }

  // --- a match ---

  mine(cfg) { return { ...cfg, online: true, guest: !this.isHost, me: cfg.players.findIndex((p) => p.peer === this.id) }; }

  startMatch() {
    if (!this.isHost || this.inMatch || !canStart(this.seats)) return;
    const cfg = { map: this.map, seed: 1 + Math.floor(Math.random() * 99999), players: players(this.seats) };
    this.inMatch = true; this.loaded = new Set(); this.gone = []; this.goWait = 60;
    this.all({ t: 'start', cfg }); this.on.start(this.mine(cfg));
  }

  /** This computer has built the match; it begins when everyone has. */
  ready(match) { this.match = match; for (const id of this.gone || []) match.peerLeft(id); if (this.isHost) this.mark(1); else this.to(1, { t: 'loaded' }); }
  mark(id) { this.loaded.add(id); if (this.goWait > 0 && this.loaded.has(1) && this.guests.every((p) => this.loaded.has(p))) this.go(); }
  go() { this.goWait = -1; if (!this.match) { this.goWait = 1; return; } this.all({ t: 'go' }); this.on.go(); }
  command(c) { this.to(1, { t: 'cmd', c }); }

  /** Host: what the Sim reports goes on to the guest it concerns, or to all. */
  forward(sim, e) {
    if (!FORWARD.includes(e.t)) return;
    const p = sim.players[e.p];
    if (p && e.t !== 'defeated') { if (p.peer > 1 && p.ai < 0) this.to(p.peer, { t: 'event', e }); } else this.all({ t: 'event', e });
  }

  /** Host, after every step: the match goes to everyone. A guest whose line is full misses one. */
  async send(sim) {
    const to = this.guests.map((id) => this.conns.get(id)).filter((c) => c?.fast?.readyState === 'open' && c.fast.bufferedAmount < 120000);
    if (!to.length) return;
    const n = this.seq = (this.seq || 0) + 1, raw = pack(sim), body = await squeeze(raw), out = new Uint8Array(4 + body.length);
    new DataView(out.buffer).setUint32(0, n); out.set(body, 4); this.bytes = out.length;
    for (const c of to) if (c.fast.readyState === 'open') try { c.fast.send(out); } catch { /* closing */ }
  }

  async snapshot(c, a) {
    const n = new DataView(a.buffer).getUint32(0);
    let raw;
    try { raw = await unsqueeze(a.subarray(4)); } catch { return; }
    if (n <= c.seq || !this.match) return;       // late, or for a match this player has left
    c.seq = n; this.match.snaps.push(raw);
  }

  /** The match is over, or this player has left it: back to the room. */
  backToRoom() { this.match = null; if (this.isHost) { this.inMatch = false; this.push(); } }

  copyCode() {
    const w = outer() || window, told = () => this.say(`Send your friends this code: ${this.code}`);
    if (w.navigator.clipboard) w.navigator.clipboard.writeText(this.code).then(() => this.say('Code copied. Send it to your friends.'), told); else told();
  }
}
