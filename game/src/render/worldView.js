
import { clamp, lerp, smoothstep, fbm, makeNoise2D, DEG, wrapPi } from '../core/math.js'; import { GRID_N, CELL, HALF, heightAt, surfaceKind, treeDensity, detailNoise, detailNoise2, WATER_LEVEL } from '../world/terrain.js'; import { AIRPORTS, rwNumber, MAG_VAR } from '../world/airports.js'; import { hazeFactor } from './camera.js'; import { makeCanvas } from '../core/dom.js';

const nCloud = makeNoise2D(31415); const nGlint = makeNoise2D(2718);

export const SUN_DIR = (() => { const el = 9 * DEG, az = 62 * DEG; return [Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)];
})(); export const SUN_COLOR = [1.0, 0.72, 0.45];

function mix3(a, b, t, out) { out[0] = lerp(a[0], b[0], t); out[1] = lerp(a[1], b[1], t); out[2] = lerp(a[2], b[2], t); return out;
}
export const PAL = { sea: [0.10, 0.32, 0.44], seaDeep: [0.04, 0.16, 0.28], beach: [0.62, 0.55, 0.40], grass: [0.30, 0.47, 0.21], grassDry: [0.55, 0.51, 0.30], forest: [0.13, 0.32, 0.15], forestDark: [0.07, 0.21, 0.10], rock: [0.42, 0.40, 0.38], snow: [0.85, 0.87, 0.90],
};

function terrainColor(x, y, h, slope, kind, ndl, dist, vis, out) { const n = detailNoise(x, y); const n2 = detailNoise2(x, y); const n3 = detailNoise(x * 2.3 + 31, y * 2.3 - 7); const u = n3 * 0.55 + n2 * 0.45; let base; const _t = [0, 0, 0]; switch (kind) {
    case 'sea': { const deep = clamp(-h / 60, 0, 1); base = mix3(PAL.sea, PAL.seaDeep, deep, _t); break;
    }
    case 'beach': base = mix3(PAL.beach, [0.55, 0.5, 0.38], n2 * 0.6, _t); base = _t; break;
    case 'grass': { const field = Math.sin(x * 0.0011 + n2 * 4.0) * Math.sin(y * 0.0009 - n * 3.0); const dry = clamp((h - 420) / 750, 0, 1) * (0.4 + n2 * 0.6); base = mix3(mix3(PAL.grass, PAL.grassDry, clamp((n - 0.15) * 1.8, 0, 1), _t), [0.30, 0.38, 0.22], u * 0.35, _t); if (field > 0.55) { mix3(base, [0.62, 0.55, 0.30], (field - 0.55) * 0.9, _t); base = _t; } if (dry > 0.02) { mix3(base, [0.58, 0.53, 0.33], dry * 0.7, _t); base = _t; }
      break;
    }
    case 'forest': base = mix3(PAL.forestDark, PAL.forest, clamp(n2 * 1.4 - 0.2, 0, 1), _t); mix3(base, [0.04, 0.15, 0.07], clamp(n3 * 0.9, 0, 0.65), _t); base = _t; break;
    case 'rock': base = mix3(PAL.rock, [0.36, 0.32, 0.30], n3 * 0.7, _t); break;
    case 'snow': base = mix3(PAL.snow, [0.78, 0.82, 0.9], n2 * 0.4, _t); break;
    default: base = PAL.grass;
  }
  const light = 0.36 + 0.72 * clamp(ndl, 0, 1); const m = 0.90 + u * 0.16; if (kind === 'sea' && h > -9) { mix3(base, [0.82, 0.86, 0.84], clamp((h + 9) / 9, 0, 1) * 0.38, _t); base = _t; } out[0] = base[0] * light * m; out[1] = base[1] * light * m; out[2] = base[2] * light * m; const hf = hazeFactor(dist, vis); out[0] = lerp(0.70, out[0], hf); out[1] = lerp(0.71, out[1], hf); out[2] = lerp(0.74, out[2], hf); return out;
}

export function drawSky(ctx, cam, w, h, env, time) { const g = ctx.createLinearGradient(0, 0, 0, h); const cover = env.cover; const dusk = 1; g.addColorStop(0, cover > 0.6 ? '#3d4a5c' : '#5d7ea6'); g.addColorStop(0.45, cover > 0.6 ? '#8d8f99' : '#a9bfd4'); g.addColorStop(0.72, '#e8c9a0'); g.addColorStop(1, '#f4d9b0'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

  const sp = cam.project(
    cam.pos[0] + SUN_DIR[0] * 60000, cam.pos[1] + SUN_DIR[1] * 60000, cam.pos[2] + SUN_DIR[2] * 60000); if (sp) { const sx = sp[0], sy = sp[1]; const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, h * 0.30); glow.addColorStop(0, 'rgba(255,214,160,0.55)'); glow.addColorStop(0.15, 'rgba(255,190,130,0.28)'); glow.addColorStop(0.45, 'rgba(255,170,120,0.08)'); glow.addColorStop(1, 'rgba(255,160,110,0)'); ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h); const sr = h * 0.028; const disc = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 2.2); disc.addColorStop(0, 'rgba(255,246,225,0.95)'); disc.addColorStop(0.35, 'rgba(255,220,170,0.8)'); disc.addColorStop(1, 'rgba(255,200,140,0)'); ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(sx, sy, sr * 2.2, 0, Math.PI * 2); ctx.fill();
  }
}

const cloudSprites = []; function makeCloudSprite(seed, puffs) { const c = makeCanvas(256, 128); const x = c.getContext('2d'); const rng = (function (s) { let a = s; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })(seed); for (let i = 0; i < puffs; i++) { const px = 40 + rng() * 176, py = 50 + rng() * 40; const r = 22 + rng() * 34; const g = x.createRadialGradient(px, py, 0, px, py, r); const a = 0.07 + rng() * 0.07; g.addColorStop(0, `rgba(255,226,200,${a * 1.25})`); g.addColorStop(0.55, `rgba(238,214,205,${a * 0.7})`); g.addColorStop(0.7, `rgba(190,185,205,${a * 0.45})`); g.addColorStop(1, 'rgba(250,240,230,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
  }
  const g2 = x.createLinearGradient(0, 60, 0, 128); g2.addColorStop(0, 'rgba(120,110,110,0)'); g2.addColorStop(1, 'rgba(110,105,110,0.16)'); x.fillStyle = g2; x.fillRect(0, 0, 256, 128); return c;
}
export function initCloudSprites() { if (cloudSprites.length) return; for (let i = 0; i < 6; i++) cloudSprites.push(makeCloudSprite(100 + i * 7, 7 + (i % 3) * 3));
}

const CLOUDS = []; export function initClouds(seed = 555) { if (CLOUDS.length) return; const rng = (function (s) { let a = s >>> 0 || 1; return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; })(seed); for (let i = 0; i < 26; i++) { CLOUDS.push({ x: (rng() - 0.5) * 300000, y: (rng() - 0.5) * 300000, z: 2400 + rng() * 2600, s: 900 + rng() * 2400, sp: 6 + rng() * 10, spr: i % cloudSprites.length || 0, drift: rng() * Math.PI * 2,
    });
  }
}

export function drawClouds(ctx, cam, w, h, env, time, vis) { initCloudSprites(); initClouds(); const cover = env.cover; for (const cl of CLOUDS) { const wx = cl.x + env.windX * 0 + time * 4 * Math.cos(cl.drift); const px = cam.project(wx, cl.y + time * 3 * Math.sin(cl.drift), cl.z); if (!px) continue; const depth = px[2]; if (depth > 120000) continue; const sizePx = (cl.s / depth) * (h * 0.5) / Math.tan(cam.fov / 2) * 0.5; if (sizePx < 3) continue; const alpha = clamp(0.42 - depth / 260000, 0.06, 0.38) * (0.3 + cover * 0.6); ctx.globalAlpha = alpha; ctx.drawImage(cloudSprites[cl.spr], px[0] - sizePx, px[1] - sizePx * 0.32, sizePx * 2, sizePx);
  }
  ctx.globalAlpha = 1;
}

const BANDS = [
  [4200, 0, 1], [9500, 4200, 1], [20000, 9500, 2], [42000, 20000, 4], [64000, 42000, 8],
]; const _p = [0, 0, 0]; const _col = [0, 0, 0]; const _nrm = [0, 0, 0];

function cellColor(x, y, h, nrm, dist, vis, time, out) { const kind = surfaceKind(x, y, h, Math.hypot(nrm[0], nrm[1])); const ndl = clamp((nrm[0] * SUN_DIR[0] + nrm[1] * SUN_DIR[1] + nrm[2] * SUN_DIR[2]) * 0.5 + 0.5, 0, 1); terrainColor(x, y, h, nrm, kind, ndl * 1.4 - 0.2, dist, vis, out); if (h < 3 && h > 0.2) { out[0] *= 0.75; out[1] *= 0.78; out[2] *= 0.8; } return kind;
}

export function drawTerrain(ctx, cam, w, h, env, time, quality = 1) { const vis = env.vis; const cx = cam.pos[0], cy = cam.pos[1], cz = cam.pos[2]; const maxD = Math.min(vis * 1.4, BANDS[BANDS.length - 1][0] * (quality > 0.7 ? 1 : 0.7)); const tctx = ctx;

  for (let bi = BANDS.length - 1; bi >= 0; bi--) { const [bandDist, innerDist, stride] = BANDS[bi]; if (bandDist > maxD * 1.15) continue; const cellSize = CELL * stride; const i0 = Math.max(0, Math.floor((cx - bandDist - cellSize + HALF) / CELL / stride) * stride); const i1 = Math.min(GRID_N - 2, Math.ceil((cx + bandDist + cellSize + HALF) / CELL)); const j0 = Math.max(0, Math.floor((cy - bandDist - cellSize + HALF) / CELL / stride) * stride); const j1 = Math.min(GRID_N - 2, Math.ceil((cy + bandDist + cellSize + HALF) / CELL)); if (i1 <= i0 || j1 <= j0) continue; const quads = []; const n = GRID_N; for (let j = j0; j <= j1; j += stride) { const wy = -HALF + j * CELL; for (let i = i0; i <= i1; i += stride) { const wx = -HALF + i * CELL; const dxc = wx - cx, dyc = wy - cy; const dc = Math.hypot(dxc, dyc); if (dc > bandDist + cellSize || dc < innerDist) continue; const h00 = heightAt(wx, wy); const h10 = heightAt(wx + cellSize, wy); const h01 = heightAt(wx, wy + cellSize); const h11 = heightAt(wx + cellSize, wy + cellSize); const mx = wx + cellSize / 2, my = wy + cellSize / 2; const mz = (h00 + h10 + h01 + h11) / 4; const depth = Math.hypot(mx - cx, my - cy, mz - cz); if (depth > bandDist * 1.5) continue; quads.push({ i, j, depth, h: [h00, h10, h01, h11] });
      }
    }
    if (!quads.length) continue; quads.sort((a, b) => b.depth - a.depth); const u = cellSize; for (const q of quads) { const wx = -HALF + q.i * CELL, wy = -HALF + q.j * CELL; const h00 = q.h[0], h10 = q.h[1], h01 = q.h[2], h11 = q.h[3]; const gx = (h10 - h00) / u, gy = (h11 - h10) / u; _nrm[0] = -gx; _nrm[1] = -gy; _nrm[2] = 1; const nl = Math.hypot(_nrm[0], _nrm[1], _nrm[2]); _nrm[0] /= nl; _nrm[1] /= nl; _nrm[2] /= nl; const mx = wx + u / 2, my = wy + u / 2; const dist = Math.hypot(mx - cx, my - cy); const kind = cellColor(mx, my, (h00 + h10 + h01 + h11) / 4, _nrm, dist, vis, time, _col); const isSea = kind === 'sea'; let ok = true; const pts = []; const hs = [h00, h10, h11, h01]; const xs = [wx, wx + u, wx + u, wx]; const ys = [wy, wy, wy + u, wy + u]; for (let k = 0; k < 4; k++) { const pz = isSea ? WATER_LEVEL : hs[k]; const pr = cam.project(xs[k], ys[k], pz, _p); if (!pr) { ok = false; break; } pts.push(pr[0], pr[1]);
      }
      if (!ok) continue; const r = Math.max(Math.abs(pts[0] - w / 2), Math.abs(pts[1] - h / 2)); if (r > w * 2.5 && q.depth > 3000) continue; let pcx = 0, pcy = 0; for (let k = 0; k < 8; k += 2) { pcx += pts[k]; pcy += pts[k + 1]; }
      pcx /= 4; pcy /= 4; for (let k = 0; k < 8; k += 2) { const ex = pts[k] - pcx, ey = pts[k + 1] - pcy; const el = Math.hypot(ex, ey) || 1; pts[k] += ex / el * 0.7; pts[k + 1] += ey / el * 0.7;
      }
      tctx.fillStyle = `rgb(${(_col[0] * 255) | 0},${(_col[1] * 255) | 0},${(_col[2] * 255) | 0})`; tctx.beginPath(); tctx.moveTo(pts[0], pts[1]); for (let k = 2; k < 8; k += 2) tctx.lineTo(pts[k], pts[k + 1]); tctx.closePath(); tctx.fill(); if (isSea && q.depth < 60000 && vis > 8000) { const gx2 = nGlint(mx * 0.002 + time * 0.35, my * 0.002); if (gx2 > 0.6) { const b = (gx2 - 0.6) * 2.6; tctx.fillStyle = `rgba(255,225,190,${clamp(b * 0.18, 0, 0.14)})`; tctx.fill();
        }
      }
    }
  }
}

const _ap = [0, 0, 0]; function projectPoly(cam, pts) { const out = []; for (const p of pts) { const pr = cam.project(p[0], p[1], p[2]); if (!pr) return null; out.push(pr);
  }
  return out;
}

function losClear(cam, x, y, z) { const dx = x - cam.pos[0], dy = y - cam.pos[1], dz = z - cam.pos[2]; const dist = Math.hypot(dx, dy, dz); const steps = Math.min(24, Math.max(4, Math.floor(dist / 1500))); for (let i = 1; i < steps; i++) { const t = i / steps; const px = cam.pos[0] + dx * t, py = cam.pos[1] + dy * t, pz = cam.pos[2] + dz * t; const th = heightAt(px, py); if (pz < th + 30) return false;
  }
  return true;
}

export function drawAirports(ctx, cam, w, h, env, time, lights = true) { const vis = env.vis; for (const ap of AIRPORTS) { const d = Math.hypot(ap.x - cam.pos[0], ap.y - cam.pos[1]); if (d > Math.min(vis * 1.2, 90000)) continue; if (!losClear(cam, ap.x, ap.y, ap.elev + 8)) continue; const hdg = ap.heading * DEG; const cs = Math.cos(hdg), sn = Math.sin(hdg); const hl = ap.rwLen / 2, hw = ap.rwWidth / 2; const pad = ap.kind === 'water' ? 0 : 60; const corners = [
      [ap.x - cs * hl - sn * (hw + pad), ap.y - sn * hl + cs * (hw + pad), ap.elev + 0.3], [ap.x + cs * hl - sn * (hw + pad), ap.y + sn * hl + cs * (hw + pad), ap.elev + 0.3], [ap.x + cs * hl + sn * (hw + pad), ap.y + sn * hl - cs * (hw + pad), ap.elev + 0.3], [ap.x - cs * hl + sn * (hw + pad), ap.y - sn * hl - cs * (hw + pad), ap.elev + 0.3],
    ]; const poly = projectPoly(cam, corners); if (!poly) continue; ctx.fillStyle = ap.kind === 'water' ? 'rgba(30,60,80,0.0)' : (ap.sealed ? '#3a3d42' : '#4a5236'); if (ap.kind !== 'water') { ctx.beginPath(); ctx.moveTo(poly[0][0], poly[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(poly[i][0], poly[i][1]); ctx.closePath(); ctx.fill();
    }
    const rw = [
      [ap.x - cs * hl, ap.y - sn * hl, ap.elev + 0.5], [ap.x + cs * hl, ap.y + sn * hl, ap.elev + 0.5], [ap.x + cs * hl, ap.y + sn * hl, ap.elev + 0.5],
    ]; const rwl = ap.rwLen, rww = ap.rwWidth; const rwc = [
      [ap.x - cs * hl - sn * rww / 2, ap.y - sn * hl + cs * rww / 2, ap.elev + 0.5], [ap.x + cs * hl - sn * rww / 2, ap.y + sn * hl + cs * rww / 2, ap.elev + 0.5], [ap.x + cs * hl + sn * rww / 2, ap.y + sn * hl - cs * rww / 2, ap.elev + 0.5], [ap.x - cs * hl + sn * rww / 2, ap.y - sn * hl - cs * rww / 2, ap.elev + 0.5],
    ]; const rwp = projectPoly(cam, rwc); if (rwp) { ctx.fillStyle = ap.sealed ? '#34373c' : '#57603c'; ctx.beginPath(); ctx.moveTo(rwp[0][0], rwp[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(rwp[i][0], rwp[i][1]); ctx.closePath(); ctx.fill(); drawRunwayMarkings(ctx, cam, ap, cs, sn, vis);
    }
    if (lights) drawAirfieldLights(ctx, cam, ap, cs, sn, time, vis, h); if (d < 14000 && ap.kind !== 'water') drawAirfieldProps(ctx, cam, ap, cs, sn, time);
  }
}

function drawAirfieldProps(ctx, cam, ap, cs, sn, time) { const px = -sn, py = cs; const box = (t, o, len, wid, ht, col, roof) => { const z = ap.elev; const corners = [[-len/2,-wid/2],[len/2,-wid/2],[len/2,wid/2],[-len/2,wid/2]].map(([a,b]) => [ap.x + cs*(t+a) + px*(o+b), ap.y + sn*(t+a) + py*(o+b)]); const top = corners.map(([x,y]) => cam.project(x, y, z + ht)); const bot = corners.map(([x,y]) => cam.project(x, y, z)); if (top.some(q => !q) || bot.some(q => !q)) return; for (let i = 0; i < 4; i++) { const j = (i+1)%4; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(bot[i][0], bot[i][1]); ctx.lineTo(bot[j][0], bot[j][1]); ctx.lineTo(top[j][0], top[j][1]); ctx.lineTo(top[i][0], top[i][1]); ctx.closePath(); ctx.fill(); } const ridge = [cam.project(ap.x + cs*(t-len/2) + px*o, ap.y + sn*(t-len/2) + py*o, z + ht*1.45), cam.project(ap.x + cs*(t+len/2) + px*o, ap.y + sn*(t+len/2) + py*o, z + ht*1.45)]; if (ridge[0] && ridge[1]) { ctx.fillStyle = roof; for (const [a,b] of [[0,1],[2,3]]) { ctx.beginPath(); ctx.moveTo(top[a][0], top[a][1]); ctx.lineTo(top[b][0], top[b][1]); ctx.lineTo(ridge[b === 1 || b === 3 ? 1 : 0][0], ridge[b === 1 || b === 3 ? 1 : 0][1]); ctx.lineTo(ridge[a === 0 || a === 3 ? 0 : 1][0], ridge[a === 0 || a === 3 ? 0 : 1][1]); ctx.closePath(); ctx.fill(); } } };
  box(-ap.rwLen*0.28, ap.rwWidth/2 + 55, 42, 26, 9, '#5a5148', '#3c3833'); box(ap.rwLen*0.18, ap.rwWidth/2 + 48, 20, 14, 6, '#6a5c4c', '#463e34'); box(ap.rwLen*0.34, -(ap.rwWidth/2 + 42), 16, 12, 5, '#7a6a55', '#4c4438');
  const wx = ap.x + px * (ap.rwWidth/2 + 22), wy = ap.y + py * (ap.rwWidth/2 + 22); const poleB = cam.project(wx, wy, ap.elev), poleT = cam.project(wx, wy, ap.elev + 7); if (poleB && poleT) { ctx.strokeStyle = '#c8ccd2'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(poleB[0], poleB[1]); ctx.lineTo(poleT[0], poleT[1]); ctx.stroke(); const flap = Math.sin(time*3 + ap.x*0.01)*3; ctx.fillStyle = '#e07830'; ctx.beginPath(); ctx.moveTo(poleT[0], poleT[1]); ctx.lineTo(poleT[0] + 16, poleT[1] + 3 + flap); ctx.lineTo(poleT[0], poleT[1] + 7); ctx.closePath(); ctx.fill(); }
}
function drawRunwayMarkings(ctx, cam, ap, cs, sn, vis) { if (vis < 2500) return; const fade = clamp(vis / 30000, 0.15, 1); const paintA = 0.55 * fade; const px = -sn, py = cs; const seg = (x0, y0, x1, y1, z, style, widthPx) => { const p0 = cam.project(x0, y0, z), p1 = cam.project(x1, y1, z); if (!p0 || !p1) return; ctx.strokeStyle = style; ctx.lineWidth = widthPx || 2; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
  }; const paint = `rgba(225,222,205,${paintA})`; const paintDim = `rgba(200,198,180,${paintA * 0.6})`; const z = ap.elev + 0.7; const hl = ap.rwLen / 2, hw = ap.rwWidth / 2; const pt = (t, o) => [ap.x + cs * t + px * o, ap.y + sn * t + py * o]; for (const s of [-1, 1]) { const t0 = hl * s - s * 8; for (let k = -3; k <= 3; k++) { const o = k * (ap.rwWidth / 9); const [bx, by] = pt(t0, o); const [bx2, by2] = pt(t0 - s * 14, o); seg(bx, by, bx2, by2, z, paintDim, 3);
    }
  }
  const dashLen = ap.rwLen * 0.04, gap = ap.rwLen * 0.03; for (let t = -hl + dashLen; t < hl - dashLen; t += dashLen + gap) { const [x0, y0] = pt(t, 0), [x1, y1] = pt(t + dashLen, 0); seg(x0, y0, x1, y1, z, paint, 3);
  }
  for (const s of [-1, 1]) { const [x0, y0] = pt(-hl, s * (hw - 1.5)); const [x1, y1] = pt(hl, s * (hw - 1.5)); seg(x0, y0, x1, y1, z, paintDim, 2);
  }
  drawRwyNumber(ctx, cam, ap, cs, sn, px, py, 1, z); drawRwyNumber(ctx, cam, ap, cs, sn, px, py, -1, z);
}

function drawRwyNumber(ctx, cam, ap, cs, sn, px, py, endSign, z) { const nums = rwNumber(ap.heading); const num = endSign > 0 ? nums[0] : nums[1]; const hl = ap.rwLen / 2; const t = hl * endSign - endSign * 55; const ex = ap.x + cs * t, ey = ap.y + sn * t; const p = cam.project(ex, ey, z + 0.5); const p2 = cam.project(ex + cs * 30, ey + sn * 30, z + 0.5); if (!p || !p2) return; const ang = Math.atan2(p2[1] - p[1], p2[0] - p[0]); const size = Math.max(6, Math.min(42, 11000 / p[2])); ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(ang); ctx.font = `bold ${size}px monospace`; ctx.fillStyle = 'rgba(220,218,200,0.6)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(num, 0, 0); ctx.restore();
}

function drawAirfieldLights(ctx, cam, ap, cs, sn, time, vis, vh = 720) { const hl = ap.rwLen / 2, hw = ap.rwWidth / 2; const z = ap.elev + 1.2; const lights = []; for (const s of [-1, 1]) { for (const off of [-hw + 1, 0, hw - 1]) { lights.push([ap.x + cs * hl * s - sn * off, ap.y + sn * hl * s + cs * off, 'wht']);
    }
  }
  const nEdge = Math.floor(ap.rwLen / 60); for (let i = 0; i <= nEdge; i++) { const t = -hl + (i / nEdge) * ap.rwLen; for (const s of [-1, 1]) { lights.push([ap.x + cs * t - sn * (hw - 0.5) * s * -1, ap.y + sn * t + cs * (hw - 0.5) * s * -1, i % 2 ? 'amb' : 'wht']);
    }
  }
  for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) { const t = hl * s - s * 12 - k * 8 * s * -1; const off = (hw + 8) * (k % 2 ? 1 : -1); lights.push([ap.x + cs * t + sn * off, ap.y + sn * t - cs * off, 'papi']);
    }
  }
  lights.push([ap.x - sn * (hw + 18), ap.y + cs * (hw + 18), 'beacon']);

  const maxPx = 3.2; for (const [lx, ly, kind] of lights) { const p = cam.project(lx, ly, z); if (!p) continue; const depth = p[2]; if (depth > 40000) continue; let size = Math.max(1.2, (0.5 / depth) * vh * 60); size = Math.min(size, maxPx); let col = '255,240,210', alpha = 0.9; if (kind === 'amb') { col = '255,170,80'; }
    if (kind === 'papi') { col = '255,80,60'; }
    if (kind === 'beacon') { const ph = (time * 1.4 + ap.x * 0.01) % 1; alpha = ph < 0.12 ? 1 : 0.15; col = '255,60,50';
    }
    const r = size * 3.2; const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r); g.addColorStop(0, `rgba(${col},${alpha})`); g.addColorStop(0.4, `rgba(${col},${alpha * 0.35})`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2); ctx.fill();
  }
}

const treeSprites = []; function makeTreeSprite(variant) { const c = makeCanvas(64, 96); const x = c.getContext('2d'); const cx = 32; x.fillStyle = 'rgba(52,40,30,0.9)'; x.fillRect(cx - 2, 78, 4, 16); const layers = 6; for (let i = 0; i < layers; i++) { const t = i / (layers - 1); const y = 14 + t * 62; const half = (1 - t) * 26 + 6 + Math.sin(variant * 3 + i) * 3; const jag = 4 + variant * 2; x.fillStyle = `rgba(${20 + variant * 8},${52 + variant * 6},${30 + variant * 4},0.96)`; x.beginPath(); x.moveTo(cx - half, y); const teeth = 7; for (let k = 0; k <= teeth; k++) { const px = cx - half + (k / teeth) * half * 2; const py = y - (k % 2 ? jag : jag * 0.4) - Math.sin(k * 1.7 + variant) * 3; x.lineTo(px, py);
    }
    x.lineTo(cx + half, y + 8); x.lineTo(cx - half, y + 8); x.closePath(); x.fill();
  }
  const g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, 'rgba(0,0,0,0.25)'); g.addColorStop(0.6, 'rgba(255,240,200,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0.05)'); x.fillStyle = g; x.fillRect(0, 0, 64, 96); return c;
}
export function initTrees() { if (treeSprites.length) return; for (let i = 0; i < 4; i++) treeSprites.push(makeTreeSprite(i));
}

export function drawTrees(ctx, cam, w, h, env, time) { initTrees(); const cx = cam.pos[0], cy = cam.pos[1]; const range = 11000; const cellSize = CELL; const i0 = Math.max(0, Math.floor((cx - range + HALF) / cellSize)); const i1 = Math.min(GRID_N - 1, Math.ceil((cx + range + HALF) / cellSize)); const j0 = Math.max(0, Math.floor((cy - range + HALF) / cellSize)); const j1 = Math.min(GRID_N - 1, Math.ceil((cy + range + HALF) / cellSize)); const vis = env.vis; const f = 1 / Math.tan(cam.fov / 2); for (let j = j0; j <= j1; j++) { const wy = -HALF + j * cellSize; for (let i = i0; i <= i1; i++) { const wx = -HALF + i * cellSize; const h = heightAt(wx, wy); if (h < 2 || h > 950) continue; const e = CELL; const gx = (heightAt(wx + e, wy) - heightAt(wx - e, wy)) / (2 * e); const gy = (heightAt(wx, wy + e) - heightAt(wx, wy - e)) / (2 * e); const slope = Math.hypot(gx, gy); const td = treeDensity(wx, wy, h, slope); if (td < 0.3) continue; const hash = (i * 73856093) ^ (j * 19349663); const nTrees = td > 0.72 ? 2 : 1; for (let t = 0; t < nTrees; t++) { const hh = (hash >>> (t * 8)) & 0xffff; const tx = wx + ((hh % 1000) / 1000 - 0.5) * cellSize * 1.6; const ty = wy + (((hh >> 6) % 1000) / 1000 - 0.5) * cellSize * 1.6; const th = heightAt(tx, ty); const scale = 7 + (hh % 5); const p = cam.project(tx, ty, th); if (!p) continue; const depth = p[2]; if (depth > range) continue; const pxH = (scale / depth) * f * h * 0.5; const pxW = pxH * (64 / 96); if (pxH < 2) continue; const spr = treeSprites[(hh + t) & 3]; const hf = hazeFactor(depth, vis); ctx.globalAlpha = clamp(hf * 1.15, 0.25, 1); ctx.drawImage(spr, p[0] - pxW / 2, p[1] - pxH, pxW, pxH);
      }
    }
  }
  ctx.globalAlpha = 1;
}

export function drawContrail(ctx, cam, pts) { if (!pts || !pts.length) return; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (a.alpha < 0.02 && b.alpha < 0.02) continue; const pa = cam.project(a.x, a.y, a.z); const pb = cam.project(b.x, b.y, b.z); if (!pa || !pb) continue; const al = Math.min(a.alpha, b.alpha); ctx.strokeStyle = `rgba(235,240,245,${al})`; ctx.lineWidth = Math.max(0.6, (a.width + b.width) * 0.5 / Math.min(pa[2], pb[2]) * 300); ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
  }
}

const THERMALS = []; export function initThermals() { if (THERMALS.length) return; let placed = 0, tries = 0; const rng = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(777);
  while (placed < 14 && tries++ < 4000) { const x = (rng() - 0.5) * 200000, y = (rng() - 0.5) * 200000; const h = heightAt(x, y); if (h < 30 || h > 700) continue; THERMALS.push({ x, y, base: h, top: h + 500 + rng() * 500, r: 90 + rng() * 90, birds: 2 + (rng() * 2 | 0), ph: rng() * 6 }); placed++;
  }
}
export function thermalAt(x, y) { initThermals(); for (const t of THERMALS) { const d = Math.hypot(x - t.x, y - t.y); if (d < t.r * 1.6) return t;
  }
  return null;
}

export function drawRaptors(ctx, cam, time) { initThermals(); const cx = cam.pos[0], cy = cam.pos[1], cz = cam.pos[2]; for (const t of THERMALS) { if (Math.hypot(t.x - cx, t.y - cy) > 6000) continue; for (let b = 0; b < t.birds; b++) { const ph = time * 0.35 + t.ph + b * 2.1; const bx = t.x + Math.cos(ph) * t.r; const by = t.y + Math.sin(ph) * t.r; const bz = t.base + 120 + Math.sin(time * 0.2 + b) * 60 + (b * 37 % t.top - t.base) * 0.3; const p = cam.project(bx, by, bz); if (!p) continue; const depth = p[2]; if (depth > 4000) continue; const s = Math.max(1.5, 60 / depth * 8); const flap = Math.sin(time * 9 + b * 3) * s * 0.5; ctx.strokeStyle = 'rgba(30,28,26,0.85)'; ctx.lineWidth = Math.max(1, s * 0.18); ctx.beginPath(); ctx.moveTo(p[0] - s, p[1] - flap); ctx.quadraticCurveTo(p[0], p[1] + s * 0.3, p[0] + s, p[1] - flap); ctx.stroke();
    }
  }
}

export function drawPrecip(ctx, cam, w, h, env, dt, cockpit) { const kind = env.precipKind || 'none'; const rate = env.precip || 0; if (rate < 0.1 || kind === 'none') return; if (cockpit && kind !== 'snow') { for (let i = 0; i < 90 * rate; i++) { const seed = (i * 40503) >>> 0; const dx = (seed % 1000) / 1000 * w; const dy = ((seed >> 8) % 1000) / 1000 * h * 0.34; const rr = 1 + (seed % 3); ctx.fillStyle = 'rgba(210,230,250,0.35)'; ctx.beginPath(); ctx.ellipse(dx, dy, rr, rr * 1.7, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = 'rgba(210,230,250,0.18)'; ctx.beginPath(); ctx.moveTo(dx, dy); ctx.lineTo(dx - 3, dy - 14 - rate * 18); ctx.stroke(); } } const isSnow = kind === 'snow' || kind === 'mixed'; const n = Math.floor(rate * (isSnow ? 130 : 220)); const windX = env.windX || 0, windY = env.windY || 0; ctx.lineWidth = 1; for (let i = 0; i < n; i++) { const seed = (i * 2654435761) >>> 0; const rx = (seed % 1000) / 1000, ry = ((seed >> 10) % 1000) / 1000; const fall = isSnow ? 2.2 : 9.5; const t = (timeNow * fall + seed % 97) % 1; const spanX = w * 1.2, spanY = h * 1.2; let px = rx * spanX - spanX * 0.1 + windX * t * 30; let py = ry * spanY - spanY * 0.1 + t * spanY; px = ((px % spanX) + spanX) % spanX - spanX * 0.1; py = ((py % spanY) + spanY) % spanY - spanY * 0.1; const len = isSnow ? 1.5 : 7 + rate * 8; const slant = (windX * 0.4 + windY * 0.2); if (isSnow) { const tw = 0.5 + 0.5 * Math.sin(timeNow * 3 + seed); ctx.fillStyle = `rgba(240,244,250,${0.25 + tw * 0.3})`; ctx.beginPath(); ctx.arc(px, py, 0.8 + (seed % 3) * 0.4, 0, Math.PI * 2); ctx.fill();
    } else { ctx.strokeStyle = `rgba(200,215,235,${0.16 + rate * 0.2})`; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - slant * 0.4, py - len); ctx.stroke();
    }
  }
}
let timeNow = 0; export function setPrecipTime(t) { timeNow = t; }

let grainCanvas = null; export function initPost() { if (grainCanvas) return; grainCanvas = makeCanvas(160, 90); const x = grainCanvas.getContext('2d'); const img = x.createImageData(160, 90); for (let i = 0; i < img.data.length; i += 4) { const v = 118 + Math.random() * 20; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
}
export function drawGrain(ctx, w, h, strength = 0.05) { initPost(); const ox = (Math.random() * 160) | 0, oy = (Math.random() * 90) | 0; ctx.save(); ctx.globalAlpha = strength; ctx.globalCompositeOperation = 'overlay'; for (let y = -oy; y < h; y += 90) { for (let x2 = -ox; x2 < w; x2 += 160) { ctx.drawImage(grainCanvas, x2, y);
    }
  }
  ctx.restore();
}
export function drawVignette(ctx, w, h, strength = 0.32) { const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.75); g.addColorStop(0, 'rgba(10,8,6,0)'); g.addColorStop(1, `rgba(10,8,6,${strength})`); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}
