// Boot and the one loop. Input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one) and the renderer paints what is
// there. Screens: title, playing, paused, game over. Restart is one press, no delay.
//
// ?seed=N fixes the wave plans. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a capture.

import { PHASE, STEP } from './config.js';
import { createAudio } from './audio.js';
import {
  ACTION_CONFIRM,
  ACTION_FLIP,
  ACTION_MUTE,
  ACTION_PAUSE,
  createInput,
} from './input.js';
import { createRandom } from './random.js';
import { createRenderer } from './render.js';
import { createWorld } from './world.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;
const MAX_STEPS = 8;

const params = new URLSearchParams(window.location.search);
const SHOT_NAMES = new Set(['start', 'play', 'end']);
const requestedShot = params.get('shot');
const shot = requestedShot !== null && SHOT_NAMES.has(requestedShot) ? requestedShot : null;
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam >>> 0 : Math.floor(Math.random() * 4294967296) >>> 0;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const world = createWorld(createRandom(seed), audio);
const renderer = createRenderer(canvas);

function announce(message) {
  if (status !== null) status.textContent = message;
}

function runShot(name) {
  world.stageShot(name);
  // A capture must not inherit a browser's saved mute choice: the title's sound line is
  // part of the fixed scene, so seed 1 paints the same pixels on every machine.
  world.state.muted = false;
  let painted = 0;
  function paint() {
    renderer.draw(world.state);
    painted += 1;
    if (painted < 2) {
      window.requestAnimationFrame(paint);
    } else {
      window.__shotReady = true;
    }
  }
  window.requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();
  let lastPhase = world.state.phase;
  let lastLives = world.state.lives;
  let lastWave = world.state.wave;

  function handleActions(actions) {
    if (actions & ACTION_MUTE) {
      audio.toggleMute();
      world.state.muted = audio.isMuted();
    }
    const phase = world.state.phase;
    if (phase === PHASE.start || phase === PHASE.gameover) {
      if (actions & ACTION_CONFIRM) {
        audio.unlock();
        world.startGame();
        accumulator = 0;
        lastWave = world.state.wave;
        announce(`Wave 1. ${world.state.lives} cores.`);
      }
      return;
    }
    if (phase === PHASE.playing) {
      if (actions & ACTION_PAUSE) {
        world.pause();
        announce('Paused.');
      } else if (actions & ACTION_FLIP) {
        audio.unlock();
        world.flipPolarity();
      }
      return;
    }
    if (phase === PHASE.paused && actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
      world.resume();
      accumulator = 0;
      announce('Playing.');
    }
  }

  function watchPhase() {
    const phase = world.state.phase;
    if (phase !== lastPhase) {
      if (phase === PHASE.gameover) {
        announce(`Game over at wave ${world.state.wave}. Final score ${world.state.book.score}. Best ${world.state.book.best}. Press Enter to restart.`);
      } else if (phase === PHASE.paused) {
        announce('Paused.');
      }
      lastPhase = phase;
    }
    if (world.state.wave !== lastWave) {
      if (world.state.phase === PHASE.playing) {
        announce(`Wave ${world.state.wave}. ${world.state.lives} cores.`);
      }
      lastWave = world.state.wave;
    }
    if (world.state.lives !== lastLives) {
      // Announce a lost core only; a restart raises the count back to three and has its
      // own "Wave 1" message, so it must not masquerade as a hit.
      if (world.state.lives < lastLives && world.state.lives > 0) {
        const reason = world.state.lastDeath === '' ? '' : ` ${world.state.lastDeath}.`;
        announce(`Core hit. ${world.state.lives} cores left.${reason}`);
      }
      lastLives = world.state.lives;
    }
  }

  function frame(now) {
    window.requestAnimationFrame(frame);
    const raw = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions(input.takeActions());
    world.state.muted = audio.isMuted();

    const phase = world.state.phase;
    if (phase === PHASE.playing || phase === PHASE.start) {
      accumulator += raw;
      let steps = 0;
      while (accumulator >= STEP && steps < MAX_STEPS) {
        world.update(STEP, input.move());
        accumulator -= STEP;
        steps += 1;
        const next = world.state.phase;
        if (next !== PHASE.playing && next !== PHASE.start) break;
      }
      if (steps === MAX_STEPS) accumulator = 0;
    } else if (phase === PHASE.gameover) {
      accumulator = 0;
      world.update(raw, { x: 0, y: 0 });
    } else {
      accumulator = 0;
    }

    watchPhase();
    renderer.draw(world.state);
  }

  // Leaving the tab pauses a running game rather than letting the arena run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.state.phase === PHASE.playing) world.pause();
  });

  announce('POLARITY PULSE. Press Enter or click to start.');
  window.requestAnimationFrame(frame);
}

if (shot !== null) runShot(shot);
else runGame();
