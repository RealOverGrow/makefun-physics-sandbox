// Tumble Yard sounds — tiny synthesized blips through WebAudio, no assets.
// The context starts on the first user gesture, so it never blocks loading.
let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioCtx();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function blip(freq, duration, type, gain) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + duration);
}

/** A soft thunk when something lands hard; pitch falls with the impact. */
export function thud(strength) {
  const s = Math.min(1, strength / 400);
  if (s < 0.15) return;
  blip(90 + (1 - s) * 60, 0.12, 'sine', 0.12 + s * 0.2);
}

/** A bright chime when a star pops. */
export function chime() {
  blip(880, 0.18, 'sine', 0.15);
  setTimeout(() => blip(1318, 0.22, 'sine', 0.12), 70);
}

/** A low boom for the bomb tool. */
export function boom() {
  blip(55, 0.4, 'sawtooth', 0.2);
}
