// Game constants and balancing tables for NEON VOID — Star Salvage.

export const GAME_TITLE = 'NEON VOID';
export const GAME_SUBTITLE = 'STAR SALVAGE';

export const WIDTH = 960;
export const HEIGHT = 640;
export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;

export const STORAGE_BEST_KEY = 'neon_void_star_salvage_best_v1';

export const PLAYER = {
  startX: WIDTH * 0.5,
  startY: HEIGHT - 92,
  radius: 15,
  hitRadius: 12,
  marginX: 28,
  marginY: 30,
  keySpeed: 370,
  mouseSpeed: 640,
  startLives: 3,
  maxLives: 5,
  invulnDuration: 2.0,
  shieldHitInvuln: 1.0,
  fireCooldown: 0.16,
  rapidCooldown: 0.075,
  bulletSpeed: 700,
  bulletRadius: 4.5,
  tripleSpreadRad: 0.18,
};

export const ENEMY_TYPES = {
  drifter: {
    kind: 'drifter',
    label: 'Drifter',
    hp: 1,
    radius: 17,
    speed: 96,
    swayAmp: 92,
    swayFreq: 2.25,
    points: 100,
    color: '#ff4fd8',
    accent: '#ffa8ec',
  },
  weaver: {
    kind: 'weaver',
    label: 'Weaver',
    hp: 1,
    radius: 15,
    speed: 154,
    zigSpeed: 215,
    zigPeriod: 0.92,
    points: 150,
    color: '#ff8c2b',
    accent: '#ffd394',
  },
  kamikaze: {
    kind: 'kamikaze',
    label: 'Kamikaze',
    hp: 1,
    radius: 15,
    speed: 184,
    turnRate: 3.9,
    points: 200,
    color: '#b55cff',
    accent: '#e2bdff',
  },
  brute: {
    kind: 'brute',
    label: 'Brute',
    hp: 3,
    radius: 27,
    speed: 68,
    swayAmp: 46,
    swayFreq: 1.15,
    points: 300,
    color: '#39ff88',
    accent: '#b4ffd3',
  },
};

export const WAVE = {
  baseCount: 6,
  perWaveCount: 3,
  clearBonusPerWave: 250,
  intermissionDuration: 1.45,
  bannerDuration: 2.1,
  baseSpawnInterval: 0.9,
  minSpawnInterval: 0.3,
  spawnIntervalStep: 0.075,
  speedScalePerWave: 0.085,
  maxSpeedScale: 2.1,
};

export function waveEnemyCount(wave) {
  return WAVE.baseCount + WAVE.perWaveCount * wave;
}

export const COMBO = {
  windowDuration: 3.3,
  killsPerStep: 2,
  maxMultiplier: 8,
};

export const POWERUP = {
  dropChance: 0.16,
  fallSpeed: 96,
  radius: 15,
  pickupRadiusBonus: 14,
  lifeMaxBonusPoints: 500,
  types: {
    triple: {
      kind: 'triple',
      duration: 10,
      color: '#38e8ff',
      short: 'T',
      label: 'TRIPLE SHOT',
    },
    shield: {
      kind: 'shield',
      duration: 12,
      color: '#39ff9e',
      short: 'S',
      label: 'SHIELD',
    },
    rapid: {
      kind: 'rapid',
      duration: 8,
      color: '#ffd84d',
      short: 'R',
      label: 'RAPID FIRE',
    },
    life: {
      kind: 'life',
      duration: 0,
      color: '#ff4d79',
      short: '+1',
      label: 'EXTRA LIFE',
    },
  },
};

export const POWERUP_KINDS = ['triple', 'shield', 'rapid', 'life'];

export const STAR_LAYERS = [
  { count: 65, minSpeed: 18, maxSpeed: 36, minSize: 0.9, maxSize: 1.6, alpha: 0.42 },
  { count: 44, minSpeed: 48, maxSpeed: 84, minSize: 1.3, maxSize: 2.2, alpha: 0.68 },
  { count: 24, minSpeed: 105, maxSpeed: 165, minSize: 1.8, maxSize: 2.9, alpha: 0.95 },
];

export const PALETTE = {
  bgTop: '#050714',
  bgMid: '#090d24',
  bgBottom: '#0c0820',
  playerMain: '#47f3ff',
  playerCore: '#ffffff',
  playerWing: '#1b9ce5',
  bulletNormal: '#66f7ff',
  bulletRapid: '#ffe169',
  hudText: '#eef8ff',
  hudDim: '#7e93b8',
  hudAccent: '#47f3ff',
  comboGold: '#ffd84d',
  dangerRed: '#ff3b6b',
};
