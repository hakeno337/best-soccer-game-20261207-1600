// HARBOUR ROAR — audio. One job: every sound is generated with WebAudio
// (no files, no network). Whistle, kick thump, crowd bed that swells with
// the Roar and erupts on goals. Audio starts on the first user gesture.

export function makeAudio() {
  return {
    ctx: null,
    crowdGain: null,
    crowdSrc: null,
    started: false,
    muted: false,
  };
}

function ensure(a) {
  if (a.ctx) return a.ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    a.ctx = new AC();
    // Crowd bed: looped filtered noise, quiet until it swells.
    const len = a.ctx.sampleRate * 2;
    const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = a.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = a.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.6;
    a.crowdGain = a.ctx.createGain();
    a.crowdGain.gain.value = 0.012;
    src.connect(filter).connect(a.crowdGain).connect(a.ctx.destination);
    src.start();
    a.crowdSrc = src;
    a.started = true;
  } catch {
    a.ctx = null;
  }
  return a.ctx;
}

export function unlockAudio(a) {
  const ctx = ensure(a);
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

function blip(a, freq, dur, type, vol, slideTo) {
  const ctx = ensure(a);
  if (!ctx || a.muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(a, dur, vol, freq) {
  const ctx = ensure(a);
  if (!ctx || a.muted) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq || 900;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
}

export function playSound(a, name) {
  if (a.muted) return;
  switch (name) {
    case 'whistle':
      blip(a, 2350, 0.16, 'square', 0.12);
      setTimeout(() => blip(a, 2350, 0.3, 'square', 0.12), 180);
      break;
    case 'kick':
      noiseBurst(a, 0.09, 0.25, 500);
      blip(a, 120, 0.08, 'sine', 0.2, 60);
      break;
    case 'shoot':
      noiseBurst(a, 0.14, 0.3, 1400);
      break;
    case 'thunder':
      noiseBurst(a, 0.4, 0.4, 2400);
      blip(a, 90, 0.4, 'sawtooth', 0.18, 40);
      break;
    case 'pass':
      blip(a, 620, 0.06, 'sine', 0.08, 880);
      break;
    case 'tackle':
      noiseBurst(a, 0.1, 0.2, 700);
      break;
    case 'post':
      blip(a, 980, 0.18, 'triangle', 0.16, 700);
      break;
    case 'goal':
      noiseBurst(a, 1.4, 0.5, 1100);
      blip(a, 523, 0.5, 'sine', 0.1);
      setTimeout(() => blip(a, 659, 0.5, 'sine', 0.1), 140);
      setTimeout(() => blip(a, 784, 0.7, 'sine', 0.12), 280);
      break;
    case 'concede':
      blip(a, 220, 0.4, 'sawtooth', 0.08, 160);
      break;
    case 'click':
      blip(a, 880, 0.05, 'sine', 0.08);
      break;
    case 'coin':
      blip(a, 1046, 0.08, 'sine', 0.1);
      setTimeout(() => blip(a, 1318, 0.12, 'sine', 0.1), 80);
      break;
    default:
      break;
  }
}

// The crowd bed follows the game: it swells with the Roar and erupts
// with the crowd excitement value.
export function setCrowd(a, roarFrac, excite) {
  if (!a.ctx || !a.crowdGain || a.muted) return;
  const target = 0.012 + roarFrac * 0.02 + excite * 0.09;
  a.crowdGain.gain.setTargetAtTime(target, a.ctx.currentTime, 0.4);
}
