// Shadow Walk — the beat engine shared by the Beat Lab (beat.html) and the game (index.html).
// Every sound is synthesised here; patterns are 16 steps per bar, played inside the bass loop's real,
// hand-played bars (BAR_STARTS), so whatever is made in the Beat Lab is exactly what plays in the game.
import { LOOP, BAR_STARTS, FIRST_DOWNBEAT } from './groove.js?v=20261202f';
export { LOOP, BAR_STARTS, FIRST_DOWNBEAT };

export const TRACKS = [
  { id:'kick',  name:'KICK' },
  { id:'clap',  name:'CLAP' },
  { id:'snare', name:'SNARE' },
  { id:'rim',   name:'RIM' },
  { id:'hat',   name:'HAT' },
  { id:'open',  name:'OPEN HAT' },
  { id:'shak',  name:'SHAKER' },
  { id:'bell',  name:'COWBELL' },
  { id:'sub',   name:'808 SUB' },
  // hardtekk
  { id:'tkick', name:'TEKK KICK',  group:'HARDTEKK' },
  { id:'rumb',  name:'RUMBLE',     group:'HARDTEKK' },
  { id:'scrch', name:'SCREECH',    group:'HARDTEKK' },
  { id:'zap',   name:'ZAP',        group:'HARDTEKK' },
  // funk
  { id:'clav',  name:'CLAV',       group:'FUNK' },
  { id:'wah',   name:'WAH GTR',    group:'FUNK' },
  { id:'horn',  name:'HORNS',      group:'FUNK' },
  { id:'slap',  name:'SLAP POP',   group:'FUNK' },
];
TRACKS.forEach(t => t.group = t.group || 'DRUMS');
export const HYPER_IDS = ['hat', 'shak', 'rumb', 'zap', 'wah'];      // these double up when HYPER is on
// patterns: one string of 16 per track: '.' off, 'x' hit, 'X' accent
export const PRESETS = {
  'Locked to bass': {      // the kick plays WITH the bass's own notes (1, the 'a' of 1, the 'a' of 2, the 'e' of 4)
    kick:'X..x...x.....x..', clap:'....X.......X...', snare:'..........x....x', rim:'......x.........',
    hat:'x.x.x.x.x.x.x.xx', open:'..............x.', shak:'.x.x.x.x.x.x.x.x', bell:'X..x...x........', sub:'................' },
  'Phonk 4/4': {
    kick:'X...x...X...x...', clap:'....X.......X...', snare:'................', rim:'................',
    hat:'x.x.x.x.x.x.x.x.', open:'......x.......x.', shak:'................', bell:'X..x...x..x.x...', sub:'X..x...x........' },
  'Half-time': {
    kick:'X..x...x........', clap:'........X.......', snare:'.......x.......x', rim:'..x.......x.....',
    hat:'x...x...x...x...', open:'..............x.', shak:'x.x.x.x.x.x.x.x.', bell:'................', sub:'................' },
  'Sparse': {
    kick:'X......x........', clap:'....x.......x...', snare:'................', rim:'................',
    hat:'x...x...x...x...', open:'................', shak:'................', bell:'X...............', sub:'................' },
  'Hardtekk': { hyper:true,
    tkick:'X...x...X...x...', rumb:'..x...x...x...x.', clap:'....X.......X...', hat:'..x...x...x...x.', open:'..............x.',
    scrch:'X......x..x.....', zap:'...........x...x', sub:'' },
  'Hyper funk': { hyper:true,
    kick:'X..x...x.....x..', clap:'....X.......X...', rim:'......x...x.....', hat:'x.x.x.x.x.x.x.x.', shak:'.x.x.x.x.x.x.x.x',
    clav:'..x..x....x..x..', wah:'x.x.xxx.x.x.xxx.', horn:'..............X.', slap:'.......x.......x' },
  'Tekk × Funk': { hyper:false,
    tkick:'X...x...X...x...', rumb:'..x...x...x...x.', clap:'....X.......X...', hat:'x.x.x.x.x.x.x.x.', open:'......x.......x.',
    clav:'..x..x....x..x..', horn:'..............X.', scrch:'X...............', zap:'...............x', slap:'...x.......x....' },
  'Empty': Object.fromEntries(TRACKS.map(t => [t.id, '................'])),
};
export const DEFAULT = 'Locked to bass';

// ---------------- state (kept in the link) ----------------
export const S = { pat:{}, vol:{}, swing:12, nudge:0, fill:true, bass:true, master:80, hyper:false };
export function loadPreset(name){
  const P = PRESETS[name];
  for (const t of TRACKS) S.pat[t.id] = ((P[t.id] || '') + '................').slice(0, 16).split('');
  if ('hyper' in P) S.hyper = P.hyper;
}
TRACKS.forEach(t => S.vol[t.id] = 80);
S.vol.shak = 55; S.vol.sub = 70; S.vol.rim = 65; S.vol.rumb = 70; S.vol.scrch = 60; S.vol.zap = 55; S.vol.wah = 70; S.vol.slap = 65;
loadPreset(DEFAULT);
const enc = c => c === 'X' ? 2 : c === 'x' ? 1 : 0;
export function toHash(){
  const p = TRACKS.map(t => S.pat[t.id].map(enc).join('')).join('-');
  const v = TRACKS.map(t => S.vol[t.id]).join('.');
  return `#p=${p}&v=${v}&s=${S.swing}&n=${S.nudge}&f=${S.fill?1:0}&b=${S.bass?1:0}&m=${S.master}&h=${S.hyper?1:0}`;
}
export function applyHash(str){
  const q = new URLSearchParams(String(str || '').replace(/^#/, '')); if (!q.get('p')) return false;
  try {
    q.get('p').split('-').forEach((row, i) => { if (TRACKS[i]) S.pat[TRACKS[i].id] = row.split('').slice(0,16).map(d => d === '2' ? 'X' : d === '1' ? 'x' : '.'); });
    (q.get('v')||'').split('.').forEach((v, i) => { if (TRACKS[i] && v !== '') S.vol[TRACKS[i].id] = Math.max(0, Math.min(100, +v)); });
    if (q.has('s')) S.swing = +q.get('s'); if (q.has('n')) S.nudge = +q.get('n');
    if (q.has('f')) S.fill = q.get('f') === '1'; if (q.has('b')) S.bass = q.get('b') === '1'; if (q.has('m')) S.master = +q.get('m'); if (q.has('h')) S.hyper = q.get('h') === '1';
  } catch { return false; }
  return true;
}

// the game plays this one when no beat has been saved from the Beat Lab yet
export const GAME_DEFAULT = 'Tekk × Funk';
export const STORE_KEY = 'shadowwalk.beat.v1';

// ---------------- audio ----------------
let ac = null, out = null, drums = null, bassG = null, verbIn = null, NOISE = null, bassBuf = null, downOff = 0;
let playing = false, timer = null, passStart = 0, kickLog = null;
const queue = [];       // [time, bar, step] for the playhead

function shaper(amt){ const ws = ac.createWaveShaper(), c = new Float32Array(2048);
  for (let i = 0; i < 2048; i++){ const x = i/1024 - 1; c[i] = Math.tanh(x*amt)/Math.tanh(amt); } ws.curve = c; ws.oversample = '2x'; return ws; }
function setupAudio(ctx){
  ac = ctx;
  const lim = ac.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 14; lim.attack.value = 0.001; lim.release.value = 0.15;
  // final stage: limiter, then a soft clipper so the sharpest hits can never crackle
  const clip = ac.createWaveShaper(), cc = new Float32Array(4096);
  for (let i = 0; i < 4096; i++){ const x = (i/2048 - 1)*1.5; cc[i] = Math.tanh(x)*0.95; }
  clip.curve = cc; clip.oversample = '4x';
  const trim = ac.createGain(); trim.gain.value = 0.75;
  out = ac.createGain(); out.gain.value = S.master/100; out.connect(trim).connect(lim).connect(clip).connect(ac.destination);
  // drum bus: a little grit, then glue
  drums = ac.createGain(); drums.gain.value = 0.75;
  const grit = shaper(1.6), glue = ac.createDynamicsCompressor();
  glue.threshold.value = -14; glue.ratio.value = 3.5; glue.attack.value = 0.003; glue.release.value = 0.1;
  drums.connect(grit).connect(glue).connect(out);
  bassG = ac.createGain(); bassG.gain.value = S.bass ? 0.85 : 0; bassG.connect(out);
  // short room
  const n = Math.ceil(ac.sampleRate*1.1), ir = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++){ const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++){ lp += ((Math.random()*2-1) - lp)*0.3; d[i] = lp*Math.pow(1-i/n, 3.2); } }
  const verb = ac.createConvolver(); verb.buffer = ir; verbIn = ac.createBiquadFilter(); verbIn.type = 'highpass'; verbIn.frequency.value = 400;
  const vo = ac.createGain(); vo.gain.value = 0.4; verbIn.connect(verb).connect(vo).connect(out);
  NOISE = ac.createBuffer(1, ac.sampleRate*1.5, ac.sampleRate); const nd = NOISE.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random()*2-1;
}
const tv = id => S.vol[id]/100;
// chords for the funk parts, one per bar — every bass note sits inside them
const CHORD = [[57,60,64,67], [57,60,64,67], [53,57,60,64], [57,62,64,67], [57,60,64,67], [53,57,60,64]];
let PULSE = null;
const pulseWave = () => PULSE || (PULSE = (() => { const n = 64, re = new Float32Array(n), im = new Float32Array(n);
  for (let k = 1; k < n; k++) im[k] = (2/(k*Math.PI))*Math.sin(k*Math.PI*0.28); return ac.createPeriodicWave(re, im); })());
const pan = (p, dest) => { const s = ac.createStereoPanner(); s.pan.value = p; s.connect(dest); return s; };
const send = (node, a) => { const g = ac.createGain(); g.gain.value = a; node.connect(g).connect(verbIn); };
const noise = (t, d) => { const s = ac.createBufferSource(); s.buffer = NOISE; s.loop = true; s.start(t, Math.random()*1.2); s.stop(t + d + 0.05); return s; };
const env = (g, t, a, pk, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(pk, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };

const INST = {
  kick(t, v){         // round, punchy kick tuned to F, short enough to leave the bass room
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.04); o.frequency.exponentialRampToValueAtTime(43.65, t + 0.2);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.0*v, t + 0.003); g.gain.setTargetAtTime(0.0001, t + 0.04, 0.07);
    o.connect(shaper(2.4)).connect(g).connect(drums); o.start(t); o.stop(t + 0.5);
    const c = noise(t, 0.01), hp = ac.createBiquadFilter(), cg = ac.createGain(); hp.type = 'highpass'; hp.frequency.value = 3000;
    env(cg, t, 0.0007, 0.35*v, 0.009); c.connect(hp).connect(cg).connect(drums);
    duck(t, v);
  },
  clap(t, v){
    for (const [side, fc, dt] of [[-0.5, 1450, 0], [0.5, 1650, 0.011]]){
      const tt = t + dt, p = pan(side, drums), n = noise(tt, 0.35), bp = ac.createBiquadFilter(), g = ac.createGain();
      bp.type = 'bandpass'; bp.frequency.value = fc; bp.Q.value = 0.9;
      g.gain.setValueAtTime(0.0001, tt);
      for (const k of [0, 0.009, 0.018]){ g.gain.setValueAtTime(0.8*v, tt + k); g.gain.exponentialRampToValueAtTime(0.13*v, tt + k + 0.008); }
      g.gain.setValueAtTime(0.65*v, tt + 0.026); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.2);
      n.connect(bp).connect(g).connect(p); send(g, 0.35);
    }
  },
  snare(t, v){
    const o = ac.createOscillator(), og = ac.createGain(); o.type = 'triangle';
    o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(175, t + 0.05);
    env(og, t, 0.001, 0.45*v, 0.08); o.connect(og).connect(drums); o.start(t); o.stop(t + 0.14);
    const n = noise(t, 0.25), hp = ac.createBiquadFilter(), g = ac.createGain(); hp.type = 'highpass'; hp.frequency.value = 1500;
    env(g, t, 0.001, 0.45*v, 0.11); n.connect(hp).connect(g).connect(pan(0.1, drums)); send(g, 0.2);
  },
  rim(t, v){
    const o = ac.createOscillator(), g = ac.createGain(), bp = ac.createBiquadFilter(); o.type = 'square'; o.frequency.value = 1700;
    bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 4;
    env(g, t, 0.0005, 0.35*v, 0.025); o.connect(bp).connect(g).connect(pan(-0.3, drums)); o.start(t); o.stop(t + 0.06); send(g, 0.25);
  },
  hat(t, v, step){
    const side = step % 2 ? 0.55 : -0.35;
    const n = noise(t, 0.06), hp = ac.createBiquadFilter(), pk = ac.createBiquadFilter(), g = ac.createGain();
    hp.type = 'highpass'; hp.frequency.value = 8000; pk.type = 'peaking'; pk.frequency.value = 11000; pk.gain.value = 5;
    env(g, t, 0.0006, 0.2*v, 0.028); n.connect(hp).connect(pk).connect(g).connect(pan(side, drums));
  },
  open(t, v){
    const n = noise(t, 0.45), hp = ac.createBiquadFilter(), g = ac.createGain(); hp.type = 'highpass'; hp.frequency.value = 7500;
    env(g, t, 0.0008, 0.18*v, 0.3); n.connect(hp).connect(g).connect(pan(0.2, drums)); send(g, 0.15);
  },
  shak(t, v, step){
    const n = noise(t, 0.08), hp = ac.createBiquadFilter(), g = ac.createGain(); hp.type = 'highpass'; hp.frequency.value = 6000;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06*v, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    n.connect(hp).connect(g).connect(pan(step % 2 ? -0.6 : -0.3, drums));
  },
  bell(t, v, step){    // pitched cowbell, notes from the bass's key (F)
    const notes = [77, 72, 69, 76], m = notes[Math.floor(step/4) % 4], f = 440*Math.pow(2, (m-69)/12);
    const bus = ac.createGain(); bus.gain.value = 0.15*v; bus.connect(pan(-0.15, out)); send(bus, 0.25);
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f*2.1; bp.Q.value = 1.4; bp.connect(bus);
    for (const [mul, a] of [[1, 0.6], [1.481, 0.45]]){
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = f*mul;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + 0.002); g.gain.exponentialRampToValueAtTime(a*0.35, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      o.connect(g).connect(bp); o.start(t); o.stop(t + 0.34);
    }
  },
  // ===== HARDTEKK =====
  tkick(t, v){        // hard, distorted tekk kick: fast pitch dive, square-ish body, a 'tok' on top
    const o = ac.createOscillator(), g = ac.createGain(), drive = shaper(9), lp = ac.createBiquadFilter();
    o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.03); o.frequency.exponentialRampToValueAtTime(48, t + 0.16);
    lp.type = 'lowpass'; lp.frequency.value = 2600;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.75*v, t + 0.002); g.gain.setValueAtTime(0.75*v, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(drive).connect(lp).connect(g).connect(out); o.start(t); o.stop(t + 0.3);
    const tk = ac.createOscillator(), tg = ac.createGain(), bp = ac.createBiquadFilter(); tk.type = 'square';
    tk.frequency.setValueAtTime(1300, t); tk.frequency.exponentialRampToValueAtTime(500, t + 0.02);
    bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 2;
    env(tg, t, 0.0005, 0.35*v, 0.025); tk.connect(bp).connect(tg).connect(out); tk.start(t); tk.stop(t + 0.05);
    duck(t, v);
  },
  rumb(t, v){         // off-beat rumble: a dirty low thump smeared through a dark room
    const o = ac.createOscillator(), g = ac.createGain(), drive = shaper(5), lp = ac.createBiquadFilter();
    o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(43.65, t + 0.05);
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(700, t); lp.frequency.exponentialRampToValueAtTime(160, t + 0.12);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.45*v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    o.connect(drive).connect(lp).connect(g).connect(out); o.start(t); o.stop(t + 0.2);
  },
  scrch(t, v, step){  // hoover-style screech: detuned saws an octave apart, scooping up then dropping off
    const notes = [77, 77, 72, 76], m = notes[Math.floor(step/4) % 4], f = 440*Math.pow(2, (m-69)/12);
    const bus = ac.createGain(); bus.gain.value = 0.07*v; bus.connect(pan(0, out)); send(bus, 0.35);
    const hp = ac.createBiquadFilter(), bp = ac.createBiquadFilter(), drive = shaper(3);
    hp.type = 'highpass'; hp.frequency.value = 500; bp.type = 'peaking'; bp.frequency.value = 2400; bp.gain.value = 8; bp.Q.value = 1.2;
    hp.connect(bp).connect(drive).connect(bus);
    for (const [mul, det, sp] of [[1, -22, -0.5], [1, 21, 0.5], [0.5, 0, 0], [2, 9, 0.2]]){
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.detune.value = det;
      o.frequency.setValueAtTime(f*mul*0.5, t); o.frequency.exponentialRampToValueAtTime(f*mul, t + 0.035);
      o.frequency.setValueAtTime(f*mul, t + 0.2); o.frequency.exponentialRampToValueAtTime(f*mul*0.6, t + 0.38);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.01); g.gain.setValueAtTime(0.5, t + 0.22); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      o.connect(g).connect(hp); o.start(t); o.stop(t + 0.42);
    }
  },
  zap(t, v, step){    // laser zap
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square';
    o.frequency.setValueAtTime(3200, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.09);
    env(g, t, 0.001, 0.12*v, 0.09); o.connect(g).connect(pan(step % 2 ? 0.6 : -0.6, out)); o.start(t); o.stop(t + 0.12); send(g, 0.2);
  },
  // ===== FUNK =====
  clav(t, v, step, bar){   // clavinet stab: bright pulse waves through an envelope filter
    const notes = CHORD[bar || 0], bus = ac.createGain(); bus.gain.value = 0.2*v; bus.connect(pan(-0.35, out)); send(bus, 0.15);
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 7; f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(1000, t + 0.12); f.connect(bus);
    for (const m of notes) for (const det of [-6, 5]){
      const o = ac.createOscillator(), g = ac.createGain(); o.setPeriodicWave(pulseWave()); o.frequency.value = 440*Math.pow(2, (m-69)/12); o.detune.value = det;
      env(g, t, 0.002, 0.5, 0.17); o.connect(g).connect(f); o.start(t); o.stop(t + 0.3);
    }
  },
  wah(t, v, step, bar){    // wah guitar: off-beats are muted chicken-scratch, the rest are chord chops with the wah opening
    const bus = ac.createGain(); bus.connect(pan(0.45, out)); send(bus, 0.1);
    const w = ac.createBiquadFilter(); w.type = 'bandpass'; w.connect(bus);
    if (step % 2){
      bus.gain.value = 0.12*v; w.Q.value = 8; w.frequency.setValueAtTime(1600, t); w.frequency.exponentialRampToValueAtTime(2400, t + 0.04);
      const n = noise(t, 0.03), g = ac.createGain(); env(g, t, 0.001, 1, 0.02); n.connect(g).connect(w); return;
    }
    bus.gain.value = 0.17*v; w.Q.value = 5.5; w.frequency.setValueAtTime(600, t); w.frequency.exponentialRampToValueAtTime(2700, t + 0.08);
    CHORD[bar || 0].forEach((m, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), st = t + i*0.006; o.type = 'sawtooth'; o.frequency.value = 440*Math.pow(2, (m+12-69)/12);
      env(g, st, 0.002, 0.6, 0.09); o.connect(g).connect(w); o.start(st); o.stop(st + 0.15);
    });
  },
  horn(t, v, step, bar){   // brass hit with a fall-off
    const bus = ac.createGain(); bus.gain.value = 0.08*v; bus.connect(pan(0.05, out)); send(bus, 0.3);
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(4000, t + 0.04); f.frequency.exponentialRampToValueAtTime(1300, t + 0.22); f.connect(bus);
    for (const m of CHORD[bar || 0]) for (const det of [-9, 0, 8]){
      const o = ac.createOscillator(), g = ac.createGain(), fr = 440*Math.pow(2, (m+12-69)/12); o.type = 'sawtooth'; o.detune.value = det;
      o.frequency.setValueAtTime(fr, t); o.frequency.setValueAtTime(fr, t + 0.18); o.frequency.exponentialRampToValueAtTime(fr*0.93, t + 0.34);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.012); g.gain.setValueAtTime(0.5, t + 0.17); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      o.connect(g).connect(f); o.start(t); o.stop(t + 0.4);
    }
  },
  slap(t, v, step){        // slap-bass pop: a high octave F/C that snaps
    const m = step % 8 < 4 ? 53 : 60, fr = 440*Math.pow(2, (m-69)/12);
    const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = fr;
    lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(3500, t); lp.frequency.exponentialRampToValueAtTime(400, t + 0.15);
    env(g, t, 0.001, 0.3*v, 0.18); o.connect(lp).connect(g).connect(pan(-0.1, out)); o.start(t); o.stop(t + 0.25);
    const n = noise(t, 0.01), ng = ac.createGain(), hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500;
    env(ng, t, 0.0005, 0.25*v, 0.008); n.connect(hp).connect(ng).connect(out);
  },
  sub(t, v){          // 808 sub on F with a little glide
    const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180;
    o.frequency.setValueAtTime(58, t); o.frequency.exponentialRampToValueAtTime(43.65, t + 0.08);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7*v, t + 0.006); g.gain.setTargetAtTime(0.0001, t + 0.18, 0.12);
    o.connect(shaper(1.8)).connect(lp).connect(g).connect(out); o.start(t); o.stop(t + 0.9);
  },
};
// the bass ducks a little under each kick so the two pump together
let duckNode = null;
function duck(t, v){ if (kickLog) kickLog.push(t); if (!duckNode) return; duckNode.gain.setValueAtTime(1, t); duckNode.gain.linearRampToValueAtTime(1 - 0.28*v, t + 0.008); duckNode.gain.setTargetAtTime(1, t + 0.02, 0.06); }
export function preview(id, acc){ if (!ac) return; const t = ac.currentTime + 0.01; INST[id](t, (acc ? 1 : 0.75)*tv(id), 2, 0); }

// ---------------- bass loop ----------------
// ---------------- export: render one full loop (bass + beat) offline and save it ----------------
let rendering = false;
export async function renderLoop(){
  rendering = true;
  const live = { ac, out, drums, bassG, verbIn, NOISE, duckNode, playing };
  const sr = 48000;
  let bb = bassBuf, dOff = downOff;
  const off = new OfflineAudioContext(2, Math.ceil((LOOP + 1.4)*sr), sr);
  if (!bb){ ac = off; await loadBass(); bb = bassBuf; dOff = downOff; }
  try {
    setupAudio(off); bassBuf = bb; downOff = dOff;
    if (S.bass) playBassPass(0);
    for (let bar = 0; bar < 6; bar++) scheduleBar(dOff, bar);
    queue.length = 0;
    return await off.startRendering();
  } finally {
    ({ ac, out, drums, bassG, verbIn, NOISE, duckNode } = live);
    if (!live.ac) ac = null;
    rendering = false;
  }
}
export async function loadBass(){
  const buf = await ac.decodeAudioData(await (await fetch('sounds/bass-loop.m4a?v=20261202f')).arrayBuffer());
  const d = buf.getChannelData(0), sr = buf.sampleRate, win = Math.round(sr*0.02);
  const rms = i => { let t = 0; for (let k = i; k < i + win && k < d.length; k++) t += d[k]*d[k]; return Math.sqrt(t/win); };
  let onset = 0; while (onset < d.length*0.3 && rms(onset) < 0.08) onset += win/2;
  downOff = onset/sr + FIRST_DOWNBEAT;
  bassBuf = buf;
}
function playBassPass(at){
  const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = bassBuf;
  duckNode = ac.createGain();
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(1, at + 0.04);
  g.gain.setValueAtTime(1, at + bassBuf.duration - 0.04); g.gain.linearRampToValueAtTime(0.0001, at + bassBuf.duration);
  src.connect(g).connect(duckNode).connect(bassG); src.start(at); src.stop(at + bassBuf.duration + 0.05);
}

// ---------------- sequencer ----------------
// every step of a pass, inside the real (hand-played) bars; swing pushes the off-16ths late; nudge moves the whole beat
function stepTimes(down){
  const list = [], nudge = S.nudge/1000;
  for (let bar = 0; bar < 6; bar++){
    const b0 = BAR_STARTS[bar], b1 = bar < 5 ? BAR_STARTS[bar+1] : LOOP, six = (b1 - b0)/16;
    for (let s = 0; s < 16; s++) list.push([down + b0 + s*six + (s % 2 ? six*S.swing/100*0.6 : 0) + nudge, bar, s, six]);
  }
  return list;
}
// schedule one bar at a time, just ahead of the playhead, so pattern edits are heard almost at once
let barCursor = 0, passCursor = 0, bassCursor = 0;
function pump(){
  if (rendering) return;            // the live clock is borrowed while a WAV renders
  // the bass is started on its own, a little early, so it is never late
  while (nextPassTime(bassCursor) < ac.currentTime + 0.6){ if (S.bass) playBassPass(Math.max(nextPassTime(bassCursor), ac.currentTime)); bassCursor++; }
  while (true){
    const passAt = nextPassTime(passCursor), down = passAt + downOff;
    const barT = down + BAR_STARTS[barCursor];
    if (barT > ac.currentTime + 0.35) break;
    scheduleBar(down, barCursor);
    barCursor++; if (barCursor === 6){ barCursor = 0; passCursor++; }
  }
}
function nextPassTime(k){ return passStart + k*LOOP; }
function scheduleBar(down, bar){
  for (const [t, b, s, six] of stepTimes(down)){
    if (b !== bar) continue;
    queue.push([t, b, s]);
    if (S.fill && bar === 5 && s >= 8) continue;
    for (const tr of TRACKS){
      const c = S.pat[tr.id][s]; if (c === '.') continue;
      const v = (c === 'X' ? 1 : 0.72)*tv(tr.id)*(0.95 + Math.random()*0.1);
      INST[tr.id](Math.max(t, ac.currentTime), v, s, bar);
      if (S.hyper && HYPER_IDS.includes(tr.id)) INST[tr.id](Math.max(t, ac.currentTime) + six/2, v*0.7, s, bar);   // the in-between 32nd
    }
  }
  if (S.fill && bar === 5){
    const b0 = BAR_STARTS[5], six = (LOOP - b0)/16;
    [10, 12, 13, 14, 14.5, 15, 15.33, 15.67].forEach((st, i, a) => {
      const t = down + b0 + st*six + S.nudge/1000, v = 0.5 + 0.5*i/(a.length-1);
      INST.kick(t, v*0.85*tv('kick')); if (i >= 2) INST.clap(t + 0.002, v*0.7*tv('clap')); INST.hat(t, v*0.8*tv('hat'), i);
    });
    const t0 = down + b0 + 8*six, t1 = down + LOOP;
    for (const side of [-0.7, 0.7]){
      const n = noise(t0, t1 - t0), bp = ac.createBiquadFilter(), g = ac.createGain();
      bp.type = 'bandpass'; bp.Q.value = 2.2; bp.frequency.setValueAtTime(400, t0); bp.frequency.exponentialRampToValueAtTime(7000, t1);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.08, t1 - 0.02); g.gain.linearRampToValueAtTime(0.0001, t1);
      n.connect(bp).connect(g).connect(pan(side, out));
    }
  }
}

export function wavBlob(buf){
  const n = buf.length, ch = 2, data = new DataView(new ArrayBuffer(44 + n*ch*2));
  const w = (o, s) => { for (let i = 0; i < s.length; i++) data.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); data.setUint32(4, 36 + n*ch*2, true); w(8, 'WAVE'); w(12, 'fmt '); data.setUint32(16, 16, true); data.setUint16(20, 1, true);
  data.setUint16(22, ch, true); data.setUint32(24, buf.sampleRate, true); data.setUint32(28, buf.sampleRate*ch*2, true); data.setUint16(32, ch*2, true); data.setUint16(34, 16, true);
  w(36, 'data'); data.setUint32(40, n*ch*2, true);
  const L = buf.getChannelData(0), R = buf.getChannelData(1); let o = 44;
  for (let i = 0; i < n; i++){ for (const c of [L, R]){ data.setInt16(o, Math.max(-1, Math.min(1, c[i]))*32767, true); o += 2; } }
  return new Blob([data], { type: 'audio/wav' });
}

// ---------------- live playback (Beat Lab) ----------------
export async function startPlayback(){
  if (!ac || ac instanceof OfflineAudioContext){ setupAudio(new (window.AudioContext || window.webkitAudioContext)()); await loadBass(); }
  if (ac.state === 'suspended') await ac.resume();
  out.gain.cancelScheduledValues(ac.currentTime); out.gain.setValueAtTime(S.master/100, ac.currentTime);
  passStart = ac.currentTime + 0.12; barCursor = 0; passCursor = 0; bassCursor = 0; queue.length = 0;
  playing = true;
  pump(); timer = setInterval(pump, 40);
}
export function stopPlayback(){
  playing = false; clearInterval(timer);
  out.gain.setTargetAtTime(0, ac.currentTime, 0.03);
  setTimeout(() => { if (!playing) ac.suspend(); }, 200);
}
export function setMaster(v){ S.master = v; if (out) out.gain.setTargetAtTime(v/100, ac.currentTime, 0.03); }
export function setBass(on){ S.bass = on; if (bassG) bassG.gain.setTargetAtTime(on ? 0.85 : 0, ac.currentTime, 0.03); }
export { queue };
// read-only view of the live state for the page
export const E = { get ac(){ return ac; }, get bassBuf(){ return bassBuf; }, get downOff(){ return downOff; }, get passStart(){ return passStart; }, get playing(){ return playing; } };

// ---------------- the game: render the beat alone, exactly one loop, starting on bar 1's downbeat ----------------
// rendered twice through and the second pass kept, so reverb and tails from the end wrap round into the start
export async function renderBeat(){
  rendering = true;
  const live = { ac, out, drums, bassG, verbIn, NOISE, duckNode };
  const sr = 48000, off = new OfflineAudioContext(2, Math.ceil((LOOP*2 + 0.2)*sr), sr);
  const kicks = [];
  try {
    setupAudio(off); duckNode = null; kickLog = kicks;
    for (let pass = 0; pass < 2; pass++) for (let bar = 0; bar < 6; bar++) scheduleBar(pass*LOOP, bar);
    queue.length = 0;
    const r = await off.startRendering();
    const n = Math.round(LOOP*sr), buf = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: sr });
    for (let c = 0; c < 2; c++) buf.copyToChannel(r.getChannelData(c).subarray(n, 2*n), c);
    return { buffer: buf, kicks: kicks.filter(t => t >= LOOP && t < 2*LOOP).map(t => t - LOOP).sort((a, b) => a - b) };
  } finally {
    ({ ac, out, drums, bassG, verbIn, NOISE, duckNode } = live); kickLog = null; rendering = false;
  }
}
// what the game should play: the last beat saved from the Beat Lab, else the default
export function loadGameBeat(){
  let saved = null; try { saved = localStorage.getItem(STORE_KEY); } catch {}
  if (!(saved && applyHash(saved))){ loadPreset(GAME_DEFAULT); S.hyper = true; }
}
