// Emberwild's hand-in program (Node 22, standard library only).
//
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html plus its ES modules, no library,
// no network request). This program copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json, the summary
// the judge reads, using the vendored make.fun library.
//
// Play it locally first with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// File layout (every file here is the entry's own work except the vendored
// library, which the kit ships unchanged):
//   main.ts            this program
//   serve.ts           a tiny static server for local play
//   game/index.html    the page a browser opens
//   game/src/*.js      the game: rules, world, rendering, shots, sound
//   screenshots/*.jpg  four real renders of the game's own code
//   vendor/makefun-game.ts  the kit's dossier library, unchanged

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The caps the scorer enforces: at most 4 screenshots of 256 KiB each, a
// game/ tree of at most 993 entries and 48 MiB, and a dossier text of
// 160 KiB. An entry that breaks one is refused here, with the reasons,
// before the grader ever sees it.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const problems = findProblems(outDir, caps);
  const lines = problems.length > 0 ? problems : [`buildDossier refused the entry: ${err.message}`];
  console.error(['main.ts: no dossier.json written:', ...lines.map((l) => `  ${l}`)].join('\n'));
  process.exitCode = 1;
}

// ---- what would make buildDossier refuse, listed ahead of it ----

// Walk a tree the way buildDossier walks it and return one line per
// problem: a cap overrun, a missing index.html, a bad screenshot, or a
// file that is not a plain file. Reading only listings and the first
// 8 bytes of each screenshot.
function findProblems(root: string, limits: DossierCaps): string[] {
  const problems: string[] = [];
  const pretty = (v: number): string => v.toLocaleString('en-US');

  const gameRoot = join(root, 'game');
  let entries = 0;
  let bytes = 0;
  let indexBytes = -1;
  const stack: { dir: string; rel: string }[] = [{ dir: gameRoot, rel: '' }];
  let gameReadable = true;
  try {
    if (!lstatSync(gameRoot).isDirectory()) gameReadable = false;
  } catch {
    gameReadable = false;
  }
  if (!gameReadable) {
    problems.push('game/ is missing or not a directory (it holds index.html at its root)');
  }
  while (stack.length > 0 && gameReadable) {
    const { dir, rel } = stack.pop()!;
    let listing;
    try {
      listing = readdirSync(dir, { withFileTypes: true });
    } catch {
      problems.push(`game/${rel} cannot be read`);
      continue;
    }
    for (const entry of listing) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      entries += 1;
      if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) {
        problems.push(`game/${path}: path is ${pretty(Buffer.byteLength(path))} bytes (max ${pretty(GAME_PATH_MAX_BYTES)})`);
      }
      const full = join(dir, entry.name);
      let st;
      try {
        st = lstatSync(full);
      } catch {
        problems.push(`game/${path} cannot be read`);
        continue;
      }
      if (st.isDirectory()) stack.push({ dir: full, rel: path });
      else if (st.isFile()) {
        bytes += st.size;
        if (path === 'index.html') indexBytes = st.size;
      } else {
        problems.push(`game/${path} is not a plain file`);
      }
    }
  }
  if (gameReadable) {
    if (entries > (limits.game_max_files ?? Infinity)) {
      problems.push(`game/ has ${pretty(entries)} entries (max ${pretty(limits.game_max_files!)})`);
    }
    if (bytes > (limits.game_max_bytes ?? Infinity)) {
      problems.push(`game/ totals ${pretty(bytes)} bytes (max ${pretty(limits.game_max_bytes!)})`);
    }
    if (indexBytes === -1) problems.push('game/index.html is missing (the page a browser opens)');
    else if (indexBytes > INDEX_HTML_MAX_BYTES) {
      problems.push(`game/index.html is ${pretty(indexBytes)} bytes (max ${pretty(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsRoot = join(root, 'screenshots');
  let shotsReadable = true;
  try {
    if (!lstatSync(shotsRoot).isDirectory()) shotsReadable = false;
  } catch {
    shotsReadable = false;
  }
  if (!shotsReadable) {
    problems.push('screenshots/ is missing or not a directory (it holds the game screenshots)');
  } else {
    let names: string[] = [];
    try {
      names = readdirSync(shotsRoot, { withFileTypes: true })
        .filter((e) => e.isFile() && !e.name.startsWith('.'))
        .map((e) => e.name)
        .sort();
    } catch {
      problems.push('screenshots/ cannot be read');
    }
    const maxShots = Math.min(limits.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
    const maxShotBytes = Math.min(limits.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
    if (names.length === 0) problems.push('screenshots/ holds no image (the first by name is the cover)');
    if (names.length > maxShots) problems.push(`screenshots/ has ${names.length} files (max ${maxShots})`);
    for (const name of names) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name}: bad name (letters, digits, . _ -, 1–128 chars)`);
      }
      const full = join(shotsRoot, name);
      let st;
      try {
        st = lstatSync(full);
      } catch {
        problems.push(`screenshots/${name} cannot be read`);
        continue;
      }
      if (st.size > maxShotBytes) {
        problems.push(`screenshots/${name} is ${pretty(st.size)} bytes (max ${pretty(maxShotBytes)})`);
      }
      const head = readFileSync(full).subarray(0, 8);
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const isPng = head.equals(png);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return problems;
}
