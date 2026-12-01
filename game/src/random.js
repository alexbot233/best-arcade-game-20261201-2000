// A small seeded random number generator (mulberry32). The same seed gives the same
// wave plans, spawn edges and particles, which is what makes the screenshot scenes
// repeat frame for frame. The helpers return plain numbers and never touch Math.random.

export function createRandom(seed) {
  let a = seed >>> 0;

  function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** A number in [min, max). */
  random.range = (min, max) => min + random() * (max - min);

  /** An integer in [min, max]. */
  random.int = (min, max) => min + Math.floor(random() * (max - min + 1));

  /** One element of a non-empty array. */
  random.pick = (items) => items[Math.floor(random() * items.length)];

  /** True with probability p. */
  random.chance = (p) => random() < p;

  /** An angle in [0, 2π). */
  random.angle = () => random() * Math.PI * 2;

  return random;
}
