// Headless screenshot capture for Aurora Ridge Rescue.
// Renders each ?shot= scene from shots.json through the real game renderer
// using @napi-rs/canvas (installed in /tmp/shots-tool), writes JPEGs to
// screenshots/. Usage: node tools/capture.mjs

import { writeFileSync, mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { readFileSync } from 'node:fs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const napi = await import('file:///tmp/shots-tool/node_modules/@napi-rs/canvas/index.js');
const { createCanvas } = napi;
const { setCanvasFactory } = await import(join(ROOT, 'game/src/core/dom.js'));
setCanvasFactory((w, h) => createCanvas(w, h));
const { Game } = await import(join(ROOT, 'game/src/main.js'));
const { setupShot, finishShot } = await import(join(ROOT, 'game/src/shots.js'));
const manifest = JSON.parse(readFileSync(join(ROOT, 'shots.json'), 'utf8'));

const W = 1280, H = 720;
mkdirSync(join(ROOT, 'screenshots'), { recursive: true });

for (const shot of manifest) {
  const m = /[?&]shot=([^&]+)/.exec(shot.query || '');
  const s = /[?&]seed=(\d+)/.exec(shot.query || '');
  const name = m ? m[1] : 'shot';
  const seed = s ? parseInt(s[1], 10) >>> 0 : 1;
  const canvas = createCanvas(W, H);
  const game = new Game(canvas, { seed });
  setupShot(game, name);
  // settle: physics + weather cells + contrail seeding
  const settle = name === 'cover' ? 40 : 120;
  for (let i = 0; i < settle; i++) game.stepOnce(1 / 60);
  finishShot(game, name);
  game.renderOnce();
  let buf;
  try {
    buf = await canvas.encode('jpeg', 82);
  } catch {
    buf = canvas.toBuffer('image/jpeg', { quality: 82 });
  }
  const out = join(ROOT, 'screenshots', shot.name);
  writeFileSync(out, buf);
  const kb = (statSync(out).size / 1024).toFixed(1);
  console.log(`${shot.name} (${name}) seed=${seed}: ${kb} KiB`);
  if (statSync(out).size > 256 * 1024) console.log('  WARNING: over 256 KiB cap');
}
console.log('done');
