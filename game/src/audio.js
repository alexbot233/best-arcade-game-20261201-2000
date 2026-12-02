// Tiny WebAudio bleeps, all generated from oscillators at play time: no audio files, no
// network. The context is created on the first real gesture; before that every call is a
// silent no-op. M is handled by the caller and remembered in localStorage.

import { MUTE_KEY } from './config.js';

const MASTER_VOLUME = 0.32;

function readMuted() {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveMuted(value) {
  try {
    window.localStorage.setItem(MUTE_KEY, value ? '1' : '0');
  } catch {
    // Storage can be off (private windows): the choice then lasts this visit only.
  }
}

export function createAudio() {
  let context = null;
  let master = null;
  let muted = readMuted();

  /** Fade the master bus instead of cutting it, so a mute never clicks. */
  function setMasterGain(value) {
    if (context === null || master === null) return;
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(value, now + 0.03);
  }

  function ensure() {
    if (context === null) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      try {
        context = new AudioContextClass();
      } catch {
        return null;
      }
      master = context.createGain();
      master.gain.value = muted ? 0 : MASTER_VOLUME;
      // A gentle limiter keeps a mine blast plus a chain of absorbs from clipping.
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -18;
      limiter.knee.value = 10;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.2;
      master.connect(limiter);
      limiter.connect(context.destination);
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  /** One short oscillator note with an exponential fade. */
  function tone(freq, duration, { type = 'triangle', volume = 0.18, slide = 0, delay = 0 } = {}) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null || master === null) return;
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(20, freq), start);
    if (slide !== 0) {
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), start + duration);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  /** A burst of filtered noise for impacts, faded out so the end never clicks. */
  function noise(duration, volume, lowpass = 900) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null || master === null) return;
    const frames = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 0x51f15e;
    for (let i = 0; i < frames; i += 1) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = (seed / 4294967296) * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(Math.max(0.0002, volume), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
    source.stop(now + duration);
  }

  return {
    /** Create or resume the context from a real user gesture. */
    unlock() {
      ensure();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      setMasterGain(muted ? 0 : MASTER_VOLUME);
      saveMuted(muted);
      if (!muted) tone(660, 0.07, { type: 'square', volume: 0.1 });
      return muted;
    },
    flip(polarity) {
      const base = polarity === 1 ? 430 : 330;
      tone(base, 0.08, { type: 'triangle', volume: 0.16, slide: 170 });
      tone(base * 2, 0.05, { type: 'sine', volume: 0.07, delay: 0.01 });
    },
    absorb(chain) {
      const step = Math.min(8, Math.max(1, chain));
      tone(290 + step * 58, 0.09, { type: 'square', volume: 0.11, slide: 120 });
      tone(580 + step * 58, 0.06, { type: 'sine', volume: 0.08, delay: 0.015 });
    },
    chainUp(multiplier) {
      tone(520 + multiplier * 70, 0.1, { type: 'triangle', volume: 0.1, slide: 240 });
    },
    closeCall() {
      tone(700, 0.07, { type: 'sine', volume: 0.11 });
      tone(950, 0.08, { type: 'sine', volume: 0.1, delay: 0.06 });
      tone(1250, 0.1, { type: 'sine', volume: 0.08, delay: 0.12 });
    },
    mine() {
      noise(0.32, 0.3, 720);
      tone(110, 0.34, { type: 'sawtooth', volume: 0.22, slide: -70 });
      tone(240, 0.18, { type: 'square', volume: 0.1, slide: 300 });
    },
    dart() {
      tone(170, 0.07, { type: 'square', volume: 0.08, slide: -60 });
    },
    bullet() {
      tone(880, 0.07, { type: 'sawtooth', volume: 0.09, slide: -420 });
    },
    neutralize() {
      tone(1050, 0.09, { type: 'sine', volume: 0.1, slide: 300 });
    },
    death() {
      noise(0.4, 0.26, 500);
      tone(220, 0.5, { type: 'sawtooth', volume: 0.2, slide: -160 });
      tone(90, 0.6, { type: 'square', volume: 0.12, slide: -40, delay: 0.05 });
    },
    gameOver() {
      tone(330, 0.22, { type: 'triangle', volume: 0.16, slide: -80 });
      tone(220, 0.28, { type: 'triangle', volume: 0.14, slide: -60, delay: 0.18 });
      tone(147, 0.5, { type: 'triangle', volume: 0.13, slide: -30, delay: 0.38 });
    },
    wave() {
      tone(392, 0.09, { type: 'square', volume: 0.08 });
      tone(523, 0.12, { type: 'square', volume: 0.08, delay: 0.08 });
    },
    warning() {
      tone(180, 0.16, { type: 'sawtooth', volume: 0.09, slide: 60 });
      tone(180, 0.16, { type: 'sawtooth', volume: 0.09, slide: 60, delay: 0.2 });
    },
    start() {
      tone(392, 0.1, { type: 'triangle', volume: 0.12 });
      tone(523, 0.1, { type: 'triangle', volume: 0.12, delay: 0.09 });
      tone(784, 0.16, { type: 'triangle', volume: 0.11, delay: 0.18 });
    },
  };
}
