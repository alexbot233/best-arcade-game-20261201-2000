// The game's rules and state machine, with no drawing in it. It owns the arena's
// population, the wave director, collisions, lives, death reasons and the deterministic
// screenshot scenes. main.js feeds it a fixed step and the movement vector; render.js
// paints whatever state it finds.
//
// One decision drives everything: your polarity. Matching enemies chase you, opposite
// enemies flee, and contact with an opposite one absorbs it. Mines are the exception:
// touch one at matching polarity to detonate it for a huge payout, or die.

import {
  ARENA,
  ARENA_CENTER,
  COLORS,
  CORE,
  ENEMY,
  FEEDBACK,
  LIVES,
  PHASE,
  POLARITY,
  PULSE_RING,
  WAVES,
} from './config.js';
import {
  TYPE,
  canFlip,
  createCore,
  distance,
  flipCore,
  makeBullet,
  makeDartAt,
  makeMine,
  makeSeeker,
  makeWasp,
  polarityColor,
  polarityName,
  resetCore,
  spawnEnemy as spawnEnemyAtEdge,
  spawnMine as spawnMineAtEdge,
  updateCore,
  updateEnemy,
} from './entities.js';
import { createScorebook } from './score.js';
import { dartSpeedScale, mineTarget, planWave, waveSubtitle } from './waves.js';

const TAU = Math.PI * 2;
const pad2 = (value) => String(value).padStart(2, '0');

export function createWorld(random, audio = null) {
  const core = createCore();
  const score = createScorebook();
  const book = score.book;

  const state = {
    phase: PHASE.start,
    time: 0,
    wave: 1,
    waveTime: 0,
    plan: planWave(1),
    nextEvent: 0,
    ringWarn: 0,
    ringWarned: false,
    ringSpawned: false,
    lives: LIVES,
    core,
    book,
    enemies: [],
    mines: [],
    bullets: [],
    particles: [],
    shocks: [],
    nearestMine: null,
    mineSequence: 0,
    lastDeath: '',
    deathLife: 0,
    shake: 0,
    slowmo: 0,
    hitstop: 0,
    damageFlash: 0,
    hintTimer: 0,
    banner: { title: '', sub: '', life: 0, max: 1 },
    muted: false,
  };

  function play(name, ...args) {
    if (audio === null) return;
    const method = audio[name];
    if (typeof method === 'function') method.apply(audio, args);
  }

  function clearArena() {
    state.enemies.length = 0;
    state.mines.length = 0;
    state.bullets.length = 0;
    state.particles.length = 0;
    state.shocks.length = 0;
    state.nearestMine = null;
  }

  function addParticles(x, y, color, count, speed, size = 3) {
    for (let index = 0; index < count; index += 1) {
      const angle = random.angle();
      const velocity = speed * random.range(0.18, 1);
      const life = random.range(0.3, 0.9);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life,
        max: life,
        color,
        size: random.range(1.4, size),
      });
    }
  }

  function addShock(x, y, color, maxLife = 0.8, width = 3) {
    state.shocks.push({ x, y, r: CORE.radius, life: maxLife, max: maxLife, color, width });
  }

  // ------------------------------------------------------------ title screen

  function buildTitleScene() {
    clearArena();
    resetCore(core);
    core.x = ARENA_CENTER.x;
    core.y = 548;
    core.polarity = POLARITY.violet;
    core.spin = 1.2;

    const specs = [
      { type: TYPE.seeker, x: 178, y: 292 },
      { type: TYPE.wasp, x: 1098, y: 264 },
      { type: TYPE.dart, x: 320, y: 548 },
      { type: TYPE.dart, x: 986, y: 566 },
      { type: TYPE.seeker, x: 238, y: 214 },
      { type: TYPE.wasp, x: 1040, y: 420 },
      { type: TYPE.dart, x: 486, y: 202 },
      { type: TYPE.dart, x: 820, y: 196 },
    ];
    for (const spec of specs) {
      let enemy;
      if (spec.type === TYPE.seeker) enemy = makeSeeker(spec.x, spec.y, 2, random);
      else if (spec.type === TYPE.wasp) enemy = makeWasp(spec.x, spec.y, 2, random);
      else enemy = makeDartAt(spec.x, spec.y, 26, 20, 2, random);
      enemy.x = spec.x;
      enemy.y = spec.y;
      enemy.homeX = spec.x;
      enemy.homeY = spec.y;
      enemy.phase = random.angle();
      state.enemies.push(enemy);
    }
    const showcaseMine = makeMine(1030, 548, 4, POLARITY.amber, random);
    showcaseMine.x = 1030;
    showcaseMine.y = 548;
    showcaseMine.vx = -6;
    showcaseMine.vy = -4;
    state.mines.push(showcaseMine);
    state.nearestMine = showcaseMine;
    score.reset();
    // The title keeps the real persisted best; a staged screenshot sets its own value
    // after this scene is built, so a player's history never leaks into a capture.
  }

  function animateTitle(dt) {
    for (const enemy of state.enemies) {
      enemy.age += dt;
      if (enemy.homeX !== undefined) {
        enemy.x = enemy.homeX + Math.sin(state.time * 0.55 + enemy.phase) * 5;
        enemy.y = enemy.homeY + Math.cos(state.time * 0.48 + enemy.phase) * 4;
      }
    }
    const mine = state.mines[0];
    if (mine !== undefined) {
      mine.age += dt;
      mine.x = 1030 + Math.sin(state.time * 0.4) * 6;
      mine.y = 548 + Math.cos(state.time * 0.5) * 4;
    }
    core.spin += dt * 1.2;
    core.fieldPhase += dt;
  }

  // ------------------------------------------------------------ waves

  function spawnMineNow() {
    const polarity = state.mineSequence % 2 === 0 ? POLARITY.violet : POLARITY.amber;
    state.mineSequence += 1;
    state.mines.push(spawnMineAtEdge(random, state.wave, polarity));
    updateNearestMine();
  }

  function spawnDartRing() {
    const count = WAVES.ringCount;
    const base = random.angle();
    const scale = dartSpeedScale(state.wave);
    for (let index = 0; index < count; index += 1) {
      const angle = base + (index / count) * TAU;
      const radius = WAVES.ringRadius + random.range(-10, 10);
      const x = ARENA_CENTER.x + Math.cos(angle) * radius;
      const y = ARENA_CENTER.y + Math.sin(angle) * radius;
      const inward = angle + Math.PI + random.range(-0.06, 0.06);
      const speed = 118 * scale;
      state.enemies.push(
        makeDartAt(x, y, Math.cos(inward) * speed, Math.sin(inward) * speed, state.wave, random),
      );
    }
    addShock(ARENA_CENTER.x, ARENA_CENTER.y, COLORS.dart, 0.6, 2);
    play('dart');
  }

  function emitPlanEvent(type) {
    if (state.enemies.length >= WAVES.maxEnemies) return;
    state.enemies.push(spawnEnemyAtEdge(type, random, state.wave));
  }

  function beginWave(wave) {
    state.wave = wave;
    state.waveTime = 0;
    state.plan = planWave(wave);
    state.nextEvent = 0;
    state.ringWarned = false;
    state.ringSpawned = false;
    state.ringWarn = 0;
    state.banner = {
      title: `WAVE ${pad2(wave)}`,
      sub: waveSubtitle(wave),
      life: FEEDBACK.waveBannerLife,
      max: FEEDBACK.waveBannerLife,
    };
    const target = mineTarget(wave);
    while (state.mines.length < target) spawnMineNow();
    play('wave');
  }

  function advanceSpawns() {
    const events = state.plan.events;
    while (state.nextEvent < events.length && state.waveTime >= events[state.nextEvent].at) {
      emitPlanEvent(events[state.nextEvent].type);
      state.nextEvent += 1;
    }
    const ringAt = state.plan.ringAt;
    if (ringAt !== null && !state.ringWarned && state.waveTime >= ringAt - WAVES.ringWarning) {
      state.ringWarned = true;
      state.ringWarn = WAVES.ringWarning;
      play('warning');
    }
    if (ringAt !== null && !state.ringSpawned && state.waveTime >= ringAt) {
      state.ringSpawned = true;
      state.ringWarn = 0;
      spawnDartRing();
    }
  }

  function updateNearestMine() {
    let nearest = null;
    let best = Infinity;
    for (const mine of state.mines) {
      if (mine.dead) continue;
      const d = distance(core, mine);
      if (d < best) {
        best = d;
        nearest = mine;
      }
    }
    state.nearestMine = nearest;
  }

  function insidePulseRing() {
    // Ask the live mine list rather than last frame's cached nearest, so a payout is
    // never awarded against a mine that already moved or detonated this step.
    for (const mine of state.mines) {
      if (!mine.dead && distance(core, mine) <= PULSE_RING.radius) return true;
    }
    return false;
  }

  // ------------------------------------------------------------ combat

  function loseLife(reason) {
    if (state.phase !== PHASE.playing || core.invuln > 0) return;
    state.lastDeath = reason;
    state.deathLife = FEEDBACK.deathReasonLife;
    state.lives = Math.max(0, state.lives - 1);
    core.invuln = CORE.invulnerable;
    state.hitstop = FEEDBACK.hitstop;
    state.slowmo = FEEDBACK.slowmo;
    state.shake = FEEDBACK.shake;
    state.damageFlash = FEEDBACK.damageFlash;
    score.breakChain('CORE BREACH');
    addParticles(core.x, core.y, COLORS.danger, 32, 280, 4);
    addParticles(core.x, core.y, COLORS.white, 14, 210, 3);
    addShock(core.x, core.y, COLORS.danger, 0.9, 5);
    addShock(core.x, core.y, COLORS.white, 0.55, 2);
    play('death');
    // The shockwave clears the immediate neighbourhood so the invulnerability matters.
    for (const enemy of state.enemies) {
      const d = distance(core, enemy);
      if (d < CORE.deathPushRadius) {
        const angle = Math.atan2(enemy.y - core.y, enemy.x - core.x);
        enemy.vx += Math.cos(angle) * CORE.deathPushSpeed;
        enemy.vy += Math.sin(angle) * CORE.deathPushSpeed;
        enemy.burn = 0;
      }
    }
    // Mines are heavy, but one parked on the core would turn the grace period into an
    // unavoidable second death. Shove them well clear too.
    for (const mine of state.mines) {
      if (mine.dead) continue;
      const d = distance(core, mine);
      if (d < CORE.deathPushRadius) {
        const angle = Math.atan2(mine.y - core.y, mine.x - core.x);
        const shove = CORE.deathPushSpeed * 1.3;
        mine.vx += Math.cos(angle) * shove;
        mine.vy += Math.sin(angle) * shove;
      }
    }
    for (const bullet of state.bullets) {
      if (distance(core, bullet) < CORE.deathClearRadius) bullet.dead = true;
    }
    if (state.lives === 0) {
      state.phase = PHASE.gameover;
      state.banner.life = 0;
      score.registerBest();
      play('gameOver');
    } else {
      state.banner = { title: 'CORE BREACH', sub: reason, life: FEEDBACK.bannerLife, max: FEEDBACK.bannerLife };
    }
  }

  function firePulseBullet(enemy) {
    if (state.bullets.length >= ENEMY.bullet.maxAlive) return;
    // Spawn clear of the core, then arm: the absorbed enemy becomes a visible charge
    // that gives the player a beat to dodge or flip to its colour.
    const dx = enemy.x - core.x;
    const dy = enemy.y - core.y;
    const d = Math.hypot(dx, dy) || 1;
    const gap = ENEMY.bullet.spawnGap;
    const x = enemy.x + (dx / d) * gap;
    const y = enemy.y + (dy / d) * gap;
    state.bullets.push(makeBullet(x, y, enemy.polarity, core.x, core.y, state.wave, random));
    play('bullet');
  }

  function absorbEnemy(enemy) {
    enemy.dead = true;
    const inRing = insidePulseRing();
    const result = score.addAbsorb(state.wave, inRing, enemy.x, enemy.y, polarityColor(enemy.polarity));
    addParticles(enemy.x, enemy.y, polarityColor(enemy.polarity), inRing ? 18 : 11, 190, 3);
    if (inRing) {
      // Make the doubled payout impossible to miss: a white burst, a coloured echo, a
      // small kick and the "CLOSE CALL ×2" callout held for the whole close-call timer.
      addParticles(enemy.x, enemy.y, COLORS.white, 10, 230, 3);
      addShock(enemy.x, enemy.y, COLORS.white, 0.62, 3);
      addShock(enemy.x, enemy.y, polarityColor(enemy.polarity), 0.46, 2);
      state.shake = Math.max(state.shake, FEEDBACK.closeCallShake);
      score.flash('CLOSE CALL ×2', COLORS.white, 0.9);
      play('closeCall');
    }
    play('absorb', result.chain);
    if (result.chainUp) play('chainUp', result.mult);
    if (state.wave >= WAVES.pulseBulletWave) firePulseBullet(enemy);
  }

  function hitEnemy(enemy, dt) {
    if (core.invuln > 0 || distance(core, enemy) > core.radius + enemy.radius) {
      // A burn only builds while the core is actually pinned in a same-polarity field.
      enemy.burn = Math.max(0, enemy.burn - dt * 2);
      return;
    }
    if (enemy.type === TYPE.dart) {
      // A dart is debris, not food: it only breaks the chain.
      enemy.dead = true;
      score.breakChain('DART HIT');
      addParticles(enemy.x, enemy.y, COLORS.dart, 8, 120, 2.4);
      addShock(enemy.x, enemy.y, COLORS.dart, 0.26, 1);
      play('dart');
      return;
    }
    if (enemy.polarity !== core.polarity) {
      absorbEnemy(enemy);
      return;
    }
    if (state.wave >= WAVES.pulseBulletWave) {
      enemy.burn += dt;
      if (enemy.burn >= 0.55) {
        const label = enemy.type === TYPE.seeker ? 'VIOLET SEEKER' : 'AMBER WASP';
        loseLife(`${label} HELD AT ${polarityName(core.polarity)} POLARITY`);
      }
    } else if (state.hintTimer <= 0) {
      state.hintTimer = FEEDBACK.hintCooldown;
      score.flash('SAME POLARITY: FLIP TO ABSORB', polarityColor(enemy.polarity), 1.2);
    }
  }

  function hitMine(mine) {
    if (core.invuln > 0) return;
    if (distance(core, mine) > core.radius + mine.radius) return;
    mine.dead = true;
    if (mine.polarity === core.polarity) {
      const result = score.addMine(state.wave, mine.x, mine.y, polarityColor(mine.polarity));
      addParticles(mine.x, mine.y, COLORS.white, 34, 300, 4.5);
      addParticles(mine.x, mine.y, polarityColor(mine.polarity), 20, 210, 3.5);
      addShock(mine.x, mine.y, COLORS.white, 0.9, 4);
      state.shake = Math.max(state.shake, FEEDBACK.mineShake);
      play('mine');
      if (result.chainUp) play('chainUp', result.mult);
    } else {
      addParticles(mine.x, mine.y, COLORS.danger, 30, 280, 4.5);
      addShock(mine.x, mine.y, COLORS.danger, 1.0, 5);
      loseLife(`${polarityName(mine.polarity)} MINE AT ${polarityName(core.polarity)} POLARITY`);
    }
  }

  function hitBullet(bullet) {
    if (bullet.arm > 0) return;
    if (core.invuln > 0) return;
    if (distance(core, bullet) > core.radius + bullet.radius) return;
    bullet.dead = true;
    if (bullet.polarity === core.polarity) {
      const gain = score.addBullet(state.wave, bullet.x, bullet.y, polarityColor(bullet.polarity));
      addParticles(bullet.x, bullet.y, polarityColor(bullet.polarity), 10, 150, 2.5);
      play('neutralize');
      return gain;
    }
    addParticles(bullet.x, bullet.y, COLORS.danger, 16, 210, 3);
    loseLife('PULSE BULLET AT WRONG POLARITY');
    return 0;
  }

  // ------------------------------------------------------------ update

  function updateEnemies(dt) {
    for (let index = state.enemies.length - 1; index >= 0; index -= 1) {
      const enemy = state.enemies[index];
      updateEnemy(enemy, dt, core, state.wave);
      if (enemy.dead) {
        state.enemies.splice(index, 1);
        continue;
      }
      hitEnemy(enemy, dt);
      if (state.phase !== PHASE.playing) return;
      if (enemy.dead) state.enemies.splice(index, 1);
    }
  }

  function updateMines(dt) {
    for (let index = state.mines.length - 1; index >= 0; index -= 1) {
      const mine = state.mines[index];
      updateEnemy(mine, dt, core, state.wave);
      if (mine.dead) {
        state.mines.splice(index, 1);
        continue;
      }
      hitMine(mine);
      if (mine.dead) state.mines.splice(index, 1);
    }
  }

  function updateBullets(dt) {
    for (let index = state.bullets.length - 1; index >= 0; index -= 1) {
      const bullet = state.bullets[index];
      updateEnemy(bullet, dt, core, state.wave);
      if (bullet.dead) {
        state.bullets.splice(index, 1);
        continue;
      }
      hitBullet(bullet);
      if (bullet.dead) state.bullets.splice(index, 1);
    }
  }

  function updateParticles(dt) {
    for (let index = state.particles.length - 1; index >= 0; index -= 1) {
      const particle = state.particles[index];
      particle.life -= dt;
      if (particle.life <= 0) {
        state.particles.splice(index, 1);
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.97;
      particle.vy *= 0.97;
    }
    for (let index = state.shocks.length - 1; index >= 0; index -= 1) {
      const shock = state.shocks[index];
      shock.life -= dt;
      shock.r += dt * 430;
      if (shock.life <= 0) state.shocks.splice(index, 1);
    }
  }

  function updateBanner(dt) {
    if (state.banner.life > 0) state.banner.life = Math.max(0, state.banner.life - dt);
    if (state.hintTimer > 0) state.hintTimer = Math.max(0, state.hintTimer - dt);
    if (state.deathLife > 0) state.deathLife = Math.max(0, state.deathLife - dt);
    state.ringWarn = Math.max(0, state.ringWarn - dt);
    state.damageFlash = Math.max(0, state.damageFlash - dt * FEEDBACK.damageFlashDecay);
  }

  function decayShake(dt) {
    state.shake = Math.max(0, state.shake - dt * FEEDBACK.shakeDecay);
  }

  function update(dt, move = { x: 0, y: 0 }) {
    state.time += dt;
    if (state.phase === PHASE.start) {
      score.tick(dt);
      animateTitle(dt);
      return;
    }
    if (state.phase === PHASE.gameover) {
      score.tick(dt);
      updateParticles(dt);
      updateBanner(dt);
      decayShake(dt);
      updateNearestMine();
      return;
    }
    if (state.phase !== PHASE.playing) return;

    score.tick(dt);
    updateBanner(dt);
    decayShake(dt);
    if (state.hitstop > 0) {
      // Hold the whole simulation for a few real frames after a core is lost. Particles
      // and the red flash still move, so the hit reads as an impact rather than a stall.
      state.hitstop = Math.max(0, state.hitstop - dt);
      updateParticles(dt);
      return;
    }
    let simDt = dt;
    if (state.slowmo > 0) {
      state.slowmo = Math.max(0, state.slowmo - dt);
      simDt = dt * FEEDBACK.slowmoScale;
    }

    state.waveTime += simDt;
    advanceSpawns();
    if (state.waveTime >= state.plan.window + WAVES.gap && state.phase === PHASE.playing) {
      beginWave(state.wave + 1);
    }

    updateCore(core, move.x, move.y, simDt);
    if (core.flipBuffer > 0 && canFlip(core)) applyFlip();
    updateEnemies(simDt);
    // The final hit ends the run inside updateEnemies: let the burst finish this frame
    // instead of moving mines and bullets after the game-over card is already up.
    if (state.phase !== PHASE.playing) {
      updateParticles(dt);
      return;
    }
    updateMines(simDt);
    updateBullets(simDt);
    updateParticles(dt);
    updateNearestMine();
  }

  // ------------------------------------------------------------ actions and shots

  function startGame() {
    score.reset();
    clearArena();
    resetCore(core);
    state.phase = PHASE.playing;
    state.time = 0;
    state.lives = LIVES;
    state.lastDeath = '';
    state.deathLife = 0;
    state.shake = 0;
    state.slowmo = 0;
    state.hitstop = 0;
    state.damageFlash = 0;
    state.hintTimer = 0;
    state.mineSequence = 0;
    state.ringWarn = 0;
    beginWave(1);
    play('start');
  }

  function pause() {
    if (state.phase === PHASE.playing) state.phase = PHASE.paused;
  }

  function resume() {
    if (state.phase === PHASE.paused) state.phase = PHASE.playing;
  }

  /** Flip now, with the burst that tells the eye the field changed. */
  function applyFlip() {
    core.flipBuffer = 0;
    const polarity = flipCore(core);
    addParticles(core.x, core.y, polarityColor(polarity), 8, 110, 2.5);
    addShock(core.x, core.y, polarityColor(polarity), 0.28, 1.5);
    play('flip', polarity);
    return true;
  }

  function flipPolarity() {
    if (state.phase !== PHASE.playing) return false;
    if (!canFlip(core)) {
      // Remember a press made a hair early instead of swallowing it. It fires on the
      // first simulated step the cooldown allows, still before that step's collisions.
      core.flipBuffer = CORE.flipBuffer;
      return false;
    }
    return applyFlip();
  }

  /** Place a frozen entity at a chosen point with a short backwards trail, for the play shot. */
  function place(entity, x, y, vx, vy, age = 1.5) {
    entity.x = x;
    entity.y = y;
    entity.vx = vx;
    entity.vy = vy;
    entity.age = age;
    entity.dead = false;
    entity.burn = 0;
    entity.trail.length = 0;
    for (let back = 5; back >= 1; back -= 1) {
      entity.trail.push({ x: x - vx * 0.018 * back, y: y - vy * 0.018 * back });
    }
    return entity;
  }

  function setupPlayShot() {
    state.phase = PHASE.playing;
    state.time = 11.7;
    state.wave = 3;
    state.waveTime = 2.35;
    state.plan = planWave(3);
    state.nextEvent = 0;
    state.lives = 3;
    state.lastDeath = '';
    state.deathLife = 0;
    state.shake = 0;
    state.slowmo = 0;
    state.hitstop = 0;
    state.damageFlash = 0;
    state.ringWarn = 0;
    state.banner = { title: '', sub: '', life: 0, max: 1 };
    score.reset();
    book.score = 2480;
    book.best = 12860;
    book.chain = 4;
    book.chainTimer = 1.7;
    book.peak = 5;
    book.bump = 0.25;
    book.closeCall = PULSE_RING.closeCall;
    book.closeCallText = 'CLOSE CALL ×2';
    book.flash = { text: '', color: COLORS.white, life: 0, max: 1 };

    resetCore(core);
    core.x = 742;
    core.y = 424;
    book.popups.push({
      x: 566,
      y: 334,
      text: '+240',
      color: COLORS.white,
      life: 0.9,
      max: 0.9,
      size: 20,
    });
    core.polarity = POLARITY.violet;
    core.spin = 1.4;
    core.fieldPhase = 0.8;
    core.invuln = 0;
    core.trail.length = 0;
    for (let back = 10; back >= 1; back -= 1) {
      core.trail.push({ x: core.x - back * 6.5, y: core.y + back * 2.1 });
    }

    const mine = place(makeMine(852, 372, 3, POLARITY.amber, random), 852, 372, 10, 5, 3.1);
    mine.polarity = POLARITY.amber;
    state.mines.push(mine);
    state.nearestMine = mine;

    const seekerA = place(makeSeeker(548, 318, 3, random), 548, 318, 150, 80, 2.4);
    const seekerB = place(makeSeeker(1016, 214, 3, random), 1016, 214, -120, 110, 1.8);
    const waspA = place(makeWasp(906, 548, 3, random), 906, 548, 96, 78, 2.0);
    const waspB = place(makeWasp(410, 552, 3, random), 410, 552, 84, -70, 1.4);
    state.enemies.push(seekerA, seekerB, waspA, waspB);

    const dartSpecs = [
      [306, 268, 110, 80],
      [1008, 620, -95, -60],
      [620, 208, 20, 120],
      [1150, 428, -120, 12],
      [250, 560, 90, -40],
      [760, 614, -20, -110],
      [120, 420, 130, 20],
    ];
    for (const [x, y, vx, vy] of dartSpecs) {
      state.enemies.push(place(makeDartAt(x, y, vx, vy, 3, random), x, y, vx, vy, 1.2));
    }

    addParticles(core.x - 6, core.y + 6, COLORS.violet, 9, 70, 2.2);
    state.nearestMine = mine;
  }

  function setupEndShot() {
    state.phase = PHASE.gameover;
    state.time = 27.4;
    state.wave = 7;
    state.lives = 0;
    state.waveTime = 0;
    state.shake = 0;
    state.slowmo = 0;
    state.hitstop = 0;
    state.damageFlash = 0;
    state.ringWarn = 0;
    state.banner = { title: '', sub: '', life: 0, max: 1 };
    state.lastDeath = 'AMBER MINE AT VIOLET POLARITY';
    state.deathLife = 99;
    score.reset();
    book.score = 18420;
    book.best = 23110;
    book.chain = 0;
    book.chainTimer = 0;
    book.peak = 6;
    book.bump = 0;
    book.closeCall = 0;
    book.closeCallText = '';
    book.flash = { text: '', color: COLORS.white, life: 0, max: 1 };
    book.newBest = false;

    resetCore(core);
    core.x = 596;
    core.y = 414;
    core.polarity = POLARITY.violet;
    core.invuln = 0;
    core.trail.length = 0;
    for (let back = 8; back >= 1; back -= 1) {
      core.trail.push({ x: core.x - back * 5, y: core.y + back * 1.6 });
    }

    const mine = place(makeMine(708, 486, 7, POLARITY.amber, random), 708, 486, -12, -6, 2.7);
    state.mines.push(mine);

    state.enemies.push(place(makeSeeker(310, 300, 7, random), 310, 300, 80, 60, 1.5));
    state.enemies.push(place(makeWasp(1000, 336, 7, random), 1000, 336, -100, 40, 1.1));
    state.enemies.push(place(makeDartAt(1020, 590, -90, -40, 7, random), 1020, 590, -90, -40, 1.0));
    state.enemies.push(place(makeDartAt(430, 590, 60, -80, 7, random), 430, 590, 60, -80, 0.9));

    addParticles(core.x, core.y, COLORS.danger, 26, 250, 4);
    addParticles(core.x, core.y, COLORS.white, 14, 160, 3);
    state.shocks.push({ x: core.x, y: core.y, r: 36, life: 0.55, max: 0.9, color: COLORS.danger, width: 4 });
    state.nearestMine = null;
  }

  function stageShot(name) {
    clearArena();
    resetCore(core);
    if (name === 'play') {
      setupPlayShot();
    } else if (name === 'end') {
      setupEndShot();
    } else {
      state.phase = PHASE.start;
      state.time = 2.6;
      state.wave = 1;
      state.lives = LIVES;
      state.lastDeath = '';
      state.deathLife = 0;
      state.shake = 0;
      state.slowmo = 0;
      state.hitstop = 0;
      state.damageFlash = 0;
      state.banner = { title: '', sub: '', life: 0, max: 1 };
      buildTitleScene();
      // A screenshot is a fixed scene: set the shown best explicitly instead of reading
      // whatever this browser happens to have stored from an earlier session.
      book.best = 12860;
      book.newBest = false;
    }
  }

  buildTitleScene();

  return {
    state,
    update,
    startGame,
    pause,
    resume,
    flipPolarity,
    stageShot,
    score,
  };
}
