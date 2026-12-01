// The escalation schedule, keyed to progress rather than random luck. Wave N opens a
// spawn window of N×2.5 seconds, capped at 20 s so late waves keep a readable rhythm;
// the gap between spawns shrinks with N, darts gain 6% speed each wave, a mine arrives
// at wave 3 and another every third wave (four at most), and every fifth wave warns of a
// closing dart ring. planWave returns the whole wave up front so the same seed always
// produces the same fight. Nothing here rolls for the schedule itself: the only random
// numbers choose which enemy type a pre-planned spawn is and its small timing jitter.

import { WAVES } from './config.js';
import { TYPE } from './entities.js';

export function spawnWindow(wave) {
  return Math.min(WAVES.maxWindow, wave * WAVES.spawnSecondsPerWave);
}

export function spawnInterval(wave) {
  // A 0.58 s floor keeps the busiest late wave dodgeable; the curve up to it is steady.
  return Math.max(0.58, 1.55 * Math.pow(0.94, wave - 1));
}

export function dartSpeedScale(wave) {
  return 1 + 0.06 * (wave - 1);
}

/** Mines in the arena at once: none until wave 3, one more every third wave, four at most. */
export function mineTarget(wave) {
  return wave < 3 ? 0 : Math.min(4, 1 + Math.floor((wave - 3) / 3));
}

function pickType(wave, random) {
  if (wave <= 1) return TYPE.seeker;
  if (wave === 2) return random.chance(0.62) ? TYPE.seeker : TYPE.wasp;
  const dartWeight = Math.min(0.54, 0.3 + wave * 0.012);
  const roll = random();
  if (roll < dartWeight) return TYPE.dart;
  if (roll < dartWeight + (1 - dartWeight) * 0.5) return TYPE.seeker;
  return TYPE.wasp;
}

/** Every spawn of one wave: its window, its events (time and type) and any dart-ring arrival. */
export function planWave(wave, random) {
  const window = spawnWindow(wave);
  const interval = spawnInterval(wave);
  const count = Math.max(2, Math.round(window / interval));
  const spacing = window / count;
  const events = [];
  for (let index = 0; index < count; index += 1) {
    const jitter = (random() - 0.5) * spacing * 0.45;
    const at = Math.min(window - 0.08, Math.max(0.12, (index + 0.5) * spacing + jitter));
    events.push({ at, type: pickType(wave, random) });
  }
  events.sort((a, b) => a.at - b.at);
  const ringAt = wave % 5 === 0 ? window * 0.55 : null;
  return { wave, window, interval, events, ringAt };
}

/** The one-line promise a wave makes, shown under its number when it opens. */
export function waveSubtitle(wave) {
  if (wave === 1) return 'FLIP TO ABSORB';
  if (wave === 2) return 'AMBER WASPS INBOUND';
  if (wave === 3) return 'MINES DETECTED · PULSE RING ARMED';
  if (wave === 6) return 'PULSE BULLETS ARMED';
  if (wave % 5 === 0) return 'DART STORM INBOUND';
  return 'HOSTILES INBOUND';
}
