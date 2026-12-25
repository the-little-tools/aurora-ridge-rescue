
import { clamp } from './core/math.js';

export class Input { constructor() { this.keys = new Set(); this.pressed = new Set(); this.mouse = { x: 0, y: 0, dx: 0, dy: 0, down: false, rdown: false }; this.lookYaw = 0; this.lookPitch = 0; this._bind();
  }

  _bind() { if (typeof window === 'undefined') return; window.addEventListener('keydown', (e) => { if (e.repeat) return; this.keys.add(e.code); this.pressed.add(e.code); if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    }); window.addEventListener('keyup', (e) => this.keys.delete(e.code)); window.addEventListener('blur', () => this.keys.clear()); const cv = typeof document !== 'undefined' ? document.getElementById('game') : null; if (cv) { cv.addEventListener('mousemove', (e) => { if (this.mouse.down || this.mouse.rdown) { this.mouse.dx += e.movementX || 0; this.mouse.dy += e.movementY || 0;
        }
        this.mouse.x = e.clientX; this.mouse.y = e.clientY;
      }); cv.addEventListener('mousedown', (e) => { if (e.button === 0) this.mouse.down = true; if (e.button === 2) this.mouse.rdown = true;
      }); window.addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.down = false; if (e.button === 2) this.mouse.rdown = false;
      }); cv.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  down(code) { return this.keys.has(code); }
  hit(code) { return this.pressed.has(code); }
  endFrame() { this.pressed.clear(); this.mouse.dx = 0; this.mouse.dy = 0; }

  updateLook(dt, sensitivity = 0.0035) { const k = 1.6 * dt; if (this.down('Comma')) this.lookYaw += k; if (this.down('Period')) this.lookYaw -= k; if (this.down('Slash')) this.lookPitch += k; if (this.down('Quote')) this.lookPitch -= k; this.lookYaw -= this.mouse.dx * sensitivity; this.lookPitch -= this.mouse.dy * sensitivity; this.lookYaw = clamp(this.lookYaw, -2.4, 2.4); this.lookPitch = clamp(this.lookPitch, -1.1, 1.1); if (!this.mouse.down && !this.mouse.rdown && !this.down('Comma') && !this.down('Period')) { this.lookYaw *= Math.exp(-dt * 0.4); this.lookPitch *= Math.exp(-dt * 0.4);
    }
  }

  resetLook() { this.lookYaw = 0; this.lookPitch = 0; }

  axes(dt) { const pitchIn = (this.down('ArrowUp') ? 1 : 0) - (this.down('ArrowDown') ? 1 : 0); const rollIn = (this.down('ArrowRight') ? 1 : 0) - (this.down('ArrowLeft') ? 1 : 0); const rudIn = (this.down('KeyD') ? 1 : 0) - (this.down('KeyA') ? 1 : 0); const expo = (v) => v * (1 - 0.55 * v * v); return { ail: expo(rollIn), ele: expo(-pitchIn), rud: expo(rudIn),
    };
  }

  throttleRate(dt) { let r = 0; if (this.down('KeyW')) r += 1; if (this.down('KeyS')) r -= 1; if (this.down('PageUp')) r += 0.35; if (this.down('PageDown')) r -= 0.35; return r * dt;
  }
}
