// Sound, synthesized live with WebAudio: no files, no network. The thrust is
// a loop of filtered noise whose gain follows the engines; everything else is
// a short envelope on an oscillator. Audio starts only after a user gesture,
// as browsers require, and M mutes it.

export function createAudio() {
  let context = null;
  let master = null;
  let thrustGain = null;
  let thrustSource = null;
  let muted = false;
  let alarmAt = 0;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      const length = context.sampleRate;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      thrustSource = context.createBufferSource();
      thrustSource.buffer = buffer;
      thrustSource.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      thrustGain = context.createGain();
      thrustGain.gain.value = 0;
      thrustSource.connect(filter);
      filter.connect(thrustGain);
      thrustGain.connect(master);
      thrustSource.start();
      return true;
    } catch {
      context = null;
      return false;
    }
  }

  function tone(frequency, seconds, type, volume, when, slideTo) {
    if (!ensure() || muted) return;
    const start = context.currentTime + (when || 0);
    const osc = context.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(frequency, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume || 0.2, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  return {
    /** Call from any user gesture: unlocks audio on this browser. */
    unlock() {
      ensure();
      if (context !== null && context.state === 'suspended') context.resume();
    },
    /** The engine hum, 0 when idle, 1 at full thrust. */
    setThrust(level) {
      if (!ensure() || muted || thrustGain === null) return;
      thrustGain.gain.setTargetAtTime(level * 0.16, context.currentTime, 0.08);
    },
    toggleMute() {
      muted = !muted;
      if (master !== null) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** The scan's answering ping: a bright note that falls away. */
    ping() {
      tone(1180, 0.5, 'sine', 0.22, 0, 620);
      tone(1760, 0.35, 'sine', 0.1, 0.02, 880);
    },
    /** A site surveyed: three notes climbing. */
    chime() {
      tone(523, 0.22, 'triangle', 0.22, 0);
      tone(659, 0.22, 'triangle', 0.22, 0.09);
      tone(784, 0.4, 'triangle', 0.24, 0.18);
    },
    /** A rock hit the hull: a low thud. */
    thud() {
      tone(110, 0.3, 'sawtooth', 0.25, 0, 55);
    },
    /** The low-fuel warning, at most once every two seconds. */
    alarm(now) {
      if (now - alarmAt < 2) return;
      alarmAt = now;
      tone(880, 0.12, 'square', 0.08, 0);
      tone(880, 0.12, 'square', 0.08, 0.18);
    },
    /** The survey complete: a small fanfare. */
    fanfare() {
      tone(523, 0.25, 'triangle', 0.22, 0);
      tone(659, 0.25, 'triangle', 0.22, 0.12);
      tone(784, 0.25, 'triangle', 0.22, 0.24);
      tone(1047, 0.6, 'triangle', 0.24, 0.36);
    },
    /** The run is over: two notes falling. */
    descent() {
      tone(392, 0.35, 'triangle', 0.2, 0, 311);
      tone(311, 0.6, 'triangle', 0.2, 0.3, 233);
    },
  };
}
