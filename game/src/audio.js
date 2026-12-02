// Procedural WebAudio synthesizer for NEON VOID — Star Salvage.
// Zero external audio files; fails gracefully if WebAudio is unavailable or blocked.

export function createAudioEngine() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function playTone({
    type = 'square',
    startFreq = 440,
    endFreq = 220,
    duration = 0.1,
    gain = 0.1,
    delay = 0,
  }) {
    const audio = ensureContext();
    if (!audio) return;
    try {
      const now = audio.currentTime + delay;
      const osc = audio.createOscillator();
      const amp = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, startFreq), now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

      amp.gain.setValueAtTime(0.0001, now);
      amp.gain.linearRampToValueAtTime(gain, now + 0.008);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(amp);
      amp.connect(audio.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore WebAudio scheduling errors on restricted devices.
    }
  }

  function playNoise({ duration = 0.14, gain = 0.12, cutoff = 900 }) {
    const audio = ensureContext();
    if (!audio) return;
    try {
      const sampleCount = Math.max(1, Math.floor(audio.sampleRate * duration));
      const buffer = audio.createBuffer(1, sampleCount, audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        // Deterministic LCG noise so even audio buffers avoid Math.random.
        data[i] = (((i * 1664525 + 1013904223) & 0xffff) / 32768) - 1;
      }

      const source = audio.createBufferSource();
      source.buffer = buffer;

      const filter = audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, audio.currentTime);

      const amp = audio.createGain();
      amp.gain.setValueAtTime(gain, audio.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + duration);

      source.connect(filter);
      filter.connect(amp);
      amp.connect(audio.destination);
      source.start();
    } catch {
      // Ignore WebAudio errors.
    }
  }

  function playEvent(name) {
    if (muted) return;
    switch (name) {
      case 'shoot':
        playTone({ type: 'triangle', startFreq: 780, endFreq: 260, duration: 0.07, gain: 0.06 });
        break;
      case 'explosion':
        playNoise({ duration: 0.18, gain: 0.11, cutoff: 820 });
        playTone({ type: 'sawtooth', startFreq: 180, endFreq: 48, duration: 0.16, gain: 0.08 });
        break;
      case 'bruteHit':
        playTone({ type: 'square', startFreq: 310, endFreq: 150, duration: 0.06, gain: 0.07 });
        break;
      case 'hit':
        playNoise({ duration: 0.28, gain: 0.18, cutoff: 640 });
        playTone({ type: 'sawtooth', startFreq: 210, endFreq: 55, duration: 0.28, gain: 0.14 });
        break;
      case 'shieldBreak':
        playTone({ type: 'sine', startFreq: 680, endFreq: 220, duration: 0.2, gain: 0.11 });
        playTone({ type: 'triangle', startFreq: 460, endFreq: 900, duration: 0.12, gain: 0.07, delay: 0.04 });
        break;
      case 'pickup':
        playTone({ type: 'sine', startFreq: 520, endFreq: 780, duration: 0.09, gain: 0.09 });
        playTone({ type: 'sine', startFreq: 780, endFreq: 1120, duration: 0.12, gain: 0.09, delay: 0.07 });
        break;
      case 'waveStart':
        playTone({ type: 'triangle', startFreq: 330, endFreq: 440, duration: 0.11, gain: 0.08 });
        playTone({ type: 'triangle', startFreq: 440, endFreq: 660, duration: 0.16, gain: 0.08, delay: 0.1 });
        break;
      case 'waveClear':
        playTone({ type: 'sine', startFreq: 440, endFreq: 554, duration: 0.1, gain: 0.09 });
        playTone({ type: 'sine', startFreq: 554, endFreq: 659, duration: 0.1, gain: 0.09, delay: 0.09 });
        playTone({ type: 'sine', startFreq: 659, endFreq: 880, duration: 0.18, gain: 0.1, delay: 0.18 });
        break;
      case 'gameover':
        playTone({ type: 'sawtooth', startFreq: 340, endFreq: 190, duration: 0.22, gain: 0.11 });
        playTone({ type: 'sawtooth', startFreq: 240, endFreq: 130, duration: 0.24, gain: 0.11, delay: 0.2 });
        playTone({ type: 'sawtooth', startFreq: 160, endFreq: 62, duration: 0.42, gain: 0.12, delay: 0.4 });
        break;
      default:
        break;
    }
  }

  return {
    unlock() {
      ensureContext();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    drainEvents(world) {
      if (!world.events || world.events.length === 0) return;
      for (let i = 0; i < world.events.length; i++) {
        playEvent(world.events[i]);
      }
      world.events.length = 0;
    },
  };
}
