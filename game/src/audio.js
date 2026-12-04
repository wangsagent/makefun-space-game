// Synthesised sound: every effect is a WebAudio oscillator, no audio files.
// Sound starts only after a user gesture, so the title screen stays silent until launch.

export function createSound() {
  return {
    ctx: null,
    muted: false,
    thrustOsc: null,
    thrustGain: null,
  };
}

/** Build the AudioContext on first gesture; safe to call repeatedly. */
export function ensureAudio(sound) {
  if (sound.ctx) {
    if (sound.ctx.state === 'suspended') sound.ctx.resume();
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    sound.ctx = new Ctx();
  } catch {
    sound.ctx = null;
  }
}

/** A short one-shot tone: frequency, duration, waveform, volume. */
export function blip(sound, freq, dur = 0.12, type = 'sine', vol = 0.08, slideTo = null) {
  if (!sound.ctx || sound.muted) return;
  try {
    const t = sound.ctx.currentTime;
    const osc = sound.ctx.createOscillator();
    const gain = sound.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(sound.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {
    // Audio is decoration; never let it break the game.
  }
}

export function scanPing(sound) { blip(sound, 880, 0.5, 'sine', 0.07, 1760); }
export function collectChime(sound) {
  blip(sound, 523, 0.12, 'triangle', 0.09);
  setTimeout(() => blip(sound, 784, 0.18, 'triangle', 0.09), 90);
}
export function dockClunk(sound) { blip(sound, 160, 0.2, 'square', 0.06, 70); }
export function alarmBuzz(sound) { blip(sound, 220, 0.3, 'sawtooth', 0.07, 110); }
export function winFanfare(sound) {
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(sound, f, 0.25, 'triangle', 0.09), i * 110));
}

/** A low engine hum while thrusting; call every frame with the thrust state. */
export function setThrustHum(sound, thrusting, boosting) {
  if (!sound.ctx || sound.muted) {
    if (sound.thrustGain) sound.thrustGain.gain.value = 0;
    return;
  }
  try {
    if (!sound.thrustOsc) {
      sound.thrustOsc = sound.ctx.createOscillator();
      sound.thrustGain = sound.ctx.createGain();
      sound.thrustOsc.type = 'sawtooth';
      sound.thrustOsc.frequency.value = 55;
      sound.thrustGain.gain.value = 0;
      sound.thrustOsc.connect(sound.thrustGain).connect(sound.ctx.destination);
      sound.thrustOsc.start();
    }
    const target = thrusting ? (boosting ? 0.045 : 0.028) : 0;
    sound.thrustGain.gain.setTargetAtTime(target, sound.ctx.currentTime, 0.08);
    sound.thrustOsc.frequency.setTargetAtTime(boosting ? 82 : 55, sound.ctx.currentTime, 0.1);
  } catch {
    // Ignore audio failures.
  }
}

export function toggleMute(sound) {
  sound.muted = !sound.muted;
  if (sound.thrustGain) sound.thrustGain.gain.value = 0;
  return sound.muted;
}
