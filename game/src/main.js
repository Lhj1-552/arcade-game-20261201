// Void Harvest — boot and the fixed-step game loop.
// Parses `?seed=N` and `?shot=...`, sizes the 1280x720 canvas to the
// window, and runs the simulation at a fixed 60 Hz so play is identical
// on any display. `?selftest=1` runs a scripted check through the real
// update loop and reports the result in the DOM and on the console.

import { TUNING, VIEW } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { MODES, createWorld, damageShip, startGame, updateWorld } from './world.js';
import { drawWorld } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed');
const seed = seedParam === null ? 20261201 : seedParam;
const shot = params.get('shot');

const world = createWorld(seed);
const input = new Input(canvas);
const sfx = new SoundBank();
world.muted = false;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

window.addEventListener('pointerdown', () => sfx.unlock(), { once: false });
window.addEventListener('keydown', () => sfx.unlock(), { once: false });

if (shot) applyShot(world, shot);

// Debug handle for live playtests: the real world, input and controls.
window.__voidHarvest = { world, input, sfx, startGame: () => startGame(world), MODES };

function announce() {
  if (!statusEl) return;
  const lines = {
    title: 'Void Harvest. Title screen. Press Enter to start.',
    playing: `Score ${world.score}. Wave ${world.wave}. Lives ${world.lives}. Combo ${world.combo}.`,
    paused: 'Paused.',
    over: `Game over. Final score ${world.score}. Wave ${world.wave}. Press R to play again.`,
  };
  statusEl.textContent = lines[world.mode] ?? '';
}

let last = performance.now();
let accumulator = 0;
let announcedMode = world.mode;
function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  accumulator += elapsed;
  let steps = 0;
  while (accumulator >= TUNING.stepSeconds && steps < 5) {
    updateWorld(world, TUNING.stepSeconds, input, sfx);
    input.endStep();
    accumulator -= TUNING.stepSeconds;
    steps += 1;
  }
  if (steps === 5) accumulator = 0;
  drawWorld(ctx, world);
  if (world.mode !== announcedMode) {
    announcedMode = world.mode;
    announce();
  }
  requestAnimationFrame(frame);
}
announce();
requestAnimationFrame(frame);

// Scripted self-check: drives the real update loop with scripted inputs
// and reports score, lives and wave. Used by `?selftest=1` and by the
// headless playtest; it never draws a fake frame.
function runSelfTest() {
  const results = {};
  const fake = (aim) => ({
    mouse: { x: aim?.x ?? 640, y: aim?.y ?? 300, down: true },
    firing: true,
    moveX: () => 0,
    moveY: () => 0,
    consume: () => false,
    endStep: () => {},
  });
  const testWorld = createWorld(1);
  startGame(testWorld);
  results.modeAfterStart = testWorld.mode;
  const x0 = testWorld.ship.x;
  const y0 = testWorld.ship.y;
  const mover = {
    mouse: { x: 900, y: 200, down: false },
    firing: false,
    moveX: () => 1,
    moveY: () => -1,
    consume: () => false,
    endStep: () => {},
  };
  for (let i = 0; i < 30; i++) updateWorld(testWorld, TUNING.stepSeconds, mover, null);
  results.shipMoved = testWorld.ship.x > x0 + 10 && testWorld.ship.y < y0 - 10;
  results.shipPosition = [Math.round(testWorld.ship.x), Math.round(testWorld.ship.y)];
  for (let i = 0; i < 60 * 12; i++) {
    const shard = testWorld.shards[0];
    const aim = shard ? { x: shard.x, y: shard.y } : { x: 640, y: 300 };
    updateWorld(testWorld, TUNING.stepSeconds, fake(aim), null);
    if (testWorld.mode === MODES.over) break;
  }
  results.scoreAfterPlay = testWorld.score;
  results.waveAfterPlay = testWorld.wave;
  results.livesAfterPlay = testWorld.lives;
  results.shardsDestroyed = testWorld.stats.shardsDestroyed;
  results.seedsCollected = testWorld.stats.seedsCollected;
  results.scoreIncreased = testWorld.score > 0;
  // Losing a life decrements lives through the real damage path.
  const livesBefore = testWorld.lives;
  testWorld.ship.invuln = 0;
  damageShip(testWorld, null);
  results.livesBeforeHit = livesBefore;
  results.livesAfterHit = testWorld.lives;
  results.lifeLost = testWorld.lives === livesBefore - 1;
  // Restart returns to a fresh run.
  startGame(testWorld);
  results.modeAfterRestart = testWorld.mode;
  results.scoreAfterRestart = testWorld.score;
  results.livesAfterRestart = testWorld.lives;
  results.pass = results.shipMoved && results.scoreIncreased && results.lifeLost
    && results.modeAfterStart === 'playing'
    && results.modeAfterRestart === 'playing' && results.scoreAfterRestart === 0
    && results.livesAfterRestart === 3;
  return results;
}

if (params.get('selftest') === '1') {
  const results = runSelfTest();
  const el = document.createElement('pre');
  el.id = 'selftest';
  el.textContent = JSON.stringify(results);
  document.body.appendChild(el);
  document.title = `selftest ${results.pass ? 'PASS' : 'FAIL'}`;
  console.log('VOID_HARVEST_SELFTEST', JSON.stringify(results));
}
