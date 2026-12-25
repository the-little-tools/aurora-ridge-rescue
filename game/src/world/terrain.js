
import { RNG, makeNoise2D, fbm, clamp, smoothstep, lerp } from '../core/math.js'; import { AIRPORTS, generateAirports } from './airports.js';

export const WORLD_SIZE = 240000; export const GRID_N = 769; export const CELL = WORLD_SIZE / (GRID_N - 1); export const HALF = WORLD_SIZE / 2; export const WATER_LEVEL = 0;

const nContinent = makeNoise2D(1337); const nRidge = makeNoise2D(4242); const nDetail = makeNoise2D(9001); const nForest = makeNoise2D(7717);

function rawHeight(x, y) { const cont = fbm(nContinent, x * 0.000011 + 3.7, y * 0.000011 - 1.2, 4); const land = smoothstep(-0.18, 0.28, cont); if (land <= 0.001) { return -18 - 60 * (1 - land) - 25 * fbm(nDetail, x * 0.00003, y * 0.00003, 3) * (1 - land);
  }
  const r1 = 1 - Math.abs(fbm(nRidge, x * 0.000028 + 11, y * 0.000028 + 5, 5)); const r2 = 1 - Math.abs(fbm(nRidge, x * 0.00011 - 7, y * 0.00011 + 2, 4)); const ridge = Math.pow(clamp(r1 * 0.75 + r2 * 0.35, 0, 1), 1.6); const hills = fbm(nDetail, x * 0.00009, y * 0.00009, 4) * 0.5 + 0.5; let h = 20 + land * (60 + ridge * 2100 * (0.55 + 0.45 * hills) + hills * 260); const shore = smoothstep(0.02, 0.22, cont); h = lerp(4 + hills * 30, h, shore); if (h < 2) h = lerp(-6, h, smoothstep(-2, 6, h)); return h;
}

export function airportPadHeight(ap) { return ap.elev; }

function flattenHeight(x, y, h) { for (let i = 0; i < AIRPORTS.length; i++) { const ap = AIRPORTS[i]; if (ap.kind === 'water') continue; const dx = x - ap.x, dy = y - ap.y; const d2 = dx * dx + dy * dy; const R = ap.flatRadius; if (d2 > R * R) continue; const d = Math.sqrt(d2); const cs = Math.cos(-ap.heading * Math.PI / 180); const sn = Math.sin(-ap.heading * Math.PI / 180); const lx = dx * cs - dy * sn; const ly = dx * sn + dy * cs; const along = Math.abs(lx); const across = Math.abs(ly); const stripHL = ap.rwLen / 2 + 350; const stripHW = ap.rwWidth / 2 + 260; let w; if (along < stripHL && across < stripHW * 2.2) { const edge = Math.max(along / stripHL, across / (stripHW * 2.2)); w = 1 - smoothstep(0.75, 1.0, edge);
    } else { const t = clamp((d - stripHL) / (R - stripHL), 0, 1); w = (1 - smoothstep(0, 1, t)) * 0.85;
    }
    if (w > 0) h = lerp(h, ap.elev, w);
  }
  return h;
}

let grid = null; let heightsReady = false;

export function ensureTerrain() { if (heightsReady) return; heightsReady = true; grid = new Float32Array(GRID_N * GRID_N); const rng = new RNG(20261220); generateAirports(rawHeight, rng); for (const ap of AIRPORTS) { let best = Infinity; for (let i = 0; i < 24; i++) { const a = rng.f() * Math.PI * 2, r = rng.f() * 1200; const h = rawHeight(ap.x + Math.cos(a) * r, ap.y + Math.sin(a) * r); if (h < best) best = h;
    }
    ap.elev = Math.max(ap.kind === 'water' ? -0.5 : 3, Math.min(best + 1.5, ap.maxElev ?? 900));
  }
  for (let j = 0; j < GRID_N; j++) { const y = -HALF + j * CELL; for (let i = 0; i < GRID_N; i++) { const x = -HALF + i * CELL; grid[j * GRID_N + i] = flattenHeight(x, y, rawHeight(x, y));
    }
  }
}

export function heightAt(x, y) { ensureTerrain(); if (x <= -HALF || y <= -HALF || x >= HALF || y >= HALF) return -30; const gx = (x + HALF) / CELL; const gy = (y + HALF) / CELL; const i = clamp(Math.floor(gx), 0, GRID_N - 2); const j = clamp(Math.floor(gy), 0, GRID_N - 2); const fx = gx - i, fy = gy - j; const h00 = grid[j * GRID_N + i]; const h10 = grid[j * GRID_N + i + 1]; const h01 = grid[(j + 1) * GRID_N + i]; const h11 = grid[(j + 1) * GRID_N + i + 1]; return lerp(lerp(h00, h10, fx), lerp(h01, h11, fx), fy);
}

export function terrainNormal(x, y, out) { const e = 60; const hx = heightAt(x + e, y) - heightAt(x - e, y); const hy = heightAt(x, y + e) - heightAt(x, y - e); const nx = -hx / (2 * e), ny = -hy / (2 * e), nz = 1; const l = Math.hypot(nx, ny, nz); out[0] = nx / l; out[1] = ny / l; out[2] = nz / l; return out;
}

export function detailNoise(x, y) { return nForest(x * 0.0004, y * 0.0004); }
export function detailNoise2(x, y) { return nDetail(x * 0.00021, y * 0.00021); }

export function surfaceKind(x, y, h, slope) { if (h < WATER_LEVEL - 0.4) return 'sea'; if (h < 1.6) return 'beach'; const forest = nForest(x * 0.00035 + 40, y * 0.00035 - 17); if (h > 1500 && slope > 0.55) return 'snow'; if (h > 1250) return 'rock'; if (slope > 0.75) return 'rock'; if (forest > 0.06 && h < 1050) return 'forest'; return 'grass';
}

export function nearAirport(x, y, margin = 0) { for (const ap of AIRPORTS) { const dx = x - ap.x, dy = y - ap.y; if (dx * dx + dy * dy < (ap.flatRadius + margin) * (ap.flatRadius + margin)) return ap;
  }
  return null;
}

export function treeDensity(x, y, h, slope) { if (h < 2 || h > 950) return 0; if (slope > 0.6) return 0; if (nearAirport(x, y, 120)) return 0; const n = nForest(x * 0.0011 + 9, y * 0.0011 - 3); const n2 = nDetail(x * 0.003, y * 0.003); return clamp((n - 0.02) * 2.2, 0, 1) * (0.4 + 0.6 * clamp(n2 * 0.5 + 0.5, 0, 1));
}
