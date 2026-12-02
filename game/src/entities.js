// The things that live in the arena: your core, pale darts, violet seekers, amber
// wasps, striped neutron mines and pulse bullets. This file owns their shapes, their
// steering and their trails; world.js decides what a collision means. Everything is a
// plain object so the simulation stays allocation-light and easy to follow.

import { ARENA, ARENA_CENTER, COLORS, CORE, ENEMY, POLARITY } from './config.js';

const TAU = Math.PI * 2;

export const TYPE = {
  dart: 'dart',
  seeker: 'seeker',
  wasp: 'wasp',
  mine: 'mine',
  bullet: 'bullet',
};

export function polarityColor(polarity) {
  return polarity === POLARITY.violet ? COLORS.violet : COLORS.amber;
}

export function polarityName(polarity) {
  return polarity === POLARITY.violet ? 'VIOLET' : 'AMBER';
}

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function createCore() {
  return {
    x: ARENA_CENTER.x,
    y: ARENA_CENTER.y,
    vx: 0,
    vy: 0,
    radius: CORE.radius,
    polarity: POLARITY.violet,
    flipTimer: 0,
    flipBuffer: 0,
    invuln: 0,
    spin: 0,
    fieldPhase: 0,
    trail: [],
  };
}

export function resetCore(core) {
  core.x = ARENA_CENTER.x;
  core.y = ARENA_CENTER.y;
  core.vx = 0;
  core.vy = 0;
  core.radius = CORE.radius;
  core.polarity = POLARITY.violet;
  core.flipTimer = 0;
  core.flipBuffer = 0;
  core.invuln = 0;
  core.spin = 0;
  core.fieldPhase = 0;
  core.trail.length = 0;
}

export function canFlip(core) {
  return core.flipTimer <= 0;
}

export function flipCore(core) {
  core.polarity = -core.polarity;
  core.flipTimer = CORE.flipCooldown;
  return core.polarity;
}

function pushTrail(entity, max, step) {
  const trail = entity.trail;
  const last = trail[trail.length - 1];
  // Compare squared distances: the trail is updated every step, so avoid a square root.
  const dx = last === undefined ? Infinity : last.x - entity.x;
  const dy = last === undefined ? Infinity : last.y - entity.y;
  if (dx * dx + dy * dy >= step * step) {
    trail.push({ x: entity.x, y: entity.y });
    if (trail.length > max) trail.shift();
  }
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** True once an entity has wandered this far past any edge of the arena. */
function outsideArena(entity, margin) {
  return (
    entity.x < ARENA.left - margin ||
    entity.x > ARENA.right + margin ||
    entity.y < ARENA.top - margin ||
    entity.y > ARENA.bottom + margin
  );
}

/** Move the core with a smooth exponential response; movement answers on the same frame. */
export function updateCore(core, moveX, moveY, dt) {
  core.flipTimer = Math.max(0, core.flipTimer - dt);
  core.flipBuffer = Math.max(0, core.flipBuffer - dt);
  core.invuln = Math.max(0, core.invuln - dt);
  core.spin += dt;
  core.fieldPhase += dt * 1.4;
  const response = 1 - Math.exp(-CORE.response * dt);
  core.vx += (moveX * CORE.speed - core.vx) * response;
  core.vy += (moveY * CORE.speed - core.vy) * response;
  core.x = clamp(core.x + core.vx * dt, ARENA.left + core.radius, ARENA.right - core.radius);
  core.y = clamp(core.y + core.vy * dt, ARENA.top + core.radius, ARENA.bottom - core.radius);
  pushTrail(core, CORE.trail, 7);
}

/** A spawn point just outside one of the arena's four edges. */
function edgePoint(random) {
  const side = random.int(0, 3);
  const alongX = random.range(ARENA.left + 40, ARENA.right - 40);
  const alongY = random.range(ARENA.top + 36, ARENA.bottom - 36);
  if (side === 0) return { x: ARENA.left - 16, y: alongY };
  if (side === 1) return { x: ARENA.right + 16, y: alongY };
  if (side === 2) return { x: alongX, y: ARENA.top - 16 };
  return { x: alongX, y: ARENA.bottom + 16 };
}

function dartSpeed(wave) {
  const scale = 1 + ENEMY.dart.speedPerWave * (wave - 1);
  return ENEMY.dart.baseSpeed * scale;
}

export function makeDartAt(x, y, vx, vy, wave, random) {
  return {
    type: TYPE.dart,
    x,
    y,
    vx,
    vy,
    radius: ENEMY.dart.radius,
    polarity: 0,
    speed: Math.hypot(vx, vy),
    spin: random.range(-4, 4),
    phase: random.angle(),
    age: 0,
    burn: 0,
    dead: false,
    trail: [],
    wave,
  };
}

export function makeDart(x, y, wave, random) {
  const angle = Math.atan2(ARENA_CENTER.y - y, ARENA_CENTER.x - x) + random.range(-0.42, 0.42);
  const speed = dartSpeed(wave) + random.range(0, ENEMY.dart.jitter);
  return makeDartAt(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, wave, random);
}

export function makeSeeker(x, y, wave, random) {
  const speed = ENEMY.seeker.speed + ENEMY.seeker.speedPerWave * wave;
  const angle = Math.atan2(ARENA_CENTER.y - y, ARENA_CENTER.x - x) + random.range(-0.4, 0.4);
  return {
    type: TYPE.seeker,
    x,
    y,
    vx: Math.cos(angle) * speed * 0.7,
    vy: Math.sin(angle) * speed * 0.7,
    radius: ENEMY.seeker.radius,
    polarity: POLARITY.violet,
    speed,
    spin: random.range(-2, 2),
    phase: random.angle(),
    age: 0,
    burn: 0,
    dead: false,
    trail: [],
    wave,
  };
}

export function makeWasp(x, y, wave, random) {
  const speed = ENEMY.wasp.speed + ENEMY.wasp.speedPerWave * wave;
  const angle = Math.atan2(ARENA_CENTER.y - y, ARENA_CENTER.x - x) + random.range(-0.4, 0.4);
  return {
    type: TYPE.wasp,
    x,
    y,
    vx: Math.cos(angle) * speed * 0.7,
    vy: Math.sin(angle) * speed * 0.7,
    radius: ENEMY.wasp.radius,
    polarity: POLARITY.amber,
    speed,
    spin: random.range(-2, 2),
    phase: random.angle(),
    age: 0,
    burn: 0,
    dead: false,
    trail: [],
    wave,
  };
}

export function makeMine(x, y, wave, polarity, random) {
  const speed = ENEMY.mine.speed + ENEMY.mine.speedPerWave * wave;
  const angle = Math.atan2(ARENA_CENTER.y - y, ARENA_CENTER.x - x) + random.range(-0.5, 0.5);
  return {
    type: TYPE.mine,
    x,
    y,
    vx: Math.cos(angle) * speed * 0.5,
    vy: Math.sin(angle) * speed * 0.5,
    radius: ENEMY.mine.radius,
    polarity,
    speed,
    spin: random.range(-1, 1),
    phase: random.angle(),
    age: 0,
    burn: 0,
    dead: false,
    trail: [],
    wave,
  };
}

export function makeBullet(x, y, polarity, targetX, targetY, wave, random) {
  const angle = Math.atan2(targetY - y, targetX - x);
  const speed = ENEMY.bullet.speed;
  return {
    type: TYPE.bullet,
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: ENEMY.bullet.radius,
    polarity,
    speed,
    spin: random.range(-7, 7),
    phase: random.angle(),
    age: 0,
    life: ENEMY.bullet.life,
    arm: ENEMY.bullet.arm,
    maxArm: ENEMY.bullet.arm,
    burn: 0,
    dead: false,
    trail: [],
    wave,
  };
}

/** Spawn a seeker, wasp or dart at a random edge, already heading into the arena. */
export function spawnEnemy(type, random, wave) {
  const point = edgePoint(random);
  if (type === TYPE.seeker) return makeSeeker(point.x, point.y, wave, random);
  if (type === TYPE.wasp) return makeWasp(point.x, point.y, wave, random);
  return makeDart(point.x, point.y, wave, random);
}

/** Spawn a mine at a random edge with the given polarity. */
export function spawnMine(random, wave, polarity) {
  const point = edgePoint(random);
  return makeMine(point.x, point.y, wave, polarity, random);
}

/** One fixed step of an enemy's steering and drift. The world applies the collisions. */
export function updateEnemy(enemy, dt, player, wave) {
  enemy.age += dt;
  const stats = ENEMY[enemy.type] ?? ENEMY.dart;

  if (enemy.type === TYPE.dart) {
    // Darts drift toward the middle of the arena, curving a little as they go.
    const swirl = Math.sin(enemy.age * 1.7 + enemy.phase) * 7;
    const length = Math.hypot(enemy.vx, enemy.vy) || 1;
    const ax = (-enemy.vy / length) * swirl;
    const ay = (enemy.vx / length) * swirl;
    enemy.vx += ax * dt;
    enemy.vy += ay * dt;
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    if (enemy.age > 16 || outsideArena(enemy, 170)) {
      enemy.dead = true;
    }
  } else if (enemy.type === TYPE.seeker || enemy.type === TYPE.wasp) {
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const d = Math.hypot(dx, dy) || 1;
    const dirX = dx / d;
    const dirY = dy / d;
    const matching = enemy.polarity === player.polarity;
    const sign = matching ? 1 : -0.92;
    let targetX = dirX * enemy.speed * sign;
    let targetY = dirY * enemy.speed * sign;
    if (matching && d < stats.orbit) {
      // Same polarity: the pull becomes an orbit, so it brushes you instead of sticking.
      targetX += -dirY * enemy.speed * 0.6;
      targetY += dirX * enemy.speed * 0.6;
    }
    const response = 1 - Math.exp(-stats.turn * dt);
    enemy.vx += (targetX - enemy.vx) * response;
    enemy.vy += (targetY - enemy.vy) * response;
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    // Keep a fleeing enemy in the game: it turns back at the arena's outer margin.
    const margin = 90;
    if (enemy.x < ARENA.left - margin) {
      enemy.x = ARENA.left - margin;
      enemy.vx = Math.abs(enemy.vx) + enemy.speed * 0.4;
    } else if (enemy.x > ARENA.right + margin) {
      enemy.x = ARENA.right + margin;
      enemy.vx = -Math.abs(enemy.vx) - enemy.speed * 0.4;
    }
    if (enemy.y < ARENA.top - margin) {
      enemy.y = ARENA.top - margin;
      enemy.vy = Math.abs(enemy.vy) + enemy.speed * 0.4;
    } else if (enemy.y > ARENA.bottom + margin) {
      enemy.y = ARENA.bottom + margin;
      enemy.vy = -Math.abs(enemy.vy) - enemy.speed * 0.4;
    }
  } else if (enemy.type === TYPE.mine) {
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const d = Math.hypot(dx, dy) || 1;
    const wobble = Math.sin(enemy.age * 1.1 + enemy.phase) * 0.16;
    const targetX = ((dx / d) * enemy.speed) + (-dy / d) * enemy.speed * wobble;
    const targetY = ((dy / d) * enemy.speed) + (dx / d) * enemy.speed * wobble;
    const response = 1 - Math.exp(-stats.turn * dt);
    enemy.vx += (targetX - enemy.vx) * response;
    enemy.vy += (targetY - enemy.vy) * response;
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    enemy.x = clamp(enemy.x, ARENA.left - 40, ARENA.right + 40);
    enemy.y = clamp(enemy.y, ARENA.top - 40, ARENA.bottom + 40);
  } else if (enemy.type === TYPE.bullet) {
    if (enemy.arm > 0) {
      // A short, visible fuse: the bullet cannot touch you until it has finished forming.
      enemy.arm = Math.max(0, enemy.arm - dt);
      if (enemy.arm === 0) enemy.age = 0;
      return;
    }
    if (enemy.age < 0.55) {
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const d = Math.hypot(dx, dy) || 1;
      const wantedX = (dx / d) * enemy.speed;
      const wantedY = (dy / d) * enemy.speed;
      const response = 1 - Math.exp(-ENEMY.bullet.turn * dt);
      enemy.vx += (wantedX - enemy.vx) * response;
      enemy.vy += (wantedY - enemy.vy) * response;
    }
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    if (enemy.age > enemy.life || outsideArena(enemy, 60)) {
      enemy.dead = true;
    }
  }

  pushTrail(enemy, enemy.type === TYPE.bullet ? 9 : 6, enemy.type === TYPE.bullet ? 10 : 9);
}

export { TAU };
