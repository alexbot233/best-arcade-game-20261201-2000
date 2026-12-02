// Every tuning number, colour and phase name in one place. The playfield is a fixed
// 1280x720 logical arena; the renderer scales it to the window, so no rule depends on
// the screen size. Nothing here reads the network: the whole game is drawn from code.
//
// The exported tables are deeply frozen. Gameplay mutates its own state objects, never
// the rules, so an accidental write here fails loudly instead of drifting between runs.

/** Recursively freeze a table of plain objects and arrays. */
function frozen(value) {
  for (const child of Object.values(value)) {
    if (child !== null && typeof child === 'object') frozen(child);
  }
  return Object.freeze(value);
}

export const FIELD = frozen({ width: 1280, height: 720 });

/** The playing field inside the frame, clear of the top HUD and the bottom status line. */
export const ARENA = frozen({ left: 56, right: 1224, top: 144, bottom: 668 });
export const ARENA_CENTER = frozen({
  x: (ARENA.left + ARENA.right) / 2,
  y: (ARENA.top + ARENA.bottom) / 2,
});

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const POLARITY = frozen({ violet: 1, amber: -1 });

export const CORE = frozen({
  radius: 13,
  speed: 332,
  response: 15,
  flipCooldown: 0.15,
  // A flip pressed during the cooldown is remembered this long, so the intent is not
  // silently dropped: it fires the first step the core is ready again.
  flipBuffer: 0.12,
  invulnerable: 1.8,
  trail: 16,
  fieldRadius: 74,
  // Losing a life shoves nearby threats away with this radius and force. The bullet
  // radius is wider so a shot already in flight cannot instantly finish the job.
  deathPushRadius: 200,
  deathClearRadius: 210,
  deathPushSpeed: 260,
});

export const LIVES = 3;

export const ENEMY = frozen({
  dart: { radius: 8, baseSpeed: 92, speedPerWave: 0.06, jitter: 24 },
  seeker: { radius: 13, speed: 106, speedPerWave: 8, turn: 4.4, orbit: 54 },
  wasp: { radius: 13, speed: 114, speedPerWave: 8, turn: 4.8, orbit: 54 },
  // Mines grow slowly on purpose: once there are a few of them, their threat is the
  // polarity choice, not raw speed. A slower climb keeps late waves readable.
  mine: { radius: 20, speed: 42, speedPerWave: 3, turn: 1.5 },
  bullet: {
    radius: 8,
    speed: 320,
    turn: 2.2,
    life: 4.4,
    // The pulse bullet is a wave-6+ threat, so it is deliberately slow to arm and
    // spawns a little further out. A player who just absorbed an enemy gets one clear
    // beat to read its colour and either flip to match it or move out of its lane.
    arm: 0.7,
    spawnGap: 68,
    maxAlive: 18,
  },
});

/** The danger ring around the nearest mine: absorbing inside it doubles the score. */
export const PULSE_RING = frozen({ radius: 156, warning: 0.65, closeCall: 1.35 });

export const SCORE = frozen({
  absorbBase: 10,
  ringMultiplier: 2,
  mineBase: 600,
  bulletBase: 5,
});

export const CHAIN = frozen({ window: 2.5, max: 8 });

export const WAVES = frozen({
  spawnSecondsPerWave: 2.5,
  // Late waves stop stretching forever: past wave 8 the spawn window stays 20 s and the
  // difficulty keeps climbing through spawn density, dart speed and mine count instead.
  maxWindow: 20,
  gap: 1.8,
  // The late-wave spawn floor is a readability budget: below ~0.6 s the spawns land
  // faster than the eye can name a polarity, so waves stop being a decision.
  minInterval: 0.62,
  maxEnemies: 44,
  ringCount: 18,
  ringRadius: 338,
  ringWarning: 1.7,
  /** Mines in the arena at once are capped here, however deep the run goes. */
  mineCap: 4,
  /** Progress gates: the first mine, the pulse bullet and the dart-storm cadence. */
  mineFirstWave: 3,
  mineEvery: 3,
  pulseBulletWave: 6,
  stormEvery: 5,
});

/**
 * The feel of a lost core and the messages around it. Keeping these together makes the
 * difference between a hit and a narrow escape easy to tune without hunting through
 * world.js for magic numbers.
 */
export const FEEDBACK = frozen({
  // A hit lands, freezes for a fraction of a second, then the world eases back in at
  // 18% speed. The pause is what makes the shake and the printed death reason readable.
  hitstop: 0.07,
  slowmo: 0.8,
  slowmoScale: 0.18,
  shake: 34,
  damageFlash: 1,
  damageFlashDecay: 2.2,
  shakeDecay: 38,
  deathReasonLife: 6,
  bannerLife: 1.6,
  waveBannerLife: 2,
  hintCooldown: 3,
  closeCallShake: 7,
  mineShake: 18,
});

export const COLORS = frozen({
  backdrop: '#0a0a12',
  field: '#0d0d1a',
  grid: '#17192e',
  violet: '#b46bff',
  amber: '#ffb347',
  danger: '#ff4d5a',
  dart: '#cfd6e6',
  white: '#f4f6ff',
  muted: '#7b82a8',
  dim: '#2a2c44',
  panel: '#0e0e1c',
  dark: '#08080f',
});

export const FONT = 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
export const MONO = 'ui-monospace, "SFMono-Regular", "DejaVu Sans Mono", Menlo, monospace';

/** Where the best score and the mute choice live between visits (this browser only). */
export const BEST_KEY = 'polarity-pulse.best';
export const MUTE_KEY = 'polarity-pulse.muted';

export const PHASE = frozen({
  start: 'start',
  playing: 'playing',
  paused: 'paused',
  gameover: 'gameover',
});
