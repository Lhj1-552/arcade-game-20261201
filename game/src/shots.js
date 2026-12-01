// Void Harvest — staged screenshot scenes.
// `?shot=start|play|wave|end&seed=N` drives the real game rules into a
// readable scene: the title screen, mid-wave action, a later denser wave,
// and the game-over screen. Nothing here draws a fake frame; each scene is
// produced by running the simulation with a scripted autopilot.

import { MODES, damageShip, startGame, startWave, updateWorld } from './world.js';
import { TUNING } from './config.js';

// A fake input that plays the game: it chases the nearest seed, aims at
// the nearest shard and holds the trigger, so the staged scenes show real
// score, combo and wave progress.
function autopilotInput(world) {
  const ship = world.ship;
  let nearestSeed = null;
  let nearestSeedD = Infinity;
  for (const seed of world.seeds) {
    const d = Math.hypot(seed.x - ship.x, seed.y - ship.y);
    if (d < nearestSeedD) { nearestSeedD = d; nearestSeed = seed; }
  }
  let nearestShard = null;
  let nearestShardD = Infinity;
  for (const shard of world.shards) {
    const d = Math.hypot(shard.x - ship.x, shard.y - ship.y);
    if (d < nearestShardD) { nearestShardD = d; nearestShard = shard; }
  }
  const target = nearestSeed ?? { x: 640, y: 360 };
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const len = Math.hypot(dx, dy) || 1;
  const aim = nearestShard ?? { x: ship.x + Math.cos(ship.angle) * 200, y: ship.y + Math.sin(ship.angle) * 200 };
  return {
    mouse: { x: aim.x, y: aim.y, down: true },
    firing: true,
    moveX: () => (Math.abs(dx) < 24 ? 0 : Math.sign(dx / len)),
    moveY: () => (Math.abs(dy) < 24 ? 0 : Math.sign(dy / len)),
    consume: () => false,
    endStep: () => {},
  };
}

function simulate(world, seconds, drive) {
  const steps = Math.round(seconds / TUNING.stepSeconds);
  for (let i = 0; i < steps; i++) {
    const input = drive ? autopilotInput(world) : { mouse: { x: 640, y: 300, down: false }, firing: false, moveX: () => 0, moveY: () => 0, consume: () => false, endStep: () => {} };
    updateWorld(world, TUNING.stepSeconds, input, null);
    if (world.mode === MODES.over) break;
  }
}

// Stage one of the four named scenes on a fresh world.
export function applyShot(world, shot) {
  if (shot === 'start') {
    world.mode = MODES.title;
    world.best = 18450;
    return;
  }
  startGame(world);
  if (shot === 'play') {
    // Twelve seconds in: wave 1 is cleared and wave 2 is well under way,
    // so the frame holds shards, seeds, a combo and a live score.
    simulate(world, 12, true);
    return;
  }
  if (shot === 'wave') {
    // Jump to wave 6 (a surge wave is every 5th; wave 6 follows one) and
    // play it out so the field is dense and the wave number reads clearly.
    startWave(world, null);
    world.wave = 5;
    startWave(world, null);
    simulate(world, 7, true);
    return;
  }
  if (shot === 'end') {
    simulate(world, 6, true);
    // End the run through the real damage path: three lethal hits.
    for (let i = 0; i < 3; i++) {
      world.ship.invuln = 0;
      damageShip(world, null);
      simulate(world, 0.4, false);
      if (world.mode === MODES.over) break;
    }
    world.mode = MODES.over;
    return;
  }
  // Unknown shot name: leave the title screen up.
  world.mode = MODES.title;
}
