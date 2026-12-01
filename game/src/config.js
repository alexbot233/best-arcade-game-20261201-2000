// Every tuning number, colour and phase name in one place. The playfield is a fixed
// 1280x720 logical arena; the renderer scales it to the window, so no rule depends on
// the screen size. Nothing here reads the network: the whole game is drawn from code.

export const FIELD = { width: 1280, height: 720 };

/** The playing field inside the frame, clear of the top HUD and the bottom status line. */
export const ARENA = { left: 56, right: 1224, top: 144, bottom: 668 };
export const ARENA_CENTER = {
  x: (ARENA.left + ARENA.right) / 2,
  y: (ARENA.top + ARENA.bottom) / 2,
};

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const POLARITY = { violet: 1, amber: -1 };

export const CORE = {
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
};

export const LIVES = 3;

export const ENEMY = {
  dart: { radius: 8, baseSpeed: 92, speedPerWave: 0.06, jitter: 24 },
  seeker: { radius: 13, speed: 106, speedPerWave: 8, turn: 4.4, orbit: 54 },
  wasp: { radius: 13, speed: 114, speedPerWave: 8, turn: 4.8, orbit: 54 },
  // Mines grow slowly on purpose: once there are a few of them, their threat is the
  // polarity choice, not raw speed. A slower climb keeps late waves readable.
  mine: { radius: 20, speed: 42, speedPerWave: 3, turn: 1.5 },
  bullet: { radius: 8, speed: 320, turn: 2.2, life: 4.4, arm: 0.55, spawnGap: 58 },
};

/** The danger ring around the nearest mine: absorbing inside it doubles the score. */
export const PULSE_RING = { radius: 148, warning: 0.65, closeCall: 1.35 };

export const SCORE = {
  absorbBase: 10,
  ringMultiplier: 2,
  mineBase: 600,
  bulletBase: 5,
};

export const CHAIN = { window: 2.5, max: 8 };

export const WAVES = {
  spawnSecondsPerWave: 2.5,
  // Late waves stop stretching forever: past wave 8 the spawn window stays 20 s and the
  // difficulty keeps climbing through spawn density, dart speed and mine count instead.
  maxWindow: 20,
  gap: 1.8,
  maxEnemies: 44,
  ringCount: 18,
  ringRadius: 338,
  ringWarning: 1.7,
};

export const COLORS = {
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
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
export const MONO = 'ui-monospace, "SFMono-Regular", "DejaVu Sans Mono", Menlo, monospace';

/** Where the best score and the mute choice live between visits (this browser only). */
export const BEST_KEY = 'polarity-pulse.best';
export const MUTE_KEY = 'polarity-pulse.muted';

export const PHASE = {
  start: 'start',
  playing: 'playing',
  paused: 'paused',
  gameover: 'gameover',
};
