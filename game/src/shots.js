
import { AIRPORTS } from './world/airports.js'; import { heightAt, surfaceKind } from './world/terrain.js'; import { DEG, eulerToQuat } from './core/math.js';

function wxScore(g, x, y, z = 300) { const s = g.weather.sample(x, y, z); return s.vis * (1 - s.cover * 0.75) * (1 - s.precip * 0.6) * (1 - s.turb * 0.4);
}
function bestAirport(g) { let best = null, bs = -1; for (const ap of AIRPORTS) { if (ap.kind === 'water') continue; const sc = wxScore(g, ap.x, ap.y); if (sc > bs) { bs = sc; best = ap; }
  }
  return best || AIRPORTS[0];
}
function setupApproach(g) { const ap = bestAirport(g); g.home = ap; const hdg = ap.heading; const cs = Math.cos(hdg * DEG), sn = Math.sin(hdg * DEG); const thx = ap.x - cs * ap.rwLen / 2, thy = ap.y - sn * ap.rwLen / 2; const dist = 5600; const x = thx - cs * dist, y = thy - sn * dist; const z = ap.elev + dist * 0.05 + 40; g.fm.placeInAir(x, y, z, hdg, 42); g.fm.controls.gear = true; g.fm.controls.flaps = 2.2; g.fm.controls.thr = 0.32; g.ap.navTarget = ap; g.fm.onGround = false; g.fm.vel[2] = -2.4;
}

function kindAt(x, y) { const h = heightAt(x, y); const e = 90; const s = Math.hypot(heightAt(x + e, y) - heightAt(x - e, y), heightAt(x, y + e) - heightAt(x, y - e)) / (2 * e); return surfaceKind(x, y, h, s);
}
function setupCruise(g) { const hdg = 35, cs = Math.cos(hdg * DEG), sn = Math.sin(hdg * DEG); let bx = 0, by = 0, bs = -1; for (let i = 0; i < 200; i++) { const x = ((i * 7919) % 200000) - 100000, y = ((i * 104729) % 200000) - 100000; const px = x + 3000, py = y - 8000; let ok = true; for (const d of [-90, 0, 500, 1400, 2600, 4000]) { const k = kindAt(px + sn * d, py + cs * d); if (k === 'beach' || k === 'rock' || k === 'snow' || (k !== 'sea' && heightAt(px + sn * d, py + cs * d) > 430)) { ok = false; break; }
    }
    if (!ok) continue; const h = heightAt(x, y); if (h > 620) continue; const sc = wxScore(g, x, y, h + 800) * (1.15 - h / 1400); if (sc > bs) { bs = sc; bx = x; by = y; }
  }
  if (bs < 0) { bx = 50000; by = 50000; }
  const px = bx + 3000, py = by - 8000; g.fm.placeInAir(px, py, heightAt(px, py) + 950, hdg, 62); g.fm.controls.gear = true; g.fm.controls.flaps = 0; g.fm.controls.thr = 0.62;
}

function setupTakeoff(g) { const ap = bestAirport(g); g.home = ap; g.fm.placeAt(ap, { frac: 0.35 }); g.fm.controls.thr = 0.95; g.fm.controls.gear = true;
}

// Last-word trim applied after the settle loop, right before the still is rendered:
// turbulence can leave the aeroplane banked, which reads badly in a composed shot, so
// wings-level attitude and a clean chase-camera seed are restored for the captures.
export function finishShot(g, name) { const fm = g.fm; if (name === 'external' || name === 'cockpit') { const hdg = Math.atan2(fm.vel[0], fm.vel[1]) * 180 / Math.PI || (fm._flightData ? fm._flightData.heading : 0); eulerToQuat(0, name === 'cockpit' ? -0.035 : 0, hdg, fm.q); fm.rates[0] = fm.rates[1] = fm.rates[2] = 0; const sp = name === 'cockpit' ? 42 : 62; fm.vel[0] = Math.sin(hdg * DEG) * sp; fm.vel[1] = Math.cos(hdg * DEG) * sp; fm.vel[2] = name === 'cockpit' ? -2.4 : 0; g.chasePos = null; g._towerPos = null;
  }
}

export function setupShot(game, name) { const g = game; g._initWorld(); switch (name) {
    case 'cover': { g.state = 'menu'; g.menuHot = 1; const ap = bestAirport(g); g.home = ap; g._parkAtAirport(ap, 0.5); g.fm.controls.gear = true; g.view = 'chase'; g.time = 20; break;
    }
    case 'cockpit': { g.state = 'fly'; g.view = 'cockpit'; setupApproach(g); g.missions.generate(g.home, 'rescue', g.ac); g.missions.active.phase = 'deliver'; g.missions.active.dest = g.home; g.atc.reset(g.missions.active, g.ac.name); g.atc.talk(g._atcCtx()); g.time = 30; break;
    }
    case 'external': { g.state = 'fly'; g.view = 'chase'; setupCruise(g); const ap2 = bestAirport(g); g.missions.generate(ap2, 'freight', g.ac); g.missions.active.phase = 'deliver'; g.atc.reset(g.missions.active, g.ac.name); g.atc.talk(g._atcCtx()); g.time = 30; g.chasePos = null; break;
    }
    case 'map': { g.state = 'fly'; g.view = 'chase'; setupCruise(g); g.mapOpen = true; g.time = 30; g.chasePos = null; break;
    }
    case 'tower': { g.state = 'fly'; g.view = 'tower'; setupTakeoff(g); g.time = 30; break;
    }
    default: break;
  }
}
