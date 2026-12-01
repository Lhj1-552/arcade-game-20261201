[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Lhj1-552/arcade-game-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Lhj1-552/arcade-game-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# Void Harvest

An original 2D arcade game for the [make.fun "Make the best arcade game" bounty](https://make.fun/bounty/best-arcade-game-20261201-2000). Pilot a small harvester ship through a collapsing starfield: collect glowing star-seeds, blast void shards, chain seeds into combos, and survive waves that escalate in readable patterns.

## How to play

- **Move:** WASD or arrow keys
- **Aim:** mouse — **click or hold** to shoot
- **Dash:** Space (a short burst with brief invulnerability; it has a cooldown)
- **Pause:** P · **Restart:** R · **Mute:** M

One rule, learned in ten seconds: seeds are worth points, shards are worth more. Seeds collected in quick succession build a **combo multiplier**; destroying a shard at close range pays a **risk bonus**. Waves escalate — slow drifters, then chasers, then splitters that break into two, then fast weavers — and every 5th wave is a dense **surge**. You have 3 lives; losing one clears the shards around you so you can always see what killed you.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Static files only — no build step, no network, no external assets. All art is geometric neon drawn on canvas; all sound is synthesised WebAudio. Deterministic: `?seed=N` fixes the field, and `?shot=start|play|wave|end&seed=1` stages the title, mid-wave, later-wave and game-over scenes.

## Layout

- `game/index.html`, `game/styles.css` — page and canvas
- `game/src/config.js` — tuning and palette
- `game/src/rng.js` — seeded random numbers
- `game/src/audio.js` — synthesised sound effects
- `game/src/input.js` — keyboard and mouse
- `game/src/world.js` — rules and state: seeds, shards, waves, combo, lives
- `game/src/render.js` — canvas drawing and HUD
- `game/src/shots.js` — the four staged screenshot scenes
- `game/src/main.js` — boot and fixed-step loop
- `main.ts` — the make.fun hand-in program (Node 22, stdlib only)
