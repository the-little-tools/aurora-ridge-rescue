
import { RNG, clamp, smoothstep } from '../core/math.js';

export const AIRPORT_NAMES = [
  ['KEST', 'Kestrel Bay'], ['MIST', 'Mistral Point'], ['GREY', 'Greyhook'], ['TERN', 'Ternwash'], ['ROOK', 'Rookery Spit'], ['SABL', 'Sable Narrows'], ['OYST', 'Oystercatcher'], ['LANT', 'Lantern Head'], ['DRFT', 'Driftwood'], ['PELL', 'Pellam'], ['GULL', 'Gull Harbor'], ['WREN', 'Wren’s Rest'], ['SLTG', 'Saltgrass'], ['CORM', 'Cormorant'], ['FIDL', 'Fiddler’s Elbow'], ['MARR', 'Marrow Island'], ['TIDE', 'Tidewater'], ['FOXG', 'Foxglove'], ['HALY', 'Halyard'], ['BRAN', 'Brant Rock'],
];

export let AIRPORTS = [];

function slopeAt(h, x, y) { const e = 220; const dx = (h(x + e, y) - h(x - e, y)) / (2 * e); const dy = (h(x, y + e) - h(x, y - e)) / (2 * e); return Math.hypot(dx, dy);
}

function bestHeading(h, x, y, rwLen) { let bestH = 0, bestScore = Infinity; const half = rwLen / 2 + 120; for (let d = 0; d < 180; d += 15) { const a = d * Math.PI / 180; const ca = Math.cos(a), sa = Math.sin(a); let mn = Infinity, mx = -Infinity; for (let t = -half; t <= half; t += 160) { const hh = h(x + ca * t, y + sa * t); if (hh < mn) mn = hh; if (hh > mx) mx = hh;
    }
    const score = (mx - mn) + slopeAt(h, x, y) * 40; if (score < bestScore) { bestScore = score; bestH = d; }
  }
  return bestH;
}

export function generateAirports(rawHeight, rng) { const HALF = 120000; const land = []; const water = []; const used = []; const farEnough = (x, y, d) => used.every(([ux, uy]) => (ux - x) ** 2 + (uy - y) ** 2 > d * d);

  const tries = 4000; for (let i = 0; i < tries && (land.length < 15 || water.length < 5); i++) { const x = rng.range(-HALF + 14000, HALF - 14000); const y = rng.range(-HALF + 14000, HALF - 14000); const h = rawHeight(x, y); if (water.length < 5 && h < -5 && h > -45 && land.length >= 8) { let nearLand = false; for (const [lx, ly] of used) { if ((lx - x) ** 2 + (ly - y) ** 2 < 26000 * 26000) { nearLand = true; break; }
      }
      if (!nearLand) continue; const sl = slopeAt(rawHeight, x, y); if (sl > 0.02) continue; if (!farEnough(x, y, 22000)) continue; water.push({ x, y, h }); used.push([x, y]); continue;
    }
    if (land.length >= 15 || h < 2.5 || h > 700) continue; if (slopeAt(rawHeight, x, y) > 0.16) continue; if (!farEnough(x, y, 24000)) continue; land.push({ x, y, h }); used.push([x, y]);
  }

  const out = []; const names = AIRPORT_NAMES.slice(); let ni = 0; const mk = (site, kind) => { const [code, name] = names[ni++ % names.length]; const heading = kind === 'water' ? 0 : bestHeading(rawHeight, site.x, site.y, kind === 'water' ? 900 : 700); const rwLen = kind === 'water' ? rng.range(700, 1000) : site.h > 350 ? rng.range(550, 750) : rng.range(700, 1100); out.push({ id: code, name, kind, x: site.x, y: site.y, heading, rwLen, rwWidth: kind === 'water' ? 60 : 22, elev: kind === 'water' ? -0.6 : site.h, maxElev: site.h + 60, flatRadius: kind === 'water' ? 0 : Math.max(2600, rwLen * 0.5 + 1600), sealed: kind !== 'water' && site.h < 260 && rng.f() < 0.55, fuel: true, rng,
    });
  }; for (const s of land) mk(s, 'grass'); for (const s of water) mk(s, 'water'); AIRPORTS = out; return AIRPORTS;
}

export const MAG_VAR = -11;

export function rwNumber(headingDeg) { const mag = ((headingDeg + MAG_VAR) % 360 + 360) % 360; const n = Math.round(mag / 10) % 36; const s = (n + 18) % 36; const f = (v) => String(v === 0 ? 36 : v).padStart(2, '0'); return [f(n), f(s)];
}
