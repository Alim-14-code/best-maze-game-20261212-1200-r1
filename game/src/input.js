// Keyboard and mouse input. Held directions queue up so movement answers
// at once and never drops a turn; clicks are reported in logical canvas
// coordinates for the caller to turn into pathfinding or button presses.

import { VIEW } from './config.js';
import { DIRS } from './maze.js';

const KEY_TO_DIR = {
  ArrowNorth: 0, ArrowUp: 0, KeyW: 0,
  ArrowRight: 1, KeyD: 1,
  ArrowDown: 2, KeyS: 2,
  ArrowLeft: 3, KeyA: 3,
};

export function createInput(canvas, handlers) {
  const held = [];
  let hover = null;

  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  };

  window.addEventListener('keydown', (event) => {
    if (event.code in KEY_TO_DIR) {
      event.preventDefault();
      const dir = DIRS[KEY_TO_DIR[event.code]];
      if (!held.includes(dir)) held.push(dir);
      handlers.onDirection(dir);
      return;
    }
    const action = {
      Enter: 'confirm', Space: 'confirm', KeyH: 'help', KeyP: 'pause',
      KeyR: 'restart', KeyM: 'mute', KeyN: 'next', Escape: 'escape',
    }[event.code];
    if (action) {
      event.preventDefault();
      handlers.onAction(action);
    }
  });

  window.addEventListener('keyup', (event) => {
    if (event.code in KEY_TO_DIR) {
      const dir = DIRS[KEY_TO_DIR[event.code]];
      const i = held.indexOf(dir);
      if (i >= 0) held.splice(i, 1);
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(event);
    handlers.onClick(point.x, point.y);
  });

  canvas.addEventListener('pointermove', (event) => {
    hover = toLogical(event);
    handlers.onHover(hover.x, hover.y);
  });

  return {
    heldDirection: () => held[held.length - 1] || null,
    hoverPoint: () => hover,
  };
}
