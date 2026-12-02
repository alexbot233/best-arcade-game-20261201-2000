// The escalation schedule, keyed to progress rather than random luck. Wave N opens a
// spawn window of N×2.5 seconds, capped at 20 s so late waves keep a readable rhythm;
// the gap between spawns shrinks with N, darts gain 6% speed each wave, a mine arrives
// at wave 3 and another every third wave (four at most), and every fifth wave warns of a
// closing dart ring.
//
// planWave is fully authored: spawn count, spawn times, enemy composition and the dart
// ring are all a function of the wave number alone. That gives a run a learnable rhythm
// (wave 1 teaches seekers, wave 2 answers with wasps, wave 3 introduces debris and the
// first mine) instead of asking the player to react to a different dice roll each visit.
// The seeded RNG still chooses spawn edges and the cosmetic spin/phase of each enemy.

import { ENEMY, WAVES } from './config.js';
import { TYPE } from './entities.js';

export function spawnWindow(wave) {
  return Math.min(WAVES.maxWindow, wave * WAVES.spawnSecondsPerWave);
}

export function spawnInterval(wave) {
  // A floor keeps the busiest late wave dodgeable; the curve up to it is steady.
  return Math.max(WAVES.minInterval, 1.55 * Math.pow(0.94, wave - 1));
}

export function dartSpeedScale(wave) {
  return 1 + ENEMY.dart.speedPerWave * (wave - 1);
}

/** Mines in the arena at once: none until wave 3, one more every third wave. */
export function mineTarget(wave) {
  if (wave < WAVES.mineFirstWave) return 0;
  return Math.min(WAVES.mineCap, 1 + Math.floor((wave - WAVES.mineFirstWave) / WAVES.mineEvery));
}

/** Debris density climbs one step at a time: none, then 1-in-4, 1-in-3, 1-in-2. */
function dartCadence(wave) {
  if (wave < 3) return 0;
  if (wave < 6) return 4;
  if (wave < 10) return 3;
  return 2;
}

/**
 * The enemy at one spawn slot. Seekers lead, wasps answer, and a dart punctuates the
 * pattern at a fixed rate. The first slot is never a dart, so every wave opens with
 * something worth absorbing and the chain can start cleanly.
 */
function pickType(wave, index) {
  if (wave <= 1) return TYPE.seeker;
  if (wave === 2) return index % 2 === 0 ? TYPE.seeker : TYPE.wasp;
  const cadence = dartCadence(wave);
  if (index > 0 && index % cadence === cadence - 1) return TYPE.dart;
  return index % 2 === 0 ? TYPE.seeker : TYPE.wasp;
}

/** Every spawn of one wave: its window, its events (time and type) and any dart-ring arrival. */
export function planWave(wave) {
  const window = spawnWindow(wave);
  const interval = spawnInterval(wave);
  const count = Math.max(2, Math.round(window / interval));
  const spacing = window / count;
  const events = [];
  for (let index = 0; index < count; index += 1) {
    // Perfectly even slots: the rhythm is part of the wave's identity.
    const at = Math.min(window - 0.08, (index + 0.5) * spacing);
    events.push({ at, type: pickType(wave, index) });
  }
  const ringAt = wave % WAVES.stormEvery === 0 ? window * 0.55 : null;
  return { wave, window, interval, events, ringAt };
}

/** The one-line promise a wave makes, shown under its number when it opens. */
export function waveSubtitle(wave) {
  if (wave === 1) return 'FLIP TO ABSORB';
  if (wave === 2) return 'AMBER WASPS INBOUND';
  if (wave === WAVES.mineFirstWave) return 'MINES DETECTED · PULSE RING ARMED';
  if (wave === WAVES.pulseBulletWave) return 'PULSE BULLETS ARMED';
  if (wave % WAVES.stormEvery === 0) return 'DART STORM INBOUND';
  if (wave > WAVES.mineFirstWave) return `MINES ×${mineTarget(wave)} · PULSE RING PAYS`;
  return 'HOSTILES INBOUND';
}
