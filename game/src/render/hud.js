
import { clamp } from '../core/math.js'; import { formatTime } from '../core/math.js';

function txt(ctx, s, x, y, size, col, align = 'left', weight = 600) { ctx.font = `${weight} ${size}px "SF Mono", Consolas, monospace`; ctx.textAlign = align; ctx.textBaseline = 'top'; ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillText(s, x + 1, y + 1); ctx.fillStyle = col; ctx.fillText(s, x, y);
}

export function drawCalls(ctx, w, h, calls) { let y = h * 0.72; for (const c of calls) { const blink = c.sev === 'warn' ? (Math.sin(c.t * 8) > -0.2 ? 1 : 0.35) : 1; ctx.globalAlpha = blink; const col = c.sev === 'warn' ? '#ff5a3c' : c.sev === 'caution' ? '#ffb347' : '#e8ecf2'; txt(ctx, c.text, w / 2, y, c.sev === 'warn' ? 30 : 22, col, 'center', 800); y += c.sev === 'warn' ? 40 : 30;
  }
  ctx.globalAlpha = 1;
}

export function drawHUD(ctx, w, h, ui) { const fd = ui.fd; const lines = [
    `IAS ${String(Math.round(fd.ias)).padStart(3, '0')} kt`,
    `ALT ${String(Math.round(ui.altM * 3.28084)).padStart(5, '0')} ft`,
    `HDG ${String(Math.round(fd.heading) % 360).padStart(3, '0')}°`,
    `VS  ${fd.vs >= 0 ? '+' : ''}${fd.vs.toFixed(0)} m/s`,
    `GS  ${String(Math.round(fd.gs)).padStart(3, '0')} kt  TRK ${String(Math.round(ui.trk)).padStart(3, '0')}°`,
  ]; lines.forEach((s, i) => txt(ctx, s, 18, h - 150 + i * 22, 17, 'rgba(230,238,246,0.92)')); txt(ctx, formatTime(ui.time), w - 18, 16, 18, 'rgba(230,238,246,0.9)', 'right'); txt(ctx, `FUEL ${Math.round(ui.fuel)} L   ${ui.viewLabel || ''}`, w - 18, 40, 15, 'rgba(200,212,226,0.8)', 'right'); drawObjective(ctx, w, ui); drawATC(ctx, w, ui); drawCalls(ctx, w, h, ui.calls || []); if (ui.reticle) { ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(w / 2, h / 2, 14, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(w / 2 - 22, h / 2); ctx.lineTo(w / 2 - 8, h / 2); ctx.moveTo(w / 2 + 8, h / 2); ctx.lineTo(w / 2 + 22, h / 2); ctx.moveTo(w / 2, h / 2 - 22); ctx.lineTo(w / 2, h / 2 - 8); ctx.moveTo(w / 2, h / 2 + 8); ctx.lineTo(w / 2, h / 2 + 22); ctx.stroke();
  }
}

export function drawObjective(ctx, w, ui) { const o = ui.objective; if (!o) return; ctx.fillStyle = 'rgba(8,12,18,0.62)'; ctx.fillRect(w / 2 - 330, 12, 660, 52); ctx.strokeStyle = 'rgba(255,207,90,0.55)'; ctx.lineWidth = 1.5; ctx.strokeRect(w / 2 - 330, 12, 660, 52); txt(ctx, `${o.title.toUpperCase()} · $${o.reward} · ${o.label}`, w / 2, 18, 16, '#ffcf5a', 'center', 800); txt(ctx, `BRG ${String(Math.round(o.bearing)).padStart(3, '0')}° · ${o.distNm.toFixed(1)} nm · ETA ${o.etaMin.toFixed(0)} min · contracts ${ui.contracts || 0} · earned $${ui.earnings || 0}`, w / 2, 40, 14, 'rgba(230,238,246,0.92)', 'center'); }
export function drawATC(ctx, w, ui) { const a = ui.atc; if (!a) return; ctx.fillStyle = 'rgba(6,14,10,0.62)'; ctx.fillRect(w / 2 - 330, 68, 660, 46); ctx.strokeStyle = 'rgba(110,230,160,0.5)'; ctx.lineWidth = 1.5; ctx.strokeRect(w / 2 - 330, 68, 660, 46); txt(ctx, `ATC ${a.station.toUpperCase()} ${a.freq} · SQ ${a.squawk} · ALT ${a.altFt} ft · ${a.hint}`, w / 2, 73, 14, '#7fe6a8', 'center', 800); const t = a.text.length > 92 ? a.text.slice(0, 92) + '…' : a.text; txt(ctx, t, w / 2, 93, 13, 'rgba(226,246,234,0.94)', 'center'); }
export function drawCockpitWarnings(ctx, w, h, ui) { drawObjective(ctx, w, ui); drawATC(ctx, w, ui); drawCalls(ctx, w, h, ui.calls || []);
}
