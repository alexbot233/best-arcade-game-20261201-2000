// A small seeded random number generator (mulberry32). The same seed gives the same
// wave plans, spawn edges and particles, which is what makes the screenshot scenes
// repeat frame for frame. The helpers return plain numbers and never touch Math.random.

const UINT32 = 4294967296;

/** Coerce a seed to an unsigned 32-bit integer; bad input becomes seed 0. */
function normalizeSeed(seed) {
  const numeric = Number(seed);
  return Number.isFinite(numeric) ? Math.trunc(numeric) >>> 0 : 0;
}

export function createRandom(seed = 0) {
  let state = normalizeSeed(seed);

  function random() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / UINT32;
  }

  /** A number in [min, max); a reversed pair is read as its two bounds. */
  random.range = (min, max) => {
    const low = Math.min(min, max);
    const high = Math.max(min, max);
    return low + random() * (high - low);
  };

  /** An integer in [min, max], both inclusive; reversed bounds are accepted too. */
  random.int = (min, max) => {
    const low = Math.ceil(Math.min(min, max));
    const high = Math.floor(Math.max(min, max));
    return low + Math.floor(random() * (high - low + 1));
  };

  /** One element of a non-empty array. */
  random.pick = (items) => items[Math.floor(random() * items.length)];

  /** True with probability p (values outside 0..1 are clamped). */
  random.chance = (p) => random() < Math.min(1, Math.max(0, p));

  /** An angle in [0, 2π). */
  random.angle = () => random() * Math.PI * 2;

  return random;
}
