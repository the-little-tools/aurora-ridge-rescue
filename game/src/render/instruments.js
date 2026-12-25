
import { clamp, lerp, wrapPi, wrapDeg, DEG, formatTime } from '../core/math.js'; import { PANEL_W, PANEL_H } from './cockpit.js';

const C = { bezel: '#101216', face: '#0c0e11', faceLight: '#d8d4c8', needle: '#f2ede0', warn: '#ff5a3c', cyan: '#57d7ff', green: '#7dff9a', amber: '#ffb347', dim: '#8a8f98',
};

function bezel(ctx, x, y, r, lit = true) { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.arc(x + 3, y + 5, r + 6, 0, Math.PI * 2); ctx.fill(); const mg = ctx.createLinearGradient(x - r, y - r, x + r, y + r); mg.addColorStop(0, lit ? '#565d68' : '#2c2f36'); mg.addColorStop(0.45, lit ? '#2e323a' : '#1d1f24'); mg.addColorStop(1, '#14161a'); ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2); ctx.fill(); const fg = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); fg.addColorStop(0, '#171a20'); fg.addColorStop(0.75, C.face); fg.addColorStop(1, '#060708'); ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(x, y, r - 3, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = 'rgba(255,244,220,0.20)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 2, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke(); ctx.strokeStyle = 'rgba(190,215,240,0.10)'; ctx.lineWidth = Math.max(3, r * 0.10); ctx.beginPath(); ctx.arc(x, y, r - 9, Math.PI * 1.12, Math.PI * 1.48); ctx.stroke(); ctx.fillStyle = '#6d747e'; for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2; ctx.beginPath(); ctx.arc(x + Math.cos(a) * (r + 1), y + Math.sin(a) * (r + 1), 2.2, 0, Math.PI * 2); ctx.fill(); }
}

function needle(ctx, x, y, angle, len, w = 3, col = C.needle) { ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-w, len * 0.18); ctx.lineTo(0, -len); ctx.lineTo(w, len * 0.18); ctx.closePath(); ctx.fill(); ctx.restore();
}

function hub(ctx, x, y, r = 5) { ctx.fillStyle = '#0c0d10'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#6a7078'; ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, Math.PI * 2); ctx.fill();
}

function tickRing(ctx, x, y, r, a0, a1, n, labels = null, labelR = 0) { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * (i / n); const major = labels && i % Math.ceil(n / labels.length) === 0; const r0 = r - (major ? 9 : 5); ctx.strokeStyle = major ? '#cfd3d8' : '#7a8088'; ctx.lineWidth = major ? 2 : 1; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.stroke(); if (labels && major) { const li = Math.round(i / Math.ceil(n / labels.length)); const lx = x + Math.cos(a) * (r - 20), ly = y + Math.sin(a) * (r - 20); ctx.fillStyle = '#d8dce2'; ctx.font = '600 15px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(labels[li], lx, ly);
    }
  }
}

function digitalBox(ctx, x, y, w, h, text, col = C.cyan, size = 20) { ctx.fillStyle = '#05070a'; ctx.fillRect(x - w / 2, y - h / 2, w, h); ctx.strokeStyle = '#1c2129'; ctx.lineWidth = 1.5; ctx.strokeRect(x - w / 2, y - h / 2, w, h); ctx.fillStyle = col; ctx.font = `700 ${size}px "SF Mono", Consolas, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 1);
}

function gaugeAttitude(ctx, x, y, r, fd) { bezel(ctx, x, y, r); ctx.save(); ctx.beginPath(); ctx.arc(x, y, r - 5, 0, Math.PI * 2); ctx.clip(); const pitchPx = r * 0.55; const pitchDeg = clamp(fd.pitch || 0, -30, 30); const roll = (fd.roll || 0) * DEG; ctx.translate(x, y); ctx.rotate(-roll); const horizonY = pitchDeg / 30 * pitchPx * 0.6; ctx.fillStyle = '#3f6fa8'; ctx.fillRect(-r * 2, -r * 2 + horizonY, r * 4, r * 2); ctx.fillStyle = '#6b5638'; ctx.fillRect(-r * 2, horizonY, r * 4, r * 2); ctx.strokeStyle = 'rgba(240,240,235,0.85)'; ctx.fillStyle = 'rgba(240,240,235,0.9)'; ctx.font = '600 13px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; for (const p of [-20, -10, 10, 20]) { if (Math.abs(p) === 10) continue; const yy = horizonY - (p / 30) * pitchPx; const w = p === 20 || p === -20 ? 26 : 16; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-w / 2, yy); ctx.lineTo(w / 2, yy); ctx.stroke(); ctx.fillText(String(Math.abs(p)), -w / 2 - 14, yy); ctx.fillText(String(Math.abs(p)), w / 2 + 14, yy);
  }
  ctx.strokeStyle = '#f5c542'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-12, 0); ctx.moveTo(12, 0); ctx.lineTo(34, 0); ctx.stroke(); ctx.fillStyle = '#f5c542'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill(); ctx.restore(); ctx.save(); ctx.translate(x, y); ctx.rotate(-roll); ctx.fillStyle = '#f5c542'; ctx.beginPath(); ctx.moveTo(0, -r + 10); ctx.lineTo(-7, -r + 20); ctx.lineTo(7, -r + 20); ctx.closePath(); ctx.fill(); ctx.restore(); const ball = clamp((fd.beta || 0) / 8, -1, 1); ctx.fillStyle = '#22252b'; ctx.fillRect(x - 26, y + r - 16, 52, 10); ctx.fillStyle = '#e8e4d8'; ctx.beginPath(); ctx.arc(x + ball * 18, y + r - 11, 5, 0, Math.PI * 2); ctx.fill(); hub(ctx, x, y, 6);
}

function gaugeAirspeed(ctx, x, y, r, iasKt, vs, greenDot, whiteDot) { bezel(ctx, x, y, r); const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25; const frac = (v) => (clamp(v, 40, 200) - 40) / 160; for (let v = 40; v <= 200; v += 10) { const a = a0 + (v - 40) / 160 * (a1 - a0); const major = v % 20 === 0; ctx.strokeStyle = major ? '#cfd3d8' : '#6a7078'; ctx.lineWidth = major ? 2 : 1; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r - 10), y + Math.sin(a) * (r - 10)); ctx.lineTo(x + Math.cos(a) * (r - (major ? 22 : 16)), y + Math.sin(a) * (r - (major ? 22 : 16))); ctx.stroke(); if (major) { ctx.fillStyle = '#d8dce2'; ctx.font = '600 13px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(v), x + Math.cos(a) * (r - 34), y + Math.sin(a) * (r - 34));
    }
  }
  ctx.strokeStyle = 'rgba(90,200,110,0.8)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, r - 8, a0 + frac(greenDot[0]) * (a1 - a0), a0 + frac(greenDot[1]) * (a1 - a0)); ctx.stroke(); ctx.strokeStyle = 'rgba(230,230,220,0.7)'; ctx.beginPath(); ctx.arc(x, y, r - 8, a0 + frac(whiteDot[0]) * (a1 - a0), a0 + frac(whiteDot[1]) * (a1 - a0)); ctx.stroke(); const na = a0 + frac(iasKt) * (a1 - a0); needle(ctx, x, y, na - Math.PI / 2, r - 26); digitalBox(ctx, x, y + r * 0.45, 74, 26, `${Math.round(iasKt)}`, iasKt > vs + 30 ? C.warn : C.cyan, 19); hub(ctx, x, y, 6);
}

function gaugeAltimeter(ctx, x, y, r, altM, qnh) { bezel(ctx, x, y, r); const altFt = altM * 3.28084; const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25; for (let v = 0; v < 10; v++) { const a = a0 + (v / 10) * (a1 - a0); ctx.strokeStyle = '#cfd3d8'; ctx.lineWidth = v % 5 === 0 ? 2 : 1; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r - 10), y + Math.sin(a) * (r - 10)); ctx.lineTo(x + Math.cos(a) * (r - 20), y + Math.sin(a) * (r - 20)); ctx.stroke(); ctx.fillStyle = '#d8dce2'; ctx.font = '600 13px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(v), x + Math.cos(a) * (r - 36), y + Math.sin(a) * (r - 36));
  }
  const na = a0 + ((altFt / 1000) % 1) * (a1 - a0); needle(ctx, x, y, na - Math.PI / 2, r - 24, 3); const na2 = a0 + ((altFt / 10000) % 1) * (a1 - a0); needle(ctx, x, y, na2 - Math.PI / 2, r - 14, 2, '#e8b04a'); digitalBox(ctx, x, y + r * 0.45, 96, 26, `${Math.round(altFt).toLocaleString('en-US')}`, C.cyan, 18); ctx.fillStyle = C.dim; ctx.font = '600 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`Q${Math.round(qnh)}`, x, y - r * 0.42); hub(ctx, x, y, 6);
}

function gaugeTurnCoordinator(ctx, x, y, r, turnRate, slip) { bezel(ctx, x, y, r); const bank = clamp(turnRate * 2.2, -0.6, 0.6); ctx.save(); ctx.translate(x, y - r * 0.12); ctx.rotate(-bank); ctx.strokeStyle = '#e8e4d8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-6, 0); ctx.moveTo(6, 0); ctx.lineTo(18, 0); ctx.stroke(); ctx.fillStyle = '#e8e4d8'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill(); ctx.restore(); ctx.strokeStyle = '#8a8f98'; ctx.lineWidth = 2; for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) { const aa = -Math.PI / 2 + a * 2.2; ctx.beginPath(); ctx.moveTo(x + Math.cos(aa) * (r - 18), y - r * 0.12 + Math.sin(aa) * (r - 18)); ctx.lineTo(x + Math.cos(aa) * (r - 12), y - r * 0.12 + Math.sin(aa) * (r - 12)); ctx.stroke();
  }
  const ball = clamp(slip / 10, -1, 1); ctx.fillStyle = '#0a0b0d'; ctx.fillRect(x - 22, y + r * 0.42, 44, 8); ctx.fillStyle = '#e8e4d8'; ctx.beginPath(); ctx.arc(x + ball * 15, y + r * 0.42 + 4, 4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = C.dim; ctx.font = '700 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('L', x - 22, y + r * 0.42 + 16); ctx.fillText('R', x + 22, y + r * 0.42 + 16); hub(ctx, x, y - r * 0.12, 5);
}

function gaugeHeading(ctx, x, y, r, hdgDeg, selHdg) { bezel(ctx, x, y, r); ctx.save(); ctx.beginPath(); ctx.arc(x, y, r - 5, 0, Math.PI * 2); ctx.clip(); const rot = -hdgDeg * DEG; ctx.translate(x, y); ctx.rotate(rot); for (let d = 0; d < 360; d += 5) { const a = d * DEG - Math.PI / 2; const major = d % 30 === 0; ctx.strokeStyle = major ? '#e8e4d8' : '#7a8088'; ctx.lineWidth = major ? 2.5 : 1; ctx.beginPath(); ctx.moveTo(Math.cos(a) * (r - 8), Math.sin(a) * (r - 8)); ctx.lineTo(Math.cos(a) * (r - (major ? 20 : 13)), Math.sin(a) * (r - (major ? 20 : 13))); ctx.stroke(); if (major) { const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }; ctx.fillStyle = '#e8e4d8'; ctx.font = '700 16px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const label = names[d] || String(d / 10).padStart(2, '0'); ctx.fillText(label, Math.cos(a) * (r - 32), Math.sin(a) * (r - 32));
    }
  }
  ctx.restore(); ctx.fillStyle = '#f5c542'; ctx.beginPath(); ctx.moveTo(x, y - r + 8); ctx.lineTo(x - 6, y - r + 18); ctx.lineTo(x + 6, y - r + 18); ctx.closePath(); ctx.fill(); digitalBox(ctx, x, y + r * 0.42, 70, 24, `${String(Math.round(hdgDeg) % 360).padStart(3, '0')}°`, C.cyan, 18); hub(ctx, x, y, 6);
}

function gaugeVSI(ctx, x, y, r, vsMs) { bezel(ctx, x, y, r); const fpm = vsMs * 196.85; const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25; const frac = (v) => (clamp(v, -2000, 2000) + 2000) / 4000; for (let v = -2000; v <= 2000; v += 500) { const a = a0 + frac(v) * (a1 - a0); const major = v % 1000 === 0; ctx.strokeStyle = major ? '#cfd3d8' : '#6a7078'; ctx.lineWidth = major ? 2 : 1; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r - 10), y + Math.sin(a) * (r - 10)); ctx.lineTo(x + Math.cos(a) * (r - (major ? 20 : 14)), y + Math.sin(a) * (r - (major ? 20 : 14))); ctx.stroke(); if (major) { ctx.fillStyle = '#d8dce2'; ctx.font = '600 12px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(Math.abs(v / 1000)), x + Math.cos(a) * (r - 32), y + Math.sin(a) * (r - 32));
    }
  }
  const na = a0 + frac(fpm) * (a1 - a0); needle(ctx, x, y, na - Math.PI / 2, r - 24); digitalBox(ctx, x, y + r * 0.45, 78, 24, `${fpm >= 0 ? '+' : ''}${Math.round(fpm)}`, Math.abs(fpm) > 1200 ? C.warn : C.cyan, 17); hub(ctx, x, y, 6);
}

function drawSixPack(ctx, cx, cy, ui, scale = 1) { const gs = 54 * scale; const dx = 132 * scale, dy = 138 * scale; const pos = [
    [cx - dx / 2, cy - dy], [cx + dx / 2, cy - dy], [cx - dx / 2, cy], [cx + dx / 2, cy], [cx - dx / 2, cy + dy], [cx + dx / 2, cy + dy],
  ]; const fd = ui.fd; gaugeAttitude(ctx, pos[0][0], pos[0][1], gs, fd); gaugeAirspeed(ctx, pos[1][0], pos[1][1], gs, fd.ias, ui.vs0, ui.greenArc || [55, 120], [ui.vs || 50, 110]); gaugeAltimeter(ctx, pos[2][0], pos[2][1], gs, ui.altM, ui.qnh); gaugeTurnCoordinator(ctx, pos[3][0], pos[3][1], gs, fd.turnRate || 0, fd.beta || 0); gaugeHeading(ctx, pos[4][0], pos[4][1], gs, fd.heading, ui.selHdg); gaugeVSI(ctx, pos[5][0], pos[5][1], gs, fd.vs);
}

function drawMFD(ctx, x, y, w, h, ui) { ctx.fillStyle = '#0a0b0d'; ctx.fillRect(x - 8, y - 8, w + 16, h + 16); ctx.fillStyle = '#05070a'; ctx.fillRect(x, y, w, h); const split = y + h * 0.56; ctx.fillStyle = '#071018'; ctx.fillRect(x, y, w, split - y); drawMapPlan(ctx, x, y, w, split - y, ui); ctx.fillStyle = '#081018'; ctx.fillRect(x, split, w, y + h - split); drawMapProfile(ctx, x, split, w, y + h - split, ui); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x, y + h - 64, w, 64); ctx.font = '600 17px "SF Mono", Consolas, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; const lines = [
    `GS ${String(Math.round(ui.fd.gs)).padStart(3, '0')}kt  TRK ${String(Math.round(ui.trk)).padStart(3, '0')}°  CRAB ${ui.crab >= 0 ? '+' : ''}${ui.crab.toFixed(0)}°`,
    `ALT ${String(Math.round(ui.altM * 3.28084)).padStart(5, '0')}ft  VS ${ui.fd.vs >= 0 ? '+' : ''}${ui.fd.vs.toFixed(0)}m/s  FUEL ${Math.round(ui.fuel)}L`,
  ]; lines.forEach((s, i) => { ctx.fillStyle = C.cyan; ctx.fillText(s, x + 14, y + h - 46 + i * 20); }); if (ui.apText) { ctx.fillStyle = C.amber; ctx.font = '700 15px "SF Mono", monospace'; ctx.textAlign = 'right'; ctx.fillText(ui.apText, x + w - 12, y + h - 20);
  }
}

function drawMapPlan(ctx, x, y, w, h, ui) { const cx = x + w / 2, cy = y + h / 2; const rangeNm = ui.mapRange || 40; const scale = (h * 0.42) / (rangeNm * 1852); ctx.strokeStyle = 'rgba(90,140,180,0.25)'; ctx.lineWidth = 1; for (const rr of [0.5, 1]) { ctx.beginPath(); ctx.arc(cx, cy, h * 0.42 * rr, 0, Math.PI * 2); ctx.stroke();
  }
  if (ui.destXY) { const dx = (ui.destXY[0] - ui.pos[0]) * scale; const dy = -(ui.destXY[1] - ui.pos[1]) * scale; const dd = Math.hypot(dx, dy); const cl = Math.min(dd, h * 0.44); const ux = dd ? dx / dd : 0, uy = dd ? dy / dd : 0; ctx.strokeStyle = 'rgba(255,200,80,0.8)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + ux * cl, cy + uy * cl); ctx.stroke(); ctx.setLineDash([]); const mx = cx + ux * Math.min(dd, h * 0.44), my = cy + uy * Math.min(dd, h * 0.44); ctx.strokeStyle = '#ffcf5a'; ctx.strokeRect(mx - 7, my - 7, 14, 14); ctx.fillStyle = '#ffcf5a'; ctx.font = '700 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(ui.destName || 'DEST', mx, my - 12);
  }
  if (ui.airports) { for (const a of ui.airports) { const dx = (a.x - ui.pos[0]) * scale, dy = -(a.y - ui.pos[1]) * scale; if (Math.abs(dx) > w * 0.5 || Math.abs(dy) > h * 0.5) continue; const px = cx + dx, py = cy + dy; ctx.strokeStyle = a.active ? '#7dff9a' : '#9fc6e8'; ctx.lineWidth = a.active ? 2 : 1; ctx.strokeRect(px - 4, py - 4, 8, 8); if (a.label) { ctx.fillStyle = a.active ? '#a8ffc0' : '#bcd8ee'; ctx.font = `${a.active ? '700' : '600'} 12px sans-serif`; ctx.textAlign = 'left'; ctx.fillText(a.label, px + 8, py + 4);
      }
    }
  }
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-ui.fd.heading * DEG); ctx.fillStyle = '#f5c542'; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill(); ctx.restore(); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x, y, w, 22); ctx.fillStyle = '#cfe6ff'; ctx.font = '700 14px sans-serif'; ctx.textAlign = 'center'; for (let d = -30; d <= 30; d += 10) { const hd = ((ui.fd.heading + d) % 360 + 360) % 360; const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }; const t = names[hd] || (hd % 30 === 0 ? String(hd / 10).padStart(2, '0') : ''); if (t) ctx.fillText(t, cx + (d / 30) * w * 0.4, y + 15);
  }
}

function drawMapProfile(ctx, x, y, w, h, ui) { const altFt = ui.altM * 3.28084; const pxPerFt = h / 8000; const cy = y + h * 0.5; ctx.strokeStyle = 'rgba(120,170,210,0.4)'; ctx.fillStyle = '#9fd0f0'; ctx.font = '600 13px "SF Mono", monospace'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; for (let f = -2000; f <= 8000; f += 1000) { const py = cy - (f - altFt) * pxPerFt; if (py < y + 6 || py > y + h - 70) continue; ctx.beginPath(); ctx.moveTo(x + w - 60, py); ctx.lineTo(x + w - 40, py); ctx.stroke(); ctx.fillText(String(Math.round(f / 100) * 100), x + w - 66, py);
  }
  ctx.fillStyle = '#f5c542'; ctx.beginPath(); ctx.moveTo(x + 8, cy); ctx.lineTo(x + 20, cy - 8); ctx.lineTo(x + 20, cy + 8); ctx.closePath(); ctx.fill(); ctx.font = '700 15px "SF Mono", monospace'; ctx.textAlign = 'left'; ctx.fillText(`${Math.round(altFt)}`, x + 26, cy); if (ui.destAltM != null) { const destFt = ui.destAltM * 3.28084; const x0 = x + w * 0.7, x1 = x + w * 0.97; const y0 = cy - (altFt - altFt) * pxPerFt; const y1 = cy - (destFt - altFt) * pxPerFt; ctx.strokeStyle = 'rgba(255,200,80,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(x1, y1); ctx.stroke(); ctx.fillStyle = '#ffcf5a'; ctx.fillRect(x1 - 3, y1 - 3, 6, 6);
  }
}

function drawRadioStack(ctx, x, y, w, ui) { const units = [
    { label: 'COM1', val: ui.com1 || '122.800', act: true }, { label: 'NAV1', val: ui.nav1 || '113.900', act: false }, { label: 'XPDR', val: ui.xpdr || '1200', act: false },
  ]; let yy = y; for (const u of units) { ctx.fillStyle = '#14161a'; ctx.fillRect(x, yy, w, 46); ctx.strokeStyle = '#0a0b0d'; ctx.lineWidth = 2; ctx.strokeRect(x, yy, w, 46); ctx.fillStyle = C.dim; ctx.font = '700 12px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(u.label, x + 12, yy + 7); digitalBox(ctx, x + w / 2, yy + 31, w * 0.58, 24, u.val, u.act ? C.green : '#9fb6c9', 16); ctx.fillStyle = '#2a2e35'; ctx.beginPath(); ctx.arc(x + w - 22, yy + 16, 7, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(x + w - 22, yy + 34, 7, 0, Math.PI * 2); ctx.fill(); yy += 51;
  }
}

// Centre throttle quadrant on the lower panel: five levers (throttle, prop, flaps, trim,
// brakes) on a quadrant plate, drawn in panel space below the radio stack.
function drawThrottleQuad(ctx, ui, fm) { const cx = PANEL_W / 2, cy = 606; const c = fm.controls; ctx.fillStyle = '#15181d'; ctx.fillRect(cx - 120, cy - 34, 240, 68); ctx.strokeStyle = '#0a0b0d'; ctx.lineWidth = 2; ctx.strokeRect(cx - 120, cy - 34, 240, 68); ctx.strokeStyle = '#3a3f47'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx - 62, cy + 18, 40, Math.PI, Math.PI * 2); ctx.stroke(); const levers = [
    { v: c.thr, col: '#c8b06a' }, { v: c.prop, col: '#b8bcc4' }, { v: c.flaps / 3, col: '#8a4a2a' }, { v: (c.trim + 1) / 2, col: '#3a6ea8' }, { v: c.brakes ? 1 : 0, col: '#a83232' },
  ]; const names = ['THR', 'PROP', 'FLP', 'TRIM', 'BRK']; levers.forEach((lv, i) => { const lx = cx - 30 + i * 34; const h = 8 + lv.v * 30; ctx.fillStyle = '#050607'; ctx.fillRect(lx - 3, cy - 26, 6, 44); ctx.strokeStyle = 'rgba(200,210,225,0.14)'; ctx.lineWidth = 1; ctx.strokeRect(lx - 3, cy - 26, 6, 44); ctx.strokeStyle = '#79818c'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(lx, cy + 16); ctx.lineTo(lx, cy + 14 - h); ctx.stroke(); const kg = ctx.createRadialGradient(lx - 3, cy + 10 - h, 1, lx, cy + 14 - h, 11); kg.addColorStop(0, '#f4ead2'); kg.addColorStop(0.35, lv.col); kg.addColorStop(1, '#14100a'); ctx.fillStyle = kg; ctx.beginPath(); ctx.ellipse(lx, cy + 14 - h, i === 0 ? 11 : 8, i === 0 ? 8 : 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = C.dim; ctx.font = '700 9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(names[i], lx, cy + 24);
  });
}

export function drawPanel(ctx, t, ui, fm) { if (!t) return; ctx.save(); ctx.transform(t.a, t.b, t.c, t.d, t.e, t.f); const pg = ctx.createLinearGradient(0, 0, 0, PANEL_H); pg.addColorStop(0, '#26292f'); pg.addColorStop(0.5, '#22252b'); pg.addColorStop(1, '#1d2025'); ctx.fillStyle = pg; ctx.fillRect(0, 0, PANEL_W, PANEL_H); ctx.fillStyle = 'rgba(255,255,255,0.02)'; for (let i = 0; i < 300; i++) { const sx = (i * 197) % PANEL_W, sy = (i * 131) % PANEL_H; ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.fillStyle = '#3c414a'; for (const [sx, sy] of [[26, 26], [PANEL_W - 26, 26], [26, PANEL_H - 26], [PANEL_W - 26, PANEL_H - 26]]) { ctx.beginPath(); ctx.arc(sx, sy, 7, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#101216'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx - 4, sy); ctx.lineTo(sx + 4, sy); ctx.stroke();
  }
  const gs = ctx.createLinearGradient(0, 0, 0, 70); gs.addColorStop(0, 'rgba(0,0,0,0.5)'); gs.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gs; ctx.fillRect(0, 0, PANEL_W, 70);

  const lights = [
    ['MASTER', '#7dff9a'], ['ALT', '#7dff9a'], ['NAV', ui.apText && ui.apText.includes('NAV') ? C.amber : '#333'], ['AP', ui.apText && !ui.apText.includes('OFF') ? C.green : '#333'], ['FD', C.green], ['GAS', ui.fuel < 30 ? C.warn : '#333'], ['PITOT', '#333'],
  ]; lights.forEach(([label, col], i) => { const lx = PANEL_W / 2 - 330 + i * 110; ctx.fillStyle = '#0c0e11'; ctx.fillRect(lx - 44, 34, 88, 20); ctx.fillStyle = col; ctx.font = '700 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, lx, 45);
  });

  drawSixPack(ctx, 430, 265, ui, 1.18); drawSixPack(ctx, PANEL_W - 430, 265, ui, 1.18); for (let r2 = 0; r2 < 6; r2++) for (let c2 = 0; c2 < 4; c2++) { ctx.fillStyle = r2 % 3 ? '#2c3038' : '#4a4238'; ctx.beginPath(); ctx.arc(90 + c2 * 34, 150 + r2 * 42, 5, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(PANEL_W - 90 - c2 * 34, 150 + r2 * 42, 5, 0, Math.PI * 2); ctx.fill(); } ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 2; ctx.strokeRect(64, 110, 180, 330); ctx.strokeRect(PANEL_W - 244, 110, 180, 330); ctx.fillStyle = '#8a8f98'; ctx.font = '700 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('BREAKERS', 154, 132); ctx.fillText('CHECKLIST', PANEL_W - 154, 132); drawMFD(ctx, 740, 60, 400, 330, ui); drawRadioStack(ctx, 762, 408, 356, ui); const eicas = [['TRQ', fm.controls.thr, '#7dff9a'], ['ITT', 0.35 + fm.controls.thr * 0.55, '#ffb347'], ['NG', 0.45 + fm.controls.thr * 0.5, '#57d7ff']]; eicas.forEach(([lab, v, col], i) => { const ex = 762 + i * 122; ctx.fillStyle = '#101216'; ctx.fillRect(ex, 566, 112, 30); ctx.fillStyle = '#8a8f98'; ctx.font = '700 10px sans-serif'; ctx.textAlign = 'left'; ctx.fillText(lab, ex + 6, 578); ctx.fillStyle = '#24262b'; ctx.fillRect(ex + 6, 584, 100, 6); ctx.fillStyle = col; ctx.fillRect(ex + 6, 584, 100 * Math.min(1, v), 6); }); drawThrottleQuad(ctx, ui, fm); ctx.restore();
}
