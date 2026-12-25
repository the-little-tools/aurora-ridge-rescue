
import { clamp, lerp } from '../core/math.js'; import { SUN_DIR } from './worldView.js'; import { hazeFactor } from './camera.js';

function ringPts(cx, cy, cz, rx, ry, n, phase = 0) { const pts = []; for (let i = 0; i < n; i++) { const a = phase + (i / n) * Math.PI * 2; pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, cz]);
  }
  return pts;
}

export function buildAircraftMesh(ac) { const L = ac.fuselageLen, R = ac.fuselageR; const faces = []; const add = (pts, role) => faces.push({ pts, role });

  const st = [
    [-L * 0.50, 0.02, 0.00], [-L * 0.42, 0.55, 0.00], [-L * 0.30, 0.92, 0.00], [-L * 0.12, 1.00, 0.00], [L * 0.08, 1.00, 0.00], [L * 0.24, 0.96, 0.01], [L * 0.38, 0.82, 0.02], [L * 0.47, 0.60, 0.03], [L * 0.495, 0.28, 0.04], [L * 0.5, 0.02, 0.05],
  ]; const NR = 10; const rings = st.map(([x, s, dz]) => { const r = []; for (let k = 0; k < NR; k++) { const a = (k / NR) * Math.PI * 2; r.push([x, Math.cos(a) * R * s * 1.02, dz * R * 2 + Math.sin(a) * R * s * 0.86]);
    }
    return r;
  }); for (let i = 0; i < rings.length - 1; i++) { for (let k = 0; k < NR; k++) { const k2 = (k + 1) % NR; add([rings[i][k], rings[i][k2], rings[i + 1][k2], rings[i + 1][k]], 'fuselage');
    }
  }
  add([rings[0][0], ...rings[0].slice(1).reverse()], 'tail'); const canopyX0 = L * 0.30, canopyX1 = L * 0.44; for (const s of [-1, 1]) { const gy = s * R * 0.99; add([[canopyX0, gy, -R * 0.18], [canopyX1, gy, -R * 0.30], [canopyX1 - 0.12, gy, -R * 0.72], [canopyX0 + 0.10, gy, -R * 0.66]], 'glass'); add([[canopyX0 - 0.85, gy, -R * 0.14], [canopyX0 - 0.08, gy, -R * 0.16], [canopyX0 - 0.02, gy, -R * 0.62], [canopyX0 - 0.78, gy, -R * 0.58]], 'glass'); }
  add([[canopyX1, -R * 0.62, -R * 0.30], [canopyX1, R * 0.62, -R * 0.30], [canopyX1 - 0.55, R * 0.72, -R * 0.78], [canopyX1 - 0.55, -R * 0.72, -R * 0.78]], 'glass');

  const semi = ac.span / 2; const wingZ = ac.wingPos === 'high' ? -R * 0.55 : ac.wingPos === 'low' ? R * 0.15 : -R * 0.1; const xLEroot = L * 0.10, xTEroot = -L * 0.30; const cr = ac.chordRoot, ct = ac.chordTip; const xLEtip = xLEroot - (cr - ct) * 0.9 - semi * 0.12; const xTEtip = xLEtip - ct; const dihedral = ac.wingPos === 'high' ? 0.06 : 0.03; const thick = 0.11; const yIn = R * 0.55; const segs = [[yIn, semi * 0.62], [semi * 0.62, semi]]; let tipMidX = xLEtip, tipZ = wingZ - semi * dihedral; for (const side of [-1, 1]) { for (const [ya, yb] of segs) { const y0 = side * ya, y1 = side * yb; const za = wingZ - ya * dihedral, zb = wingZ - yb * dihedral; const xLEa = xLEroot + (xLEtip - xLEroot) * ((ya - yIn) / (semi - yIn)); const xTEa = xLEa - lerp(cr, ct, (ya - yIn) / (semi - yIn)); const xLEb = xLEroot + (xLEtip - xLEroot) * ((yb - yIn) / (semi - yIn)); const xTEb = xLEb - lerp(cr, ct, (yb - yIn) / (semi - yIn)); const ta = thick * (1 - ya / semi * 0.5), tb = thick * (1 - yb / semi * 0.5); add([[xLEa, y0, za - ta], [xTEa, y0, za - ta * 0.6], [xTEb, y1, zb - tb * 0.5], [xLEb, y1, zb - tb]], 'wingTop'); add([[xLEa, y0, za + ta], [xLEb, y1, zb + tb], [xTEb, y1, zb + tb * 0.5], [xTEa, y0, za + ta * 0.6]], 'wingBot'); if (yb === semi) { add([[xLEb, y1, zb - tb], [xTEb, y1, zb - tb * 0.5], [xTEb, y1, zb + tb * 0.5], [xLEb, y1, zb + tb]], 'wingTip'); tipMidX = (xLEb + xTEb) / 2; tipZ = zb;
      }
    }
  }

  const ts = 0.42; const tLE = -L * 0.35, tTE = -L * 0.47; const tspan = ac.span * 0.15, tch = ac.chordRoot * ts * 0.8; const tz = R * 0.20; for (const side of [-1, 1]) { const y0 = side * R * 0.35, y1 = side * (R * 0.35 + tspan); const tt = 0.05; add([[tLE, y0, tz - tt], [tTE, y0, tz - tt], [tTE, y1, tz - tt], [tLE, y1, tz - tt]], 'tailTop'); add([[tLE, y0, tz + tt], [tLE, y1, tz + tt], [tTE, y1, tz + tt], [tTE, y0, tz + tt]], 'tailBot'); add([[tLE, y1, tz - tt], [tTE, y1, tz - tt], [tTE, y1, tz + tt], [tLE, y1, tz + tt]], 'tailTip');
  }

  const fz = -R * 0.4; add([[-L * 0.33, 0, fz], [-L * 0.495, 0, fz], [-L * 0.475, 0, fz - R * 2.3], [-L * 0.315, 0, fz - R * 2.1]], 'finL'); add([[-L * 0.33, 0.09, fz], [-L * 0.495, 0.09, fz], [-L * 0.475, 0.09, fz - R * 2.3], [-L * 0.315, 0.09, fz - R * 2.1]], 'finR'); if (ac.wingPos === 'high') for (const s of [-1, 1]) { add([[L * 0.02, s * R * 0.7, R * 0.55], [L * 0.10, s * R * 0.7, R * 0.55], [-L * 0.02, s * (ac.span / 2) * 0.55, -R * 0.45], [-L * 0.10, s * (ac.span / 2) * 0.55, -R * 0.45]], 'gear'); }

  const gear = ac.gearType; if (gear === 'tricycle') { addGearStrut(faces, L * 0.30, 0, R * 0.5, 0.62, 'gear'); addGearFairing(faces, L * 0.30, 0, R * 0.5, 0.30, 'gear'); addWheel(faces, L * 0.31, 0, R * 0.5 + 0.59, 0.26, 'wheel'); for (const s of [-1, 1]) { const gy = s * (semi * 0.72 + R * 0.2); addGearStrut(faces, -L * 0.02, gy, R * 0.15, 0.85, 'gear'); addGearFairing(faces, -L * 0.02, gy, R * 0.15, 0.34, 'gear'); addWheel(faces, -L * 0.02, gy, R * 0.15 + 0.84, 0.30, 'wheel');
    }
  } else if (gear === 'taildragger') { for (const s of [-1, 1]) { const gy = s * (semi * 0.70 + R * 0.15); addGearStrut(faces, -0.30, gy, -R * 0.92, 1.62, 'gear'); addGearFairing(faces, -0.30, gy, -R * 0.92, 0.36, 'gear'); addWheel(faces, -0.28, gy, 0.92, 0.38, 'wheel');
    }
    addGearStrut(faces, -L * 0.42, 0, R * 0.28, 0.62, 'gear'); addWheel(faces, -L * 0.44, 0, R * 0.28 + 0.64, 0.24, 'wheel'); for (const s of [-1, 1]) { add([[-L * 0.05, s * R * 0.5, wingZ + 0.1], [-L * 0.05, s * R * 0.75, wingZ - 0.5]], 'gear'); add([[-L * 0.16, s * R * 0.5, wingZ + 0.1], [-L * 0.16, s * R * 0.75, wingZ - 0.5]], 'gear');
    }
  } else if (gear === 'float') { for (const s of [-1, 1]) { const fy = s * (R * 1.5 + 0.4); addFloat(faces, L * 0.05, fy, 0, L * 0.62, 0.42, 0.5); add([[-L * 0.28, fy - 0.3 * s, 0.1], [-L * 0.28, fy - 0.3 * s, 0.5], [L * 0.3, fy - 0.3 * s, 0.5], [L * 0.3, fy - 0.3 * s, 0.1]], 'gear');
    }
  } else if (gear === 'ski') { for (const s of [-1, 1]) { const sy = s * (R * 1.1 + 0.3); addSki(faces, L * 0.02, sy, 0.75, 0.5); add([[-L * 0.15, sy, 0.15], [-L * 0.15, sy, -0.15], [L * 0.12, sy, -0.15], [L * 0.12, sy, 0.15]], 'gear');
    }
  }

  const px = L * 0.5 + 0.06; addCone(faces, px - 0.28, 0, 0, 0.16, 'spinner'); for (const s of [-1, 1]) { const bx = px + 0.05; add([[bx, 0, -0.02], [bx, s * ac.propDia * 0.46, -0.03], [bx, s * ac.propDia * 0.46, 0.02], [bx, 0, 0.02]], 'prop');
  }

  const lights = [
    { p: [tipMidX, -semi - 0.04, tipZ - 0.02], c: '255,40,40' }, { p: [tipMidX, semi + 0.04, tipZ - 0.02], c: '40,220,80' }, { p: [-L * 0.49, 0, -R * 0.2], c: '255,255,255' },
  ];

  return { faces, lights, ac, profile: st };
}

function addGearStrut(faces, x, y, topZ, len, role) { const x1 = x + 0.26, z1 = topZ + len, y0 = y - 0.1, y1 = y + 0.1; for (const q of [[[x, y0, topZ], [x1, y0, topZ], [x1, y0, z1], [x, y0, z1]], [[x, y1, topZ], [x, y1, z1], [x1, y1, z1], [x1, y1, topZ]], [[x, y0, topZ], [x, y1, topZ], [x1, y1, topZ], [x1, y0, topZ]], [[x, y0, z1], [x1, y0, z1], [x1, y1, z1], [x, y1, z1]]]) faces.push({ pts: q, role });
}
function addGearFairing(faces, x, y, topZ, w, role) { const z0 = topZ - 0.08, z1 = topZ + 0.55; const hl = w / 2; faces.push({ pts: [[x - hl, y - 0.02, z0], [x + hl, y - 0.02, z0], [x + hl * 0.6, y - 0.02, z1], [x - hl * 0.6, y - 0.02, z1]], role }); faces.push({ pts: [[x - hl, y + 0.02, z0], [x - hl * 0.6, y + 0.02, z1], [x + hl * 0.6, y + 0.02, z1], [x + hl, y + 0.02, z0]], role });
}
function addWheel(faces, x, y, z, r, role) { const n = 8; const ring1 = [], ring2 = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; ring1.push([x + Math.cos(a) * r, y - 0.11, z + Math.sin(a) * r]); ring2.push([x + Math.cos(a) * r, y + 0.11, z + Math.sin(a) * r]);
  }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push({ pts: [ring1[i], ring1[j], ring2[j], ring2[i]], role });
  }
}
function addFloat(faces, x, y, z, len, w, h) { const hl = len / 2, hw = w / 2; faces.push({ pts: [[x - hl, y - hw, z - h / 2], [x + hl, y - hw, z - h / 2], [x + hl, y + hw, z - h / 2], [x - hl, y + hw, z - h / 2]], role: 'float' }); faces.push({ pts: [[x - hl, y - hw, z + h / 2], [x - hl, y + hw, z + h / 2], [x + hl, y + hw, z + h / 2], [x + hl, y - hw, z + h / 2]], role: 'float' }); faces.push({ pts: [[x - hl, y - hw, z - h / 2], [x - hl, y - hw, z + h / 2], [x - hl, y + hw, z + h / 2], [x - hl, y + hw, z - h / 2]], role: 'float' }); faces.push({ pts: [[x + hl, y - hw, z - h / 2], [x + hl, y + hw, z - h / 2], [x + hl, y + hw, z + h / 2], [x + hl, y - hw, z + h / 2]], role: 'float' }); faces.push({ pts: [[x - hl, y - hw, z - h / 2], [x + hl, y - hw, z - h / 2], [x + hl, y - hw, z + h / 2], [x - hl, y - hw, z + h / 2]], role: 'float' }); faces.push({ pts: [[x - hl, y + hw, z - h / 2], [x - hl, y + hw, z + h / 2], [x + hl, y + hw, z + h / 2], [x + hl, y + hw, z - h / 2]], role: 'float' });
}
function addSki(faces, x, y, len, w) { const hl = len / 2, hw = w / 2; faces.push({ pts: [[x - hl, y - hw, 0.06], [x + hl, y - hw, 0.06], [x + hl, y + hw, 0.06], [x - hl, y + hw, 0.06]], role: 'ski' }); faces.push({ pts: [[x - hl, y - hw, -0.06], [x - hl, y + hw, -0.06], [x + hl, y + hw, -0.06], [x + hl, y - hw, -0.06]], role: 'ski' }); faces.push({ pts: [[x - hl, y - hw, -0.06], [x - hl, y - hw, 0.06], [x - hl, y + hw, 0.06], [x - hl, y + hw, -0.06]], role: 'ski' }); faces.push({ pts: [[x + hl, y - hw, -0.06], [x + hl, y + hw, -0.06], [x + hl, y + hw, 0.06], [x + hl, y - hw, 0.06]], role: 'ski' });
}
function addCone(faces, x, y, z, r, role) { const n = 8; const base = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; base.push([x, Math.cos(a) * r, Math.sin(a) * r]);
  }
  const tip = [x + 0.3, 0, 0]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push({ pts: [base[i], base[j], tip], role });
  }
}

function roleColor(ac, role, ndl) { const L = ac.livery; const lit = 1.02 + 0.34 * clamp(ndl, -0.15, 1); const shade = (c, m = 1) => `rgb(${(c[0] * lit * m * 255) | 0},${(c[1] * lit * m * 255) | 0},${(c[2] * lit * m * 255) | 0})`; const hex = (s) => [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255]; const base = hex(L.base), cheat = hex(L.cheat), tail = hex(L.tail), acc = hex(L.accent); switch (role) {
    case 'fuselage': return shade(base, 0.96);
    case 'tail': return shade(tail, 0.9);
    case 'wingTop': case 'wingBot': return shade(base, role === 'wingTop' ? 1.02 : 0.82);
    case 'wingTip': return shade(acc, 0.9);
    case 'tailTop': case 'tailBot': return shade(base, 0.95);
    case 'finL': return shade(tail, 0.82);
    case 'finR': return shade(tail, 0.74);
    case 'glass': return shade([0.07, 0.14, 0.22], 1.15);
    case 'gear': return shade(acc, 0.7);
    case 'wheel': return shade([0.08, 0.08, 0.09], 1);
    case 'float': return shade([0.75, 0.78, 0.8], 0.85);
    case 'ski': return shade([0.15, 0.15, 0.17], 1);
    case 'spinner': return shade(tail, 0.85);
    case 'prop': return shade([0.12, 0.12, 0.13], 0.8);
    default: return shade(base);
  }
}

const meshCache = new Map(); export function getMesh(ac) { if (!meshCache.has(ac.id)) meshCache.set(ac.id, buildAircraftMesh(ac)); return meshCache.get(ac.id);
}

const _v = [0, 0, 0]; function bodyToWorld(q, ox, oy, oz, bx, by, bz, out) { const w = q[0], x = q[1], y = q[2], z = q[3]; const tx = 2 * (y * bz - z * by); const ty = 2 * (z * bx - x * bz); const tz = 2 * (x * by - y * bx); out[0] = ox + bx + w * tx + (y * tz - z * ty); out[1] = oy + by + w * ty + (z * tx - x * tz); out[2] = oz + bz + w * tz + (x * ty - y * tx); return out;
}

export function drawAircraft(ctx, cam, fm, env, time, opts = {}) { const mesh = getMesh(fm.ac); const dist = Math.hypot(fm.pos[0] - cam.pos[0], fm.pos[1] - cam.pos[1], fm.pos[2] - cam.pos[2]); if (dist > 60000) return; const vis = env.vis; if (dist > 400) { let clear = true; for (let i = 1; i <= 6; i++) { const t = i / 7; const px = cam.pos[0] + (fm.pos[0] - cam.pos[0]) * t; const py = cam.pos[1] + (fm.pos[1] - cam.pos[1]) * t; const pz = cam.pos[2] + (fm.pos[2] - cam.pos[2]) * t; const th = opts.heightAt(px, py); if (pz < th + 20) { clear = false; break; }
    }
    if (!clear) return;
  }
  const q = fm.q; const ox = fm.pos[0], oy = fm.pos[1], oz = fm.pos[2]; const propAngle = time * (2 + fm.controls.thr * 60 + fm.controls.prop * 40); const hideGear = fm.controls.gear === false && (fm.ac.gearType === 'tricycle' || fm.ac.gearType === 'taildragger'); const items = []; const n = mesh.faces.length; for (let i = 0; i < n; i++) { const f = mesh.faces[i]; if (hideGear && (f.role === 'gear' || f.role === 'wheel')) continue; let minD = Infinity, sx = 0, sy = 0, sz = 0; const pts = []; let behind = false; for (const bp of f.pts) { const w = q[0], x = q[1], y = q[2], z = q[3]; const bx = bp[0], by = bp[1], bz = bp[2]; const tx = 2 * (y * bz - z * by); const ty = 2 * (z * bx - x * bz); const tz = 2 * (x * by - y * bx); const wx = ox + bx + w * tx + (y * tz - z * ty); const wy = oy + by + w * ty + (z * tx - x * tz); const wz = oz + bz + w * tz + (x * ty - y * tx); const pr = cam.project(wx, wy, wz); if (!pr) { behind = true; break; }
      pts.push(pr[0], pr[1]); sx += wx; sy += wy; sz += wz;
    }
    if (behind || pts.length < 6) continue; minD = Math.hypot(sx / (f.pts.length) - cam.pos[0], sy / (f.pts.length) - cam.pos[1], sz / (f.pts.length) - cam.pos[2]); const b0 = f.pts[0], b1 = f.pts[1], b2 = f.pts[2]; const e1 = [b1[0] - b0[0], b1[1] - b0[1], b1[2] - b0[2]]; const e2 = [b2[0] - b0[0], b2[1] - b0[1], b2[2] - b0[2]]; let nx = e1[1] * e2[2] - e1[2] * e2[1]; let ny = e1[2] * e2[0] - e1[0] * e2[2]; let nz = e1[0] * e2[1] - e1[1] * e2[0]; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl; const w2 = q[0], x2 = q[1], y2 = q[2], z2 = q[3]; const tx2 = 2 * (y2 * nz - z2 * ny); const ty2 = 2 * (z2 * nx - x2 * nz); const tz2 = 2 * (x2 * ny - y2 * nx); const wnx = nx + w2 * tx2 + (y2 * tz2 - z2 * ty2); const wny = ny + w2 * ty2 + (z2 * tx2 - x2 * tz2); const wnz = nz + w2 * tz2 + (x2 * ty2 - y2 * tx2); items.push({ pts, role: f.role, depth: minD, nx: wnx, ny: wny, nz: wnz });
  }
  items.sort((a, b) => b.depth - a.depth); const hf = hazeFactor(dist, vis); for (const it of items) { const ndl = it.nx * SUN_DIR[0] + it.ny * SUN_DIR[1] + it.nz * SUN_DIR[2]; ctx.fillStyle = roleColor(fm.ac, it.role, ndl); ctx.beginPath(); ctx.moveTo(it.pts[0], it.pts[1]); for (let k = 2; k < it.pts.length; k += 2) ctx.lineTo(it.pts[k], it.pts[k + 1]); ctx.closePath(); ctx.fill(); if (hf < 0.985) { ctx.fillStyle = `rgba(168,188,205,${(1 - hf) * 0.85})`; ctx.fill();
    }
  }
  drawCheatline(ctx, cam, fm, q, ox, oy, oz, mesh.profile); drawSwoosh(ctx, cam, fm, q, ox, oy, oz, mesh); drawProp(ctx, cam, fm, propAngle, dist); drawNavLights(ctx, cam, mesh, fm, q, ox, oy, oz, time);
}

export function drawGroundCrew(ctx, cam, fm, time) { if (!fm.onGround) return; const spots = [[3.2, -4.6, '#d8e04a'], [4.2, 4.4, '#e07830'], [-3.6, -4.8, '#d8e04a']]; for (const [bx, by, vest] of spots) { const w = fm.q[0], x = fm.q[1], y = fm.q[2], z = fm.q[3]; const proj = (px, py, pz) => { const tx = 2 * (y * pz - z * py), ty = 2 * (z * px - x * pz), tz = 2 * (x * py - y * px); return cam.project(fm.pos[0] + px + w * tx + (y * tz - z * ty), fm.pos[1] + py + w * ty + (z * tx - x * tz), fm.pos[2] + pz + w * tz + (x * ty - y * tx)); }; const feet = proj(bx, by, 1.05), head = proj(bx, by, -0.72); if (!feet || !head || feet[2] > 220) continue; const hh = Math.abs(feet[1] - head[1]); if (hh < 8) continue; const cx = feet[0]; ctx.strokeStyle = '#22252c'; ctx.lineWidth = Math.max(2, hh * 0.09); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx, feet[1] - hh * 0.45); ctx.lineTo(cx - hh * 0.10, feet[1]); ctx.moveTo(cx, feet[1] - hh * 0.45); ctx.lineTo(cx + hh * 0.10, feet[1]); ctx.stroke(); ctx.fillStyle = vest; ctx.fillRect(cx - hh * 0.13, feet[1] - hh * 0.82, hh * 0.26, hh * 0.38); ctx.strokeStyle = vest; ctx.lineWidth = Math.max(2, hh * 0.07); ctx.beginPath(); ctx.moveTo(cx - hh * 0.13, feet[1] - hh * 0.78); ctx.lineTo(cx - hh * 0.24, feet[1] - hh * 0.52); ctx.moveTo(cx + hh * 0.13, feet[1] - hh * 0.78); ctx.lineTo(cx + hh * 0.24, feet[1] - hh * 0.52 + Math.sin(time * 2 + bx) * hh * 0.04); ctx.stroke(); const skin = ctx.createRadialGradient(cx - 2, head[1] - 2, 1, cx, head[1], hh * 0.13); skin.addColorStop(0, '#eec39e'); skin.addColorStop(1, '#a06a44'); ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(cx, head[1], hh * 0.115, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#2c2118'; ctx.beginPath(); ctx.arc(cx, head[1] - hh * 0.035, hh * 0.115, Math.PI, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1c1410'; ctx.fillRect(cx - hh * 0.055, head[1] - hh * 0.02, hh * 0.035, 2); ctx.fillRect(cx + hh * 0.025, head[1] - hh * 0.02, hh * 0.035, 2); }
}
function drawCheatline(ctx, cam, fm, q, ox, oy, oz, prof) { const L = fm.ac.fuselageLen, R = fm.ac.fuselageR; const station = (fx) => { const px = clamp(fx, prof[0][0], prof[prof.length - 1][0]); for (let i = 0; i < prof.length - 1; i++) { const a = prof[i], b = prof[i + 1]; if (px >= a[0] && px <= b[0]) { const t = (px - a[0]) / (b[0] - a[0]); return { s: lerp(a[1], b[1], t), dz: lerp(a[2], b[2], t) }; }
    }
    return { s: 1, dz: 0 };
  }; const w = q[0], x = q[1], y = q[2], z = q[3]; for (const s of [-1, 1]) { const ends = []; for (const fx of [-0.34, -0.18, 0.0, 0.18, 0.34]) { const stn = station(fx * L); const bx = fx * L; const by = s * 0.974 * R * stn.s; const bz = -0.254 * R * stn.s + stn.dz * R * 2; const tx = 2 * (y * bz - z * by); const ty = 2 * (z * bx - x * bz); const tz = 2 * (x * by - y * bx); const pr = cam.project(ox + bx + w * tx + (y * tz - z * ty), oy + by + w * ty + (z * tx - x * tz), oz + bz + w * tz + (x * ty - y * tx)); if (!pr) { ends.length = 0; break; }
      ends.push(pr);
    }
    if (ends.length < 2) continue; ctx.strokeStyle = 'rgba(224,110,30,0.9)'; ctx.lineCap = 'round'; for (let i = 0; i < ends.length - 1; i++) { ctx.lineWidth = Math.max(1.6, (R * 0.15 / ends[i][2]) * cam.h * 0.5 / Math.tan(cam.fov / 2)); ctx.beginPath(); ctx.moveTo(ends[i][0], ends[i][1]); ctx.lineTo(ends[i + 1][0], ends[i + 1][1]); ctx.stroke();
    }
  }
}

function drawSwoosh(ctx, cam, fm, q, ox, oy, oz, mesh) { const L = fm.ac.fuselageLen, R = fm.ac.fuselageR; const prof = mesh.profile; const w = q[0], x = q[1], y = q[2], z = q[3]; const station = (fx) => { const px = clamp(fx, prof[0][0], prof[prof.length - 1][0]); for (let i = 0; i < prof.length - 1; i++) { const a = prof[i], b = prof[i + 1]; if (px >= a[0] && px <= b[0]) { const t = (px - a[0]) / (b[0] - a[0]); return { s: lerp(a[1], b[1], t), dz: lerp(a[2], b[2], t) }; }
    }
    return { s: 1, dz: 0 };
  }; const col = fm.ac.livery.base; const rC = parseInt(col.slice(1, 3), 16), gC = parseInt(col.slice(3, 5), 16), bC = parseInt(col.slice(5, 7), 16); for (const s of [-1, 1]) { const sp = []; for (const fx of [0.40, 0.22, 0.02, -0.18, -0.34]) { const stn = station(fx); const zOff = (0.16 - fx * 0.9) * R; const by = s * stn.s * R * 0.72; const bz = stn.dz * R * 2 - zOff * 0.4; const bx = fx * L; const tx = 2 * (y * bz - z * by); const ty = 2 * (z * bx - x * bz); const tz = 2 * (x * by - y * bx); const pr = cam.project(ox + bx + w * tx + (y * tz - z * ty), oy + by + w * ty + (z * tx - x * tz), oz + bz + w * tz + (x * ty - y * tx)); if (!pr) { sp.length = 0; break; }
      sp.push(pr);
    }
    if (sp.length < 2) continue; ctx.strokeStyle = `rgba(${(rC * 0.5) | 0},${(gC * 0.55) | 0},${(bC * 0.7) | 0},0.85)`; ctx.lineCap = 'round'; for (let i = 0; i < sp.length - 1; i++) { const t = i / (sp.length - 1); ctx.lineWidth = Math.max(1.4, (0.30 - t * 0.16) * R * 2 / Math.min(sp[i][2], sp[i + 1][2]) * cam.h * 0.5 / Math.tan(cam.fov / 2)); ctx.beginPath(); ctx.moveTo(sp[i][0], sp[i][1]); ctx.lineTo(sp[i + 1][0], sp[i + 1][1]); ctx.stroke();
    }
  }
}

function drawProp(ctx, cam, fm, angle, dist) { const ac = fm.ac; const L = ac.fuselageLen; const px = fm.pos; const w = fm.q[0], x = fm.q[1], y = fm.q[2], z = fm.q[3]; const bx = L * 0.5 + 0.12, by = 0, bz = 0; const tx = 2 * (y * bz - z * by), ty = 2 * (z * bx - x * bz), tz = 2 * (x * by - y * bx); const wx = px[0] + bx + w * tx + (y * tz - z * ty); const wy = px[1] + by + w * ty + (z * tx - x * tz); const wz = px[2] + bz + w * tz + (x * ty - y * tx); const p = cam.project(wx, wy, wz); if (!p) return; const depth = p[2]; if (depth > 30000) return; const rpm = 500 + fm.controls.thr * 2200 + fm.controls.prop * 600; const blur = clamp((rpm - 900) / 1800, 0, 1); const size = (ac.propDia / depth) * (cam.h * 0.5) / Math.tan(cam.fov / 2); if (size < 2) return; if (blur > 0.25) { ctx.fillStyle = `rgba(30,30,32,${0.07 + blur * 0.08})`; ctx.beginPath(); ctx.arc(p[0], p[1], size, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = `rgba(20,20,22,${0.16 * blur})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p[0], p[1], size * 0.96, 0, Math.PI * 2); ctx.stroke();
  } else { ctx.strokeStyle = 'rgba(25,25,28,0.9)'; ctx.lineWidth = Math.max(1.5, size * 0.06); for (const a of [angle, angle + Math.PI]) { const dx = Math.cos(a) * size, dy = Math.sin(a) * size; ctx.beginPath(); ctx.moveTo(p[0] - dx, p[1] - dy); ctx.lineTo(p[0] + dx, p[1] + dy); ctx.stroke();
    }
  }
}

function drawNavLights(ctx, cam, mesh, fm, q, ox, oy, oz, time) { for (const L of mesh.lights) { const bp = L.p; const w = q[0], x = q[1], y = q[2], z = q[3]; const tx = 2 * (y * bp[2] - z * bp[1]); const ty = 2 * (z * bp[0] - x * bp[2]); const tz = 2 * (x * bp[1] - y * bp[0]); const wx = ox + bp[0] + w * tx + (y * tz - z * ty); const wy = oy + bp[1] + w * ty + (z * tx - x * tz); const wz = oz + bp[2] + w * tz + (x * ty - y * tx); const p = cam.project(wx, wy, wz); if (!p) continue; const depth = p[2]; const size = clamp(30 / depth, 1.1, 3.0); const blink = L.c === '255,255,255' ? (Math.sin(time * 4) > 0.6 ? 1 : 0.2) : 1; const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], size * 4); g.addColorStop(0, `rgba(${L.c},${0.85 * blink})`); g.addColorStop(0.35, `rgba(${L.c},${0.30 * blink})`); g.addColorStop(1, `rgba(${L.c},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], size * 4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = `rgba(255,255,255,${0.9 * blink})`; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(0.8, size * 0.45), 0, Math.PI * 2); ctx.fill();
  }
}
