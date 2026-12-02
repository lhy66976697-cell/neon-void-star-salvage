// Entry point for NEON VOID — Star Salvage: boot, game loop, ?shot= / ?seed= handling, and hooks.

import { createAudioEngine } from './audio.js';
import { FIXED_DT, HEIGHT, MAX_FRAME_DT, STORAGE_BEST_KEY, WIDTH } from './config.js';
import { createInputController } from './input.js';
import { normalizeSeed } from './random.js';
import { renderFrame } from './render.js';
import { stageShot } from './shots.js';
import {
  createWorld,
  damagePlayer,
  getPublicSnapshot,
  resetForPlay,
  spawnEnemyAt,
  stepWorld,
  togglePause,
} from './world.js';

function loadBestScore() {
  try {
    const raw = window.localStorage.getItem(STORAGE_BEST_KEY);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(value) {
  try {
    window.localStorage.setItem(STORAGE_BEST_KEY, String(Math.max(0, Math.floor(value))));
  } catch {
    // Ignore storage errors (e.g. file:// restrictions or private mode).
  }
}

function resolveInitialSeed(params) {
  const raw = params.get('seed');
  if (raw !== null && raw.trim() !== '') {
    return normalizeSeed(raw);
  }
  return Math.floor(Math.random() * 0x7fffffff) + 1;
}

function syncPublicHooks(world) {
  const snap = getPublicSnapshot(world);
  if (!window.__game || typeof window.__game !== 'object') {
    window.__game = snap;
  } else {
    window.__game.state = snap.state;
    window.__game.score = snap.score;
    window.__game.lives = snap.lives;
    window.__game.wave = snap.wave;
    window.__game.kills = snap.kills;
    window.__game.bullets = snap.bullets;
    window.__game.enemies = snap.enemies;
  }
}

function boot() {
  const canvas = document.getElementById('game');
  if (!canvas) {
    throw new Error('Missing #game canvas element');
  }
  canvas.width = WIDTH;
  canvas.height = HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context');
  }

  const params = new URLSearchParams(window.location.search);
  const shotParam = params.get('shot');
  const isShotMode = shotParam !== null;
  const seed = resolveInitialSeed(params);
  const initialBest = isShotMode ? 0 : loadBestScore();

  const world = createWorld(seed, initialBest);
  const audio = createAudioEngine();
  let persistedBest = initialBest;

  function persistBestIfNeeded() {
    if (isShotMode) return;
    if (world.bestScore > persistedBest) {
      persistedBest = world.bestScore;
      saveBestScore(persistedBest);
    }
  }

  window.__debug = {
    spawnEnemyAt(x, y, kind = 'drifter') {
      const enemy = spawnEnemyAt(world, x, y, kind);
      syncPublicHooks(world);
      return enemy;
    },
    damagePlayer() {
      const hit = damagePlayer(world, { ignoreInvuln: true });
      persistBestIfNeeded();
      audio.drainEvents(world);
      syncPublicHooks(world);
      return hit;
    },
  };

  syncPublicHooks(world);

  // Screenshot staging mode: stage real simulation, paint twice, set __shotReady, do NOT start live loop.
  if (isShotMode) {
    window.__shotReady = false;
    stageShot(shotParam, world);
    syncPublicHooks(world);
    renderFrame(ctx, world, { audioMuted: false });

    let finalized = false;
    const finishShot = () => {
      if (finalized) return;
      finalized = true;
      renderFrame(ctx, world, { audioMuted: false });
      syncPublicHooks(world);
      window.__shotReady = true;
    };
    window.requestAnimationFrame(finishShot);
    window.setTimeout(finishShot, 50);
    return;
  }

  // Normal live game mode
  function startOrResume() {
    audio.unlock();
    if (world.state === 'title' || world.state === 'gameover') {
      resetForPlay(world, false);
      syncPublicHooks(world);
    } else if (world.state === 'paused') {
      togglePause(world);
      syncPublicHooks(world);
    }
  }

  const input = createInputController(canvas, {
    onStartOrResume: startOrResume,
    onCanvasClick() {
      audio.unlock();
      if (world.state === 'title' || world.state === 'gameover') {
        resetForPlay(world, false);
        syncPublicHooks(world);
      }
    },
    onTogglePause() {
      if (world.state === 'playing' || world.state === 'paused') {
        togglePause(world);
        syncPublicHooks(world);
      }
    },
    onToggleMute() {
      audio.toggleMute();
    },
  });

  let lastTimestamp = performance.now();
  let accumulator = 0;

  function frame(timestamp) {
    const rawDt = Math.max(0, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;
    accumulator += Math.min(rawDt, MAX_FRAME_DT);

    const inputState = input.getState();
    while (accumulator >= FIXED_DT) {
      stepWorld(world, inputState, FIXED_DT);
      accumulator -= FIXED_DT;
    }

    persistBestIfNeeded();
    audio.drainEvents(world);
    syncPublicHooks(world);
    renderFrame(ctx, world, { audioMuted: audio.isMuted() });
    window.requestAnimationFrame(frame);
  }

  renderFrame(ctx, world, { audioMuted: audio.isMuted() });
  window.requestAnimationFrame(frame);
}

boot();
