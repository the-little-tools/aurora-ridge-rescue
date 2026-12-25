
import { clamp, lerp } from '../core/math.js';

export const PANEL_W = 1880, PANEL_H = 640, PANEL_PLANE = 0.82;
const RECT = { x0: 0.004, x1: 0.996, y0: 0.365, y1: 1.0 };

export function eyePosition(ac, rightSeat) { const x = ac.cockpitX + 0.15; const y = rightSeat ? 0.40 : -0.40; const z = 0.16; return [x, y, z];
}

export function bodyToWorld(fm, bx, by, bz, out) { const q = fm.q; const w = q[0], x = q[1], y = q[2], z = q[3]; const tx = 2 * (y * bz - z * by); const ty = 2 * (z * bx - x * bz); const tz = 2 * (x * by - y * bx); out[0] = fm.pos[0] + bx + w * tx + (y * tz - z * ty); out[1] = fm.pos[1] + by + w * ty + (z * tx - x * tz); out[2] = fm.pos[2] + bz + w * tz + (x * ty - y * tx); return out;
}

const _ax = [0, 0, 0], _ay = [0, 0, 0], _az = [0, 0, 0], _dir = [0, 0, 0];

// Fit the instrument panel to a fixed screen rectangle: unproject the four rect corners
// through the camera onto the body-space plane a PANEL_PLANE ahead of the pilot's eye, then
// re-project those body points. The result is an affine panel-space -> screen transform that
// stays glued to the panel whether the aeroplane is trimmed, banked or the pilot looks around.
// `body` carries the panel quad's body-space extents so the shell can be hung off it.
export function computePanelTransform(cam, fm, rightSeat = false) { const ac = fm.ac; const eye = eyePosition(ac, rightSeat); const px = eye[0] + PANEL_PLANE; const q = fm.q; quatRotate(_ax, q, [1, 0, 0]); quatRotate(_ay, q, [0, 1, 0]); quatRotate(_az, q, [0, 0, 1]); const ox = fm.pos[0], oy = fm.pos[1], oz = fm.pos[2]; const camB = (cam.pos[0] - ox) * _ax[0] + (cam.pos[1] - oy) * _ax[1] + (cam.pos[2] - oz) * _ax[2]; const tanV = Math.tan(cam.fov / 2), tanH = tanV * cam.aspect; const rect = [[RECT.x0, RECT.y0], [RECT.x1, RECT.y0], [RECT.x0, RECT.y1], [RECT.x1, RECT.y1]]; const sp = []; const body = []; for (const [fx, fy] of rect) { const nx = fx * 2 - 1, ny = 1 - fy * 2; _dir[0] = cam.fwd[0] + cam.right[0] * nx * tanH + cam.up[0] * ny * tanV; _dir[1] = cam.fwd[1] + cam.right[1] * nx * tanH + cam.up[1] * ny * tanV; _dir[2] = cam.fwd[2] + cam.right[2] * nx * tanH + cam.up[2] * ny * tanV; const dl = Math.hypot(_dir[0], _dir[1], _dir[2]) || 1; _dir[0] /= dl; _dir[1] /= dl; _dir[2] /= dl; const d = _dir[0] * _ax[0] + _dir[1] * _ax[1] + _dir[2] * _ax[2]; if (Math.abs(d) < 0.12) return null; const t = (px - (fy - RECT.y0) * 0.134 - camB) / d; if (t < 0.05) return null; const wx = cam.pos[0] + _dir[0] * t, wy = cam.pos[1] + _dir[1] * t, wz = cam.pos[2] + _dir[2] * t; const by = (wx - ox) * _ay[0] + (wy - oy) * _ay[1] + (wz - oz) * _ay[2]; const bz = (wx - ox) * _az[0] + (wy - oy) * _az[1] + (wz - oz) * _az[2]; const pr = cam.project(ox + _ax[0] * px + _ay[0] * by + _az[0] * bz, oy + _ax[1] * px + _ay[1] * by + _az[1] * bz, oz + _ax[2] * px + _ay[2] * by + _az[2] * bz); if (!pr) return null; sp.push(pr); body.push([px - (fy - RECT.y0) * 0.134, by, bz]);
  }
  const [tl, tr, bl] = sp; const a = (tr[0] - tl[0]) / PANEL_W; const b = (tr[1] - tl[1]) / PANEL_W; const c = (bl[0] - tl[0]) / PANEL_H; const d = (bl[1] - tl[1]) / PANEL_H; const ys = body.map((p) => p[1]), zs = body.map((p) => p[2]); return { a, b, c, d, e: tl[0], f: tl[1], depth: tl[2], pts: sp, body: { x: px, y0: Math.min(...ys), y1: Math.max(...ys), z0: Math.min(...zs), z1: Math.max(...zs) } };
}

function quatRotate(o, q, v) { const w = q[0], x = q[1], y = q[2], z = q[3]; const tx = 2 * (y * v[2] - z * v[1]); const ty = 2 * (z * v[0] - x * v[2]); const tz = 2 * (x * v[1] - y * v[0]); o[0] = v[0] + w * tx + (y * tz - z * ty); o[1] = v[1] + w * ty + (z * tx - x * tz); o[2] = v[2] + w * tz + (x * ty - y * tx); return o;
}

const ROLE_COLORS = { glare: '#23262d', glareTop: '#3a3e46', pillar: '#191c22', roof: '#14161b', fascia: '#101216', cheek: '#20232a',
};
Object.assign(ROLE_COLORS, { door: '#262b33', arm: '#333842', chrome: '#a8b0ba', seat: '#5a4232', seatDark: '#3e2d22' });

// Cockpit shell for the left-seat forward view: glareshield lip across the top edge of the
// instrument panel, A-pillars rising to a windshield header, and a slim roof band above it.
// `pb` is the panel quad's body-space box from computePanelTransform (fallbacks if absent).
export function drawCockpitShell(ctx, cam, fm, ac, rightSeat = false, pb = null) { const q = fm.q, ox = fm.pos[0], oy = fm.pos[1], oz = fm.pos[2]; const ex = ac.cockpitX + 0.15; const D = { x: ex + PANEL_PLANE, y0: -1.25, y1: 0.45, z0: -0.08, z1: 0.62 }; if (pb) { D.x = clamp(pb.x, ex + 0.5, ex + 1.1); D.y0 = clamp(pb.y0, -1.25, -0.2); D.y1 = clamp(pb.y1, 0.2, 1.25); D.z0 = clamp(pb.z0, -0.1, 0.3); D.z1 = clamp(pb.z1, 0.3, 0.9); }
  const px = D.x, zt = D.z0, py0 = D.y0 - 0.07, py1 = D.y1 + 0.07; const quads = [
    // glareshield: a slim matte lip along the panel's top edge — a shallow sloped top
    // surface and a short front face, only a few centimetres thick so the windscreen
    // stays mostly outside world
    [[[px - 0.03, py0, zt - 0.012], [px + 0.26, py1, zt - 0.012], [px + 0.30, py1 + 0.015, zt - 0.055], [px - 0.01, py0 - 0.015, zt - 0.055]], 'glareTop'],
    [[[px + 0.26, py0, zt - 0.055], [px + 0.30, py1 + 0.015, zt - 0.055], [px + 0.30, py1 + 0.015, zt + 0.004], [px + 0.26, py0, zt + 0.004]], 'glare'],
    // A-pillars from the glareshield corners up to the windshield header
    [[[px + 0.30, py0, zt - 0.12], [ex + 1.14, -1.0, -0.20], [ex + 1.14, -1.0, -0.12], [px + 0.30, py0, zt + 0.04]], 'pillar'],
    [[[px + 0.30, py1 + 0.02, zt - 0.12], [ex + 1.14, 1.0, -0.20], [ex + 1.14, 1.0, -0.12], [px + 0.30, py1 + 0.02, zt + 0.04]], 'pillar'],
    // roof band from the header back over the cabin, plus its front fascia
    [[[ex + 1.14, -1.0, -0.20], [ex + 1.14, 1.0, -0.20], [ex + 0.55, 1.04, -0.52], [ex + 0.55, -1.04, -0.52]], 'roof'],
    [[[ex + 1.14, -1.0, -0.20], [ex + 1.14, 1.0, -0.20], [ex + 1.14, 1.0, -0.13], [ex + 1.14, -1.0, -0.13]], 'fascia'],
    // upper door/window cheeks so no sky shows beside the panel top corners
    [[[px - 0.02, py0 - 0.02, zt + 0.03], [px + 0.30, py0 - 0.02, zt - 0.10], [ex + 1.05, -1.0, -0.28], [ex - 0.2, -1.02, zt + 0.30]], 'cheek'],
    [[[px - 0.02, py1 + 0.04, zt + 0.03], [px + 0.30, py1 + 0.04, zt - 0.10], [ex + 1.05, 1.0, -0.28], [ex - 0.2, 1.02, zt + 0.30]], 'cheek'],
  ];
  const interior = []; for (const s of [-1, 1]) { const cy = s * 0.40, dy = s * 0.98, iy = s * 0.935;
    for (let k = 0; k < 3; k++) { const x0 = ex - 0.40 + k * 0.38; interior.push([[[x0, dy, 0.16 - k * 0.027], [x0 + 0.38, dy, 0.133 - k * 0.027], [x0 + 0.38, dy, 0.90], [x0, dy, 0.90]], 'door'], [[[x0 + 0.12, iy, 0.40], [x0 + 0.50, iy, 0.37], [x0 + 0.50, iy, 0.54], [x0 + 0.12, iy, 0.57]], 'arm']); }
    interior.push([[[ex + 0.36, iy - s * 0.035, 0.30], [ex + 0.60, iy - s * 0.035, 0.30], [ex + 0.60, iy - s * 0.035, 0.345], [ex + 0.36, iy - s * 0.035, 0.345]], 'chrome']);
    for (let k = 0; k < 2; k++) { const x0 = ex - 0.32 + k * 0.27, z0 = 0.60 - k * 0.03; interior.push([[[x0, cy - 0.27, z0], [x0 + 0.27, cy - 0.27, z0 - 0.03], [x0 + 0.27, cy + 0.27, z0 - 0.03], [x0, cy + 0.27, z0]], k ? 'seatDark' : 'seat']); }
    interior.push([[[ex + 0.22, cy - 0.27, 0.54], [ex + 0.22, cy + 0.27, 0.54], [ex + 0.20, cy + 0.25, 0.78], [ex + 0.20, cy - 0.25, 0.78]], 'seatDark']);
    for (let k = 0; k < 2; k++) { const z0 = 0.60 - k * 0.315, x0 = ex - 0.33 - k * 0.045; interior.push([[[x0, cy - 0.28, z0], [x0 - 0.045, cy - 0.28, z0 - 0.315], [x0 - 0.045, cy + 0.28, z0 - 0.315], [x0, cy + 0.28, z0]], k ? 'seatDark' : 'seat']); }
    interior.push([[[ex - 0.43, cy - 0.15, -0.03], [ex - 0.45, cy - 0.15, -0.26], [ex - 0.45, cy + 0.15, -0.26], [ex - 0.43, cy + 0.15, -0.03]], 'seatDark']);
  }
  interior.push([[[ex - 0.55, -0.98, 0.90], [ex + 0.80, -0.98, 0.90], [ex + 0.80, 0.98, 0.90], [ex - 0.55, 0.98, 0.90]], 'fascia'], [[[ex - 0.58, -0.98, -0.45], [ex - 0.58, 0.98, -0.45], [ex - 0.58, 0.98, 0.90], [ex - 0.58, -0.98, 0.90]], 'door'], [[[ex - 0.30, -0.11, 0.50], [ex + 0.55, -0.11, 0.46], [ex + 0.55, 0.11, 0.46], [ex - 0.30, 0.11, 0.50]], 'door']);
  quads.unshift(...interior);
  const drawn = [], cf = cam.h * 0.5 / Math.tan(cam.fov / 2); for (const [pts, role] of quads) { let poly = pts.map((bp) => { const w = bodyToWorld(fm, bp[0], bp[1], bp[2], [0, 0, 0]); const dx = w[0] - cam.pos[0], dy = w[1] - cam.pos[1], dz = w[2] - cam.pos[2]; return [dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2], dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2], dx * cam.fwd[0] + dy * cam.fwd[1] + dz * cam.fwd[2]]; });
    const clipped = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if (a[2] >= 0.09) clipped.push(a); if ((a[2] - 0.09) * (b[2] - 0.09) < 0) { const t = (0.09 - a[2]) / (b[2] - a[2]); clipped.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.09]); } }
    if (clipped.length < 3) continue; const sp = [], dep = clipped.reduce((acc, c) => acc + c[2], 0) / clipped.length; for (const c of clipped) sp.push(cam.w * 0.5 + (c[0] / c[2]) * cf, cam.h * 0.5 - (c[1] / c[2]) * cf); drawn.push([dep, sp, pts, role]);
  }
  drawn.sort((a, b) => b[0] - a[0]); for (const [, sp, pts, role] of drawn) { const u = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]], v = [pts[3][0] - pts[0][0], pts[3][1] - pts[0][1], pts[3][2] - pts[0][2]]; const nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], nl = Math.hypot(...nn) || 1; const ndl = clamp(Math.abs((nn[0] * 0.87 + nn[1] * 0.46 + nn[2] * 0.16) / nl), 0, 1), base = ROLE_COLORS[role]; ctx.fillStyle = `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(base.slice(i, i + 2), 16) * (0.72 + ndl * 0.5))).join(',')})`; ctx.beginPath(); ctx.moveTo(sp[0], sp[1]); for (let k = 2; k < sp.length; k += 2) ctx.lineTo(sp[k], sp[k + 1]); ctx.closePath(); ctx.fill();
  }
}

export function getShell() { return [];
}

// The engine cowling and propeller seen over the glareshield: one centreline hump ahead of the
// windscreen plus the spinning prop disc at the nose. Drawn only in cockpit views.
export function drawCowling(ctx, cam, fm, ac) { const q = fm.q, ox = fm.pos[0], oy = fm.pos[1], oz = fm.pos[2]; const L = ac.fuselageLen, R = ac.fuselageR; const proj = (bx, by, bz) => { const w = q[0], x = q[1], y = q[2], z = q[3]; const tx = 2 * (y * bz - z * by); const ty = 2 * (z * bx - x * bz); const tz = 2 * (x * by - y * bx); return cam.project(ox + bx + w * tx + (y * tz - z * ty), oy + by + w * ty + (z * tx - x * tz), oz + bz + w * tz + (x * ty - y * tx));
  }; const lv = ac.livery; const cR = parseInt(lv.base.slice(1, 3), 16), cG = parseInt(lv.base.slice(3, 5), 16), cB = parseInt(lv.base.slice(5, 7), 16); const prof = [
    [0.440, 0.27, 0.58, 0.80], [0.465, 0.29, 0.52, 0.72], [0.490, 0.26, 0.50, 0.68], [0.505, 0.20, 0.48, 0.64], [0.515, 0.12, 0.46, 0.60], [0.522, 0.05, 0.46, 0.58],
  ]; const topL = [], topR = [], botR = [], botL = []; let okAll = true; for (const [f, hw, zt, zb] of prof) { const bx = f * L; const pts = [proj(bx, -hw * R, zt * R), proj(bx, hw * R, zt * R), proj(bx, hw * R * 0.86, zb * R), proj(bx, -hw * R * 0.86, zb * R)]; if (pts.some((p) => !p)) { okAll = false; break; }
    topL.push(pts[0]); topR.push(pts[1]); botR.push(pts[2]); botL.push(pts[3]);
  }
  if (okAll) { const mc = (a, b, t) => a + (b - a) * t; const shade = (t, r, g, b) => `rgb(${mc(cR, r, t) | 0},${mc(cG, g, t) | 0},${mc(cB, b, t) | 0})`;
    const mid = topL.map((p, i) => [(p[0] + topR[i][0]) / 2, (p[1] + topR[i][1]) / 2 - Math.abs(topR[i][0] - p[0]) * 0.045]);
    const face = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.fill(); };
    face([topL[0], topR[0], [topR[0][0] + 26, cam.h * 0.345], [topL[0][0] - 26, cam.h * 0.345]], shade(0.66, 26, 30, 36));
    face([...topL, ...mid.slice().reverse()], shade(0.52, 30, 34, 40));
    face([...mid, ...topR.slice().reverse()], shade(0.62, 24, 27, 32));
    ctx.strokeStyle = 'rgba(255,246,230,0.09)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(mid[0][0], mid[0][1]); for (const p of mid) ctx.lineTo(p[0], p[1]); ctx.stroke();
    ctx.strokeStyle = 'rgba(217,123,41,0.85)'; ctx.lineCap = 'round'; for (const sidePts of [topL, topR]) { ctx.lineWidth = 3; ctx.beginPath(); sidePts.forEach((p, i) => { if (i === 0) return; const yy = p[1] + 7; if (i === 1) ctx.moveTo(p[0], yy); else ctx.lineTo(p[0], yy); }); ctx.stroke(); }
    ctx.fillStyle = 'rgba(8,10,12,0.8)'; const ip = topL[topL.length - 2], iq = topR[topR.length - 2]; ctx.beginPath(); ctx.ellipse((ip[0] + iq[0]) / 2, (ip[1] + iq[1]) / 2 + 7, Math.max(3, Math.abs(iq[0] - ip[0]) * 0.20), 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(10,12,16,0.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(topL[0][0], topL[0][1]); for (const p of topL) ctx.lineTo(p[0], p[1]); for (let i = topR.length - 1; i >= 0; i--) ctx.lineTo(topR[i][0], topR[i][1]); ctx.stroke(); }
  const nx = L * 0.5 + 0.10; const np = proj(nx, 0, R * 0.48); if (np) { const depth = np[2]; const size = Math.min(105, (ac.propDia * 0.5 / depth) * cam.h * 0.5 / Math.tan(cam.fov / 2) * 0.62); if (size > 4 && size < 300) { const rpm = fm.controls.thr * 2200 + fm.controls.prop * 600 + 500; const blur = clamp((rpm - 900) / 1800, 0, 1); ctx.fillStyle = `rgba(228,226,218,${0.045 + blur * 0.055})`; ctx.beginPath(); ctx.ellipse(np[0], np[1], size, size * 0.9, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = `rgba(30,30,36,${0.10 + blur * 0.10})`; ctx.lineWidth = Math.max(1.5, size * 0.035); ctx.beginPath(); ctx.ellipse(np[0], np[1], size * 0.97, size * 0.87, 0, 0, Math.PI * 2); ctx.stroke(); ctx.strokeStyle = `rgba(240,220,120,${0.10 + blur * 0.12})`; ctx.lineWidth = Math.max(1, size * 0.02); ctx.beginPath(); ctx.ellipse(np[0], np[1], size * 0.90, size * 0.81, 0, Math.PI * 0.05, Math.PI * 0.95); ctx.stroke(); const ba = (Date.now() / 1000) * (4 + blur * 26); ctx.strokeStyle = `rgba(22,22,28,${0.34 - blur * 0.20})`; ctx.lineCap = 'round'; for (const off of [0, Math.PI]) { ctx.lineWidth = Math.max(2, size * 0.075); ctx.beginPath(); ctx.moveTo(np[0] + Math.cos(ba + off) * size * 0.12, np[1] + Math.sin(ba + off) * size * 0.11); ctx.lineTo(np[0] + Math.cos(ba + off) * size * 0.95, np[1] + Math.sin(ba + off) * size * 0.855); ctx.stroke(); } const sp2 = proj(nx + 0.30, 0, R * 0.48); if (sp2) { ctx.fillStyle = '#8a7f68'; ctx.beginPath(); ctx.ellipse((np[0] + sp2[0]) / 2, (np[1] + sp2[1]) / 2, Math.max(2.5, size * 0.06), Math.max(2, size * 0.05), 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

// Control yoke, drawn in screen space after the panel: a ram's-horn wheel — centre hub,
// two grips swept back toward the pilot and a support column — kept small and low so it
// never hides the six-pack gauge faces.
export function drawYoke(ctx, w, h, fm) { const c = fm.controls; const lag = c._controlLag || [0, 0]; const cx = w * 0.238, hubY = h * 0.905, gw = w * 0.060; const px = lag[0] * 10, py = lag[1] * 6; ctx.lineCap = 'round';
  // column
  ctx.strokeStyle = '#0d0e11'; ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(cx + px * 0.4, h + 30); ctx.lineTo(cx + px * 0.7, hubY + 30); ctx.stroke(); ctx.strokeStyle = '#2c3038'; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(cx + px * 0.4, h + 30); ctx.lineTo(cx + px * 0.7, hubY + 30); ctx.stroke();
  // wheel rim: shallow inverted-U with two grips at the ends
  const rim = (col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(cx - gw + px, hubY + 26 + py); ctx.quadraticCurveTo(cx - gw * 0.45 + px, hubY - 26 + py, cx + px, hubY - 30 + py); ctx.quadraticCurveTo(cx + gw * 0.45 + px, hubY - 26 + py, cx + gw + px, hubY + 26 + py); ctx.stroke(); };
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 24; ctx.beginPath(); ctx.moveTo(cx - gw + px + 5, hubY + 34 + py); ctx.quadraticCurveTo(cx + px + 5, hubY - 18 + py, cx + gw + px + 5, hubY + 34 + py); ctx.stroke(); rim('#0c0d10', 24); rim('#454b55', 14); rim('rgba(255,226,190,0.28)', 4);
  // grips: thicker darker segments angled down/back at each end
  for (const s of [-1, 1]) { const gx = cx + s * gw + px, gy = hubY + 24 + py; ctx.strokeStyle = '#14161a'; ctx.lineWidth = 17; ctx.beginPath(); ctx.moveTo(gx + s * 4, gy - 2); ctx.lineTo(gx + s * 17, gy + 15); ctx.stroke(); ctx.strokeStyle = '#4a5058'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(gx + s * 4, gy - 2); ctx.lineTo(gx + s * 15, gy + 12); ctx.stroke();
  }
  for (const s of [-1, 1]) { const gx = cx + s * gw + px, gy = hubY + 24 + py; const skin = ctx.createRadialGradient(gx - 4, gy - 6, 2, gx, gy, 22); skin.addColorStop(0, '#e8b48f'); skin.addColorStop(0.6, '#c98d64'); skin.addColorStop(1, '#8a5a3c'); ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(gx + s * 7, gy + 7, 15, 10, s * 0.5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = 'rgba(90,52,32,0.55)'; ctx.lineWidth = 2; for (let f = 0; f < 4; f++) { ctx.beginPath(); ctx.arc(gx + s * (2 + f * 5), gy + 2 + f * 2, 6 - f * 0.6, Math.PI * 0.9, Math.PI * 1.9); ctx.stroke(); } }
  // hub + trim wheel hint
  ctx.fillStyle = '#1b1e24'; ctx.beginPath(); ctx.ellipse(cx + px, hubY + py, 20, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#454b54'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx + px, hubY + py, 20, 15, 0, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = '#0e1013'; ctx.beginPath(); ctx.arc(cx + px, hubY - 16 + py, 9, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#3c4149'; ctx.lineWidth = 2.5; ctx.stroke();
}
