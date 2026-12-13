// Tiny synthesized sound kit — no audio files, everything is WebAudio.
let ctx = null;
let muted = false;

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(g).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.05),
  move: () => tone(320, 0.12, 'sine', 0.04, 420),
  hit: () => { tone(180, 0.16, 'square', 0.06, 70); tone(90, 0.2, 'sine', 0.08, 50); },
  shoot: () => tone(1200, 0.14, 'sawtooth', 0.03, 300),
  nova: () => { tone(140, 0.45, 'sawtooth', 0.07, 40); tone(880, 0.3, 'triangle', 0.04, 220); },
  heal: () => { tone(523, 0.18, 'sine', 0.05); setTimeout(() => tone(784, 0.22, 'sine', 0.05), 90); },
  death: () => tone(300, 0.5, 'triangle', 0.07, 60),
  turn: () => tone(440, 0.12, 'triangle', 0.05, 587),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.06), i * 130)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.06), i * 160)),
  denied: () => tone(160, 0.12, 'square', 0.04),
};
