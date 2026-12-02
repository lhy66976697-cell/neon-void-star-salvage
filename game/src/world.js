// Pure deterministic game state and simulation logic for NEON VOID — Star Salvage.
// Never uses Math.random() or Date.now(); all randomness flows through the world's seeded RNG.

import {
  COMBO,
  ENEMY_TYPES,
  HEIGHT,
  PALETTE,
  PLAYER,
  POWERUP,
  POWERUP_KINDS,
  STAR_LAYERS,
  WAVE,
  WIDTH,
  waveEnemyCount,
} from './config.js';
import { mulberry32, normalizeSeed, randChoice, randRange, shuffleInPlace } from './random.js';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function createStarfield(rng) {
  const stars = [];
  const tints = ['#ffffff', '#c7f6ff', '#ffd6f8', '#d7d8ff', '#fff2c2'];
  for (let layerIndex = 0; layerIndex < STAR_LAYERS.length; layerIndex++) {
    const layer = STAR_LAYERS[layerIndex];
    for (let i = 0; i < layer.count; i++) {
      stars.push({
        x: randRange(rng, 0, WIDTH),
        y: randRange(rng, 0, HEIGHT),
        speed: randRange(rng, layer.minSpeed, layer.maxSpeed),
        size: randRange(rng, layer.minSize, layer.maxSize),
        alpha: layer.alpha * randRange(rng, 0.72, 1.0),
        twinklePhase: randRange(rng, 0, Math.PI * 2),
        twinkleSpeed: randRange(rng, 1.5, 4.2),
        color: randChoice(rng, tints),
        layer: layerIndex,
      });
    }
  }
  return stars;
}

function createNebulae(rng) {
  const colors = ['rgba(71, 243, 255, 0.055)', 'rgba(255, 79, 216, 0.055)', 'rgba(130, 82, 255, 0.065)'];
  const clouds = [];
  for (let i = 0; i < 6; i++) {
    clouds.push({
      x: randRange(rng, 60, WIDTH - 60),
      y: randRange(rng, 40, HEIGHT - 40),
      radius: randRange(rng, 140, 260),
      speed: randRange(rng, 6, 14),
      color: colors[i % colors.length],
    });
  }
  return clouds;
}

function createPlayer() {
  return {
    x: PLAYER.startX,
    y: PLAYER.startY,
    vx: 0,
    vy: 0,
    tilt: 0,
    alive: true,
    fireCooldown: 0,
    invulnTimer: 0,
    tripleTimer: 0,
    shieldTimer: 0,
    rapidTimer: 0,
    muzzleFlash: 0,
    trailTimer: 0,
  };
}

function buildWaveQueue(wave, rng) {
  const total = waveEnemyCount(wave);
  const queue = [];

  let brutes = 0;
  if (wave >= 3) {
    brutes = Math.min(Math.floor(total * 0.25), 1 + Math.floor((wave - 1) / 2));
  }

  const remaining = total - brutes;
  const kamikazeShare = clamp(0.18 + (wave - 1) * 0.04, 0.18, 0.36);
  const weaverShare = clamp(0.28 + (wave - 1) * 0.025, 0.28, 0.38);

  const kamikazes = Math.max(1, Math.round(remaining * kamikazeShare));
  const weavers = Math.max(2, Math.round(remaining * weaverShare));
  const drifters = Math.max(1, remaining - kamikazes - weavers);

  for (let i = 0; i < drifters; i++) queue.push('drifter');
  for (let i = 0; i < weavers; i++) queue.push('weaver');
  for (let i = 0; i < kamikazes; i++) queue.push('kamikaze');
  for (let i = 0; i < brutes; i++) queue.push('brute');

  while (queue.length < total) queue.push('drifter');
  while (queue.length > total) queue.pop();

  shuffleInPlace(rng, queue);
  return queue;
}

export function createWorld(seed = 1, bestScore = 0) {
  const normalized = normalizeSeed(seed);
  const rng = mulberry32(normalized);

  const world = {
    seed: normalized,
    rng,
    state: 'title', // 'title' | 'playing' | 'paused' | 'gameover'
    time: 0,
    playTime: 0,
    score: 0,
    bestScore: Math.max(0, Math.floor(bestScore || 0)),
    newBest: false,
    lives: PLAYER.startLives,
    wave: 1,
    kills: 0,
    comboStreak: 0,
    comboMultiplier: 1,
    comboTimer: 0,
    nextEntityId: 1,
    player: createPlayer(),
    bullets: [],
    enemies: [],
    powerups: [],
    particles: [],
    rings: [],
    floatingTexts: [],
    stars: createStarfield(rng),
    nebulae: createNebulae(rng),
    waveQueue: [],
    waveTotal: waveEnemyCount(1),
    waveSpawned: 0,
    waveDefeated: 0,
    spawnTimer: 0,
    intermissionTimer: 0,
    waveBannerTimer: 0,
    waveBannerText: '',
    waveBannerSub: '',
    shakeTime: 0,
    shakeDuration: 0,
    shakeIntensity: 0,
    shakeX: 0,
    shakeY: 0,
    damageFlash: 0,
    shieldFlash: 0,
    events: [],
  };

  return world;
}

export function resetForPlay(world, keepSeed = false) {
  if (!keepSeed) {
    // Advance RNG state naturally so replays without reload get fresh runs while still deterministic.
  } else {
    world.rng = mulberry32(world.seed);
    world.stars = createStarfield(world.rng);
    world.nebulae = createNebulae(world.rng);
  }

  world.state = 'playing';
  world.playTime = 0;
  world.score = 0;
  world.newBest = false;
  world.lives = PLAYER.startLives;
  world.wave = 1;
  world.kills = 0;
  world.comboStreak = 0;
  world.comboMultiplier = 1;
  world.comboTimer = 0;
  world.player = createPlayer();
  world.bullets = [];
  world.enemies = [];
  world.powerups = [];
  world.particles = [];
  world.rings = [];
  world.floatingTexts = [];
  world.intermissionTimer = 0;
  world.shakeTime = 0;
  world.shakeDuration = 0;
  world.shakeIntensity = 0;
  world.shakeX = 0;
  world.shakeY = 0;
  world.damageFlash = 0;
  world.shieldFlash = 0;
  world.events = [];

  beginWave(world, 1);
  return world;
}

export function togglePause(world) {
  if (world.state === 'playing') {
    world.state = 'paused';
  } else if (world.state === 'paused') {
    world.state = 'playing';
  }
}

function beginWave(world, waveNumber) {
  world.wave = waveNumber;
  world.waveQueue = buildWaveQueue(waveNumber, world.rng);
  world.waveTotal = world.waveQueue.length;
  world.waveSpawned = 0;
  world.waveDefeated = 0;
  world.spawnTimer = 0.22;
  world.waveBannerTimer = WAVE.bannerDuration;
  world.waveBannerText = `WAVE ${waveNumber}`;
  world.waveBannerSub = waveNumber >= 3
    ? `${world.waveTotal} HOSTILES — HEAVY BRUTES DETECTED`
    : `${world.waveTotal} HOSTILES INCOMING`;
  world.events.push('waveStart');
}

function addShake(world, intensity, duration) {
  if (intensity >= world.shakeIntensity || world.shakeTime <= 0) {
    world.shakeIntensity = intensity;
    world.shakeDuration = duration;
    world.shakeTime = duration;
  }
}

function spawnParticles(world, x, y, color, count, speedMin, speedMax, sizeMin, sizeMax, lifeMin, lifeMax) {
  for (let i = 0; i < count; i++) {
    const angle = randRange(world.rng, 0, Math.PI * 2);
    const speed = randRange(world.rng, speedMin, speedMax);
    const life = randRange(world.rng, lifeMin, lifeMax);
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: randRange(world.rng, sizeMin, sizeMax),
      color,
      life,
      maxLife: life,
      drag: 0.96,
    });
  }
}

function spawnRing(world, x, y, color, maxRadius, duration = 0.36) {
  world.rings.push({
    x,
    y,
    color,
    radius: 6,
    maxRadius,
    life: duration,
    maxLife: duration,
  });
}

function spawnFloatingText(world, x, y, text, color, scale = 1, duration = 0.95) {
  world.floatingTexts.push({
    x,
    y,
    vy: -46,
    text,
    color,
    scale,
    life: duration,
    maxLife: duration,
  });
}

export function spawnEnemyAt(world, x, y, kind = 'drifter') {
  const spec = ENEMY_TYPES[kind] || ENEMY_TYPES.drifter;
  const speedScale = Math.min(WAVE.maxSpeedScale, 1 + (world.wave - 1) * WAVE.speedScalePerWave);
  const clampedX = clamp(x, spec.radius + 14, WIDTH - spec.radius - 14);
  const dir = world.rng() < 0.5 ? -1 : 1;

  const enemy = {
    id: world.nextEntityId++,
    kind: spec.kind,
    x: clampedX,
    y,
    anchorX: clampedX,
    vx: spec.kind === 'weaver' ? dir * spec.zigSpeed * (0.9 + world.wave * 0.04) : 0,
    vy: spec.speed * speedScale,
    angle: Math.PI * 0.5,
    radius: spec.radius,
    hp: spec.hp,
    maxHp: spec.hp,
    points: spec.points,
    color: spec.color,
    accent: spec.accent,
    speed: spec.speed * speedScale,
    swayAmp: spec.swayAmp || 0,
    swayFreq: spec.swayFreq || 0,
    phase: randRange(world.rng, 0, Math.PI * 2),
    zigTimer: spec.zigPeriod ? randRange(world.rng, spec.zigPeriod * 0.4, spec.zigPeriod) : 0,
    zigPeriod: spec.zigPeriod || 1,
    zigSpeed: (spec.zigSpeed || 0) * Math.min(1.6, 1 + (world.wave - 1) * 0.05),
    turnRate: spec.turnRate || 0,
    age: 0,
    hitFlash: 0,
  };

  world.enemies.push(enemy);
  return enemy;
}

function spawnFromQueue(world) {
  if (world.waveQueue.length === 0) return;
  const kind = world.waveQueue.shift();
  const spec = ENEMY_TYPES[kind] || ENEMY_TYPES.drifter;
  const margin = spec.radius + 36;
  const x = randRange(world.rng, margin, WIDTH - margin);
  const y = -spec.radius - randRange(world.rng, 6, 26);
  spawnEnemyAt(world, x, y, kind);
  world.waveSpawned += 1;
}

function spawnPowerup(world, x, y) {
  const roll = world.rng();
  let kind;
  if (roll < 0.32) {
    kind = 'triple';
  } else if (roll < 0.62) {
    kind = 'rapid';
  } else if (roll < 0.87) {
    kind = 'shield';
  } else {
    kind = 'life';
  }
  const spec = POWERUP.types[kind] || POWERUP.types[POWERUP_KINDS[0]];
  world.powerups.push({
    id: world.nextEntityId++,
    kind: spec.kind,
    x: clamp(x, 32, WIDTH - 32),
    y,
    vy: POWERUP.fallSpeed,
    radius: POWERUP.radius,
    color: spec.color,
    short: spec.short,
    label: spec.label,
    age: 0,
  });
}

function firePlayerBullets(world) {
  const p = world.player;
  const isRapid = p.rapidTimer > 0;
  const isTriple = p.tripleTimer > 0;
  const color = isRapid ? PALETTE.bulletRapid : PALETTE.bulletNormal;
  const angles = isTriple
    ? [-PLAYER.tripleSpreadRad, 0, PLAYER.tripleSpreadRad]
    : [0];

  for (let i = 0; i < angles.length; i++) {
    const offset = angles[i];
    const dirAngle = -Math.PI * 0.5 + offset;
    world.bullets.push({
      id: world.nextEntityId++,
      x: p.x + Math.sin(offset) * 14,
      y: p.y - 18,
      vx: Math.cos(dirAngle) * PLAYER.bulletSpeed,
      vy: Math.sin(dirAngle) * PLAYER.bulletSpeed,
      radius: PLAYER.bulletRadius,
      color,
      rapid: isRapid,
    });
  }

  p.fireCooldown = isRapid ? PLAYER.rapidCooldown : PLAYER.fireCooldown;
  p.muzzleFlash = 0.08;
  world.events.push('shoot');
}

function updateBackground(world, dt) {
  const speedBoost = world.state === 'playing' ? 1.15 : 0.72;
  for (let i = 0; i < world.stars.length; i++) {
    const s = world.stars[i];
    s.y += s.speed * speedBoost * dt;
    s.twinklePhase += s.twinkleSpeed * dt;
    if (s.y > HEIGHT + 4) {
      s.y = -4;
      s.x = randRange(world.rng, 0, WIDTH);
    }
  }
  for (let i = 0; i < world.nebulae.length; i++) {
    const c = world.nebulae[i];
    c.y += c.speed * speedBoost * dt;
    if (c.y - c.radius > HEIGHT + 40) {
      c.y = -c.radius - 40;
      c.x = randRange(world.rng, 60, WIDTH - 60);
    }
  }
}

function updateTitleShowcase(world, dt) {
  const p = world.player;
  p.x = WIDTH * 0.5 + Math.sin(world.time * 0.9) * 120;
  p.y = HEIGHT - 96 + Math.cos(world.time * 1.4) * 14;
  p.tilt = Math.cos(world.time * 0.9) * 0.25;
  p.trailTimer -= dt;
  if (p.trailTimer <= 0) {
    p.trailTimer = 0.025;
    world.particles.push({
      x: p.x + randRange(world.rng, -4, 4),
      y: p.y + 18,
      vx: randRange(world.rng, -18, 18),
      vy: randRange(world.rng, 95, 165),
      size: randRange(world.rng, 2.0, 4.0),
      color: PALETTE.playerMain,
      life: 0.26,
      maxLife: 0.26,
      drag: 0.94,
    });
  }
  updateEffects(world, dt);
}

function updatePlayer(world, input, dt) {
  const p = world.player;
  if (!p.alive) return;

  if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
  if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  if (p.tripleTimer > 0) p.tripleTimer = Math.max(0, p.tripleTimer - dt);
  if (p.shieldTimer > 0) p.shieldTimer = Math.max(0, p.shieldTimer - dt);
  if (p.rapidTimer > 0) p.rapidTimer = Math.max(0, p.rapidTimer - dt);
  if (p.muzzleFlash > 0) p.muzzleFlash = Math.max(0, p.muzzleFlash - dt);

  let moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let moveY = (input.down ? 1 : 0) - (input.up ? 1 : 0);

  if (moveX !== 0 || moveY !== 0) {
    const len = Math.hypot(moveX, moveY);
    p.vx = (moveX / len) * PLAYER.keySpeed;
    p.vy = (moveY / len) * PLAYER.keySpeed;
  } else if (input.mouseActive && Number.isFinite(input.mouseX) && Number.isFinite(input.mouseY)) {
    const dx = input.mouseX - p.x;
    const dy = input.mouseY - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 2) {
      const maxStep = PLAYER.mouseSpeed * dt;
      if (dist <= maxStep) {
        p.vx = dx / dt;
        p.vy = dy / dt;
      } else {
        p.vx = (dx / dist) * PLAYER.mouseSpeed;
        p.vy = (dy / dist) * PLAYER.mouseSpeed;
      }
    } else {
      p.vx = 0;
      p.vy = 0;
    }
  } else {
    p.vx *= 0.78;
    p.vy *= 0.78;
  }

  p.x = clamp(p.x + p.vx * dt, PLAYER.marginX, WIDTH - PLAYER.marginX);
  p.y = clamp(p.y + p.vy * dt, PLAYER.marginY, HEIGHT - PLAYER.marginY);

  const targetTilt = clamp(p.vx / PLAYER.keySpeed, -1, 1) * 0.34;
  p.tilt += (targetTilt - p.tilt) * Math.min(1, dt * 12);

  // Thruster engine trail
  p.trailTimer -= dt;
  if (p.trailTimer <= 0) {
    p.trailTimer = 0.022;
    const flameColor = p.rapidTimer > 0 ? PALETTE.bulletRapid : PALETTE.playerMain;
    world.particles.push({
      x: p.x + randRange(world.rng, -4.5, 4.5),
      y: p.y + 17,
      vx: -p.vx * 0.12 + randRange(world.rng, -22, 22),
      vy: randRange(world.rng, 100, 185),
      size: randRange(world.rng, 2.0, 4.2),
      color: flameColor,
      life: 0.24,
      maxLife: 0.24,
      drag: 0.93,
    });
  }

  if (input.fire && p.fireCooldown <= 0) {
    firePlayerBullets(world);
  }
}

function updateBullets(world, dt) {
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y < -20 || b.y > HEIGHT + 20 || b.x < -20 || b.x > WIDTH + 20) {
      world.bullets.splice(i, 1);
    }
  }
}

function updateEnemies(world, dt) {
  const p = world.player;
  for (let i = 0; i < world.enemies.length; i++) {
    const e = world.enemies[i];
    e.age += dt;
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

    if (e.kind === 'drifter') {
      e.y += e.vy * dt;
      const targetX = e.anchorX + Math.sin(e.age * e.swayFreq + e.phase) * e.swayAmp;
      e.x = clamp(targetX, e.radius + 10, WIDTH - e.radius - 10);
      e.angle = Math.sin(e.age * e.swayFreq + e.phase) * 0.22;
    } else if (e.kind === 'weaver') {
      e.zigTimer -= dt;
      if (e.zigTimer <= 0) {
        e.zigTimer = e.zigPeriod;
        e.vx = -e.vx;
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.x < e.radius + 10) {
        e.x = e.radius + 10;
        e.vx = Math.abs(e.vx);
      } else if (e.x > WIDTH - e.radius - 10) {
        e.x = WIDTH - e.radius - 10;
        e.vx = -Math.abs(e.vx);
      }
      e.angle = Math.atan2(e.vy, e.vx) - Math.PI * 0.5;
    } else if (e.kind === 'kamikaze') {
      const targetX = p.alive ? p.x : WIDTH * 0.5;
      const targetY = p.alive ? p.y : HEIGHT * 0.5;
      const desiredAngle = Math.atan2(targetY - e.y, targetX - e.x);
      let diff = desiredAngle - e.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const maxTurn = e.turnRate * dt;
      e.angle += clamp(diff, -maxTurn, maxTurn);
      e.vx = Math.cos(e.angle) * e.speed;
      e.vy = Math.sin(e.angle) * e.speed;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      // Keep kamikazes inside a soft padded bounding box so they always return to hunt.
      e.x = clamp(e.x, -40, WIDTH + 40);
      e.y = clamp(e.y, -45, HEIGHT + 45);
    } else if (e.kind === 'brute') {
      e.y += e.vy * dt;
      const targetX = e.anchorX + Math.sin(e.age * e.swayFreq + e.phase) * e.swayAmp;
      e.x = clamp(targetX, e.radius + 14, WIDTH - e.radius - 14);
      e.angle = Math.sin(e.age * 1.6 + e.phase) * 0.1;
    }

    // Wrap non-homing enemies back to the top if they escape below the screen.
    if (e.kind !== 'kamikaze' && e.y > HEIGHT + e.radius + 18) {
      e.y = -e.radius - 12;
      e.anchorX = randRange(world.rng, e.radius + 36, WIDTH - e.radius - 36);
      e.x = e.anchorX;
    }
  }
}

function updatePowerups(world, dt) {
  const p = world.player;
  for (let i = world.powerups.length - 1; i >= 0; i--) {
    const item = world.powerups[i];
    item.age += dt;
    item.y += item.vy * dt;

    if (p.alive) {
      const dist = Math.hypot(item.x - p.x, item.y - p.y);
      if (dist <= item.radius + PLAYER.radius + POWERUP.pickupRadiusBonus) {
        applyPowerup(world, item);
        world.powerups.splice(i, 1);
        continue;
      }
    }

    if (item.y > HEIGHT + 30) {
      world.powerups.splice(i, 1);
    }
  }
}

function applyPowerup(world, item) {
  const p = world.player;
  const spec = POWERUP.types[item.kind];
  if (!spec) return;

  if (item.kind === 'triple') {
    p.tripleTimer = spec.duration;
    spawnFloatingText(world, p.x, p.y - 26, 'TRIPLE SHOT!', spec.color, 1.05, 1.1);
  } else if (item.kind === 'shield') {
    p.shieldTimer = spec.duration;
    spawnFloatingText(world, p.x, p.y - 26, 'SHIELD ONLINE!', spec.color, 1.05, 1.1);
  } else if (item.kind === 'rapid') {
    p.rapidTimer = spec.duration;
    spawnFloatingText(world, p.x, p.y - 26, 'RAPID FIRE!', spec.color, 1.05, 1.1);
  } else if (item.kind === 'life') {
    if (world.lives < PLAYER.maxLives) {
      world.lives += 1;
      spawnFloatingText(world, p.x, p.y - 26, '+1 LIFE!', spec.color, 1.15, 1.2);
    } else {
      world.score += POWERUP.lifeMaxBonusPoints;
      if (world.score > world.bestScore) {
        world.bestScore = world.score;
        world.newBest = true;
      }
      spawnFloatingText(world, p.x, p.y - 26, `+${POWERUP.lifeMaxBonusPoints}`, spec.color, 1.1, 1.1);
    }
  }

  spawnRing(world, item.x, item.y, spec.color, 46, 0.34);
  spawnParticles(world, item.x, item.y, spec.color, 14, 60, 210, 2, 4.5, 0.25, 0.55);
  world.events.push('pickup');
}

function destroyEnemy(world, enemyIndex, awardScore = true) {
  const e = world.enemies[enemyIndex];
  world.enemies.splice(enemyIndex, 1);
  world.waveDefeated += 1;

  if (awardScore) {
    world.kills += 1;
    world.comboStreak += 1;
    world.comboTimer = COMBO.windowDuration;
    world.comboMultiplier = Math.min(
      COMBO.maxMultiplier,
      1 + Math.floor(world.comboStreak / COMBO.killsPerStep),
    );
    const earned = e.points * world.comboMultiplier;
    world.score += earned;
    if (world.score > world.bestScore) {
      world.bestScore = world.score;
      world.newBest = true;
    }

    const label = world.comboMultiplier > 1 ? `+${earned} x${world.comboMultiplier}` : `+${earned}`;
    spawnFloatingText(world, e.x, e.y - 8, label, e.accent, world.comboMultiplier >= 4 ? 1.15 : 1.0, 0.9);

    if (world.rng() < POWERUP.dropChance) {
      spawnPowerup(world, e.x, e.y);
    }
  }

  const isBrute = e.kind === 'brute';
  spawnParticles(
    world,
    e.x,
    e.y,
    e.color,
    isBrute ? 30 : 16,
    55,
    isBrute ? 310 : 230,
    2.0,
    isBrute ? 5.6 : 4.2,
    0.26,
    isBrute ? 0.72 : 0.52,
  );
  spawnParticles(world, e.x, e.y, '#ffffff', isBrute ? 10 : 5, 40, 170, 1.5, 3.0, 0.14, 0.32);
  spawnRing(world, e.x, e.y, e.color, isBrute ? 68 : 40, isBrute ? 0.42 : 0.3);
  addShake(world, isBrute ? 8.5 : 3.2, isBrute ? 0.28 : 0.14);
  world.events.push('explosion');
}

export function damagePlayer(world, options = {}) {
  const p = world.player;
  if (world.state !== 'playing' || !p.alive) return false;
  if (!options.ignoreInvuln && p.invulnTimer > 0) return false;

  if (p.shieldTimer > 0) {
    p.shieldTimer = 0;
    p.invulnTimer = PLAYER.shieldHitInvuln;
    world.shieldFlash = 0.45;
    addShake(world, 6.5, 0.24);
    spawnRing(world, p.x, p.y, POWERUP.types.shield.color, 64, 0.38);
    spawnParticles(world, p.x, p.y, POWERUP.types.shield.color, 22, 80, 260, 2, 4.8, 0.25, 0.55);
    spawnFloatingText(world, p.x, p.y - 28, 'SHIELD BLOCKED!', POWERUP.types.shield.color, 1.05, 1.0);
    world.events.push('shieldBreak');
    return true;
  }

  world.lives = Math.max(0, world.lives - 1);
  world.comboStreak = 0;
  world.comboMultiplier = 1;
  world.comboTimer = 0;
  p.invulnTimer = PLAYER.invulnDuration;
  world.damageFlash = 0.68;
  addShake(world, 13, 0.4);
  spawnRing(world, p.x, p.y, PALETTE.dangerRed, 76, 0.42);
  spawnParticles(world, p.x, p.y, PALETTE.dangerRed, 26, 80, 320, 2.2, 5.4, 0.3, 0.7);
  spawnParticles(world, p.x, p.y, PALETTE.playerMain, 14, 60, 240, 2.0, 4.2, 0.25, 0.55);
  world.events.push('hit');

  if (world.lives <= 0) {
    world.state = 'gameover';
    p.alive = false;
    if (world.score > world.bestScore) {
      world.bestScore = world.score;
      world.newBest = true;
    }
    spawnRing(world, p.x, p.y, '#ffffff', 110, 0.6);
    spawnParticles(world, p.x, p.y, '#ff8c2b', 36, 90, 380, 2.5, 6.0, 0.4, 0.95);
    world.events.push('gameover');
  }
  return true;
}

function handleCollisions(world) {
  // 1. Player bullets vs enemies
  for (let bi = world.bullets.length - 1; bi >= 0; bi--) {
    const b = world.bullets[bi];
    let hit = false;
    for (let ei = world.enemies.length - 1; ei >= 0; ei--) {
      const e = world.enemies[ei];
      const dx = b.x - e.x;
      const dy = b.y - e.y;
      const reach = b.radius + e.radius + 2;
      if (dx * dx + dy * dy <= reach * reach) {
        hit = true;
        e.hp -= 1;
        e.hitFlash = 0.14;
        if (e.hp <= 0) {
          destroyEnemy(world, ei, true);
        } else {
          spawnParticles(world, b.x, b.y, e.accent, 6, 40, 150, 1.6, 3.2, 0.14, 0.3);
          world.events.push('bruteHit');
        }
        break;
      }
    }
    if (hit) {
      world.bullets.splice(bi, 1);
    }
  }

  // 2. Enemies vs player
  const p = world.player;
  if (!p.alive) return;

  for (let ei = world.enemies.length - 1; ei >= 0; ei--) {
    const e = world.enemies[ei];
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const reach = PLAYER.hitRadius + e.radius - 2;
    if (dx * dx + dy * dy <= reach * reach) {
      if (p.invulnTimer <= 0) {
        damagePlayer(world);
        if (e.kind === 'brute' && e.hp > 1) {
          e.hp -= 1;
          e.hitFlash = 0.18;
          e.y = Math.max(e.radius + 10, e.y - 38);
        } else {
          destroyEnemy(world, ei, false);
        }
        if (world.state === 'gameover') return;
      }
    }
  }
}

function updateWaveProgress(world, dt) {
  if (world.intermissionTimer > 0) {
    world.intermissionTimer -= dt;
    if (world.intermissionTimer <= 0) {
      beginWave(world, world.wave + 1);
    }
    return;
  }

  if (world.waveQueue.length > 0) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      spawnFromQueue(world);
      const base = Math.max(
        WAVE.minSpawnInterval,
        WAVE.baseSpawnInterval - (world.wave - 1) * WAVE.spawnIntervalStep,
      );
      world.spawnTimer = base * randRange(world.rng, 0.72, 1.18);
    }
    return;
  }

  if (world.enemies.length === 0) {
    const bonus = WAVE.clearBonusPerWave * world.wave;
    world.score += bonus;
    if (world.score > world.bestScore) {
      world.bestScore = world.score;
      world.newBest = true;
    }
    spawnFloatingText(
      world,
      WIDTH * 0.5,
      HEIGHT * 0.42,
      `WAVE ${world.wave} CLEAR! +${bonus}`,
      PALETTE.comboGold,
      1.35,
      1.35,
    );
    world.waveBannerTimer = WAVE.intermissionDuration;
    world.waveBannerText = `WAVE ${world.wave} CLEARED`;
    world.waveBannerSub = `BONUS +${bonus}`;
    world.intermissionTimer = WAVE.intermissionDuration;
    world.events.push('waveClear');
  }
}

function updateEffects(world, dt) {
  if (world.waveBannerTimer > 0) {
    world.waveBannerTimer = Math.max(0, world.waveBannerTimer - dt);
  }
  if (world.damageFlash > 0) {
    world.damageFlash = Math.max(0, world.damageFlash - dt * 1.9);
  }
  if (world.shieldFlash > 0) {
    world.shieldFlash = Math.max(0, world.shieldFlash - dt * 1.8);
  }

  if (world.shakeTime > 0) {
    world.shakeTime = Math.max(0, world.shakeTime - dt);
    const ratio = world.shakeDuration > 0 ? world.shakeTime / world.shakeDuration : 0;
    const amp = world.shakeIntensity * ratio;
    world.shakeX = randRange(world.rng, -amp, amp);
    world.shakeY = randRange(world.rng, -amp, amp);
  } else {
    world.shakeX = 0;
    world.shakeY = 0;
    world.shakeIntensity = 0;
  }

  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= pt.drag;
    pt.vy *= pt.drag;
  }

  for (let i = world.rings.length - 1; i >= 0; i--) {
    const r = world.rings[i];
    r.life -= dt;
    if (r.life <= 0) {
      world.rings.splice(i, 1);
      continue;
    }
    const t = 1 - r.life / r.maxLife;
    r.radius = 6 + (r.maxRadius - 6) * (1 - (1 - t) * (1 - t));
  }

  for (let i = world.floatingTexts.length - 1; i >= 0; i--) {
    const ft = world.floatingTexts[i];
    ft.life -= dt;
    if (ft.life <= 0) {
      world.floatingTexts.splice(i, 1);
      continue;
    }
    ft.y += ft.vy * dt;
    ft.vy *= 0.96;
  }
}

export function stepWorld(world, input, dt) {
  if (world.state === 'paused') {
    return;
  }

  world.time += dt;
  updateBackground(world, dt);

  if (world.state === 'title') {
    updateTitleShowcase(world, dt);
    return;
  }

  if (world.state === 'gameover') {
    updateBullets(world, dt);
    updateEnemies(world, dt);
    updateEffects(world, dt);
    return;
  }

  // Playing state
  world.playTime += dt;

  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) {
      world.comboTimer = 0;
      world.comboStreak = 0;
      world.comboMultiplier = 1;
    }
  }

  updatePlayer(world, input, dt);
  updateBullets(world, dt);
  updateEnemies(world, dt);
  updatePowerups(world, dt);
  handleCollisions(world);
  if (world.state === 'playing') {
    updateWaveProgress(world, dt);
  }
  updateEffects(world, dt);
}

export function getPublicSnapshot(world) {
  return {
    state: world.state,
    score: world.score,
    lives: world.lives,
    wave: world.wave,
    kills: world.kills,
    bullets: world.bullets.length,
    enemies: world.enemies.length,
  };
}
