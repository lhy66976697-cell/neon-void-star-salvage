// Keyboard and mouse input controller mapped to normalized game actions.

import { HEIGHT, WIDTH } from './config.js';

export function createInputController(canvas, callbacks = {}) {
  const keys = new Set();
  const state = {
    left: false,
    right: false,
    up: false,
    down: false,
    fire: false,
    mouseActive: false,
    mouseDown: false,
    mouseX: WIDTH * 0.5,
    mouseY: HEIGHT - 92,
  };

  function syncDirectionFlags() {
    state.left = keys.has('ArrowLeft') || keys.has('KeyA');
    state.right = keys.has('ArrowRight') || keys.has('KeyD');
    state.up = keys.has('ArrowUp') || keys.has('KeyW');
    state.down = keys.has('ArrowDown') || keys.has('KeyS');
    state.fire = keys.has('Space') || state.mouseDown;
    if (state.left || state.right || state.up || state.down) {
      state.mouseActive = false;
    }
  }

  function updateMouseCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    state.mouseX = ((clientX - rect.left) / rect.width) * WIDTH;
    state.mouseY = ((clientY - rect.top) / rect.height) * HEIGHT;
  }

  function onKeyDown(event) {
    const code = event.code;
    if (
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'Space'
    ) {
      event.preventDefault();
    }

    if (!event.repeat) {
      if (code === 'Enter') {
        callbacks.onStartOrResume?.();
      } else if (code === 'KeyP' || code === 'Escape') {
        callbacks.onTogglePause?.();
      } else if (code === 'KeyM') {
        callbacks.onToggleMute?.();
      }
    }

    keys.add(code);
    syncDirectionFlags();
  }

  function onKeyUp(event) {
    keys.delete(event.code);
    syncDirectionFlags();
  }

  function onMouseMove(event) {
    updateMouseCoords(event.clientX, event.clientY);
    state.mouseActive = true;
  }

  function onMouseDown(event) {
    if (event.button !== 0) return;
    updateMouseCoords(event.clientX, event.clientY);
    state.mouseActive = true;
    state.mouseDown = true;
    syncDirectionFlags();
    callbacks.onCanvasClick?.();
  }

  function onMouseUp(event) {
    if (event.button !== 0) return;
    state.mouseDown = false;
    syncDirectionFlags();
  }

  function onBlur() {
    keys.clear();
    state.mouseDown = false;
    syncDirectionFlags();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    getState() {
      return state;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
    },
  };
}
