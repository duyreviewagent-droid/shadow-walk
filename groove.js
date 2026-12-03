// Shadow Walk — an original funk groove written to sit on top of "Bass Loop".
// Everything here is synthesised (no samples): drums, clav stabs, a wah-guitar scratch and a horn hit.
// It is rendered once, offline, to exactly one loop length, so it can never drift from the bass.
//
// The bass loop is 16 beats (~83.5 BPM) centred on F, with E and A around it, so the harmony uses
// F major 9 (F A C E G) and D minor 9 (D F A C E) — every note of the bass line sits inside both.

const SR = 48000;
const midi = n => 440 * Math.pow(2, (n - 69) / 12);

// deterministic "random" so the groove is the same every time it renders
let seed = 1234567;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const hum = (amt) => (rnd() - 0.5) * 2 * amt;

// --- the pattern: 4 bars x 16 sixteenths. numbers are velocities (0..1) ---
const BARS = 4;
const P = {
  //            1 e & a 2 e & a 3 e & a 4 e & a
  kick: [
    '9.....7...8.....',
    '9..6......8...6.',
    '9.....7.5..8....',
    '9.....7...8..7..',
  ],
  snare: [   // backbeat on 2 and 4, ghost notes in between
    '....9..2.2..9...',
    '....9..2.2..9..3',
    '....9..2.2..9...',
    '....9..2.2..9.46',
  ],
  clap: [
    '................',
    '............7...',
    '................',
    '....6.......8...',
  ],
  hat: [     // 16ths, louder on the 8ths; 'o' = open hat
    '7373737373737o73',
    '737373737373737o',
    '7373737373737o73',
    '7373737373o373.3',
  ],
  shaker: [
    '3434343434343434',
    '3434343434343434',
    '3434343434343434',
    '3434343434343434',
  ],
  clav: [    // chord stabs: which bars use which chord below
    '..8..6....8..6..',
    '..8..6....8.6...',
    '..8..6....8..6..',
    '..8..6....86..7.',
  ],
  gtr: [     // wah scratch: 'x' = dead-note scratch, digits = chord chop
    'x.x6x.x.x.x6x.x.',
    'x.x6x.x.x.x6x.xx',
    'x.x6x.x.x.x6x.x.',
    'x.x6x.x.x.x6x...',
  ],
  horn: [
    '................',
    '................',
    '................',
    '..............9.',
  ],
};
const CHORDS = [   // one per bar
  [57, 60, 64, 67],          // Fmaj9 (no root): A C E G
  [57, 60, 64, 67],
  [53, 57, 60, 64],          // Dm9 (no root): F A C E
  [57, 62, 64, 67],          // F6/9 colour: A D E G
];
const vel = ch => ch === '.' ? 0 : ch === 'o' ? 0.8 : ch === 'x' ? 0.5 : (+ch) / 9;

function noiseBuf(ctx, secs){
  const b = ctx.createBuffer(1, Math.ceil(SR * secs), SR), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
  return b;
}
function impulse(ctx, secs, decay){
  const n = Math.ceil(SR * secs), b = ctx.createBuffer(2, n, SR);
  for (let c = 0; c < 2; c++){ const d = b.getChannelData(c); let lp = 0;
    for (let i = 0; i < n; i++){ lp += ((rnd()*2-1) - lp) * 0.35; d[i] = lp * Math.pow(1 - i/n, decay); } }
  return b;
}
function shaper(ctx, amt){
  const ws = ctx.createWaveShaper(), c = new Float32Array(1024);
  for (let i = 0; i < 1024; i++){ const x = i/512 - 1; c[i] = Math.tanh(x * amt) / Math.tanh(amt); }
  ws.curve = c; return ws;
}

// render one loop (length L seconds, beat = L/16) to an AudioBuffer; also returns the kick times
export async function renderGroove(L){
  seed = 1234567;
  const beat = L / 16, six = beat / 4, swing = six * 0.14;     // a little funk swing on the off-16ths
  const total = L * 2;                                         // render twice, keep the 2nd: tails wrap round
  const ctx = new OfflineAudioContext(2, Math.ceil(total * SR), SR);
  const NOISE = noiseBuf(ctx, 1.5);

  // mix busses
  const master = ctx.createDynamicsCompressor();
  Object.assign(master, {}); master.threshold.value = -10; master.ratio.value = 3; master.attack.value = 0.004; master.release.value = 0.15; master.knee.value = 8;
  const out = ctx.createGain(); out.gain.value = 0.9; master.connect(out).connect(ctx.destination);
  const drums = ctx.createDynamicsCompressor();
  drums.threshold.value = -16; drums.ratio.value = 4; drums.attack.value = 0.002; drums.release.value = 0.11; drums.knee.value = 6;
  const glue = shaper(ctx, 1.4); drums.connect(glue).connect(master);
  const verb = ctx.createConvolver(); verb.buffer = impulse(ctx, 1.6, 3.2);
  const verbIn = ctx.createBiquadFilter(); verbIn.type = 'highpass'; verbIn.frequency.value = 350;
  const verbOut = ctx.createGain(); verbOut.gain.value = 0.55;
  verbIn.connect(verb).connect(verbOut).connect(master);
  const send = (node, amt) => { const g = ctx.createGain(); g.gain.value = amt; node.connect(g).connect(verbIn); };
  const pan = (p, dest) => { const s = ctx.createStereoPanner(); s.pan.value = p; s.connect(dest); return s; };

  const noise = (t, dur) => { const s = ctx.createBufferSource(); s.buffer = NOISE; s.loopStart = 0; s.loop = true; s.start(t, rnd()*1.2); s.stop(t + dur + 0.05); return s; };
  const env = (g, t, a, peak, d, sustain = 0.0001) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(Math.max(sustain, 0.0001), t + a + d); };

  // ---- instruments ----
  const kickT = [];
  function kick(t, v){
    const o = ctx.createOscillator(), g = ctx.createGain(), sat = shaper(ctx, 2.2);
    o.frequency.setValueAtTime(155, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.075); o.frequency.exponentialRampToValueAtTime(44, t + 0.4);
    env(g, t, 0.002, 1.0 * v, 0.42);
    o.connect(sat).connect(g).connect(drums); o.start(t); o.stop(t + 0.5);
    const c = noise(t, 0.01), hp = ctx.createBiquadFilter(), cg = ctx.createGain();       // beater click
    hp.type = 'highpass'; hp.frequency.value = 2500; env(cg, t, 0.0008, 0.35 * v, 0.008);
    c.connect(hp).connect(cg).connect(drums);
  }
  function snare(t, v){
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'triangle';
    o.frequency.setValueAtTime(205, t); o.frequency.exponentialRampToValueAtTime(165, t + 0.06);
    env(og, t, 0.001, 0.55 * v, 0.09); o.connect(og).connect(drums); o.start(t); o.stop(t + 0.15);
    const n = noise(t, 0.3), hp = ctx.createBiquadFilter(), bp = ctx.createBiquadFilter(), ng = ctx.createGain();
    hp.type = 'highpass'; hp.frequency.value = 1100; bp.type = 'peaking'; bp.frequency.value = 4200; bp.gain.value = 5;
    env(ng, t, 0.001, 0.55 * v, 0.12 + v * 0.05);
    n.connect(hp).connect(bp).connect(ng).connect(drums);
    if (v > 0.5) send(ng, 0.35);
  }
  function clap(t, v){
    const p = pan(0.08, drums);
    const n = noise(t, 0.35), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 1350; bp.Q.value = 1.1;
    g.gain.setValueAtTime(0.0001, t);
    for (const k of [0, 0.011, 0.022]){ g.gain.setValueAtTime(0.75 * v, t + k); g.gain.exponentialRampToValueAtTime(0.12 * v, t + k + 0.009); }
    g.gain.setValueAtTime(0.5 * v, t + 0.031); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    n.connect(bp).connect(g).connect(p); send(g, 0.5);
  }
  function hat(t, v, open){
    const p = pan(0.32, drums);
    const n = noise(t, open ? 0.45 : 0.08), hp = ctx.createBiquadFilter(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    hp.type = 'highpass'; hp.frequency.value = 7200; bp.type = 'bandpass'; bp.frequency.value = 10500; bp.Q.value = 0.6;
    env(g, t, 0.0008, (open ? 0.2 : 0.17) * v, open ? 0.26 : 0.022 + v * 0.016);
    n.connect(hp).connect(bp).connect(g).connect(p);
    if (open) send(g, 0.15);
  }
  function shaker(t, v){
    const p = pan(-0.45, drums);
    const n = noise(t, 0.1), hp = ctx.createBiquadFilter(), g = ctx.createGain();
    hp.type = 'highpass'; hp.frequency.value = 6000;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.04 * v, t + 0.018); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    n.connect(hp).connect(g).connect(p);
  }
  // clav: bright pulse waves through an envelope filter — short, percussive, funky
  const pulse = (() => { const n = 64, re = new Float32Array(n), im = new Float32Array(n);
    for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * 0.28); return ctx.createPeriodicWave(re, im); })();
  function clav(t, v, notes){
    const p = pan(-0.3, master), bus = ctx.createGain(); bus.gain.value = 0.3 * v; bus.connect(p); send(bus, 0.18);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 7;
    f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(1100, t + 0.13);
    f.connect(bus);
    for (const m of notes){
      for (const det of [-6, 5]){
        const o = ctx.createOscillator(), g = ctx.createGain(); o.setPeriodicWave(pulse); o.frequency.value = midi(m); o.detune.value = det + hum(3);
        env(g, t + hum(0.003), 0.002, 0.5, 0.16 + v * 0.05); o.connect(g).connect(f); o.start(t); o.stop(t + 0.3);
      }
    }
  }
  // wah guitar: chord chops with the filter sweeping up, plus muted "chicken scratch" dead notes
  function gtr(t, v, notes, dead){
    const p = pan(0.42, master), bus = ctx.createGain(); bus.connect(p); send(bus, 0.1);
    const wah = ctx.createBiquadFilter(); wah.type = 'bandpass'; wah.Q.value = 5.5;
    wah.frequency.setValueAtTime(dead ? 1700 : 650, t); wah.frequency.exponentialRampToValueAtTime(dead ? 2300 : 2600, t + 0.07);
    wah.connect(bus);
    if (dead){
      bus.gain.value = 0.07 * v; wah.Q.value = 9;
      const n = noise(t, 0.03), g = ctx.createGain(); env(g, t, 0.001, 1, 0.018); n.connect(g).connect(wah);
      return;
    }
    bus.gain.value = 0.19 * v;
    notes.forEach((m, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = midi(m + 12); o.detune.value = hum(4);
      const st = t + i * 0.006;                                // a strum, low string first
      env(g, st, 0.002, 0.6, 0.085); o.connect(g).connect(wah); o.start(st); o.stop(st + 0.15);
    });
  }
  // horn hit: a stack of detuned saws, brassy filter swell, short fall
  function horn(t, v, notes){
    const p = pan(0, master), bus = ctx.createGain(); bus.gain.value = 0.085 * v; bus.connect(p); send(bus, 0.3);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.5;
    f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(3800, t + 0.04); f.frequency.exponentialRampToValueAtTime(1300, t + 0.22);
    f.connect(bus);
    for (const m of notes) for (const det of [-9, 0, 8]){
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = midi(m + 12); o.detune.value = det;
      o.frequency.setValueAtTime(midi(m + 12), t + 0.18); o.frequency.exponentialRampToValueAtTime(midi(m + 12) * 0.94, t + 0.34);  // the fall-off
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.012); g.gain.setValueAtTime(0.5, t + 0.17); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      o.connect(g).connect(f); o.start(t); o.stop(t + 0.4);
    }
  }

  // ---- play the pattern twice ----
  for (let rep = 0; rep < 2; rep++){
    for (let bar = 0; bar < BARS; bar++){
      for (let s = 0; s < 16; s++){
        const base = rep * L + (bar * 16 + s) * six + (s % 2 ? swing : 0);
        const at = (lane, amt = 0.004) => base + hum(amt);
        const vk = vel(P.kick[bar][s]); if (vk){ const t = Math.max(0, at('k', 0.002)); kick(t, vk * (0.92 + hum(0.06))); if (rep === 1) kickT.push(t - L); }
        const vs = vel(P.snare[bar][s]); if (vs) snare(Math.max(0, at('s')), vs * (0.9 + hum(0.08)));
        const vc = vel(P.clap[bar][s]); if (vc) clap(Math.max(0, at('c', 0.003) + 0.004), vc);
        const hc = P.hat[bar][s]; if (hc !== '.') hat(Math.max(0, at('h', 0.005)), vel(hc) * (0.85 + hum(0.12)), hc === 'o');
        const vsh = vel(P.shaker[bar][s]); if (vsh) shaker(Math.max(0, at('sh', 0.006)), vsh * (0.8 + hum(0.2)));
        const vcl = vel(P.clav[bar][s]); if (vcl) clav(Math.max(0, at('cl', 0.003)), vcl, CHORDS[bar]);
        const gc = P.gtr[bar][s]; if (gc !== '.') gtr(Math.max(0, at('g', 0.004)), gc === 'x' ? 0.6 + hum(0.15) : vel(gc), CHORDS[bar], gc === 'x');
        const vh = vel(P.horn[bar][s]); if (vh) horn(Math.max(0, at('hn', 0.002)), vh, CHORDS[0]);
      }
    }
  }

  const rendered = await ctx.startRendering();
  // keep the second pass (it already carries the reverb and ring-outs from the end of the first)
  const n = Math.round(L * SR), outBuf = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: SR });
  for (let c = 0; c < 2; c++) outBuf.copyToChannel(rendered.getChannelData(c).subarray(n, n * 2), c);
  return { buffer: outBuf, kicks: kickT.filter(t => t >= 0).sort((a, b) => a - b), beat };
}
