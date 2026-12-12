// Procedural WebAudio sounds — no audio files, everything is synthesised:
// soft footsteps, a brass key chime, cracking ink, the wraith's cold brush
// and a small fanfare when the gate opens. M toggles mute.

let ctx = null;
let muted = false;

export function isMuted() { return muted; }
export function toggleMute() { muted = !muted; return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, when = 0, slideTo = null) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.05, freq = 900) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const buffer = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start();
}

export const sfx = {
  step() { noiseBurst(0.05, 0.018, 520); },
  bump() { tone(110, 0.09, 'triangle', 0.06, 0, 70); },
  key() { tone(1318, 0.16, 'sine', 0.09); tone(1760, 0.24, 'sine', 0.08, 0.09); tone(2637, 0.3, 'sine', 0.05, 0.18); },
  crack() { noiseBurst(0.14, 0.07, 1800); tone(220, 0.12, 'sawtooth', 0.025, 0, 90); },
  collapse() { noiseBurst(0.35, 0.1, 420); tone(90, 0.35, 'sine', 0.09, 0, 45); },
  current() { noiseBurst(0.22, 0.05, 760); tone(392, 0.2, 'sine', 0.04, 0, 587); },
  locked() { tone(196, 0.14, 'square', 0.035); tone(147, 0.2, 'square', 0.035, 0.12); },
  wraith() { tone(880, 0.5, 'sine', 0.07, 0, 220); tone(932, 0.5, 'sine', 0.05, 0.05, 233); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.34, 'triangle', 0.09, i * 0.11)); },
  click() { tone(740, 0.06, 'triangle', 0.05); },
};
