
import { quat, quatToEuler, eulerToQuat, v3, clamp, lerp, wrapPi, DEG } from '../core/math.js'; import { heightAt, terrainNormal, WATER_LEVEL } from '../world/terrain.js'; import { AIRPORTS } from '../world/airports.js';

export const RHO0 = 1.225; export const G = 9.80665; export const T0 = 288.15; export const R_AIR = 287.05; export const GAMMA = 1.4;

export function isa(altM) { const h = Math.min(altM, 11000); const T = T0 - 0.0065 * h; const p = 101325 * Math.pow(T / T0, G / (R_AIR * 0.0065)); const rho = p / (R_AIR * T); return { T, p, rho };
}

const _f = [0, 0, 0], _r = [0, 0, 0], _d = [0, 0, 0], _u = [0, 0, 0]; const _va = [0, 0, 0], _L = [0, 0, 0], _D = [0, 0, 0], _S = [0, 0, 0], _T = [0, 0, 0]; const _acc = [0, 0, 0], _tmp = [0, 0, 0], _n = [0, 0, 0];

export class FlightModel { constructor(ac, loadout = {}) { this.ac = ac; this.pos = [0, 0, 0]; this.vel = [0, 0, 0]; this.q = [1, 0, 0, 0]; this.rates = [0, 0, 0]; this.controls = { ail: 0, ele: 0, rud: 0, thr: 0, flaps: 0, trim: 0, gear: true, brakes: false, prop: 0.6,
    }; this.cargo = loadout.cargo ?? 0; this.fuel = loadout.fuel ?? ac.fuelCap * 0.82; this.maxFuel = ac.fuelCap; this.passengers = loadout.passengers ?? 0; this.onGround = false; this.groundedOn = null; this.crashed = false; this.crashReason = ''; this.impactSeq = 0; this.stallBuffet = 0; this.lastVs = 0; this.time = 0; this.distTraveled = 0; this._controlLag = [0, 0, 0, 0]; this.emptyMass = ac.massEmpty;
  }

  get mass() { const paxMass = this.passengers * 82; return this.ac.massEmpty + this.fuel * 0.72 + this.cargo + paxMass;
  }
  get weightN() { return this.mass * G; }
  get cg() { return 0; }

  axes() { const q = this.q; const w = q[0], x = q[1], y = q[2], z = q[3]; _f[0] = 1 - 2 * (y * y + z * z); _f[1] = 2 * (x * y + w * z); _f[2] = 2 * (x * z - w * y); _r[0] = 2 * (x * y - w * z); _r[1] = 1 - 2 * (x * x + z * z); _r[2] = 2 * (y * z + w * x); _d[0] = 2 * (x * z + w * y); _d[1] = 2 * (y * z - w * x); _d[2] = 1 - 2 * (x * x + y * y); _u[0] = -_d[0]; _u[1] = -_d[1]; _u[2] = -_d[2]; return { f: _f, r: _r, d: _d, u: _u };
  }

  airspeed(env) { const tas = v3.len(this.vel) || 0.001; _va[0] = this.vel[0] - env.windX; _va[1] = this.vel[1] - env.windY; _va[2] = this.vel[2]; const tasAir = v3.len(_va) || 0.001; const rho = env.rho || RHO0; const ias = tasAir * Math.sqrt(rho / RHO0); return { tas: tasAir, ias, gs: Math.hypot(this.vel[0], this.vel[1]), vs: this.vel[2] };
  }

  alphaBeta(env) { const a = this.axes(); _va[0] = this.vel[0] - env.windX; _va[1] = this.vel[1] - env.windY; _va[2] = this.vel[2]; const vf = v3.dot(_va, a.f); const vr = v3.dot(_va, a.r); const vd = v3.dot(_va, a.d); const alpha = Math.atan2(vd, Math.max(1, vf)); const beta = Math.atan2(vr, Math.hypot(vf, vd)); return { alpha, beta, vf, vr, vd };
  }

  flapIndex() { const fs = this.ac.flapSettings; return clamp(Math.round(this.controls.flaps * (fs.length - 1) / 3), 0, fs.length - 1);
  }

  step(dt, env) { if (this.crashed) return; this.time += dt; const ac = this.ac; const c = this.controls;

    const lag = 1 - Math.exp(-dt / 0.09); this._controlLag[0] += (c.ail - this._controlLag[0]) * lag; this._controlLag[1] += (c.ele - this._controlLag[1]) * lag; this._controlLag[2] += (c.rud - this._controlLag[2]) * lag; this._controlLag[3] += (c.thr - this._controlLag[3]) * (1 - Math.exp(-dt / 0.5)); const ail = this._controlLag[0], ele = this._controlLag[1], rud = this._controlLag[2]; const thr = this._controlLag[3];

    const { alpha, beta } = this.alphaBeta(env); const spd = this.airspeed(env); const TAS = spd.tas; const rho = env.rho || RHO0; const qbar = 0.5 * rho * TAS * TAS; const W = this.weightN; const m = this.mass;

    const fi = this.flapIndex(); const flapDeg = ac.flapSettings[fi] * DEG; const flapDrag = ac.flapDrag[fi]; const flapLift = ac.flapLift[fi];

    const alphaStall = ac.alphaStall; let CL = ac.cl0 + ac.cla * alpha + flapLift; const CLmax = (flapDeg > 0.01 ? ac.clMaxFlap : ac.clMaxClean) - flapDeg * 0.4; let stalled = false; if (alpha > alphaStall) { stalled = true; const over = alpha - alphaStall; CL = CLmax - over * ac.cla * 0.55; if (CL < 0.4) CL = 0.4;
    } else if (alpha < -0.35) { CL = ac.cl0 + ac.cla * alpha; if (CL < -0.9) CL = -0.9;
    }
    this.stalled = stalled; this.stallBuffet = stalled ? clamp((alpha - alphaStall) * 6, 0, 1) : Math.max(0, this.stallBuffet - dt * 2);

    const S = ac.wingArea; const CLq = qbar * S * CL; const CYq = qbar * S * (-0.85 * beta - 0.12 * this.rates[0] * ac.span / Math.max(TAS, 20));

    const agl = Math.max(0, this.pos[2] - heightAt(this.pos[0], this.pos[1]) - (c.gear ? 1.4 : 2.2)); const ge = clamp(1 - agl / (ac.span * 1.1), 0, 1); const geFactor = 1 - 0.42 * ge * ge;

    const a = this.axes(); _va[0] = this.vel[0] - env.windX; _va[1] = this.vel[1] - env.windY; _va[2] = this.vel[2]; const vAir = Math.max(TAS, 0.1); _tmp[0] = _va[0] / vAir; _tmp[1] = _va[1] / vAir; _tmp[2] = _va[2] / vAir; const uDotV = v3.dot(a.u, _tmp); _L[0] = a.u[0] - uDotV * _tmp[0]; _L[1] = a.u[1] - uDotV * _tmp[1]; _L[2] = a.u[2] - uDotV * _tmp[2]; v3.norm(_L, _L); const CDp = ac.cd0 + flapDrag + (c.gear ? 0.018 : 0) + Math.abs(beta) * 0.12 + (stalled ? 0.09 : 0); const CDi = ac.kInduced * CL * CL; const CD = CDp + CDi * geFactor; v3.scale(_acc, _L, CLq); v3.scale(_D, _tmp, -CD * qbar * S); v3.add(_acc, _acc, _D); v3.scale(_S, a.r, CYq); v3.add(_acc, _acc, _S); _acc[2] -= W; const rhoRatio = (rho / RHO0); const altFactor = Math.pow(clamp(rhoRatio, 0.3, 1), ac.powerAltK); const vEff = Math.max(TAS, 14); let Pshaft = thr * ac.powerMax * 1000 * altFactor; Pshaft *= clamp(1.25 - TAS / (ac.vne * 2.2), 0.55, 1); const eta = 0.72 + 0.1 * c.prop; let thrust = eta * Pshaft / vEff; const thrustStatic = eta * Pshaft / 14; if (TAS < 14) thrust = lerp(thrustStatic, thrust, TAS / 14); v3.madd(_acc, _acc, a.f, thrust);

    const turb = env.turb || 0; if (turb > 0.01 || this.stallBuffet > 0.01) { const tt = this.time * 2.3; const gust = turb * 3.2 + this.stallBuffet * 6.5; _acc[0] += Math.sin(tt * 1.7 + this.pos[1] * 0.001) * gust * 14; _acc[1] += Math.cos(tt * 1.3 + this.pos[0] * 0.001) * gust * 14; _acc[2] += Math.sin(tt * 2.1) * gust * 9; this.rates[0] += (Math.sin(tt * 3.1) * gust * 0.10) * dt * 60; this.rates[1] += (Math.cos(tt * 2.7) * gust * 0.08) * dt * 60;
    }

    const oldPos = [this.pos[0], this.pos[1], this.pos[2]]; this.vel[0] += (_acc[0] / m) * dt; this.vel[1] += (_acc[1] / m) * dt; this.vel[2] += (_acc[2] / m) * dt; this.pos[0] += this.vel[0] * dt; this.pos[1] += this.vel[1] * dt; this.pos[2] += this.vel[2] * dt; this.distTraveled += Math.hypot(this.pos[0] - oldPos[0], this.pos[1] - oldPos[1], this.pos[2] - oldPos[2]);

    if (thr > 0.01 && this.fuel > 0) { const burn = thr * (Pshaft / 1000) * ac.sfc * 1000 * 0.28; this.fuel = Math.max(0, this.fuel - burn * dt);
    }

    this._moments(dt, env, { ail, ele, rud, thr, alpha, beta, TAS, qbar, stalled });

    this._contact(dt, env, spd);

    this._flightData = { ias: spd.ias, tas: spd.tas, gs: spd.gs, vs: this.vel[2], alpha: alpha * 180 / Math.PI, beta: beta * 180 / Math.PI, heading: quatToEuler(this.q).yaw, roll: quatToEuler(this.q).roll * 180 / Math.PI, pitch: quatToEuler(this.q).pitch * 180 / Math.PI, cl: CL, cd: CD, qbar, stalled, ge: geFactor,
    };
  }

  _moments(dt, env, s) { const ac = this.ac; const c = this.controls; const TAS = Math.max(s.TAS, 8); const auth = clamp(s.qbar / 900, 0.25, 1.6); const Iroll = 1250, Ipitch = 1850, Iyaw = 2100; const sRoll = ac.massEmpty / 800, sPitch = ac.massEmpty / 800, sYaw = ac.massEmpty / 800;

    const aileron = s.ail; const elevator = s.ele + c.trim * 0.55; const rudder = s.rud;

    const wxT = aileron * 2.4 * auth * sRoll - 0.55 * s.beta * auth; const wyT = -(elevator * 1.9 * auth * sPitch) + (s.stalled ? 1.1 : -0.12 * s.alpha * auth); const wzT = rudder * 1.15 * auth * sYaw - 0.9 * s.beta * auth
      - aileron * 0.28 * auth                                             
      + 0.0;

    const damp = this.onGround ? 6 : 1; const k = 1 - Math.exp(-dt * (this.onGround ? 8 : 5.5) * damp); this.rates[0] += (wxT - this.rates[0]) * k; this.rates[1] += (wyT - this.rates[1]) * k; this.rates[2] += (wzT - this.rates[2]) * k;

    this.rates[0] -= this.rates[0] * 0.9 * dt; this.rates[1] -= this.rates[1] * 1.1 * dt; this.rates[2] -= this.rates[2] * 1.4 * dt; this.rates[2] -= aileron * 0.5 * auth * dt * (0.4 + s.thr);

    if (s.thr > 0.3 && Math.abs(s.alpha) > 0.05) { this.rates[2] -= s.thr * s.alpha * 0.35 * dt;
    }

    quat.integrate(this.q, this.rates[0], this.rates[1], this.rates[2], dt);
  }

  _contact(dt, env, spd) { const c = this.controls; const ac = this.ac; const a = this.axes(); const terr = heightAt(this.pos[0], this.pos[1]); const gearH = c.gear ? (ac.gearType === 'float' ? 0.9 : 1.35) : 2.0; const clearance = this.pos[2] - gearH - terr; const overWater = terr < WATER_LEVEL - 0.5;

    if (this.onGround) { if (overWater && ac.gearType !== 'float') { this._crash('ditched with wheels'); return;
      }
      const gh = overWater ? WATER_LEVEL + 0.15 : terr; const targetZ = gh + gearH; const clear = this.pos[2] - targetZ; if (clear > 0.35 || (this.vel[2] > 0.2 && clear > -0.1)) { this.onGround = false; this.groundedOn = null;
      } else { this.pos[2] = targetZ; if (this.vel[2] < 0) this.vel[2] = 0; const mu = c.brakes ? 0.32 : (overWater ? 0.02 : 0.045); const spdH = Math.hypot(this.vel[0], this.vel[1]); if (spdH > 0.1) { const dec = mu * G; const ns = Math.max(0, spdH - dec * dt); const k = ns / spdH; this.vel[0] *= k; this.vel[1] *= k;
        }
        if (overWater && ac.gearType === 'float') { const spdH = Math.hypot(this.vel[0], this.vel[1]); const dec = Math.min(spdH, (0.010 * spdH * spdH + 0.35) * dt); const ns = Math.max(0, spdH - dec); const k = ns / spdH; this.vel[0] *= k; this.vel[1] *= k;
        }
        const steer = c.rud * clamp(spd.gs / 40, 0, 1) * (ac.gearType === 'taildragger' ? 1.4 : 1.0); this.rates[2] = steer * 0.9; const e = quatToEuler(this.q); const slopePitch = 0; this.rates[0] *= 0.8; this.rates[1] *= 0.8; if (Math.abs(e.roll) > 0.35) this.rates[0] -= e.roll * 1.2 * dt; if (this.lastSink < -4.5 && this.impactSeq === 0) { this._crash('hard landing'); return;
        }
        const ap = nearestAirport(this.pos[0], this.pos[1]); if (ap && spd.gs < 12 && c.brakes) { const targetH = ap.heading; const cur = e.yaw; const err = wrapPi((targetH - cur) * DEG); this.rates[2] = clamp(err * 1.4, -0.5, 0.5);
        }
      }
    } else { if (clearance <= 0 && c.gear) { const sink = -this.vel[2]; this.lastSink = sink; if (overWater) { if (ac.gearType === 'float') { if (sink < 3.2 && Math.abs(this.alphaBeta(env).beta) < 0.5) { this.onGround = true; this.groundedOn = 'water'; this.impactSeq++;
            } else if (sink >= 3.2) { this._crash('porpoised into the water'); return; }
          } else { this._crash('ditched with wheels'); return;
          }
        } else { const slope = terrainNormal(this.pos[0], this.pos[1], _n); const sinkOk = sink < 3.4 + Math.max(0, (spd.ias - 30) * 0.02); if (sinkOk || this.pos[2] - gearH - terr < -0.5) { this.onGround = true; this.groundedOn = apAt(this.pos[0], this.pos[1]); this.impactSeq++; this.vel[2] = Math.max(this.vel[2], -1);
          } else { this._crash('terrain impact'); return;
          }
        }
      } else if (!c.gear && clearance <= -0.8) { this._crash('belly landing (gear up)'); return;
      }
      this.lastSink = this.vel[2];
    }
    if (this.onGround && ac.gearType === 'taildragger' && spd.gs > 25) { const ap = this.groundedOn; if (!(ap && ap.kind !== 'water')) { const drift = Math.abs(this.alphaBeta(env).beta); if (drift > 0.28 && this.rates[0] > 0.4) this._crash('ground loop');
      }
    }
  }

  _crash(reason) { this.crashed = true; this.crashReason = reason;
  }

  placeAt(ap, opts = {}) { const hdg = ap.heading * DEG; const len = ap.rwLen; const frac = opts.frac ?? 0.5; const d = -len / 2 + len * frac; const cs = Math.cos(hdg), sn = Math.sin(hdg); this.pos[0] = ap.x + cs * d; this.pos[1] = ap.y + sn * d; const gh = ap.kind === 'water' ? WATER_LEVEL : heightAt(ap.x, ap.y); this.pos[2] = gh + (this.controls.gear ? 1.4 : 2.0) + 0.05; eulerToQuat(0, 0, ap.heading, this.q); this.vel[0] = 0; this.vel[1] = 0; this.vel[2] = 0; this.rates[0] = this.rates[1] = this.rates[2] = 0; this.onGround = true; this.groundedOn = ap; this.crashed = false;
  }

  placeInAir(x, y, z, headingDeg, speed = 0) { this.pos[0] = x; this.pos[1] = y; this.pos[2] = z; const hdg = headingDeg * DEG; this.vel[0] = Math.sin(hdg) * speed; this.vel[1] = Math.cos(hdg) * speed; this.vel[2] = 0; eulerToQuat(0, 0, headingDeg, this.q); this.rates[0] = this.rates[1] = this.rates[2] = 0; this.onGround = false;
  }
}

export function nearestAirport(x, y) { let best = null, bd = Infinity; for (const ap of AIRPORTS) { const d = (ap.x - x) ** 2 + (ap.y - y) ** 2; if (d < bd) { bd = d; best = ap; }
  }
  return bd < 4000 * 4000 ? best : null;
}
function apAt(x, y) { return nearestAirport(x, y); }

