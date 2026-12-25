
import { clamp, wrapPi, DEG } from '../core/math.js'; import { AIRPORTS } from '../world/airports.js';

export const AP_OFF = 0, AP_HD = 1, AP_NAV = 2; export const AL_OFF = 0, AL_ALT = 1, AL_VS = 2;

export class Autopilot { constructor() { this.ap1 = AP_OFF; this.ap2 = AL_OFF; this.navTarget = null; this._hdgBug = 0; this._altBug = 0; this._vsBug = 0; this._ann = [];
  }

  reset() { this.ap1 = AP_OFF; this.ap2 = AL_OFF; this.navTarget = null; this._ann = [];
  }

  engageHDG(headingDeg) { this.ap1 = AP_HD; this._hdgBug = ((headingDeg % 360) + 360) % 360; }
  engageNAV(ap) { this.ap1 = AP_NAV; this.navTarget = ap; }
  engageALT(altM) { this.ap2 = AL_ALT; this._altBug = altM; }
  engageVS(vsMs) { this.ap2 = AL_VS; this._vsBug = vsMs; }
  disconnect() { this.ap1 = AP_OFF; this.ap2 = AL_OFF; }

  update(fm, dt, headingDeg, altitudeM, vsMs, iasKt) { const out = { ail: 0, ele: 0, rud: 0 }; this._ann.length = 0; if (fm.onGround || fm.crashed) return out;

    const roll = fm._flightData ? fm._flightData.roll * DEG : 0; const pitch = fm._flightData ? fm._flightData.pitch * DEG : 0; const turnRate = fm.rates[2];

    if (this.ap1 === AP_HD || this.ap1 === AP_NAV) { let desiredHdg; if (this.ap1 === AP_HD) { desiredHdg = this._hdgBug; this._ann.push('HDG');
      } else { const dx = this.navTarget.x - fm.pos[0]; const dy = this.navTarget.y - fm.pos[1]; desiredHdg = Math.atan2(dx, dy) * 180 / Math.PI; this._ann.push('NAV');
      }
      const hdgErr = wrapPi((desiredHdg - headingDeg) * DEG); const desiredRoll = clamp(hdgErr * 1.9, -0.55, 0.55); const rollErr = desiredRoll - roll; out.ail = clamp(rollErr * 2.2 - turnRate * 0.15, -1, 1); out.rud = clamp(-roll * 0.55, -0.6, 0.6); if (iasKt < 60) out.ail *= 0.6;
    }

    if (this.ap2 === AL_ALT || this.ap2 === AL_VS) { let vsTarget; if (this.ap2 === AL_VS) { vsTarget = this._vsBug; this._ann.push('VS');
      } else { const altErr = this._altBug - altitudeM; vsTarget = clamp(altErr * 0.12, -7, 7); this._ann.push('ALT');
      }
      const vsErr = vsTarget - vsMs; const pitchCmd = clamp(vsErr * 0.035, -0.16, 0.16); out.ele = clamp((pitchCmd - pitch) * 4.0 - vsErr * 0.02, -0.7, 0.7);
    }

    if (this.ap1 === AP_OFF && this.ap2 === AL_OFF) this._ann.push('FD OFF');
    else if (this.ap1 === AP_OFF) this._ann.push('ROLL');
    else if (this.ap2 === AL_OFF) this._ann.push('PITCH'); return out;
  }

  get annunciation() { return this._ann.join(' '); }
}
