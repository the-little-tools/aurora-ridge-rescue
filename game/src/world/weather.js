
import { RNG, makeNoise2D, fbm, clamp, lerp, smoothstep, wrapPi } from '../core/math.js'; import { AIRPORTS } from '../world/airports.js'; import { heightAt } from '../world/terrain.js';

const nWind = makeNoise2D(5150); const nTemp = makeNoise2D(6161);

export class WeatherCell { constructor(rng, x, y) { this.x = x; this.y = y; this.radius = rng.range(14000, 46000); this.intensity = rng.range(0.35, 1.0); this.kind = rng.pick(['rain', 'snow', 'storm', 'overcast']); const a = rng.f() * Math.PI * 2; const sp = rng.range(3, 11); this.vx = Math.cos(a) * sp; this.vy = Math.sin(a) * sp; this.seed = rng.f() * 1000; this.age = rng.f() * 3600;
  }
  update(dt) { this.x += this.vx * dt; this.y += this.vy * dt; this.age += dt; this.intensity = clamp(this.intensity + Math.sin(this.age * 0.02 + this.seed) * 0.0004 * dt * 60, 0.15, 1);
  }
  influence(x, y) { const dx = x - this.x, dy = y - this.y; const d = Math.hypot(dx, dy); return this.intensity * (1 - smoothstep(this.radius * 0.35, this.radius, d));
  }
}

export class Weather { constructor(seed = 20261220) { this.rng = new RNG(seed ^ 0x9e3779b9); this.cells = []; const HALF = 120000; for (let i = 0; i < 14; i++) { this.cells.push(new WeatherCell(this.rng, this.rng.range(-HALF, HALF), this.rng.range(-HALF, HALF)));
    }
    this.time = 8 * 3600; this.gustPhase = this.rng.f() * 100;
  }

  update(dt) { this.time += dt; const HALF = 118000; for (const c of this.cells) { c.update(dt); if (c.x < -HALF) c.x += HALF * 2; else if (c.x > HALF) c.x -= HALF * 2; if (c.y < -HALF) c.y += HALF * 2; else if (c.y > HALF) c.y -= HALF * 2;
    }
  }

  _sampleCells(x, y) { let cover = 0, precip = 0, storm = 0, snowW = 0, tot = 0; const kinds = {}; for (const c of this.cells) { const w = c.influence(x, y); if (w <= 0.001) continue; cover += w; tot += w; if (c.kind === 'rain' || c.kind === 'storm') precip += w; if (c.kind === 'snow') { precip += w; snowW += w; } if (c.kind === 'storm') storm += w; if (c.kind === 'overcast') cover += w * 0.6; kinds[c.kind] = (kinds[c.kind] || 0) + w;
    }
    return { cover: clamp(cover, 0, 1), precip: clamp(precip, 0, 1), storm: clamp(storm, 0, 1), snowW: clamp(snowW / Math.max(precip, 1e-6), 0, 1), tot };
  }

  sample(x, y, zAlt = 500) { const cs = this._sampleCells(x, y); const t = this.time; const terr = heightAt(x, y); const base = 14 - zAlt * 0.0065 - Math.max(0, terr - 200) * 0.005; const temp = base + fbm(nTemp, x * 0.00002 + t * 0.000004, y * 0.00002, 3) * 7 - cs.cover * 5; let wx = 6 + fbm(nWind, x * 0.000015 - t * 0.00001, y * 0.000015, 3) * 7; let wy = -2 + fbm(nWind, x * 0.000015 + 9, y * 0.000015 - t * 0.000008, 3) * 6; for (const c of this.cells) { const w = c.influence(x, y); if (w <= 0.01) continue; const dx = x - c.x, dy = y - c.y; const d = Math.hypot(dx, dy) || 1; const swirl = w * (c.kind === 'storm' ? 9 : 5); wx += (-dy / d) * swirl * (c.kind === 'storm' ? 1 : 0.6) + (dx / d) * swirl * 0.25; wy += (dx / d) * swirl * (c.kind === 'storm' ? 1 : 0.6) + (dy / d) * swirl * 0.25; wx += (dx / d) * w * (c.kind === 'storm' ? 8 : 0); wy += (dy / d) * w * (c.kind === 'storm' ? 8 : 0);
    }
    const shear = 1 + clamp(zAlt / 3000, 0, 1.4); wx *= shear; wy *= shear; const windSpeed = Math.hypot(wx, wy); const windDir = Math.atan2(wx, wy); const vis = lerp(42000, 6000, cs.cover) * (1 - cs.storm * 0.75) * (1 - cs.precip * 0.55); const ceiling = lerp(9999, 900 + cs.storm * -500, cs.cover); const qnh = 1013 + fbm(nWind, x * 0.00001 - t * 0.000002, y * 0.00001 + 4, 3) * 9 - cs.storm * 14 - cs.cover * 4; const ridge = Math.max(0, terr - 500) / 1400; const turb = clamp(
      cs.storm * 1.6 + cs.precip * 0.5 + ridge * 0.5 + fbm(nWind, x * 0.00005 + t * 0.001, y * 0.00005, 2) * 0.3 * (0.4 + cs.cover), 0, 2.4); return { cover: cs.cover, precip: cs.precip, storm: cs.storm, snowFrac: cs.snowW, temp, windX: wx, windY: wy, windSpeed, windDir, vis: Math.max(900, vis), ceiling: Math.max(120, ceiling), qnh, turb,
    };
  }

  precipKind(x, y, zAlt = 300) { const s = this.sample(x, y, zAlt); if (s.precip < 0.08) return 'none'; if (s.temp < -1) return 'snow'; if (s.temp < 2 && s.snowFrac > 0.4) return 'mixed'; return 'rain';
  }

  metar(ap) { const s = this.sample(ap.x, ap.y, 200); const wd = ((s.windDir * 180 / Math.PI) % 360 + 360) % 360; const wspd = Math.round(s.windSpeed * 1.94); const visM = Math.round(s.vis / 100) * 100; const cloud = s.cover > 0.75 ? 'BKN030' : s.cover > 0.45 ? 'SCT045' : s.cover > 0.2 ? 'FEW060' : 'CLR'; const precip = s.precip > 0.6 ? (s.temp < 0 ? '-SN' : 'RA') : s.precip > 0.25 ? (s.temp < 0 ? '-SN' : '-RA') : ''; const qnhTenth = Math.round(s.qnh); return `${ap.id} ${String(Math.floor(this.time / 3600)).padStart(2, '0')}${String(Math.floor((this.time % 3600) / 60)).padStart(2, '0')}Z ${Math.round(wd / 10) % 36}${String(Math.round(wd % 10)).padStart(1, '0')}0${String(wspd).padStart(2, '0')} ${visM >= 10000 ? '9999' : String(visM).padStart(4, '0')} ${cloud} ${precip} Q${qnhTenth} AURORA RIDGE INFO`;
  }

  stationBrief(ap) { const s = this.sample(ap.x, ap.y, 200); return { cover: Math.round(s.cover * 100), windKt: Math.round(s.windSpeed * 1.94), windDirDeg: ((s.windDir * 180 / Math.PI) % 360 + 360) % 360, visKm: s.vis / 1000, precip: s.precip > 0.4 ? (s.temp < 0 ? 'SN' : 'RA') : s.precip > 0.15 ? 'shw' : '', qnh: Math.round(s.qnh), tempC: Math.round(s.temp),
    };
  }
}
