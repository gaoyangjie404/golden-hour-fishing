// Golden Hour Fishing — tiny WebAudio synth: no audio files, everything is
// generated. Sounds start after the first user gesture; M mutes.

let ctx = null;
let muted = false;
let ambient = null;

export function setMuted(value) {
  muted = value;
  if (ambient) ambient.gain.gain.value = muted ? 0 : 0.05;
}
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    startAmbient();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', gain = 0.15, slide = 0, delay = 0 } = {}) {
  const ac = ensure();
  if (!ac || muted) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise(dur, { gain = 0.12, freq = 900, q = 0.8, delay = 0, sweep = 0 } = {}) {
  const ac = ensure();
  if (!ac || muted) return;
  const t = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, t);
  if (sweep) filter.frequency.exponentialRampToValueAtTime(Math.max(60, freq + sweep), t + dur);
  filter.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t);
}

function startAmbient() {
  // Looping filtered noise, swelling slowly: gentle waves on the pier.
  const ac = ctx;
  const len = ac.sampleRate * 3;
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = last * 0.98 + (Math.random() * 2 - 1) * 0.02;
    data[i] = last * 3;
  }
  const src = ac.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = ac.createGain();
  gain.gain.value = muted ? 0 : 0.05;
  const lfo = ac.createOscillator();
  lfo.frequency.value = 0.11;
  const lfoGain = ac.createGain();
  lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(gain.gain);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start();
  lfo.start();
  ambient = { gain };
}

export const sfx = {
  click: () => tone(660, 0.07, { type: 'triangle', gain: 0.08 }),
  cast: () => noise(0.35, { gain: 0.1, freq: 1400, sweep: -1000 }),
  splash: (big = false) => noise(big ? 0.5 : 0.3, { gain: big ? 0.2 : 0.12, freq: 700, sweep: -350 }),
  bite: () => { tone(1180, 0.12, { type: 'triangle', gain: 0.16 }); tone(1560, 0.16, { type: 'triangle', gain: 0.14, delay: 0.09 }); },
  hook: () => { tone(520, 0.1, { type: 'square', gain: 0.06, slide: 300 }); noise(0.25, { gain: 0.14, freq: 800, sweep: -400 }); },
  reelTick: () => tone(1900 + Math.random() * 500, 0.03, { type: 'square', gain: 0.025 }),
  strain: () => tone(140, 0.18, { type: 'sawtooth', gain: 0.05, slide: 60 }),
  snap: () => { noise(0.12, { gain: 0.2, freq: 2600, q: 2 }); tone(220, 0.3, { gain: 0.1, slide: -140 }); },
  escape: () => tone(420, 0.35, { type: 'triangle', gain: 0.1, slide: -220 }),
  catch: (rarity = 0) => {
    const base = [523, 659, 784, 1047];
    base.forEach((f, i) => tone(f * (1 + rarity * 0.06), 0.22, { type: 'triangle', gain: 0.13, delay: i * 0.09 }));
    if (rarity >= 3) tone(1568, 0.5, { type: 'sine', gain: 0.12, delay: 0.4 });
  },
  coin: () => { tone(1320, 0.08, { type: 'square', gain: 0.05 }); tone(1760, 0.16, { type: 'square', gain: 0.05, delay: 0.07 }); },
  buy: () => { tone(784, 0.1, { type: 'triangle', gain: 0.12 }); tone(1047, 0.18, { type: 'triangle', gain: 0.12, delay: 0.08 }); },
  deny: () => tone(196, 0.2, { type: 'triangle', gain: 0.1 }),
  dayEnd: () => [392, 494, 587, 784].forEach((f, i) => tone(f, 0.4, { type: 'sine', gain: 0.1, delay: i * 0.16 })),
};
