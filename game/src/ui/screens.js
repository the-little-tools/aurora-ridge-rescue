
import { clamp, formatTime, formatDist } from '../core/math.js'; import { AIRCRAFT } from '../sim/aircraft.js'; import { MISSION_TYPES } from '../sim/missions.js';

function panel(ctx, x, y, w, h, alpha = 0.82) { ctx.fillStyle = `rgba(10,13,18,${alpha})`; ctx.fillRect(x, y, w, h); ctx.strokeStyle = 'rgba(120,150,190,0.25)'; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
}
function title(ctx, s, x, y, size, col = '#eef3fa', align = 'center') { ctx.font = `800 ${size}px "Segoe UI", system-ui, sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'top'; ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillText(s, x + 2, y + 2); ctx.fillStyle = col; ctx.fillText(s, x, y);
}
function btn(ctx, x, y, w, h, label, hot, sub = '') { ctx.fillStyle = hot ? 'rgba(70,110,160,0.85)' : 'rgba(30,38,50,0.8)'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = hot ? '#8fc0ff' : 'rgba(140,170,210,0.3)'; ctx.lineWidth = hot ? 2 : 1; ctx.strokeRect(x, y, w, h); ctx.fillStyle = hot ? '#ffffff' : '#c8d6e8'; ctx.font = '700 20px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x + w / 2, y + h / 2 - (sub ? 8 : 0)); if (sub) { ctx.font = '500 13px "Segoe UI", sans-serif'; ctx.fillStyle = hot ? '#d8e6f8' : '#8fa4bd'; ctx.fillText(sub, x + w / 2, y + h / 2 + 14);
  }
}

export function drawMenu(ctx, w, h, ui) { const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(8,10,16,0.86)'); g.addColorStop(0.30, 'rgba(8,10,16,0.62)'); g.addColorStop(0.45, 'rgba(8,10,16,0.08)'); g.addColorStop(0.60, 'rgba(8,10,16,0.20)'); g.addColorStop(1, 'rgba(8,10,16,0.62)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); const ts = Math.min(76, w * 0.062); const tx = w / 2, ty = h * 0.085; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.font = `800 ${ts}px "Segoe UI", system-ui, sans-serif`; ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillText('AURORA RIDGE', tx + 3, ty + 3); ctx.fillStyle = '#f4e9d4'; ctx.fillText('AURORA RIDGE', tx, ty); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillText('RESCUE', tx + 3, ty + ts * 1.14 + 3); ctx.fillStyle = '#e8a04a'; ctx.fillText('RESCUE', tx, ty + ts * 1.14); ctx.font = '500 17px "Segoe UI", sans-serif'; ctx.fillStyle = 'rgba(232,238,246,0.9)'; ctx.fillText('single-engine bush flying over the islands — mail, medevacs and mountain rescues', tx, ty + ts * 1.14 + ts * 1.10);

  const bw = Math.min(340, w * 0.3), bh = 54, gap = 14; const bx = w / 2 - bw / 2, by = h * 0.655; const items = ui.menuItems; items.forEach((it, i) => { btn(ctx, bx, by + i * (bh + gap), bw, bh, it.label, it.hot, it.sub);
  }); ctx.font = '500 14px "Segoe UI", sans-serif'; ctx.fillStyle = 'rgba(200,214,230,0.7)'; ctx.fillText('Fly with: ↑↓ pitch · ←→ roll · A/D rudder · W/S throttle · F flaps · G gear · V view · M map · H help', w / 2, by + items.length * (bh + gap) + 22); ctx.fillText('Mouse drag looks around · Enter confirms · Esc backs out', w / 2, by + items.length * (bh + gap) + 42);
}

export function drawAircraftSelect(ctx, w, h, ui) { ctx.fillStyle = 'rgba(8,10,16,0.88)'; ctx.fillRect(0, 0, w, h); title(ctx, 'CHOOSE YOUR AEROPLANE', w / 2, 40, 44); const cw = Math.min(300, (w - 80) / 5), ch = Math.min(360, h - 220); const gap = 16; const total = AIRCRAFT.length * cw + (AIRCRAFT.length - 1) * gap; let x = w / 2 - total / 2; const y = h / 2 - ch / 2 + 20; AIRCRAFT.forEach((ac, i) => { const hot = ui.selIndex === i; ctx.fillStyle = hot ? 'rgba(50,80,120,0.9)' : 'rgba(24,30,40,0.9)'; ctx.fillRect(x, y, cw, ch); ctx.strokeStyle = hot ? '#8fc0ff' : 'rgba(130,160,200,0.25)'; ctx.lineWidth = hot ? 3 : 1; ctx.strokeRect(x, y, cw, ch); ctx.save(); ctx.translate(x + cw / 2, y + 74); ctx.fillStyle = hot ? '#e8b06a' : '#5a6a80'; ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(10, -8); ctx.lineTo(46, 6); ctx.lineTo(46, 14); ctx.lineTo(10, 12); ctx.lineTo(0, 46); ctx.lineTo(-10, 12); ctx.lineTo(-46, 14); ctx.lineTo(-46, 6); ctx.lineTo(-10, -8); ctx.closePath(); ctx.fill(); ctx.restore(); ctx.fillStyle = hot ? '#ffffff' : '#c8d6e8'; ctx.font = '700 19px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(ac.name, x + cw / 2, y + 168); ctx.fillStyle = '#8fa4bd'; ctx.font = '600 13px "Segoe UI", sans-serif'; ctx.fillText(ac.role, x + cw / 2, y + 192); ctx.font = '500 12px "Segoe UI", sans-serif'; wrapText(ctx, ac.blurb, x + cw / 2, y + 218, cw - 30, 15); const stats = [
      `MTOW ${Math.round((ac.massEmpty + ac.fuelCap * 0.72 + ac.payloadMax))} kg`,
      `PWR ${ac.powerMax} kW`,
      `VNE ${ac.vne} kt`,
      `${ac.gearType === 'water' || ac.gearType === 'float' ? 'FLOATS' : ac.gearType === 'ski' ? 'SKIS' : ac.gearType.toUpperCase()}`,
    ]; stats.forEach((s, si) => { ctx.fillStyle = '#9fb4cc'; ctx.font = '600 12px "SF Mono", monospace'; ctx.fillText(s, x + cw / 2, y + ch - 110 + si * 20);
    }); x += cw + gap;
  }); ctx.font = '500 15px "Segoe UI", sans-serif'; ctx.fillStyle = '#8fa4bd'; ctx.textAlign = 'center'; ctx.fillText('← → select · Enter confirm · Esc back', w / 2, h - 60);
}

function wrapText(ctx, text, cx, y, maxW, lh) { const words = text.split(' '); let line = '', yy = y; for (const wd of words) { const test = line ? line + ' ' + wd : wd; if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, cx, yy); line = wd; yy += lh;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
}

export function drawBriefing(ctx, w, h, ui) { ctx.fillStyle = 'rgba(8,10,16,0.9)'; ctx.fillRect(0, 0, w, h); const m = ui.mission; title(ctx, 'FLIGHT BRIEFING', w / 2, 50, 42); if (!m) { ctx.fillText('No mission', w / 2, 200); return; }
  panel(ctx, w / 2 - 380, 130, 760, 380); ctx.textAlign = 'left'; ctx.fillStyle = '#ffd24a'; ctx.font = '700 26px "Segoe UI", sans-serif'; ctx.fillText(`${m.title} — ${m.origin.id} → ${m.dest.id}`, w / 2 - 350, 170); ctx.fillStyle = '#cfe0f5'; ctx.font = '500 18px "Segoe UI", sans-serif'; m.brief.forEach((s, i) => ctx.fillText('• ' + s, w / 2 - 350, 220 + i * 30)); ctx.fillStyle = '#8fa4bd'; ctx.font = '600 15px "Segoe UI", sans-serif'; ctx.fillText(`Aircraft: ${ui.acName}   Payload: ${m.cargo} kg / ${m.passengers} pax   Est. distance: ${ui.distNm} nm`, w / 2 - 350, 340); if (m.timeLimit) ctx.fillText(`Time limit: ${Math.round(m.timeLimit / 60)} min`, w / 2 - 350, 368); ctx.fillStyle = '#7dff9a'; ctx.font = '700 17px "Segoe UI", sans-serif'; ctx.fillText(`Contract value: $${m.reward.toFixed(0)} + distance pay`, w / 2 - 350, 400); ctx.fillStyle = '#ffd24a'; ctx.font = '600 15px "Segoe UI", sans-serif'; ctx.fillText('1 Stop on ramp, press E to load   2 Follow objective banner / ND   3 Land, stop, press E   4 N for next contract', w / 2 - 350, 432); const bw = 300, bh = 56, bx = w / 2 - bw / 2; btn(ctx, bx, 560, bw, bh, 'START ENGINES (Enter)', true, 'or press Enter'); btn(ctx, bx - 330, 560, bw, bh, 'CHANGE MISSION (Tab)', false, 'cycle types');
}

export function drawDebrief(ctx, w, h, ui) { ctx.fillStyle = 'rgba(8,10,16,0.9)'; ctx.fillRect(0, 0, w, h); title(ctx, ui.crashed ? 'AIRCRAFT LOST' : 'DEBRIEF', w / 2, 50, 46, ui.crashed ? '#ff7a5a' : '#a8ffc0'); panel(ctx, w / 2 - 340, 150, 680, 380); ctx.textAlign = 'left'; const d = ui.debrief; let y = 200; const row = (k, v, col = '#dfe9f5') => { ctx.fillStyle = '#8fa4bd'; ctx.font = '600 17px "Segoe UI", sans-serif'; ctx.fillText(k, w / 2 - 310, y); ctx.fillStyle = col; ctx.font = '700 19px "SF Mono", monospace'; ctx.fillText(v, w / 2 - 60, y); y += 42;
  }; if (d) { row('Mission', d.mission || '—'); row('Result', d.result, d.ok ? '#7dff9a' : '#ff9a7a'); row('Flight time', formatTime(d.time)); row('Distance', formatDist(d.dist)); row('Fuel used', `${d.fuelUsed.toFixed(0)} L`); row('Landing score', `${d.landingScore}/100 ${d.tags.length ? '(' + d.tags.join(', ') + ')' : ''}`, d.landingScore > 80 ? '#7dff9a' : '#ffd24a'); row('Payout', `$${d.pay}`, '#ffd24a'); y += 16; ctx.fillStyle = '#8fa4bd'; ctx.font = '600 15px "Segoe UI", sans-serif'; ctx.fillText('Sorties completed: ' + d.total, w / 2 - 310, y);
  } else { ctx.fillStyle = '#dfe9f5'; ctx.font = '500 20px "Segoe UI", sans-serif'; ctx.fillText(ui.crashReason || 'Unknown', w / 2 - 310, 220);
  }
  const bw = 280, bh = 56, bx = w / 2 - bw / 2; btn(ctx, bx - 300, 580, bw, bh, 'NEXT CONTRACT (N)', true); btn(ctx, bx + 300, 580, bw, bh, 'MENU (Enter)', false);
}

const HELP = [
  ['FLIGHT', ''], ['↑ / ↓', 'Elevator (pitch)'], ['← / →', 'Aileron (roll)'], ['A / D', 'Rudder'], ['W / S', 'Throttle up / down'], ['PgUp / PgDn', 'Throttle fine'], ['F', 'Flaps down / up'], ['G', 'Landing gear'], ['B', 'Wheel brakes (hold)'], ['[ / ]', 'Elevator trim'], [', / .', 'Rudder trim'], ["; / '", 'Throttle trim (mixture)'], ['AP', 'Autopilot: 1=HDG 2=ALT 3=VS 0=off'], ['NAVIGATION', ''], ['M', 'Weather & nav map'], ['V', 'View: cockpit L/R, chase, tower'], ['C', 'Center MFD map / cycle range'], ['L', 'Toggle map range'], ['J', 'Drop cargo (supply sorties)'], ['E', 'Load / unload contract (stopped)'], ['O', 'ATC: talk / read back (Delivery→Ground→Tower→…)'], ['N', 'Next contract (debrief)'], ['P', 'Pause'], ['H', 'This help'], ['STARTING', 'Line up on the runway centreline, full throttle, gently back-pressure at flying speed.'], ['LANDING', 'Flaps + slow to ~Vso, aim short of threshold, flare, hold her off.'],
];

export function drawHelp(ctx, w, h) { ctx.fillStyle = 'rgba(6,8,12,0.92)'; ctx.fillRect(0, 0, w, h); title(ctx, 'HOW TO FLY', w / 2, 36, 40); const x0 = w / 2 - 320, y0 = 110; let y = y0; for (const [k, v] of HELP) { if (!v) { ctx.fillStyle = '#ffd24a'; ctx.font = '700 18px "Segoe UI", sans-serif'; ctx.fillText(k, x0, y + 8);
    } else { ctx.fillStyle = '#8fc0ff'; ctx.font = '700 15px "SF Mono", monospace'; ctx.textAlign = 'left'; ctx.fillText(k.padEnd(14, ' '), x0, y + 6); ctx.fillStyle = '#dfe9f5'; ctx.font = '500 15px "Segoe UI", sans-serif'; ctx.fillText(v, x0 + 160, y + 6);
    }
    y += v ? 30 : 42;
  }
  ctx.fillStyle = '#8fa4bd'; ctx.font = '600 15px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('H or Esc to close', w / 2, h - 60);
}

export function drawPause(ctx, w, h) { ctx.fillStyle = 'rgba(6,8,12,0.6)'; ctx.fillRect(0, 0, w, h); title(ctx, 'PAUSED', w / 2, h * 0.4, 52); ctx.font = '500 18px "Segoe UI", sans-serif'; ctx.fillStyle = '#c8d6e8'; ctx.textAlign = 'center'; ctx.fillText('P resume · H help · M map · Esc menu', w / 2, h * 0.4 + 90);
}
