// Void Harvest — canvas drawing and the HUD.
// Everything the player sees is drawn here from the world's state: the
// collapsing starfield, the neon geometric sprites, the particles, and the
// HUD (score top centre, lives top left, wave top right, combo under the
// score), plus the title, pause and game-over screens.

import { PALETTE, TUNING, VIEW } from './config.js';
import { MODES, comboMultiplier } from './world.js';

function shardColor(kind) {
  if (kind === 'chaser') return PALETTE.shardChaser;
  if (kind === 'splitter') return PALETTE.shardSplitter;
  if (kind === 'weaver') return PALETTE.shardWeaver;
  if (kind === 'mote') return PALETTE.shardMote;
  return PALETTE.shardDrifter;
}

// A jagged shard: a polygon whose vertices jitter around a circle.
function shardPath(ctx, shard) {
  const points = shard.kind === 'mote' ? 5 : 7;
  ctx.beginPath();
  for (let i = 0; i < points; i++) {
    const a = shard.angle + (i / points) * Math.PI * 2;
    const r = shard.radius * (i % 2 === 0 ? 1 : 0.62);
    const x = shard.x + Math.cos(a) * r;
    const y = shard.y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawShipShape(ctx, x, y, angle, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.8, size * 0.72);
  ctx.lineTo(-size * 0.4, 0);
  ctx.lineTo(-size * 0.8, -size * 0.72);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawStarSeed(ctx, seed, time) {
  const pulse = 1 + Math.sin(time * 4 + seed.phase) * 0.15;
  const r = seed.radius * pulse;
  ctx.save();
  ctx.translate(seed.x, seed.y);
  ctx.rotate(time * 0.8 + seed.phase);
  ctx.shadowColor = PALETTE.seedGlow;
  ctx.shadowBlur = 16;
  ctx.fillStyle = PALETTE.seed;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rr = i % 2 === 0 ? r : r * 0.38;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff8d6';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBackground(ctx, world) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, PALETTE.backgroundTop);
  gradient.addColorStop(1, PALETTE.backgroundBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const star of world.stars) {
    const alpha = 0.35 + 0.65 * Math.abs(Math.sin(star.twinkle));
    ctx.globalAlpha = star.bright ? alpha : alpha * 0.55;
    ctx.fillStyle = star.bright ? PALETTE.starBright : PALETTE.starDim;
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
  // A faint collapsing ring at the centre of the field: the dying star.
  ctx.save();
  ctx.strokeStyle = 'rgba(125, 249, 255, 0.10)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(VIEW.width / 2, VIEW.height / 2, 190 + Math.sin(world.time * 0.7) * 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 210, 62, 0.07)';
  ctx.beginPath();
  ctx.arc(VIEW.width / 2, VIEW.height / 2, 260 + Math.cos(world.time * 0.5) * 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawHud(ctx, world) {
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  // Lives: ship icons in the top-left corner.
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LIVES', 24, 30);
  for (let i = 0; i < TUNING.startLives; i++) {
    const x = 34 + i * 34;
    const y = 52;
    if (i < world.lives) {
      drawShipShape(ctx, x, y, 0, 11, PALETTE.ship);
    } else {
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = PALETTE.ship;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  // Score at the top centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SCORE', VIEW.width / 2, 26);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '700 34px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(String(world.score).padStart(7, '0'), VIEW.width / 2, 60);
  // Combo meter under the score.
  if (world.combo > 1) {
    const mult = comboMultiplier(world.combo);
    const barWidth = 150;
    const frac = Math.max(0, world.comboTimer / TUNING.comboWindow);
    const bx = VIEW.width / 2 - barWidth / 2;
    ctx.fillStyle = 'rgba(255, 210, 62, 0.25)';
    ctx.fillRect(bx, 70, barWidth, 6);
    ctx.fillStyle = PALETTE.combo;
    ctx.fillRect(bx, 70, barWidth * frac, 6);
    ctx.fillStyle = PALETTE.combo;
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`COMBO x${mult.toFixed(2).replace(/0$/, '')}  ·  ${world.combo} SEEDS`, VIEW.width / 2, 94);
  }
  // Wave number top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('WAVE', VIEW.width - 24, 30);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '700 34px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(String(Math.max(1, world.wave)), VIEW.width - 24, 60);
  // Dash readiness, bottom left.
  ctx.textAlign = 'left';
  const dashReady = world.ship.dashCooldown <= 0;
  ctx.fillStyle = dashReady ? PALETTE.ship : PALETTE.hudDim;
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(dashReady ? 'DASH READY  [SPACE]' : 'DASH CHARGING…', 24, VIEW.height - 22);
  if (!dashReady) {
    const frac = 1 - world.ship.dashCooldown / TUNING.dashCooldown;
    ctx.fillStyle = 'rgba(125, 249, 255, 0.25)';
    ctx.fillRect(24, VIEW.height - 14, 120, 5);
    ctx.fillStyle = PALETTE.ship;
    ctx.fillRect(24, VIEW.height - 14, 120 * frac, 5);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('M MUTE  ·  P PAUSE  ·  R RESTART', VIEW.width - 24, VIEW.height - 22);
  ctx.restore();
}

function drawBanner(ctx, world) {
  if (world.bannerTimer <= 0 || !world.banner) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, world.bannerTimer);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.banner;
  ctx.font = '700 44px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = PALETTE.banner;
  ctx.shadowBlur = 22;
  ctx.fillText(world.banner, VIEW.width / 2, VIEW.height / 2 - 120);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 8, 24, 0.72)';
  ctx.strokeStyle = 'rgba(125, 249, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '800 76px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = PALETTE.ship;
  ctx.shadowBlur = 30;
  ctx.fillText('VOID HARVEST', VIEW.width / 2, 208);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.seed;
  ctx.font = '600 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Pilot a harvester through a collapsing starfield.', VIEW.width / 2, 252);
  panel(ctx, VIEW.width / 2 - 330, 292, 660, 218);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
  const lines = [
    'Collect glowing star-seeds — chain them fast to raise your combo.',
    'Blast void shards. A kill at close range pays a risk bonus.',
    'WASD / arrows move  ·  mouse aims  ·  click or hold to shoot',
    'SPACE dashes (brief invulnerability)  ·  P pauses  ·  R restarts',
    'Survive the waves. Every 5th wave is a surge. 3 lives. Good hunting.',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, 330 + i * 32);
  });
  if (world.best > 0) {
    ctx.fillStyle = PALETTE.combo;
    ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`BEST SCORE  ${world.best}`, VIEW.width / 2, 556);
  }
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
  const blink = 0.6 + 0.4 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('CLICK OR PRESS ENTER TO START', VIEW.width / 2, 616);
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 8, 24, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '800 56px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.font = '600 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('P to resume  ·  R to restart', VIEW.width / 2, VIEW.height / 2 + 34);
  ctx.restore();
}

function drawGameOver(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 2, 10, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 320, 168, 640, 340);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.danger;
  ctx.font = '800 58px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = PALETTE.danger;
  ctx.shadowBlur = 24;
  ctx.fillText('GAME OVER', VIEW.width / 2, 248);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('THE STARFIELD CLAIMS ANOTHER HARVESTER', VIEW.width / 2, 282);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '700 30px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`FINAL SCORE   ${world.score}`, VIEW.width / 2, 344);
  ctx.font = '600 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(`WAVE REACHED   ${Math.max(1, world.wave)}`, VIEW.width / 2, 384);
  ctx.fillStyle = PALETTE.combo;
  ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`BEST SCORE   ${world.best}`, VIEW.width / 2, 420);
  const blink = 0.6 + 0.4 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PRESS R TO HARVEST AGAIN', VIEW.width / 2, 474);
  ctx.restore();
}

export function drawWorld(ctx, world) {
  drawBackground(ctx, world);
  // Seeds.
  for (const seed of world.seeds) drawStarSeed(ctx, seed, world.time);
  // Shards.
  for (const shard of world.shards) {
    ctx.save();
    ctx.shadowColor = shardColor(shard.kind);
    ctx.shadowBlur = 14;
    shardPath(ctx, shard);
    ctx.fillStyle = shard.flash > 0 ? '#ffffff' : shardColor(shard.kind);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(shard.x, shard.y, shard.radius * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Bullets.
  ctx.save();
  ctx.shadowColor = PALETTE.bullet;
  ctx.shadowBlur = 10;
  ctx.strokeStyle = PALETTE.bullet;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const bullet of world.bullets) {
    ctx.beginPath();
    ctx.moveTo(bullet.x - bullet.vx * 0.016, bullet.y - bullet.vy * 0.016);
    ctx.lineTo(bullet.x, bullet.y);
    ctx.stroke();
  }
  ctx.restore();
  // Ship (blinks while invulnerable, so the player sees the grace period).
  const ship = world.ship;
  if (world.mode !== MODES.over && ship.alive) {
    const blink = ship.invuln > 0 && Math.floor(world.time * 14) % 2 === 0;
    if (!blink) {
      ctx.save();
      ctx.shadowColor = PALETTE.ship;
      ctx.shadowBlur = 18;
      drawShipShape(ctx, ship.x, ship.y, ship.angle, 18, PALETTE.ship);
      ctx.shadowBlur = 0;
      ctx.fillStyle = PALETTE.shipCore;
      ctx.beginPath();
      ctx.arc(ship.x + Math.cos(ship.angle) * 4, ship.y + Math.sin(ship.angle) * 4, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  // Particles.
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  // Floating score popups.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.restore();
  // Aim reticle.
  if (world.mode === MODES.playing) {
    ctx.save();
    ctx.strokeStyle = 'rgba(234, 246, 255, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(world.aimX ?? VIEW.width / 2, world.aimY ?? VIEW.height / 2, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo((world.aimX ?? 0) - 14, world.aimY ?? 0);
    ctx.lineTo((world.aimX ?? 0) - 6, world.aimY ?? 0);
    ctx.moveTo((world.aimX ?? 0) + 6, world.aimY ?? 0);
    ctx.lineTo((world.aimX ?? 0) + 14, world.aimY ?? 0);
    ctx.moveTo(world.aimX ?? 0, (world.aimY ?? 0) - 14);
    ctx.lineTo(world.aimX ?? 0, (world.aimY ?? 0) - 6);
    ctx.moveTo(world.aimX ?? 0, (world.aimY ?? 0) + 6);
    ctx.lineTo(world.aimX ?? 0, (world.aimY ?? 0) + 14);
    ctx.stroke();
    ctx.restore();
  }
  drawHud(ctx, world);
  drawBanner(ctx, world);
  if (world.mode === MODES.title) drawTitle(ctx, world);
  if (world.mode === MODES.paused) drawPaused(ctx);
  if (world.mode === MODES.over) drawGameOver(ctx, world);
}
