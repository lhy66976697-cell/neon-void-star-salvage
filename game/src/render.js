// Canvas 2D renderer for NEON VOID — Star Salvage.
// Draws all backgrounds, neon vector entities, VFX, HUD, and title/pause/game-over screens.

import {
  COMBO,
  ENEMY_TYPES,
  GAME_SUBTITLE,
  GAME_TITLE,
  HEIGHT,
  PALETTE,
  PLAYER,
  POWERUP,
  WIDTH,
} from './config.js';

const FONT_STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const MONO_STACK = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

function formatScore(value) {
  return Math.max(0, Math.floor(value)).toLocaleString('en-US');
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawBackground(ctx, world) {
  const bgGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  bgGrad.addColorStop(0, PALETTE.bgTop);
  bgGrad.addColorStop(0.55, PALETTE.bgMid);
  bgGrad.addColorStop(1, PALETTE.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Nebula glow clouds
  for (let i = 0; i < world.nebulae.length; i++) {
    const c = world.nebulae[i];
    const grad = ctx.createRadialGradient(c.x, c.y, 10, c.x, c.y, c.radius);
    grad.addColorStop(0, c.color);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle scrolling neon tactical grid
  ctx.save();
  ctx.strokeStyle = 'rgba(71, 243, 255, 0.035)';
  ctx.lineWidth = 1;
  const gridSize = 64;
  const scrollY = (world.time * 24) % gridSize;
  ctx.beginPath();
  for (let x = gridSize; x < WIDTH; x += gridSize) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, HEIGHT);
  }
  for (let y = scrollY; y < HEIGHT; y += gridSize) {
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
  }
  ctx.stroke();
  ctx.restore();

  // Parallax starfield
  for (let i = 0; i < world.stars.length; i++) {
    const s = world.stars[i];
    const twinkle = 0.7 + 0.3 * Math.sin(s.twinklePhase);
    ctx.globalAlpha = s.alpha * twinkle;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();

    if (s.layer === 2 && s.size > 2.2) {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(s.x - s.size * 2.2, s.y);
      ctx.lineTo(s.x + s.size * 2.2, s.y);
      ctx.moveTo(s.x, s.y - s.size * 2.2);
      ctx.lineTo(s.x, s.y + s.size * 2.2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawPlayerShipShape(ctx, scale = 1, rapid = false) {
  ctx.save();
  ctx.scale(scale, scale);

  // Outer wing glow hull
  ctx.fillStyle = PALETTE.playerWing;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(17, 13);
  ctx.lineTo(7, 9);
  ctx.lineTo(0, 15);
  ctx.lineTo(-7, 9);
  ctx.lineTo(-17, 13);
  ctx.closePath();
  ctx.fill();

  // Main neon fuselage
  ctx.fillStyle = rapid ? PALETTE.bulletRapid : PALETTE.playerMain;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -21);
  ctx.lineTo(10, 6);
  ctx.lineTo(5, 13);
  ctx.lineTo(0, 9);
  ctx.lineTo(-5, 13);
  ctx.lineTo(-10, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cockpit canopy
  ctx.fillStyle = PALETTE.playerCore;
  ctx.beginPath();
  ctx.ellipse(0, -4, 3.2, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPlayer(ctx, world) {
  const p = world.player;
  if (!p.alive) return;

  // Blink during invulnerability frames
  if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0) {
    return;
  }

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1 - Math.abs(p.tilt) * 0.22, 1);
  ctx.rotate(p.tilt * 0.35);

  // Twin engine flame cones
  const flicker = 0.78 + 0.35 * Math.sin(world.time * 48);
  const flameLen = (12 + 8 * flicker) * (p.rapidTimer > 0 ? 1.25 : 1);
  const flameGrad = ctx.createLinearGradient(0, 11, 0, 11 + flameLen);
  flameGrad.addColorStop(0, '#ffffff');
  flameGrad.addColorStop(0.4, p.rapidTimer > 0 ? '#ffd84d' : '#47f3ff');
  flameGrad.addColorStop(1, 'rgba(71, 243, 255, 0)');
  ctx.fillStyle = flameGrad;
  ctx.beginPath();
  ctx.moveTo(-6, 11);
  ctx.lineTo(0, 13 + flameLen);
  ctx.lineTo(6, 11);
  ctx.closePath();
  ctx.fill();

  // Triple-shot wingtip emitters glow
  if (p.tripleTimer > 0) {
    ctx.fillStyle = POWERUP.types.triple.color;
    ctx.shadowColor = POWERUP.types.triple.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(-14, 8, 3.2, 0, Math.PI * 2);
    ctx.arc(14, 8, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  ctx.shadowColor = p.rapidTimer > 0 ? PALETTE.bulletRapid : PALETTE.playerMain;
  ctx.shadowBlur = 14;
  drawPlayerShipShape(ctx, 1, p.rapidTimer > 0);
  ctx.shadowBlur = 0;

  // Muzzle flash
  if (p.muzzleFlash > 0) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(0, -23, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Active shield energy bubble
  if (p.shieldTimer > 0) {
    const pulse = 0.85 + 0.15 * Math.sin(world.time * 9);
    const lowFade = p.shieldTimer < 2.2 ? (Math.floor(world.time * 12) % 2 === 0 ? 0.35 : 0.9) : 0.9;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = POWERUP.types.shield.color;
    ctx.fillStyle = 'rgba(57, 255, 158, 0.12)';
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = lowFade;
    ctx.shadowColor = POWERUP.types.shield.color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawEnemySprite(ctx, kind, radius, color, accent, time, angle, hitFlash, hp, maxHp) {
  ctx.save();
  const flash = hitFlash > 0;
  const strokeColor = flash ? '#ffffff' : accent;
  const fillColor = flash ? '#ffffff' : color;

  ctx.shadowColor = color;
  ctx.shadowBlur = 12;

  if (kind === 'drifter') {
    // Pink crystalline hexagonal drone with rotating inner diamond
    ctx.rotate(angle);
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const r = i % 2 === 0 ? radius : radius * 0.84;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner spinning core
    ctx.rotate(time * 2.6);
    ctx.fillStyle = '#24052b';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.48);
    ctx.lineTo(radius * 0.48, 0);
    ctx.lineTo(0, radius * 0.48);
    ctx.lineTo(-radius * 0.48, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'weaver') {
    // Fast orange twin-pronged chevron interceptor
    ctx.rotate(angle);
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, radius * 1.15);
    ctx.lineTo(radius * 1.05, -radius * 0.85);
    ctx.lineTo(radius * 0.32, -radius * 0.35);
    ctx.lineTo(0, -radius * 0.9);
    ctx.lineTo(-radius * 0.32, -radius * 0.35);
    ctx.lineTo(-radius * 1.05, -radius * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, radius * 0.25, radius * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'kamikaze') {
    // Aggressive purple homing star-spearhead oriented toward velocity
    ctx.rotate(angle - Math.PI * 0.5);
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, radius * 1.25);
    ctx.lineTo(radius * 0.55, radius * 0.15);
    ctx.lineTo(radius * 1.05, -radius * 0.35);
    ctx.lineTo(radius * 0.35, -radius * 0.5);
    ctx.lineTo(0, -radius * 1.05);
    ctx.lineTo(-radius * 0.35, -radius * 0.5);
    ctx.lineTo(-radius * 1.05, -radius * 0.35);
    ctx.lineTo(-radius * 0.55, radius * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const pulse = 0.75 + 0.25 * Math.sin(time * 14);
    ctx.fillStyle = '#ff4d94';
    ctx.beginPath();
    ctx.arc(0, radius * 0.15, radius * 0.34 * pulse, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'brute') {
    // Heavy green armored octagonal cruiser
    ctx.rotate(angle);
    ctx.fillStyle = flash ? '#ffffff' : '#124a2b';
    ctx.strokeStyle = fillColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const px = Math.cos(a) * radius;
      const py = Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Armored inner plating & twin pods
    ctx.fillStyle = fillColor;
    ctx.fillRect(-radius * 0.72, -radius * 0.15, radius * 0.28, radius * 0.65);
    ctx.fillRect(radius * 0.44, -radius * 0.15, radius * 0.28, radius * 0.65);

    ctx.fillStyle = flash ? '#ffffff' : accent;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.38, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#072213';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Brute segmented HP bar above ship
  if (maxHp > 1) {
    const barW = radius * 1.8;
    const barH = 5;
    const startX = -barW * 0.5;
    const y = -radius - 11;
    const gap = 3;
    const segW = (barW - gap * (maxHp - 1)) / maxHp;
    for (let i = 0; i < maxHp; i++) {
      ctx.fillStyle = i < hp ? color : 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(startX + i * (segW + gap), y, segW, barH);
    }
  }
}

function drawEnemies(ctx, world) {
  for (let i = 0; i < world.enemies.length; i++) {
    const e = world.enemies[i];
    ctx.save();
    ctx.translate(e.x, e.y);
    drawEnemySprite(ctx, e.kind, e.radius, e.color, e.accent, world.time + e.phase, e.angle, e.hitFlash, e.hp, e.maxHp);
    ctx.restore();
  }
}

function drawBullets(ctx, world) {
  ctx.save();
  for (let i = 0; i < world.bullets.length; i++) {
    const b = world.bullets[i];
    const angle = Math.atan2(b.vy, b.vx);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(angle + Math.PI * 0.5);

    ctx.shadowColor = b.color;
    ctx.shadowBlur = 12;

    const trailGrad = ctx.createLinearGradient(0, -8, 0, 16);
    trailGrad.addColorStop(0, '#ffffff');
    trailGrad.addColorStop(0.35, b.color);
    trailGrad.addColorStop(1, 'rgba(102, 247, 255, 0)');
    ctx.fillStyle = trailGrad;
    ctx.beginPath();
    ctx.roundRect(-2.6, -8, 5.2, 22, 3);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -4, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
  ctx.restore();
}

function drawPowerups(ctx, world) {
  for (let i = 0; i < world.powerups.length; i++) {
    const item = world.powerups[i];
    const pulse = 1 + 0.1 * Math.sin(world.time * 8 + item.age * 4);
    ctx.save();
    ctx.translate(item.x, item.y);

    // Outer glow halo
    ctx.strokeStyle = item.color;
    ctx.fillStyle = 'rgba(8, 14, 34, 0.85)';
    ctx.lineWidth = 2.4;
    ctx.shadowColor = item.color;
    ctx.shadowBlur = 15;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + world.time * 1.4;
      const r = item.radius * pulse;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = item.color;
    ctx.font = `800 13px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.short, 0, 1);

    ctx.restore();
  }
}

function drawEffects(ctx, world) {
  // Expanding shockwave rings
  for (let i = 0; i < world.rings.length; i++) {
    const r = world.rings[i];
    const alpha = Math.max(0, r.life / r.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 2.5 * alpha + 0.8;
    ctx.shadowColor = r.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Particles
  for (let i = 0; i < world.particles.length; i++) {
    const pt = world.particles[i];
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (0.45 + 0.55 * alpha), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Floating "+points" and status popups
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < world.floatingTexts.length; i++) {
    const ft = world.floatingTexts[i];
    const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
    ctx.globalAlpha = Math.max(0, alpha);
    const fontSize = Math.round(16 * ft.scale);
    ctx.font = `800 ${fontSize}px ${FONT_STACK}`;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(5, 7, 20, 0.85)';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.restore();
}

function drawScreenFlashes(ctx, world) {
  if (world.damageFlash > 0) {
    const grad = ctx.createRadialGradient(
      WIDTH * 0.5,
      HEIGHT * 0.5,
      HEIGHT * 0.2,
      WIDTH * 0.5,
      HEIGHT * 0.5,
      WIDTH * 0.65,
    );
    grad.addColorStop(0, `rgba(255, 45, 95, ${world.damageFlash * 0.22})`);
    grad.addColorStop(1, `rgba(255, 30, 80, ${world.damageFlash * 0.65})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }

  if (world.shieldFlash > 0) {
    ctx.fillStyle = `rgba(57, 255, 158, ${world.shieldFlash * 0.28})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
}

function drawWaveBanner(ctx, world) {
  if (world.waveBannerTimer <= 0 || world.state !== 'playing') return;
  const fadeIn = Math.min(1, (2.1 - world.waveBannerTimer) * 5);
  const fadeOut = Math.min(1, world.waveBannerTimer * 2.2);
  const alpha = Math.max(0, Math.min(1, Math.min(fadeIn, fadeOut)));

  ctx.save();
  ctx.globalAlpha = alpha;
  const y = 136;
  const grad = ctx.createLinearGradient(WIDTH * 0.2, y, WIDTH * 0.8, y);
  grad.addColorStop(0, 'rgba(71, 243, 255, 0)');
  grad.addColorStop(0.5, 'rgba(13, 24, 58, 0.82)');
  grad.addColorStop(1, 'rgba(71, 243, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(WIDTH * 0.18, y - 30, WIDTH * 0.64, 62);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = PALETTE.hudAccent;
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 28px ${FONT_STACK}`;
  ctx.fillText(world.waveBannerText, WIDTH * 0.5, y - 6);

  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = `700 12px ${MONO_STACK}`;
  ctx.fillText(world.waveBannerSub, WIDTH * 0.5, y + 17);
  ctx.restore();
}

function drawHud(ctx, world, audioMuted) {
  ctx.save();

  // Subtle top readability vignette
  const topGrad = ctx.createLinearGradient(0, 0, 0, 96);
  topGrad.addColorStop(0, 'rgba(4, 7, 20, 0.78)');
  topGrad.addColorStop(1, 'rgba(4, 7, 20, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, WIDTH, 96);

  // TOP-LEFT: Lives as small ship icons
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = `700 11px ${MONO_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('LIVES', 24, 14);

  const slots = Math.max(PLAYER.startLives, world.lives);
  for (let i = 0; i < slots; i++) {
    const ix = 34 + i * 28;
    const iy = 42;
    ctx.save();
    ctx.translate(ix, iy);
    if (i < world.lives) {
      ctx.shadowColor = PALETTE.playerMain;
      ctx.shadowBlur = 8;
      drawPlayerShipShape(ctx, 0.58, false);
    } else {
      ctx.globalAlpha = 0.2;
      drawPlayerShipShape(ctx, 0.58, false);
    }
    ctx.restore();
  }

  // TOP CENTER: Large SCORE + Combo multiplier near score when active
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = `700 11px ${MONO_STACK}`;
  ctx.fillText('SCORE', WIDTH * 0.5, 10);

  ctx.shadowColor = PALETTE.hudAccent;
  ctx.shadowBlur = 14;
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `900 38px ${MONO_STACK}`;
  ctx.fillText(formatScore(world.score), WIDTH * 0.5, 22);
  ctx.shadowBlur = 0;

  if (world.comboMultiplier > 1) {
    const pillW = 136;
    const pillH = 24;
    const px = WIDTH * 0.5 - pillW * 0.5;
    const py = 66;
    drawRoundedRect(ctx, px, py, pillW, pillH, 12);
    ctx.fillStyle = 'rgba(255, 216, 77, 0.16)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.comboGold;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = PALETTE.comboGold;
    ctx.font = `800 13px ${MONO_STACK}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(`x${world.comboMultiplier} COMBO`, WIDTH * 0.5, py + 11);

    // Thin combo timer bar
    const ratio = Math.max(0, Math.min(1, world.comboTimer / COMBO.windowDuration));
    ctx.fillStyle = PALETTE.comboGold;
    ctx.fillRect(px + 14, py + pillH - 4, (pillW - 28) * ratio, 2.5);
  }

  // TOP-RIGHT: WAVE number
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = `700 11px ${MONO_STACK}`;
  ctx.fillText('SECTOR', WIDTH - 24, 14);

  ctx.shadowColor = '#ff4fd8';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 26px ${MONO_STACK}`;
  ctx.fillText(`WAVE ${world.wave}`, WIDTH - 24, 27);
  ctx.shadowBlur = 0;

  const remaining = Math.max(0, world.waveTotal - world.waveDefeated);
  ctx.fillStyle = '#a7b9d8';
  ctx.font = `600 11px ${MONO_STACK}`;
  ctx.fillText(`HOSTILES: ${remaining}/${world.waveTotal}`, WIDTH - 24, 57);

  // BOTTOM-LEFT: Active power-up timers
  const active = [];
  if (world.player.tripleTimer > 0) {
    active.push({ spec: POWERUP.types.triple, time: world.player.tripleTimer });
  }
  if (world.player.rapidTimer > 0) {
    active.push({ spec: POWERUP.types.rapid, time: world.player.rapidTimer });
  }
  if (world.player.shieldTimer > 0) {
    active.push({ spec: POWERUP.types.shield, time: world.player.shieldTimer });
  }

  let pillX = 20;
  const pillY = HEIGHT - 38;
  for (let i = 0; i < active.length; i++) {
    const entry = active[i];
    const w = 132;
    const h = 24;
    drawRoundedRect(ctx, pillX, pillY, w, h, 7);
    ctx.fillStyle = 'rgba(7, 12, 30, 0.8)';
    ctx.fill();
    ctx.strokeStyle = entry.spec.color;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const pct = Math.max(0, Math.min(1, entry.time / entry.spec.duration));
    ctx.fillStyle = entry.spec.color;
    ctx.globalAlpha = 0.24;
    drawRoundedRect(ctx, pillX + 2, pillY + 2, (w - 4) * pct, h - 4, 5);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 11px ${MONO_STACK}`;
    ctx.fillText(`${entry.spec.label} ${entry.time.toFixed(1)}s`, pillX + 8, pillY + h * 0.5 + 0.5);
    pillX += w + 10;
  }

  // BOTTOM-RIGHT: Controls hint / sound status
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(176, 198, 232, 0.65)';
  ctx.font = `600 11px ${MONO_STACK}`;
  ctx.fillText(`[P] PAUSE   [M] ${audioMuted ? 'MUTED' : 'SOUND ON'}`, WIDTH - 20, HEIGHT - 14);

  ctx.restore();
}

function drawTitleOverlay(ctx, world) {
  ctx.save();

  // Subtle dark center vignette for title readability
  const vig = ctx.createRadialGradient(
    WIDTH * 0.5,
    HEIGHT * 0.44,
    40,
    WIDTH * 0.5,
    HEIGHT * 0.5,
    WIDTH * 0.6,
  );
  vig.addColorStop(0, 'rgba(6, 9, 26, 0.55)');
  vig.addColorStop(1, 'rgba(4, 6, 18, 0.78)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Top arcade badge
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = `700 12px ${MONO_STACK}`;
  ctx.fillText('DEEP-SPACE ARCADE SHOOTER', WIDTH * 0.5, 92);

  // Main Title: NEON VOID
  const titleGrad = ctx.createLinearGradient(WIDTH * 0.5 - 240, 120, WIDTH * 0.5 + 240, 185);
  titleGrad.addColorStop(0, '#47f3ff');
  titleGrad.addColorStop(0.5, '#ffffff');
  titleGrad.addColorStop(1, '#ff4fd8');
  ctx.shadowColor = '#47f3ff';
  ctx.shadowBlur = 24;
  ctx.fillStyle = titleGrad;
  ctx.font = `900 72px ${FONT_STACK}`;
  ctx.fillText(GAME_TITLE, WIDTH * 0.5, 148);

  // Subtitle: STAR SALVAGE
  ctx.shadowColor = '#ff4fd8';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffd84d';
  ctx.font = `800 24px ${MONO_STACK}`;
  ctx.fillText(`—  ${GAME_SUBTITLE}  —`, WIDTH * 0.5, 206);
  ctx.shadowBlur = 0;

  // Best Score display
  const bestBoxW = 246;
  const bestBoxH = 36;
  drawRoundedRect(ctx, WIDTH * 0.5 - bestBoxW * 0.5, 240, bestBoxW, bestBoxH, 18);
  ctx.fillStyle = 'rgba(13, 21, 52, 0.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 216, 77, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = PALETTE.comboGold;
  ctx.font = `800 15px ${MONO_STACK}`;
  ctx.fillText(`BEST SCORE: ${formatScore(world.bestScore)}`, WIDTH * 0.5, 259);

  // Pulsing Start CTA
  const pulse = 0.78 + 0.22 * Math.sin(world.time * 4.5);
  const ctaW = 412;
  const ctaH = 52;
  const ctaX = WIDTH * 0.5 - ctaW * 0.5;
  const ctaY = 304;

  ctx.save();
  ctx.globalAlpha = pulse;
  drawRoundedRect(ctx, ctaX, ctaY, ctaW, ctaH, 12);
  ctx.fillStyle = 'rgba(71, 243, 255, 0.16)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.playerMain;
  ctx.lineWidth = 2.2;
  ctx.shadowColor = PALETTE.playerMain;
  ctx.shadowBlur = 16;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 20px ${FONT_STACK}`;
  ctx.fillText('CLICK OR PRESS ENTER TO START', WIDTH * 0.5, ctaY + ctaH * 0.5 + 1);
  ctx.restore();

  // Controls Panel
  const panelW = 540;
  const panelH = 88;
  const panelX = WIDTH * 0.5 - panelW * 0.5;
  const panelY = 384;
  drawRoundedRect(ctx, panelX, panelY, panelW, panelH, 12);
  ctx.fillStyle = 'rgba(8, 13, 34, 0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(126, 147, 184, 0.32)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = `800 12px ${MONO_STACK}`;
  ctx.fillText('CONTROLS', WIDTH * 0.5, panelY + 18);

  ctx.fillStyle = '#dbeaff';
  ctx.font = `600 14px ${MONO_STACK}`;
  ctx.fillText('MOVE: WASD / ARROWS / MOUSE    |    FIRE: SPACE / CLICK', WIDTH * 0.5, panelY + 44);
  ctx.fillStyle = '#9bb2d6';
  ctx.font = `600 13px ${MONO_STACK}`;
  ctx.fillText('PAUSE: P   •   MUTE: M   •   CHAIN KILLS FOR COMBO MULTIPLIER', WIDTH * 0.5, panelY + 68);

  // Compact hostile ship showcase row
  const showcase = [
    ENEMY_TYPES.drifter,
    ENEMY_TYPES.weaver,
    ENEMY_TYPES.kamikaze,
    ENEMY_TYPES.brute,
  ];
  const rowY = 516;
  const spacing = 168;
  const startX = WIDTH * 0.5 - spacing * 1.5;

  for (let i = 0; i < showcase.length; i++) {
    const spec = showcase[i];
    const sx = startX + i * spacing;
    ctx.save();
    ctx.translate(sx, rowY);
    const drawR = spec.kind === 'brute' ? 16 : 13;
    drawEnemySprite(ctx, spec.kind, drawR, spec.color, spec.accent, world.time, 0, 0, spec.hp, 1);
    ctx.restore();

    ctx.fillStyle = spec.color;
    ctx.font = `700 11px ${MONO_STACK}`;
    ctx.fillText(`${spec.label.toUpperCase()}  ${spec.points}`, sx, rowY + 28);
  }

  ctx.restore();
}

function drawPauseOverlay(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 18, 0.65)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const boxW = 360;
  const boxH = 170;
  const bx = WIDTH * 0.5 - boxW * 0.5;
  const by = HEIGHT * 0.5 - boxH * 0.5;
  drawRoundedRect(ctx, bx, by, boxW, boxH, 16);
  ctx.fillStyle = 'rgba(10, 16, 40, 0.94)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudAccent;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = PALETTE.hudAccent;
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 38px ${FONT_STACK}`;
  ctx.fillText('PAUSED', WIDTH * 0.5, by + 56);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#d3e7ff';
  ctx.font = `700 15px ${MONO_STACK}`;
  ctx.fillText('PRESS P OR ENTER TO RESUME', WIDTH * 0.5, by + 106);

  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = `600 13px ${MONO_STACK}`;
  ctx.fillText('PRESS M TO TOGGLE SOUND', WIDTH * 0.5, by + 136);
  ctx.restore();
}

function drawGameOverOverlay(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(5, 6, 18, 0.74)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const cardW = 500;
  const cardH = 382;
  const cx = WIDTH * 0.5 - cardW * 0.5;
  const cy = HEIGHT * 0.5 - cardH * 0.5;

  drawRoundedRect(ctx, cx, cy, cardW, cardH, 18);
  ctx.fillStyle = 'rgba(11, 15, 38, 0.94)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.dangerRed;
  ctx.lineWidth = 2.4;
  ctx.shadowColor = PALETTE.dangerRed;
  ctx.shadowBlur = 22;
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // GAME OVER header
  ctx.shadowColor = PALETTE.dangerRed;
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ff4d79';
  ctx.font = `900 54px ${FONT_STACK}`;
  ctx.fillText('GAME OVER', WIDTH * 0.5, cy + 64);
  ctx.shadowBlur = 0;

  // FINAL SCORE
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = `700 13px ${MONO_STACK}`;
  ctx.fillText('FINAL SCORE', WIDTH * 0.5, cy + 124);

  ctx.shadowColor = PALETTE.hudAccent;
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 52px ${MONO_STACK}`;
  ctx.fillText(formatScore(world.score), WIDTH * 0.5, cy + 168);
  ctx.shadowBlur = 0;

  if (world.newBest && world.score > 0) {
    ctx.fillStyle = PALETTE.comboGold;
    ctx.font = `800 13px ${MONO_STACK}`;
    ctx.fillText('★ NEW BEST SCORE ★', WIDTH * 0.5, cy + 206);
  }

  // Stats row: Wave Reached + Best Score
  const statY = cy + 248;
  drawRoundedRect(ctx, cx + 36, statY - 26, 204, 54, 10);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 79, 216, 0.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = `700 11px ${MONO_STACK}`;
  ctx.fillText('WAVE REACHED', cx + 138, statY - 10);
  ctx.fillStyle = '#ff85e5';
  ctx.font = `900 22px ${MONO_STACK}`;
  ctx.fillText(`WAVE ${world.wave}`, cx + 138, statY + 13);

  drawRoundedRect(ctx, cx + 260, statY - 26, 204, 54, 10);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 216, 77, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = `700 11px ${MONO_STACK}`;
  ctx.fillText('BEST SCORE', cx + 362, statY - 10);
  ctx.fillStyle = PALETTE.comboGold;
  ctx.font = `900 22px ${MONO_STACK}`;
  ctx.fillText(formatScore(world.bestScore), cx + 362, statY + 13);

  // Restart CTA
  const pulse = 0.78 + 0.22 * Math.sin(world.time * 4.5);
  ctx.save();
  ctx.globalAlpha = pulse;
  drawRoundedRect(ctx, WIDTH * 0.5 - 190, cy + 306, 380, 48, 12);
  ctx.fillStyle = 'rgba(71, 243, 255, 0.16)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.playerMain;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 18px ${FONT_STACK}`;
  ctx.fillText('PRESS ENTER TO PLAY AGAIN', WIDTH * 0.5, cy + 331);
  ctx.restore();

  ctx.restore();
}

export function renderFrame(ctx, world, options = {}) {
  const audioMuted = Boolean(options.audioMuted);

  ctx.save();
  drawBackground(ctx, world);

  // World layer with screen shake
  ctx.save();
  ctx.translate(world.shakeX, world.shakeY);
  drawPowerups(ctx, world);
  drawBullets(ctx, world);
  drawEnemies(ctx, world);
  drawPlayer(ctx, world);
  drawEffects(ctx, world);
  ctx.restore();

  drawScreenFlashes(ctx, world);
  drawWaveBanner(ctx, world);

  if (world.state === 'title') {
    drawTitleOverlay(ctx, world);
  } else if (world.state === 'playing') {
    drawHud(ctx, world, audioMuted);
  } else if (world.state === 'paused') {
    drawHud(ctx, world, audioMuted);
    drawPauseOverlay(ctx);
  } else if (world.state === 'gameover') {
    drawHud(ctx, world, audioMuted);
    drawGameOverOverlay(ctx, world);
  }

  ctx.restore();
}
