// Deterministic ?shot= scene staging by playing the real game rules forward.
// Never fabricates fake state; drives world.js with fixed 1/60s steps.

import { FIXED_DT, HEIGHT, PLAYER, WIDTH } from './config.js';
import { resetForPlay, stepWorld } from './world.js';

const IDLE_INPUT = {
  left: false,
  right: false,
  up: false,
  down: false,
  fire: false,
  mouseActive: false,
  mouseX: WIDTH * 0.5,
  mouseY: HEIGHT - 92,
};

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function computeGoodAutopilotInput(world) {
  const p = world.player;
  let evadeX = 0;
  let evadeY = 0;
  let nearestThreatDist = Infinity;

  // 1. Repulsion from threatening enemies
  for (let i = 0; i < world.enemies.length; i++) {
    const e = world.enemies[i];
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const dangerRadius = e.kind === 'kamikaze' ? 210 : e.kind === 'brute' ? 185 : 155;
    if (dist < dangerRadius) {
      if (dist < nearestThreatDist) nearestThreatDist = dist;
      const weight = ((dangerRadius - dist) / dangerRadius) ** 2 * (e.kind === 'kamikaze' ? 2.4 : 1.5);
      evadeX += (dx / dist) * weight;
      evadeY += (dy / dist) * weight;
    }
  }

  // Keep away from edges so evasion always has room
  if (p.x < 90) evadeX += (90 - p.x) / 60;
  if (p.x > WIDTH - 90) evadeX -= (p.x - (WIDTH - 90)) / 60;
  if (p.y < HEIGHT * 0.45) evadeY += 0.9;
  if (p.y > HEIGHT - 60) evadeY -= 1.2;

  let targetX = p.x;
  let targetY = HEIGHT - 108;

  if (nearestThreatDist < 145) {
    // Immediate evasion priority
    targetX = clamp(p.x + evadeX * 220, 64, WIDTH - 64);
    targetY = clamp(p.y + evadeY * 180, HEIGHT * 0.46, HEIGHT - 58);
  } else {
    // Check if a safe power-up is nearby
    let chosenPickup = null;
    let bestPickupDist = 260;
    for (let i = 0; i < world.powerups.length; i++) {
      const pu = world.powerups[i];
      if (pu.y > HEIGHT * 0.38 && pu.y < HEIGHT - 35) {
        const d = Math.hypot(pu.x - p.x, pu.y - p.y);
        if (d < bestPickupDist) {
          bestPickupDist = d;
          chosenPickup = pu;
        }
      }
    }

    if (chosenPickup) {
      targetX = chosenPickup.x;
      targetY = clamp(chosenPickup.y, HEIGHT * 0.46, HEIGHT - 64);
    } else if (world.enemies.length > 0) {
      // Track the most urgent shootable enemy above the player
      let bestTarget = null;
      let bestScore = -Infinity;
      for (let i = 0; i < world.enemies.length; i++) {
        const e = world.enemies[i];
        if (e.y < -10) continue;
        const urgency =
          (e.kind === 'kamikaze' ? 220 : e.kind === 'brute' ? 120 : 60) +
          e.y * 0.85 -
          Math.abs(e.x - p.x) * 0.45;
        if (urgency > bestScore) {
          bestScore = urgency;
          bestTarget = e;
        }
      }
      if (bestTarget) {
        // Lead target slightly based on its horizontal velocity
        targetX = clamp(bestTarget.x + bestTarget.vx * 0.22 + evadeX * 110, 64, WIDTH - 64);
        targetY = clamp(Math.max(HEIGHT - 120, bestTarget.y + 185) + evadeY * 80, HEIGHT * 0.56, HEIGHT - 68);
      }
    }
  }

  return {
    left: false,
    right: false,
    up: false,
    down: false,
    fire: true,
    mouseActive: true,
    mouseX: targetX,
    mouseY: targetY,
  };
}

function computeBadAutopilotInput(world) {
  // Barely moves and rarely fires: scores a few early hits so Final Score > 0, then gets destroyed.
  const t = world.playTime;
  const wobbleX = WIDTH * 0.5 + Math.sin(t * 0.45) * 18;
  const earlyBurst = t >= 0.4 && t <= 2.4;
  const rareTap = t > 4.0 && (t % 5.5) < 0.14;

  return {
    left: false,
    right: false,
    up: false,
    down: false,
    fire: earlyBurst || rareTap,
    mouseActive: true,
    mouseX: wobbleX,
    mouseY: HEIGHT - 120,
  };
}

export function stageShot(name, world) {
  const shot = typeof name === 'string' ? name.toLowerCase() : 'start';

  if (shot === 'play') {
    resetForPlay(world, true);
    world.bestScore = 0;
    const maxSteps = Math.round(26 / FIXED_DT);
    const minSteps = Math.round(11 / FIXED_DT);

    for (let step = 0; step < maxSteps; step++) {
      const input = computeGoodAutopilotInput(world);
      stepWorld(world, input, FIXED_DT);
      world.events.length = 0;

      if (world.state !== 'playing') {
        break;
      }

      if (step >= minSteps) {
        const hasAction =
          world.score > 0 &&
          world.wave >= 1 &&
          world.lives >= PLAYER.startLives &&
          world.enemies.length >= 4 &&
          world.bullets.length >= 3 &&
          world.particles.length >= 8;

        const hasComboAndWave = world.wave >= 2 && world.comboMultiplier >= 2;
        const fallbackWindow = step >= Math.round(22 / FIXED_DT) && world.enemies.length >= 3 && world.bullets.length >= 2;
        if ((hasAction && hasComboAndWave) || (hasAction && step >= Math.round(21 / FIXED_DT)) || fallbackWindow) {
          break;
        }
      }
    }
    return world;
  }

  if (shot === 'end') {
    resetForPlay(world, true);
    world.bestScore = 0;
    const maxSteps = Math.round(600 / FIXED_DT);

    for (let step = 0; step < maxSteps; step++) {
      const input = computeBadAutopilotInput(world);
      stepWorld(world, input, FIXED_DT);
      world.events.length = 0;

      if (world.state === 'gameover') {
        // Step a few extra frames so death explosion effects bloom cleanly behind overlay.
        for (let tail = 0; tail < 16; tail++) {
          stepWorld(world, IDLE_INPUT, FIXED_DT);
          world.events.length = 0;
        }
        break;
      }
    }
    return world;
  }

  // 'start' (and any unrecognized shot name): live animated title world with best score 0.
  world.state = 'title';
  world.bestScore = 0;
  const startSteps = Math.round(5 / FIXED_DT);
  for (let step = 0; step < startSteps; step++) {
    stepWorld(world, IDLE_INPUT, FIXED_DT);
    world.events.length = 0;
  }
  return world;
}
