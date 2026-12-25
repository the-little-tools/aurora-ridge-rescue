// Entry point for the make.fun flight-game submission (Node 22+, standard library only).
//
// What this program does, in order:
//   1. Resolves the output directory: /output inside the grader, or MAKEFUN_OUTPUT_DIR
//      when running locally (e.g. `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`).
//   2. Copies the playable game — the static files under game/, headed by game/index.html —
//      into <out>/game, and any rendered screenshots under screenshots/ into <out>/screenshots.
//   3. Feeds that directory to the vendored make.fun dossier builder and writes the resulting
//      <out>/dossier.json, the manifest the judge reads.
//
// The game itself is "Aurora Ridge Rescue": an offline single-engine bush-plane flight sim
// written in plain ES modules on a 2D canvas — no libraries, no network access. It ships four
// 1280x720 captures (title, cockpit, external, moving map) produced by tools/capture.mjs.
//
// If the dossier builder refuses the entry, every problem it can detect is printed to stderr
// (one line each) and the exit code is 1, so a local run tells you exactly what to fix before
// submitting. Serve the game locally with `node serve.ts` and open http://localhost:8080.

import { cpSync, existsSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, closeSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const sourceDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Stage the submission tree: game files first, then the screenshot set.
mkdirSync(outDir, { recursive: true });
cpSync(join(sourceDir, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
const shotsSource = join(sourceDir, 'screenshots');
if (existsSync(shotsSource)) cpSync(shotsSource, join(outDir, 'screenshots'), { recursive: true });

// The scorer's limits. Only text_max_bytes shapes the dossier's size; the rest mirror the
// platform caps so a local run refuses exactly what the grader would refuse.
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
  const problems = auditEntry(outDir, caps);
  if (problems.length === 0) {
    console.error(`main.ts: dossier.json not written — ${err.message}`);
  } else {
    console.error(`main.ts: dossier.json not written — the entry breaks ${problems.length === 1 ? '1 rule' : `${problems.length} rules`}:`);
    for (const p of problems) console.error(`  ${p}`);
    console.error(`(buildDossier stops at the first problem it meets: ${err.message})`);
  }
  process.exitCode = 1;
}

// ---- entry audit: report every cap violation we can find, not just the first ----

const fmt = (n: number): string => n.toLocaleString('en-US');

function auditEntry(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');

  // Walk game/ once, the same way the dossier builder does: every file, directory and link is
  // an entry; regular files also add their bytes to the tree total.
  if (!isDir(gameDir)) {
    found.push('dossier: game/ is missing or is not a directory — the entry is a folder of static files whose index.html sits at its root');
  } else {
    const files: { path: string; size: number }[] = [];
    const links: string[] = [];
    const tooLong: string[] = [];
    let entries = 0;
    const stack: string[] = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      const abs = rel === '' ? gameDir : join(gameDir, rel);
      let listing;
      try {
        listing = readdirSync(abs, { withFileTypes: true });
      } catch {
        found.push(`dossier: game/${rel}/ cannot be read`);
        continue;
      }
      for (const e of listing) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        entries++;
        if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) tooLong.push(path);
        const st = lstatSync(join(gameDir, path));
        if (st.isDirectory()) stack.push(path);
        else if (st.isFile()) files.push({ path, size: st.size });
        else links.push(path);
      }
    }
    for (const p of tooLong.slice(0, 5)) found.push(`dossier cap: game/${p} is a path longer than ${fmt(GAME_PATH_MAX_BYTES)} bytes`);
    if (tooLong.length > 5) found.push(`dossier cap: …and ${fmt(tooLong.length - 5)} more game/ paths over ${fmt(GAME_PATH_MAX_BYTES)} bytes`);
    for (const p of links.slice(0, 5)) found.push(`dossier: game/${p} is a link or special file — game/ holds plain files and folders only`);
    const capFiles = caps.game_max_files ?? Infinity;
    if (entries > capFiles) found.push(`dossier cap: game/ holds ${fmt(entries)} files and folders (max ${fmt(capFiles)})`);
    const capBytes = caps.game_max_bytes ?? Infinity;
    const total = files.reduce((s, f) => s + f.size, 0);
    if (total > capBytes) {
      const biggest = [...files].sort((a, b) => b.size - a.size).slice(0, 3).map((f) => `game/${f.path} (${fmt(f.size)} B)`);
      found.push(`dossier cap: game/ files total ${fmt(total)} bytes (max ${fmt(capBytes)}); largest: ${biggest.join(', ')}`);
    }
    const index = files.find((f) => f.path === 'index.html');
    if (!index) found.push('dossier: game/index.html is missing — it is the page a browser opens, at the root of game/');
    else if (index.size > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${fmt(index.size)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }

  // screenshots/: plain files whose names do not start with '.', in name order; the first is
  // the cover. Each must be a PNG or JPEG within the per-image byte cap, and there may be at
  // most four of them.
  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing or is not a directory — it holds the 3 or 4 renders of the game, the first by name the cover');
  } else {
    const names = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
    const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
    if (names.length === 0) found.push('dossier: screenshots/ holds no image — the first by name is the cover');
    if (names.length > maxShots) found.push(`dossier cap: screenshots/ has ${fmt(names.length)} files (max ${fmt(maxShots)}): ${names.join(', ')}`);
    const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of names) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name} has a bad name — letters, digits and . _ -, 1–128 chars, not starting with . or -`);
      const path = join(shotsDir, name);
      const size = statSync(path).size;
      if (size > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = head.equals(pngSig);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) found.push(`dossier: screenshots/${name} is neither PNG nor JPEG — keep helper files like shots.json outside screenshots/`);
    }
  }
  return found;
}

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}
