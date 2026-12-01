// Void Harvest — a make.fun best-arcade-game-20261201-2000 entry (Node 22,
// standard library only). The game is this directory's game/ folder, plain
// static files a desktop browser loads offline (game/index.html and its ES
// modules, no library and no network request). This program hands it in: it
// empties the output directory's contents (never the directory itself — in
// the grader /output is a bind mount), copies game/ and screenshots/ from
// beside this file, and writes /output/dossier.json with the vendored
// make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Empty the output directory's CONTENTS only: the grader bind-mounts
// /output itself, so removing the directory would fail the run.
mkdirSync(out, { recursive: true });
for (const entry of ['game', 'screenshots', 'dossier.json']) {
  const target = join(out, entry);
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
}

cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files, in
// all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  // Read the dossier back (a parse failure here means the hand-in is broken)
  // and report what was handed in, so a local run shows the entry's shape
  // at a glance instead of just a silent success.
  JSON.parse(readFileSync(join(out, 'dossier.json'), 'utf8'));
  const gameFiles = countFiles(join(out, 'game'));
  const shots = existsSync(join(out, 'screenshots'))
    ? readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.'))
    : [];
  console.log(
    `dossier written to ${join(out, 'dossier.json')} ` +
    `(${statSync(join(out, 'dossier.json')).size} bytes, ` +
    `${gameFiles.count} game files, ${gameFiles.bytes} bytes, ` +
    `${shots.length} screenshots)`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}

// Count the plain files under a directory, recursively.
function countFiles(dir: string): { count: number; bytes: number } {
  let count = 0;
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = countFiles(path);
      count += sub.count;
      bytes += sub.bytes;
    } else if (entry.isFile()) {
      count += 1;
      bytes += statSync(path).size;
    }
  }
  return { count, bytes };
}
