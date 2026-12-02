// Keyboard and pointer input. Held keys give a movement vector (normalised, so diagonals
// are not faster); one-shot presses are queued as bit flags and taken once per frame, so
// a press between two frames is never lost and never counted twice. The canvas click is a
// flip during play and a start on the title or game-over screen.

export const ACTION_CONFIRM = 1;
export const ACTION_FLIP = 2;
export const ACTION_MUTE = 4;
export const ACTION_PAUSE = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const FLIP = new Set(['Space']);
const CONFIRM = new Set(['Enter', 'NumpadEnter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  const held = new Set();
  let actions = 0;

  function setHeld(code, down) {
    if (down) held.add(code);
    else held.delete(code);
  }

  window.addEventListener('keydown', (event) => {
    if (FLIP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM | ACTION_FLIP;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)) {
      setHeld(event.code, true);
    } else {
      return;
    }
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    setHeld(event.code, false);
  });

  // A key released while the tab is hidden never sends keyup: let go of everything
  // whenever focus can have moved away. Both events are needed because some browsers
  // fire only one of them when switching tabs or apps.
  function releaseHeldKeys() {
    held.clear();
  }
  window.addEventListener('blur', releaseHeldKeys);
  window.addEventListener('pagehide', releaseHeldKeys);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releaseHeldKeys();
  });

  target.addEventListener('pointerdown', (event) => {
    // Only the primary button flips: a right-click should not cost a deliberate action.
    if (event.button !== 0) return;
    event.preventDefault();
    actions |= ACTION_CONFIRM | ACTION_FLIP;
  });

  // The canvas is a game surface, not a document: suppress the browser menu on it.
  target.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** The held movement as a unit vector; {x:0, y:0} when still or when opposites cancel. */
    move() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        if (LEFT.has(code)) x -= 1;
        else if (RIGHT.has(code)) x += 1;
        else if (UP.has(code)) y -= 1;
        else if (DOWN.has(code)) y += 1;
      }
      const length = Math.hypot(x, y);
      if (length > 0) {
        x /= length;
        y /= length;
      }
      return { x, y };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
