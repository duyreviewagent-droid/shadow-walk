// Shadow Walk — an original phonk beat written to sit on top of "Bass Loop".
// Everything is synthesised (no samples): distorted 808 kick on every beat, hard claps on 2 and 4,
// sharp hats with rolls, and a pitched 808-style cowbell riff in F.
//
// The bass loop is 6 bars of 4 (about 124.7 BPM), played by hand, so the bars aren't all the same length.
// BAR_STARTS are where each bar's first big bass note lands (seconds after bar 1's), measured from the
// recording; every hit here is placed inside those real bars, so the kick always lands with the bass.

const SR = 48000;
export const BAR_STARTS = [0, 1.906, 3.7968, 5.739, 7.7013, 9.6211];
export const LOOP = 11.5454;            // 6 bars
export const FIRST_DOWNBEAT = 0.3306;   // seconds after the recording's first loud moment

const midi = n => 440 * Math.pow(2, (n - 69) / 12);
const NOTE = { G4: 67, A4: 69, C5: 72, E5: 76, F5: 77, G5: 79, A5: 81 };

let seed = 7654321;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const hum = a => (rnd() - 0.5) * 2 * a;

// per bar, 16 sixteenths
const HATS = [               // 8ths, with room left around the claps; 'r' = a quick roll
  'x...x.x.x...x.x.',
  'x...x.x.x...x...',
  'x...x.x.x...x.x.',
  'x...x.x.x...x.rr',
  'x...x.x.x...x.x.',
  'x...x.x.........',          // bar 6: drops out for the catch-up
];
const OPEN = ['......o.........', '..............o.', '......o.........', '................', '......o.........', '................'];
// cowbell: fewer notes, on the bass's own pushes (1, the 'a' of 1, the 'a' of 2), answered by a stereo echo
const BELL_A = [[0,'F5'],[3,'F5'],[7,'C5'],[12,'A4']];
const BELL_B = [[0,'F5'],[3,'F5'],[7,'C5'],[13,'E5']];
const BELL_C = [[0,'A5'],[3,'F5'],[7,'E5']];
const BELLS = [BELL_A, BELL_B, BELL_A, BELL_B, BELL_A, BELL_C];

function noiseBuf(ctx, secs){ const b = ctx.createBuffer(1, Math.ceil(SR*secs), SR), d = b.getChannelData(0); for (let i=0;i<d.length;i++) d[i] = rnd()*2-1; return b; }
function impulse(ctx, secs, decay){
  const n = Math.ceil(SR*secs), b = ctx.createBuffer(2, n, SR);
  for (let c=0;c<2;c++){ const d = b.getChannelData(c); let lp = 0; for (let i=0;i<n;i++){ lp += ((rnd()*2-1) - lp)*0.3; d[i] = lp*Math.pow(1-i/n, decay); } }
  return b;
}
function shaper(ctx, amt){ const ws = ctx.createWaveShaper(), c = new Float32Array(2048);
  for (let i=0;i<2048;i++){ const x = i/1024-1; c[i] = Math.tanh(x*amt)/Math.tanh(amt); } ws.curve = c; ws.oversample = '2x'; return ws; }

// render one loop (bar 1's downbeat at t=0) -> { buffer, kicks:[s], beats:[s] }
export async function renderGroove(){
  seed = 7654321;
  const L = LOOP, total = L*2;
  const ctx = new OfflineAudioContext(2, Math.ceil(total*SR), SR);
  const NOISE = noiseBuf(ctx, 1.5);

  // busses: drums get dirty (phonk), then glue + a limiter
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -8; master.ratio.value = 8; master.attack.value = 0.003; master.release.value = 0.12; master.knee.value = 4;
  master.connect(ctx.destination);
  const drums = ctx.createGain(); drums.gain.value = 0.8;
  const dirt = shaper(ctx, 2.6), tame = ctx.createBiquadFilter(); tame.type = 'lowpass'; tame.frequency.value = 11000;
  const glue = ctx.createDynamicsCompressor(); glue.threshold.value = -14; glue.ratio.value = 4; glue.attack.value = 0.002; glue.release.value = 0.09;
  drums.connect(dirt).connect(tame).connect(glue).connect(master);
  const verb = ctx.createConvolver(); verb.buffer = impulse(ctx, 1.3, 3);
  const vin = ctx.createBiquadFilter(); vin.type = 'highpass'; vin.frequency.value = 400;
  const vout = ctx.createGain(); vout.gain.value = 0.45; vin.connect(verb).connect(vout).connect(master);
  const send = (n, a) => { const g = ctx.createGain(); g.gain.value = a; n.connect(g).connect(vin); };
  const pan = (p, dest) => { const s = ctx.createStereoPanner(); s.pan.value = p; s.connect(dest); return s; };
  const noise = (t, d) => { const s = ctx.createBufferSource(); s.buffer = NOISE; s.loop = true; s.start(t, rnd()*1.2); s.stop(t+d+0.05); return s; };
  const env = (g, t, a, pk, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(pk, t+a); g.gain.exponentialRampToValueAtTime(0.0001, t+a+d); };

  // ping-pong echo for the cowbell: left, then right, each repeat darker and quieter
  const echoIn = ctx.createGain(); echoIn.gain.value = 0.5;
  const dl = ctx.createDelay(2), dr = ctx.createDelay(2), fb = ctx.createGain(), dark = ctx.createBiquadFilter();
  dark.type = 'lowpass'; dark.frequency.value = 3200; fb.gain.value = 0.38;
  const echoTime = (BAR_STARTS[1]/16)*3;                            // a dotted eighth
  dl.delayTime.value = echoTime; dr.delayTime.value = echoTime;
  echoIn.connect(dl); dl.connect(pan(-0.8, master)); dl.connect(dr); dr.connect(pan(0.8, master)); dr.connect(dark).connect(fb).connect(dl);

  const kicks = [], beats = [];
  // 808 kick: fast pitch drop into a long boomy tail tuned to F, pushed into distortion
  function kick(t, v){
    t = Math.max(0, t);
    const o = ctx.createOscillator(), g = ctx.createGain(), drive = shaper(ctx, 3.2);
    o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(58, t+0.045); o.frequency.exponentialRampToValueAtTime(43.65, t+0.25);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.95*v, t+0.003); g.gain.setTargetAtTime(0.0001, t+0.04, 0.085);
    o.connect(drive).connect(g).connect(drums); o.start(t); o.stop(t+0.75);
    const c = noise(t, 0.012), hp = ctx.createBiquadFilter(), cg = ctx.createGain(); hp.type = 'highpass'; hp.frequency.value = 3000;
    env(cg, t, 0.0007, 0.4*v, 0.01); c.connect(hp).connect(cg).connect(drums);
  }
  // hard clap: layered bursts + a snappy snare body, with a short room
  function clap(t, v){
    clapLayer(t, v, -0.6, 1450); clapLayer(t + 0.011, v*0.9, 0.6, 1650);    // spread wide: two hands, two sides
  }
  function clapLayer(t, v, side, fc){
    t = Math.max(0, t);
    const p = pan(side, drums);
    const n = noise(t, 0.4), bp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
    bp.type = 'bandpass'; bp.frequency.value = fc; bp.Q.value = 0.9; hp.type = 'highpass'; hp.frequency.value = 700;
    g.gain.setValueAtTime(0.0001, t);
    for (const k of [0, 0.009, 0.018, 0.027]){ g.gain.setValueAtTime(0.9*v, t+k); g.gain.exponentialRampToValueAtTime(0.15*v, t+k+0.008); }
    g.gain.setValueAtTime(0.75*v, t+0.034); g.gain.exponentialRampToValueAtTime(0.0001, t+0.24);
    n.connect(bp).connect(hp).connect(g).connect(p); send(g, 0.4);
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'triangle';
    o.frequency.setValueAtTime(230, t); o.frequency.exponentialRampToValueAtTime(170, t+0.05);
    env(og, t, 0.001, 0.25*v, 0.07); o.connect(og).connect(p); o.start(t); o.stop(t+0.12);
  }
  let hatSide = 1;
  function hat(t, v, open){
    t = Math.max(0, t);
    hatSide = -hatSide;
    const p = pan(open ? 0 : 0.75*hatSide, drums);                  // bounces left / right
    const n = noise(t, open ? 0.4 : 0.06), hp = ctx.createBiquadFilter(), pk = ctx.createBiquadFilter(), g = ctx.createGain();
    hp.type = 'highpass'; hp.frequency.value = 8000; pk.type = 'peaking'; pk.frequency.value = 11000; pk.gain.value = 6;
    env(g, t, 0.0006, (open ? 0.22 : 0.2)*v, open ? 0.28 : 0.03);
    n.connect(hp).connect(pk).connect(g).connect(p);
  }
  // riser: filtered noise sweeping up into the downbeat, spread wide
  function riser(t0, t1){
    for (const side of [-0.7, 0.7]){
      const n = noise(t0, t1 - t0 + 0.05), bp = ctx.createBiquadFilter(), g = ctx.createGain(), p = pan(side, master);
      bp.type = 'bandpass'; bp.Q.value = 2.2; bp.frequency.setValueAtTime(400 + (side > 0 ? 60 : 0), t0); bp.frequency.exponentialRampToValueAtTime(7000, t1);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.09, t1 - 0.02); g.gain.linearRampToValueAtTime(0.0001, t1);
      n.connect(bp).connect(g).connect(p); send(g, 0.3);
    }
  }
  // pitched 808-style cowbell: two square waves a fifth-and-a-bit apart through a bandpass, sharp attack
  function bell(t, m, v){
    t = Math.max(0, t);
    const f = midi(m), p = pan(-0.1, master), bus = ctx.createGain(); bus.gain.value = 0.17*v; bus.connect(p); send(bus, 0.22);
    bus.connect(echoIn);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f*2.1; bp.Q.value = 1.4;
    const bite = shaper(ctx, 1.8); bp.connect(bite).connect(bus);
    for (const [mul, amp] of [[1, 0.6], [1.481, 0.45]]){
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = f*mul;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t+0.002);
      g.gain.exponentialRampToValueAtTime(amp*0.35, t+0.03); g.gain.exponentialRampToValueAtTime(0.0001, t+0.32);
      o.connect(g).connect(bp); o.start(t); o.stop(t+0.36);
    }
  }

  for (let rep = 0; rep < 2; rep++){
    for (let bar = 0; bar < 6; bar++){
      const b0 = rep*L + BAR_STARTS[bar], b1 = rep*L + (bar < 5 ? BAR_STARTS[bar+1] : L);
      const six = (b1 - b0)/16;                  // this bar's own sixteenth (bars breathe a little)
      const at = s => b0 + s*six;
      const fillBar = bar === 5;
      for (let beat = 0; beat < 4; beat++){
        const t = at(beat*4);
        if (rep === 1) beats.push(t - L);
        if (fillBar && beat >= 2) continue;    // the beat drops out here, then catches up (below)
        kick(t, beat === 0 ? 1 : 0.9);           // four on every bar
        if (rep === 1) kicks.push(t - L);
        if (beat === 1 || beat === 3) clap(t + 0.003, beat === 3 ? 1 : 0.92);
      }
      if (fillBar){
        // CATCH-UP: a beat of near silence, then hits that come faster and faster and slam into bar 1
        const steps = [10, 12, 13, 14, 14.5, 15, 15.33, 15.67];
        steps.forEach((st, i) => {
          const t = at(st), v = 0.55 + 0.45*i/(steps.length-1);
          kick(t, v*0.85); if (rep === 1) kicks.push(t - L);
          if (i >= 2) clap(t + 0.002, v*0.75);
          hat(t, v*0.7, false);
        });
        riser(at(8), at(16));
      }
      for (let s = 0; s < 16; s++){
        const h = HATS[bar][s];
        if (h === 'x') hat(at(s) + hum(0.003), s % 4 === 0 ? 0.75 : s % 2 === 0 ? 1 : 0.6, false);
        if (h === 'r') for (let k = 0; k < 3; k++) hat(at(s) + k*six/3, 0.55 + k*0.15, false);
        if (OPEN[bar][s] === 'o') hat(at(s), 0.9, true);
      }
      for (const [s, n] of BELLS[bar]) bell(at(s) + hum(0.002), NOTE[n], s === 0 ? 1 : 0.85);
    }
  }

  const r = await ctx.startRendering();
  const n = Math.round(L*SR), out = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: SR });
  for (let c = 0; c < 2; c++) out.copyToChannel(r.getChannelData(c).subarray(n, n*2), c);
  return { buffer: out, kicks: kicks.sort((a,b)=>a-b), beats: beats.sort((a,b)=>a-b) };
}
