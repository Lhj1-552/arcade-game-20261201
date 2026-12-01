// Void Harvest — tuning constants and the neon palette.
// Every number that shapes how the game feels lives here, so a balance
// change is one edit and never a hunt through the rules or the renderer.

export const VIEW = { width: 1280, height: 720 };

export const PALETTE = {
  backgroundTop: '#070a1c',
  backgroundBottom: '#12041f',
  starDim: '#8fa3d9',
  starBright: '#e8f0ff',
  ship: '#7df9ff',
  shipCore: '#ffffff',
  shipTrail: '#2fd4e8',
  bullet: '#ffe45e',
  seed: '#ffd23e',
  seedGlow: '#ff9d00',
  shardDrifter: '#ff4d6d',
  shardChaser: '#ff2e88',
  shardSplitter: '#c86bff',
  shardWeaver: '#ff7a3c',
  shardMote: '#e58cff',
  particle: '#bfe9ff',
  hudText: '#eaf6ff',
  hudDim: '#8fa8c8',
  danger: '#ff4d6d',
  combo: '#ffd23e',
  banner: '#7df9ff',
};

export const TUNING = {
  // Ship.
  shipRadius: 14,
  shipAccel: 1500,
  shipMaxSpeed: 360,
  shipDrag: 3.2,
  // Shooting.
  fireInterval: 0.13,
  bulletSpeed: 720,
  bulletRadius: 4,
  bulletLife: 0.9,
  // Dash: a short burst of speed with brief invulnerability.
  dashSpeed: 760,
  dashTime: 0.18,
  dashCooldown: 1.4,
  dashInvuln: 0.28,
  // Lives and death.
  startLives: 3,
  deathInvuln: 2.2,
  deathClearRadius: 220,
  // Combo: seeds collected inside this window keep the chain alive.
  comboWindow: 3.0,
  comboStep: 0.25,
  comboMax: 5,
  // Scoring.
  seedPoints: 50,
  shardPoints: { drifter: 100, chaser: 150, splitter: 200, weaver: 250, mote: 50 },
  waveClearBonus: 250,
  closeRange: 140,
  closeBonus: 0.5,
  // Waves.
  waveIntermission: 2.2,
  surgeEvery: 5,
  surgeDensity: 1.6,
  // Seeds.
  seedSpawnInterval: 1.4,
  seedMax: 5,
  seedRadius: 11,
  seedLife: 12,
  // Shards.
  shardSpawnStagger: 0.45,
  shardBaseSpeed: 55,
  chaserTurn: 2.4,
  weaverFrequency: 2.6,
  weaverAmplitude: 90,
  splitterChildren: 2,
  // Fixed-step simulation.
  stepSeconds: 1 / 60,
};
