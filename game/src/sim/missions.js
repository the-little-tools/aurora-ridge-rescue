
import { RNG, clamp, formatDist, formatTime } from '../core/math.js'; import { AIRPORTS } from '../world/airports.js'; import { heightAt } from '../world/terrain.js';

export const MISSION_TYPES = { courier: { name: 'Courier run', desc: 'Carry priority mail between two strips. Be quick and light.', basePay: 420,
  }, rescue: { name: 'Rescue pickup', desc: 'A climber is stranded on a ridge strip. Fetch them out alive.', basePay: 780,
  }, medevac: { name: 'Medevac', desc: 'Urgent patient transfer. Smooth landings only — they are listening.', basePay: 950,
  }, supply: { name: 'Supply drop', desc: 'Drop crates by parachute over a drop zone, then recover at base.', basePay: 640,
  }, freight: { name: 'Freight contract', desc: 'Heavy crates for a remote strip. Mind the weight and the short field.', basePay: 560,
  }, charter: { name: 'Passenger charter', desc: 'Paying passengers, scenic route, gentle hands. Tips for smoothness.', basePay: 480,
  },
};

export class MissionManager { constructor(seed = 99) { this.rng = new RNG(seed); this.active = null; this.completed = []; this.sortie = 0;
  }

  _pickDest(origin, maxNm = 160) { const cands = AIRPORTS.filter((a) => a !== origin && a.kind !== 'water' || a.kind === 'water'); const scored = cands.map((a) => { const d = Math.hypot(a.x - origin.x, a.y - origin.y) / 1852; return { a, d, score: Math.abs(d - maxNm * 0.55) + this.rng.f() * 30 };
    }).sort((p, q) => p.score - q.score); return scored.slice(0, 3).map((s) => s.a);
  }

  generate(origin, type = null, ac = null) { const kinds = Object.keys(MISSION_TYPES); const kind = type || this.rng.pick(kinds); const dests = this._pickDest(origin, 95); const dest = this.rng.pick(dests); const m = { id: ++this.sortie, kind, origin, dest, title: MISSION_TYPES[kind].name, brief: this._brief(kind, origin, dest), cargo: 0, passengers: 0, dropZone: null, phase: 'pickup', timeLimit: null, startedAt: null, legs: [], reward: MISSION_TYPES[kind].basePay,
    }; if (kind === 'courier') { m.cargo = Math.round(this.rng.range(60, 140)); m.reward += m.cargo * 1.2;
    } else if (kind === 'rescue') { m.passengers = 1; m.reward += 120;
    } else if (kind === 'medevac') { m.passengers = 1; m.cargo = 40; m.reward += 160; m.timeLimit = 2400;
    } else if (kind === 'freight') { m.cargo = Math.round(this.rng.range(220, 380)); m.reward += m.cargo * 1.5;
    } else if (kind === 'charter') { m.passengers = 2 + Math.floor(this.rng.f() * 3); m.reward += m.passengers * 140;
    } else if (kind === 'supply') { m.cargo = Math.round(this.rng.range(180, 320)); const t = this.rng.range(0.55, 0.75); m.dropZone = { x: origin.x + (dest.x - origin.x) * t + this.rng.range(-4000, 4000), y: origin.y + (dest.y - origin.y) * t + this.rng.range(-4000, 4000), r: 350,
      }; m.reward += m.cargo * 0.9;
    }
    this.active = m; return m;
  }

  _brief(kind, o, d) { const distNm = Math.hypot(d.x - o.x, d.y - o.y) / 1852; const lines = { courier: [
        `Priority mail sacks for ${d.name}.`,
        `Route ${o.id} → ${d.id}, about ${distNm.toFixed(0)} nm.`,
        `Deliver to the ${d.kind === 'water' ? 'water lane' : 'runway'} and get a signature.`,
      ], rescue: [
        `A climber is stranded at ${o.name} with a broken ankle.`,
        `Pick up the passenger and lift out to ${d.name} (${distNm.toFixed(0)} nm).`,
        `They will not complain about a firm arrival.`,
      ], medevac: [
        `Patient ready at ${o.name}. Destination ${d.name}, ${distNm.toFixed(0)} nm.`,
        `Time-critical: smooth handling, no rush, no drama.`,
        `${Math.round(this.active ? 0 : 40)} minutes on the block.`,
      ], freight: [
        `Heavy freight for ${d.name}, ${distNm.toFixed(0)} nm.`,
        `Load with E on the ramp, fly it out, unload with E at ${d.id}.`,
        `Short strip at the far end — arrive light on the brakes.`,
      ], charter: [
        `Charter passengers for ${d.name}, ${distNm.toFixed(0)} nm.`,
        `Board with E, keep it smooth, land gently at ${d.id}.`,
        `Smooth arrivals earn the tip.`,
      ], supply: [
        `Crated supplies for a remote camp near ${d.name}.`,
        `Overfly the drop zone (${distNm.toFixed(0)} nm out) slow and low, then recover at ${d.name}.`,
        `Hit the zone centre — the rangers are watching.`,
      ],
    }; return lines[kind];
  }

  objectivePos(fm) { const m = this.active; if (!m) return null; if (m.kind === 'supply' && m.phase === 'deliver' && !m.dropped) return m.dropZone; return m.dest;
  }

  interact(fm) { const m = this.active; if (!m || !fm.onGround) return null; const spd = Math.hypot(fm.vel[0], fm.vel[1]); if (spd > 3) return 'Stop on the ramp first'; if (m.phase === 'pickup' && fm.groundedOn === m.origin) { m.phase = 'deliver'; m.startedAt = Date.now(); fm.cargo = m.cargo; fm.passengers = m.passengers; return `Loaded — head for ${m.dest.name} (${m.dest.id})`; } if (m.phase === 'deliver' && fm.groundedOn === m.dest && (m.kind !== 'supply' || m.dropped)) { m.phase = 'done'; fm.cargo = 0; fm.passengers = 0; return 'delivered'; } return null;
  }
  objective(fm) { const m = this.active; if (!m) return null; const p = m.phase === 'pickup' ? m.origin : (m.kind === 'supply' && !m.dropped && m.dropZone ? m.dropZone : m.dest); const dx = p.x - fm.pos[0], dy = p.y - fm.pos[1]; const distNm = Math.hypot(dx, dy) / 1852; const bearing = ((Math.atan2(dx, dy) * 180 / Math.PI) % 360 + 360) % 360; const gsKt = Math.max(35, (fm._flightData ? fm._flightData.gs : 0)); const label = m.phase === 'pickup' ? `LOAD at ${m.origin.id} — stop, press E` : m.kind === 'supply' && !m.dropped ? 'DROP ZONE — slow & low, press J' : `DELIVER ${m.dest.id} — land & stop, press E`; return { x: p.x, y: p.y, label, distNm, bearing, etaMin: distNm / gsKt * 60, reward: Math.round(m.reward), title: m.title, phase: m.phase };
  }
  update(fm) { const m = this.active; if (!m) return []; const ev = []; const near = (p) => Math.hypot(fm.pos[0] - p.x, fm.pos[1] - p.y) < 900 && fm.pos[2] - heightAt(fm.pos[0], fm.pos[1]) < 120; if (m.phase === 'deliver') { if (m.kind === 'supply' && m.dropZone && !m.dropped) { const dz = m.dropZone; const d = Math.hypot(fm.pos[0] - dz.x, fm.pos[1] - dz.y); const agl = fm.pos[2] - heightAt(fm.pos[0], fm.pos[1]); if (d < dz.r && agl < 260 && agl > 60 && Math.abs(fm._flightData ? fm._flightData.vs : 0) < 4) { m.dropped = true; ev.push({ type: 'drop', text: 'Crates away — walk-away score pending' });
        }
      }
      if (m.phase === 'done') ev.push({ type: 'complete', mission: m });
    }
    if (m.timeLimit && m.startedAt) { const el = ((performance.now ? performance.now() : Date.now()) - m.startedAt) / 1000; if (el > m.timeLimit && m.phase !== 'done') ev.push({ type: 'timeout' });
    }
    return ev;
  }

  scoreLanding(fm, ap) { const fd = fm._flightData || {}; let score = 100; const tags = []; const ias = fd.ias || 0; const vs = 45; if (ias > vs + 25) { score -= 30; tags.push('hot'); }
    else if (ias > vs + 12) { score -= 15; tags.push('fast'); }
    if (ias < vs - 8) { score -= 20; tags.push('slow'); }
    const sink = Math.abs(fd.vs || 0); const sinkAt = Math.abs(fm.lastSink || 0); if (sinkAt > 3) { score -= 25; tags.push('hard'); }
    else if (sinkAt > 1.8) { score -= 10; tags.push('firm'); }
    if (ap && ap.kind !== 'water' && fm.groundedOn === ap) { const yawErr = Math.abs(((fd.heading || 0) - ap.heading + 540) % 360 - 180); if (yawErr > 20) { score -= 15; tags.push('crooked'); } const rollout = fm.distTraveled % 1;
    }
    if (ap && ap.kind === 'water' && acIsFloat(fm)) { if (sinkAt > 2.4) { score -= 15; tags.push('porpoise'); }
    }
    return { score: clamp(Math.round(score), 0, 100), tags };
  }

  completeReward(fm, landingScore, flownNm) { const m = this.active; if (!m) return 0; const pay = m.reward + flownNm * 2.2; const quality = landingScore.score / 100; const total = Math.round(pay * (0.55 + 0.45 * quality)); this.completed.push({ kind: m.kind, dest: m.dest.id, pay: total, score: landingScore.score }); this.active = null; return total;
  }

  abort() { if (this.active) { this.active = null; }
  }
}

function acIsFloat(fm) { return fm.ac && fm.ac.gearType === 'float'; }
