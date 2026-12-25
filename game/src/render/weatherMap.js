
import { clamp, lerp } from '../core/math.js'; import { AIRPORTS } from '../world/airports.js'; import { heightAt, surfaceKind, HALF } from '../world/terrain.js'; import { terrainNormal } from '../world/terrain.js'; import { PAL } from './worldView.js'; import { makeCanvas } from '../core/dom.js';

let baseMap = null; const MAP_N = 1024;

function palFor(h, slope) { const kind = surfaceKind(0, 0, h, slope); switch (kind) {
    case 'sea': return h < -30 ? PAL.seaDeep : PAL.sea;
    case 'beach': return PAL.beach;
    case 'rock': return PAL.rock;
    case 'snow': return PAL.snow;
    case 'forest': return PAL.forest;
    default: return PAL.grass;
  }
}

export function buildBaseMap() { if (baseMap) return baseMap; const c = makeCanvas(MAP_N, MAP_N); const x = c.getContext('2d'); const img = x.createImageData(MAP_N, MAP_N); const nrm = [0, 0, 0]; const step = (2 * HALF) / MAP_N; for (let j = 0; j < MAP_N; j++) { const wy = -HALF + j * step; for (let i = 0; i < MAP_N; i++) { const wx = -HALF + i * step; const h = heightAt(wx, wy); terrainNormal(wx, wy, nrm); const slope = Math.hypot(nrm[0], nrm[1]); const p = palFor(h, slope); const ndl = clamp(nrm[2] * 0.8 + 0.2, 0.35, 1); const k = (j * MAP_N + i) * 4; img.data[k] = p[0] * ndl * 255; img.data[k + 1] = p[1] * ndl * 255; img.data[k + 2] = p[2] * ndl * 255; img.data[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0); baseMap = c; return c;
}

export function drawWeatherMap(ctx, w, h, ui, time) { buildBaseMap(); const availH = h - 46 - 36; const side = Math.min(w - 48, availH); const mw = side, mh = side; const mx = (w - mw) / 2, my = 46 + (availH - mh) / 2; ctx.fillStyle = '#0a0d12'; ctx.fillRect(0, 0, w, h); ctx.drawImage(baseMap, mx, my, mw, mh); const toMap = (x, y) => [mx + ((x + HALF) / (2 * HALF)) * mw, my + ((y + HALF) / (2 * HALF)) * mh]; const scale = mw / (2 * HALF); const placed = []; const overlaps = (bx, by, bw, bh) => placed.some((r) => bx < r.x + r.w && bx + bw > r.x && by < r.y + r.h && by + bh > r.y);

  ctx.strokeStyle = 'rgba(140,170,200,0.12)'; ctx.lineWidth = 1; for (let d = -100000; d <= 100000; d += 40000) { const [x1, y1] = toMap(d, -HALF), [x2, y2] = toMap(d, HALF); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); const [x3, y3] = toMap(-HALF, d), [x4, y4] = toMap(HALF, d); ctx.beginPath(); ctx.moveTo(x3, y3); ctx.lineTo(x4, y4); ctx.stroke();
  }

  if (ui.cells) { for (const c of ui.cells) { const [px, py] = toMap(c.x, c.y); const rr = c.radius * scale; const col = c.kind === 'storm' ? '255,80,60' : c.kind === 'snow' ? '190,220,255' : c.kind === 'rain' ? '120,170,255' : '200,200,210'; const g = ctx.createRadialGradient(px, py, 0, px, py, rr); g.addColorStop(0, `rgba(${col},${0.20 * c.intensity})`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, rr, 0, Math.PI * 2); ctx.fill(); if (c.kind === 'overcast' || c.kind === 'clear') continue; ctx.fillStyle = `rgba(${col},0.75)`; ctx.font = '600 12px sans-serif'; const word = c.kind.toUpperCase(); const tw = ctx.measureText(word).width; const lx = clamp(px - tw / 2, mx + 3, mx + mw - tw - 3), ly = clamp(py - rr * 0.4, my + 4, my + mh - 16); placed.push({ x: lx - 2, y: ly - 1, w: tw + 4, h: 14 }); ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(word, lx, ly);
    }
  }

  if (ui.route && ui.route.length > 1) { ctx.strokeStyle = 'rgba(255,207,90,0.85)'; ctx.lineWidth = 2.5; ctx.setLineDash([10, 7]); ctx.beginPath(); ui.route.forEach((p, i) => { const [px, py] = toMap(p.x, p.y); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }); ctx.stroke(); ctx.setLineDash([]);
  }

  const items = AIRPORTS.map((ap) => { const [px, py] = toMap(ap.x, ap.y); return { ap, px, py, label: `${ap.id} ${ap.name}`, active: ui.activeAp === ap.id, brief: ui.briefs && ui.briefs[ap.id] };
  }).filter((it) => it.px > mx + 4 && it.px < mx + mw - 4 && it.py > my + 4 && it.py < my + mh - 4).sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0)); for (const it of items) { ctx.strokeStyle = it.active ? '#7dff9a' : '#cfe0f0'; ctx.lineWidth = it.active ? 2.4 : 1.4; ctx.strokeRect(it.px - 5, it.py - 5, 10, 10); if (it.ap.kind === 'water') { ctx.beginPath(); ctx.moveTo(it.px - 8, it.py); ctx.lineTo(it.px + 8, it.py); ctx.stroke();
    }
  }
  // Airport name labels: measured widths, a ring of candidate offsets, weather-word
  // boxes already reserved — airport labels always win and stay on top with dark backing.
  for (const it of items) { ctx.font = `${it.active ? '700' : '600'} 11.5px sans-serif`; const bw = Math.min(ctx.measureText(it.label).width + 14, mw * 0.42), bh = it.brief ? 27 : 16; const spots = [ [it.px + 9, it.py - 8], [it.px - 9 - bw, it.py - 8], [it.px + 9, it.py - bh - 5], [it.px - 9 - bw, it.py - bh - 5], [it.px + 9, it.py + 9], [it.px - 9 - bw, it.py + 9], [it.px - bw / 2, it.py - bh - 6], [it.px - bw / 2, it.py + 10], [it.px + 13, it.py - bh / 2], [it.px - 13 - bw, it.py - bh / 2],
    ]; let done = false, lx = 0, ly = 0; for (const [sx, sy] of spots) { const cx = clamp(sx, mx + 2, mx + mw - bw - 2), cy = clamp(sy, my + 2, my + mh - bh - 2); if (cx !== sx || cy !== sy) continue; if (overlaps(cx, cy, bw, bh)) continue; lx = cx; ly = cy; done = true; break;
    }
    if (!done) { let best = null, bs = Infinity; for (const [sx, sy] of spots) { const cx = clamp(sx, mx + 2, mx + mw - bw - 2), cy = clamp(sy, my + 2, my + mh - bh - 2); let score = 0; for (const r of placed) { const ox = Math.max(0, Math.min(cx + bw, r.x + r.w) - Math.max(cx, r.x)), oy = Math.max(0, Math.min(cy + bh, r.y + r.h) - Math.max(cy, r.y)); score += ox * oy;
        }
        score += Math.abs(cx - sx) + Math.abs(cy - sy); if (score < bs) { bs = score; best = [cx, cy]; }
      }
      [lx, ly] = best || [clamp(it.px + 9, mx + 2, mx + mw - bw - 2), clamp(it.py - 8, my + 2, my + mh - bh - 2)];
    }
    placed.push({ x: lx - 2, y: ly - 1, w: bw + 4, h: bh + 2 }); ctx.fillStyle = 'rgba(8,12,18,0.78)'; ctx.fillRect(lx - 2, ly - 1, bw + 4, bh + 2); ctx.fillStyle = it.active ? '#a8ffc0' : '#d8ecfa'; ctx.font = `${it.active ? '700' : '600'} 11.5px sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(it.label, lx + 2, ly + bh / 2); if (it.brief) { const b = it.brief; const sub = `${b.windKt}kt ${Math.round(b.visKm)}km ${b.qnh}`; ctx.fillStyle = 'rgba(160,200,230,0.85)'; ctx.font = '600 10px sans-serif'; ctx.fillText(sub, lx + 2, ly + bh + 9);
    }
  }

  const [ox, oy] = toMap(ui.pos[0], ui.pos[1]); ctx.save(); ctx.translate(ox, oy); ctx.rotate(-ui.heading * Math.PI / 180); ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(8, 9); ctx.lineTo(0, 5); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.restore(); if (ui.rangeNm) { ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.arc(ox, oy, ui.rangeNm * 1852 * scale, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '600 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`${ui.rangeNm} nm`, ox, oy - ui.rangeNm * 1852 * scale - 8);
  }

  ctx.fillStyle = 'rgba(8,12,18,0.8)'; ctx.fillRect(0, 0, w, 40); ctx.fillStyle = '#dfe9f5'; ctx.font = '700 16px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('AURORA RIDGE — WX & NAV', 16, 20); ctx.font = '600 13px sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = '#9fc6e8'; ctx.fillText(`${ui.clock || ''}   QNH ${Math.round(ui.qnh || 1013)}   press M to close`, w - 14, 20); ctx.textAlign = 'left'; ctx.font = '600 12px sans-serif'; const leg = [['#7dff9a', 'ACTIVE'], ['#cfe0f0', 'AIRFIELD'], ['#ffd24a', 'YOU'], ['rgba(120,170,255,0.7)', 'PRECIP']]; leg.forEach(([c, t], i) => { ctx.fillStyle = c; ctx.fillRect(16 + i * 130, h - 26, 10, 10); ctx.fillStyle = '#cfe0f5'; ctx.fillText(t, 30 + i * 130, h - 21);
  }); const sb = 20 * 1852 * scale; ctx.strokeStyle = '#cfe0f5'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w - 40 - sb, h - 21); ctx.lineTo(w - 40, h - 21); ctx.stroke(); ctx.fillStyle = '#cfe0f5'; ctx.textAlign = 'center'; ctx.fillText('20 nm', w - 40 - sb / 2, h - 32); ctx.fillText('N ↑', w - 34, 58);
}
