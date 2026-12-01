// Void Harvest — the rules and the state of one run.
// Owns the ship, bullets, star-seeds, void shards, waves, combo, lives and
// score. Nothing here draws or listens to the DOM: updateWorld advances the
// simulation one fixed step, and the renderer reads the same state.

import { PALETTE, TUNING, VIEW } from './config.js';
import { makeRng } from './rng.js';

export const MODES = { title: 'title', playing: 'playing', paused: 'paused', over: 'over' };

const SHARD_KINDS = ['drifter', 'chaser', 'splitter', 'weaver'];

// Which shard kinds a wave may contain. Wave 1 is slow drifters only; each
// later wave adds one new kind, so the patterns stay readable as they grow.
export function waveKinds(wave) {
  if (wave <= 1) return ['drifter'];
  if (wave === 2) return ['drifter', 'chaser'];
  if (wave === 3) return ['drifter', 'chaser', 'splitter'];
  return SHARD_KINDS;
}

export function comboMultiplier(combo) {
  if (combo <= 1) return 1;
  return Math.min(1 + (combo - 1) * TUNING.comboStep, TUNING.comboMax);
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const stars = [];
  for (let i = 0; i < 150; i++) {
    stars.push({
      x: rng.range(0, VIEW.width),
      y: rng.range(0, VIEW.height),
      size: rng.range(0.6, 2.2),
      speed: rng.range(6, 42),
      twinkle: rng.range(0, Math.PI * 2),
      bright: rng.chance(0.25),
    });
  }
  return {
    seed,
    rng,
    mode: MODES.title,
    time: 0,
    stars,
    ship: freshShip(),
    bullets: [],
    seeds: [],
    shards: [],
    spawnQueue: [],
    spawnTimer: 0,
    particles: [],
    floaters: [],
    score: 0,
    best: 0,
    combo: 0,
    comboTimer: 0,
    lives: TUNING.startLives,
    wave: 0,
    waveState: 'idle',
    waveTimer: 0,
    seedTimer: 1,
    banner: '',
    bannerTimer: 0,
    muted: false,
    stats: { shotsFired: 0, shardsDestroyed: 0, seedsCollected: 0, closeKills: 0 },
  };
}

function freshShip() {
  return {
    x: VIEW.width / 2,
    y: VIEW.height / 2 + 80,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: TUNING.shipRadius,
    invuln: 0,
    dashTime: 0,
    dashCooldown: 0,
    dashX: 0,
    dashY: 0,
    fireCooldown: 0,
    alive: true,
  };
}

export function startGame(world) {
  world.mode = MODES.playing;
  world.time = 0;
  world.ship = freshShip();
  world.bullets = [];
  world.seeds = [];
  world.shards = [];
  world.spawnQueue = [];
  world.particles = [];
  world.floaters = [];
  world.score = 0;
  world.combo = 0;
  world.comboTimer = 0;
  world.lives = TUNING.startLives;
  world.wave = 0;
  world.waveState = 'idle';
  world.waveTimer = 1.2;
  world.seedTimer = 0.8;
  world.banner = '';
  world.bannerTimer = 0;
  world.stats = { shotsFired: 0, shardsDestroyed: 0, seedsCollected: 0, closeKills: 0 };
}

export function startWave(world, sfx) {
  world.wave += 1;
  const surge = world.wave % TUNING.surgeEvery === 0;
  const kinds = waveKinds(world.wave);
  let count = 5 + world.wave * 2;
  if (surge) count = Math.round(count * TUNING.surgeDensity);
  world.spawnQueue = [];
  for (let i = 0; i < count; i++) {
    const kind = kinds[i % kinds.length];
    world.spawnQueue.push(kind);
  }
  // Shuffle the queue with the seeded RNG so the pattern is fixed per seed.
  for (let i = world.spawnQueue.length - 1; i > 0; i--) {
    const j = Math.floor(world.rng.next() * (i + 1));
    [world.spawnQueue[i], world.spawnQueue[j]] = [world.spawnQueue[j], world.spawnQueue[i]];
  }
  world.spawnTimer = 0;
  world.waveState = 'active';
  world.banner = surge ? `WAVE ${world.wave} — SURGE` : `WAVE ${world.wave}`;
  world.bannerTimer = 1.8;
  if (sfx) sfx.waveStart();
}

function spawnShard(world, kind) {
  const edge = world.rng.int(0, 3);
  const margin = 40;
  let x;
  let y;
  if (edge === 0) { x = world.rng.range(margin, VIEW.width - margin); y = -margin; }
  else if (edge === 1) { x = world.rng.range(margin, VIEW.width - margin); y = VIEW.height + margin; }
  else if (edge === 2) { x = -margin; y = world.rng.range(margin, VIEW.height - margin); }
  else { x = VIEW.width + margin; y = world.rng.range(margin, VIEW.height - margin); }
  const toCentre = Math.atan2(VIEW.height / 2 - y, VIEW.width / 2 - x);
  const speed = TUNING.shardBaseSpeed + world.wave * 7 + world.rng.range(-12, 24);
  const radius = kind === 'mote' ? 10 : kind === 'splitter' ? 26 : kind === 'weaver' ? 17 : 20;
  world.shards.push({
    kind,
    x,
    y,
    vx: Math.cos(toCentre) * speed,
    vy: Math.sin(toCentre) * speed,
    radius,
    angle: world.rng.angle(),
    spin: world.rng.range(-2.4, 2.4),
    speed,
    baseAngle: toCentre,
    wobble: world.rng.range(0, Math.PI * 2),
    hp: kind === 'splitter' ? 2 : 1,
    flash: 0,
  });
}

function spawnSeed(world) {
  world.seeds.push({
    x: world.rng.range(60, VIEW.width - 60),
    y: world.rng.range(90, VIEW.height - 60),
    radius: TUNING.seedRadius,
    life: TUNING.seedLife,
    phase: world.rng.range(0, Math.PI * 2),
    vx: world.rng.range(-14, 14),
    vy: world.rng.range(-14, 14),
  });
}

function addScore(world, base, x, y, label) {
  const mult = comboMultiplier(world.combo);
  const points = Math.round(base * mult);
  world.score += points;
  world.floaters.push({ x, y, text: label ? `${label} +${points}` : `+${points}`, life: 0.9, max: 0.9 });
  return points;
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const angle = world.rng.angle();
    const v = world.rng.range(speed * 0.3, speed);
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      life: world.rng.range(0.35, 0.8),
      max: 0.8,
      size: world.rng.range(1.5, 3.5),
      color,
    });
  }
}

function destroyShard(world, shard, sfx, byBullet) {
  const index = world.shards.indexOf(shard);
  if (index !== -1) world.shards.splice(index, 1);
  world.stats.shardsDestroyed += 1;
  const color = PALETTE[`shard${shard.kind[0].toUpperCase()}${shard.kind.slice(1)}`] ?? PALETTE.shardDrifter;
  burst(world, shard.x, shard.y, color, shard.kind === 'splitter' ? 22 : 14, 260);
  if (sfx) sfx.explosion();
  const distance = Math.hypot(shard.x - world.ship.x, shard.y - world.ship.y);
  const close = byBullet && distance < TUNING.closeRange;
  if (close) world.stats.closeKills += 1;
  const base = TUNING.shardPoints[shard.kind] ?? 100;
  const points = close ? Math.round(base * (1 + TUNING.closeBonus)) : base;
  addScore(world, points, shard.x, shard.y, close ? 'CLOSE' : '');
  if (shard.kind === 'splitter') {
    for (let i = 0; i < TUNING.splitterChildren; i++) {
      const angle = world.rng.angle();
      world.shards.push({
        kind: 'mote',
        x: shard.x,
        y: shard.y,
        vx: Math.cos(angle) * 150,
        vy: Math.sin(angle) * 150,
        radius: 10,
        angle: world.rng.angle(),
        spin: world.rng.range(-4, 4),
        speed: 150,
        baseAngle: angle,
        wobble: 0,
        hp: 1,
        flash: 0,
      });
    }
  }
}

// The ship is hit: lose a life, clear the shards around it so the cause of
// death stays readable, and grant brief invulnerability.
export function damageShip(world, sfx) {
  const ship = world.ship;
  if (ship.invuln > 0 || world.mode !== MODES.playing) return false;
  world.lives -= 1;
  world.combo = 0;
  world.comboTimer = 0;
  burst(world, ship.x, ship.y, PALETTE.ship, 30, 320);
  if (sfx) sfx.shipHit();
  // Clear nearby shards: the player sees what killed them, not a pile-up.
  world.shards = world.shards.filter((shard) => {
    const d = Math.hypot(shard.x - ship.x, shard.y - ship.y);
    if (d < TUNING.deathClearRadius) {
      burst(world, shard.x, shard.y, PALETTE.shardDrifter, 8, 200);
      return false;
    }
    return true;
  });
  if (world.lives <= 0) {
    world.mode = MODES.over;
    world.best = Math.max(world.best, world.score);
    if (sfx) sfx.gameOver();
    return true;
  }
  ship.invuln = TUNING.deathInvuln;
  ship.vx = 0;
  ship.vy = 0;
  return true;
}

function fireBullet(world, sfx) {
  const ship = world.ship;
  const dx = world.aimX - ship.x;
  const dy = world.aimY - ship.y;
  const angle = Math.atan2(dy, dx);
  ship.angle = angle;
  world.bullets.push({
    x: ship.x + Math.cos(angle) * (ship.radius + 6),
    y: ship.y + Math.sin(angle) * (ship.radius + 6),
    vx: Math.cos(angle) * TUNING.bulletSpeed,
    vy: Math.sin(angle) * TUNING.bulletSpeed,
    radius: TUNING.bulletRadius,
    life: TUNING.bulletLife,
  });
  world.stats.shotsFired += 1;
  if (sfx) sfx.shoot();
}

function collectSeed(world, seed, sfx) {
  const index = world.seeds.indexOf(seed);
  if (index !== -1) world.seeds.splice(index, 1);
  world.combo += 1;
  world.comboTimer = TUNING.comboWindow;
  world.stats.seedsCollected += 1;
  burst(world, seed.x, seed.y, PALETTE.seed, 10, 180);
  addScore(world, TUNING.seedPoints, seed.x, seed.y, `COMBO x${comboMultiplier(world.combo).toFixed(2).replace(/\.?0+$/, '')}`);
  if (sfx) sfx.pickup(world.combo);
}

function updateShip(world, dt, input, sfx) {
  const ship = world.ship;
  ship.invuln = Math.max(0, ship.invuln - dt);
  ship.dashCooldown = Math.max(0, ship.dashCooldown - dt);
  ship.fireCooldown = Math.max(0, ship.fireCooldown - dt);
  const mx = input.moveX();
  const my = input.moveY();
  const moving = mx !== 0 || my !== 0;
  if (input.consume('Space') && ship.dashCooldown <= 0 && ship.dashTime <= 0) {
    const dx = moving ? mx : Math.cos(ship.angle);
    const dy = moving ? my : Math.sin(ship.angle);
    const len = Math.hypot(dx, dy) || 1;
    ship.dashX = dx / len;
    ship.dashY = dy / len;
    ship.dashTime = TUNING.dashTime;
    ship.dashCooldown = TUNING.dashCooldown;
    ship.invuln = Math.max(ship.invuln, TUNING.dashInvuln);
    burst(world, ship.x, ship.y, PALETTE.shipTrail, 12, 200);
    if (sfx) sfx.dash();
  }
  if (ship.dashTime > 0) {
    ship.dashTime -= dt;
    ship.vx = ship.dashX * TUNING.dashSpeed;
    ship.vy = ship.dashY * TUNING.dashSpeed;
  } else {
    const len = Math.hypot(mx, my) || 1;
    ship.vx += (mx / len) * TUNING.shipAccel * dt * (moving ? 1 : 0);
    ship.vy += (my / len) * TUNING.shipAccel * dt * (moving ? 1 : 0);
    const drag = Math.exp(-TUNING.shipDrag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > TUNING.shipMaxSpeed) {
      ship.vx = (ship.vx / speed) * TUNING.shipMaxSpeed;
      ship.vy = (ship.vy / speed) * TUNING.shipMaxSpeed;
    }
  }
  ship.x = Math.min(VIEW.width - ship.radius, Math.max(ship.radius, ship.x + ship.vx * dt));
  ship.y = Math.min(VIEW.height - ship.radius, Math.max(ship.radius, ship.y + ship.vy * dt));
  const aimDx = world.aimX - ship.x;
  const aimDy = world.aimY - ship.y;
  if (Math.hypot(aimDx, aimDy) > 4) ship.angle = Math.atan2(aimDy, aimDx);
  if (input.firing && ship.fireCooldown <= 0) {
    ship.fireCooldown = TUNING.fireInterval;
    fireBullet(world, sfx);
  }
}

function updateShards(world, dt) {
  const ship = world.ship;
  for (const shard of world.shards) {
    shard.flash = Math.max(0, shard.flash - dt);
    shard.angle += shard.spin * dt;
    if (shard.kind === 'chaser') {
      const want = Math.atan2(ship.y - shard.y, ship.x - shard.x);
      const current = Math.atan2(shard.vy, shard.vx);
      let diff = want - current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const next = current + Math.max(-TUNING.chaserTurn * dt, Math.min(TUNING.chaserTurn * dt, diff));
      shard.vx = Math.cos(next) * shard.speed;
      shard.vy = Math.sin(next) * shard.speed;
    } else if (shard.kind === 'weaver') {
      shard.wobble += TUNING.weaverFrequency * dt;
      const px = Math.cos(shard.baseAngle);
      const py = Math.sin(shard.baseAngle);
      const nx = -py;
      const ny = px;
      const wobble = Math.sin(shard.wobble) * TUNING.weaverAmplitude;
      shard.x += (px * shard.speed + nx * wobble) * dt;
      shard.y += (py * shard.speed + ny * wobble) * dt;
    } else {
      shard.x += shard.vx * dt;
      shard.y += shard.vy * dt;
    }
    // Shards that drift off the far edge wrap back in from the opposite side.
    if (shard.x < -60) shard.x = VIEW.width + 50;
    if (shard.x > VIEW.width + 60) shard.x = -50;
    if (shard.y < -60) shard.y = VIEW.height + 50;
    if (shard.y > VIEW.height + 60) shard.y = -50;
  }
}

function updateBullets(world, dt, sfx) {
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const bullet = world.bullets[i];
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
    if (bullet.life <= 0 || bullet.x < -20 || bullet.x > VIEW.width + 20 || bullet.y < -20 || bullet.y > VIEW.height + 20) {
      world.bullets.splice(i, 1);
      continue;
    }
    for (let j = world.shards.length - 1; j >= 0; j--) {
      const shard = world.shards[j];
      const d = Math.hypot(bullet.x - shard.x, bullet.y - shard.y);
      if (d < bullet.radius + shard.radius) {
        world.bullets.splice(i, 1);
        shard.hp -= 1;
        shard.flash = 0.12;
        if (shard.hp <= 0) destroyShard(world, shard, sfx, true);
        break;
      }
    }
  }
}

function updateCollisions(world, sfx) {
  const ship = world.ship;
  for (let i = world.seeds.length - 1; i >= 0; i--) {
    const seed = world.seeds[i];
    if (Math.hypot(seed.x - ship.x, seed.y - ship.y) < seed.radius + ship.radius + 4) {
      collectSeed(world, seed, sfx);
    }
  }
  if (ship.invuln > 0) return;
  for (const shard of world.shards) {
    if (Math.hypot(shard.x - ship.x, shard.y - ship.y) < shard.radius + ship.radius - 2) {
      damageShip(world, sfx);
      return;
    }
  }
}

function updateParticles(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.exp(-2 * dt);
    p.vy *= Math.exp(-2 * dt);
    p.life -= dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.floaters.length - 1; i >= 0; i--) {
    const f = world.floaters[i];
    f.y -= 34 * dt;
    f.life -= dt;
    if (f.life <= 0) world.floaters.splice(i, 1);
  }
}

export function updateWorld(world, dt, input, sfx) {
  world.time += dt;
  for (const star of world.stars) {
    star.y += star.speed * dt;
    if (star.y > VIEW.height + 2) {
      star.y = -2;
      star.x = world.rng.range(0, VIEW.width);
    }
    star.twinkle += dt * 2;
  }
  world.bannerTimer = Math.max(0, world.bannerTimer - dt);
  updateParticles(world, dt);

  if (world.mode === MODES.title) {
    if (input.consume('Enter') || input.mouse.down) startGame(world);
    return;
  }
  if (world.mode === MODES.over) {
    if (input.consume('KeyR') || input.consume('Enter')) startGame(world);
    return;
  }
  if (world.mode === MODES.paused) {
    if (input.consume('KeyP') || input.consume('Escape')) world.mode = MODES.playing;
    if (input.consume('KeyR')) startGame(world);
    return;
  }

  // Playing.
  world.aimX = input.mouse.x;
  world.aimY = input.mouse.y;
  if (input.consume('KeyP') || input.consume('Escape')) {
    world.mode = MODES.paused;
    return;
  }
  if (input.consume('KeyR')) {
    startGame(world);
    return;
  }
  if (input.consume('KeyM')) {
    world.muted = !world.muted;
    if (sfx) sfx.muted = world.muted;
  }
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 0;
  }
  if (world.waveState === 'idle') {
    world.waveTimer -= dt;
    if (world.waveTimer <= 0) startWave(world, sfx);
  } else if (world.waveState === 'active') {
    if (world.spawnQueue.length > 0) {
      world.spawnTimer -= dt;
      if (world.spawnTimer <= 0) {
        world.spawnTimer = TUNING.shardSpawnStagger;
        spawnShard(world, world.spawnQueue.shift());
      }
    } else if (world.shards.length === 0) {
      world.waveState = 'clear';
      world.waveTimer = TUNING.waveIntermission;
      const bonus = TUNING.waveClearBonus * world.wave;
      world.score += bonus;
      world.floaters.push({ x: VIEW.width / 2, y: VIEW.height / 2 - 60, text: `WAVE CLEAR +${bonus}`, life: 1.4, max: 1.4 });
    }
  } else if (world.waveState === 'clear') {
    world.waveTimer -= dt;
    if (world.waveTimer <= 0) {
      world.waveState = 'idle';
      world.waveTimer = 0.4;
    }
  }
  world.seedTimer -= dt;
  if (world.seedTimer <= 0) {
    world.seedTimer = TUNING.seedSpawnInterval;
    if (world.seeds.length < TUNING.seedMax) spawnSeed(world);
  }
  for (let i = world.seeds.length - 1; i >= 0; i--) {
    const seed = world.seeds[i];
    seed.life -= dt;
    seed.x += seed.vx * dt;
    seed.y += seed.vy * dt;
    if (seed.x < 30 || seed.x > VIEW.width - 30) seed.vx *= -1;
    if (seed.y < 70 || seed.y > VIEW.height - 30) seed.vy *= -1;
    if (seed.life <= 0) world.seeds.splice(i, 1);
  }
  updateShip(world, dt, input, sfx);
  updateShards(world, dt);
  updateBullets(world, dt, sfx);
  updateCollisions(world, sfx);
}
