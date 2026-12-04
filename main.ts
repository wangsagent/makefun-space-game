// Aurelia Drift — the hand-in program (Node 22, standard library only).
//
// It stages this repository's game/ and screenshots/ into the output directory
// (the grader's /output, or $MAKEFUN_OUTPUT_DIR when run locally) and writes
// /output/dossier.json with the make.fun library's buildDossier, so the sealed
// scorer can check the game files, the screenshots and the dossier itself.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, openSync, readSync, closeSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: the dossier text cap shapes the bytes,
// the rest refuse an entry the scorer would refuse anyway.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// Stage the deliverables: the whole game tree, then the screenshots.
mkdirSync(outDir, { recursive: true });
if (!existsSync(join(repoRoot, 'game'))) fail('game/ is missing from the repository');
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// A quick local sanity pass before the library runs, so a plain mistake
// prints a readable line instead of a bare library error.
const problems = checkStagedTree(outDir);
if (problems.length > 0) {
  for (const p of problems) console.error(`main.ts: ${p}`);
  fail('staged tree failed the local checks above');
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (err instanceof DossierError) fail(`no dossier.json written: ${err.message}`);
  throw err;
}

console.log(`main.ts: wrote ${join(outDir, 'dossier.json')}`);

/**
 * Readable pre-checks on the staged tree: game/index.html present and small
 * enough, screenshots present (3-4), each a PNG or JPEG under the byte cap.
 * The library re-checks all of this; this pass only improves the error text.
 */
function checkStagedTree(dir: string): string[] {
  const found: string[] = [];
  const index = join(dir, 'game', 'index.html');
  if (!existsSync(index)) {
    found.push('game/index.html is missing');
  } else if (statSync(index).size > 1024 * 1024) {
    found.push(`game/index.html is ${statSync(index).size} bytes (max 1048576)`);
  }
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('screenshots/ is missing');
    return found;
  }
  const shots = readdirSync(shotsDir)
    .filter((name) => !name.startsWith('.'))
    .sort();
  if (shots.length < 3) found.push(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
  if (shots.length > 4) found.push(`screenshots/ holds ${shots.length} images (max 4)`);
  for (const name of shots) {
    const path = join(shotsDir, name);
    const size = statSync(path).size;
    if (size > 262144) found.push(`screenshots/${name} is ${size} bytes (max 262144)`);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`screenshots/${name}: bad name (letters, digits and . _ - only)`);
    }
    if (!isPngOrJpeg(path)) found.push(`screenshots/${name} is neither a PNG nor a JPEG`);
  }
  return found;
}

/** True when the file opens with a PNG or JPEG magic header. */
function isPngOrJpeg(path: string): boolean {
  const head = Buffer.alloc(8);
  const fd = openSync(path, 'r');
  try {
    readSync(fd, head, 0, 8, 0);
  } finally {
    closeSync(fd);
  }
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return head.equals(png) || (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff);
}
