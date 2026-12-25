
import { clamp, DEG } from '../core/math.js';

export class Camera { constructor() { this.pos = [0, 0, 0]; this.fwd = [0, 1, 0]; this.right = [1, 0, 0]; this.up = [0, 0, 1]; this.fov = 62 * DEG; this.aspect = 1; this.near = 0.08; this.far = 400000; this.roll = 0; this.w = 1280; this.h = 720;
  }

  setSize(w, h) { this.w = w; this.h = h; this.aspect = w / h; }

  setFromQuat(px, py, pz, q, lookYaw = 0, lookPitch = 0, extraRoll = 0) { this.pos[0] = px; this.pos[1] = py; this.pos[2] = pz; const w = q[0], x = q[1], y = q[2], z = q[3]; let fx = 1 - 2 * (y * y + z * z); let fy = 2 * (x * y + w * z); let fz = 2 * (x * z - w * y); let rx = 2 * (x * y - w * z); let ry = 1 - 2 * (x * x + z * z); let rz = 2 * (y * z + w * x); let ux = -(2 * (x * z + w * y)); let uy = -(2 * (y * z - w * x)); let uz = -(1 - 2 * (x * x + y * y)); if (lookYaw !== 0 || lookPitch !== 0) { const cy = Math.cos(lookYaw), sy = Math.sin(lookYaw); const cp = Math.cos(lookPitch), sp = Math.sin(lookPitch); const f2x = fx * cy + rx * sy; const f2y = fy * cy + ry * sy; const f2z = fz * cy + rz * sy; rx = rx * cy - fx * sy; ry = ry * cy - fy * sy; rz = rz * cy - fz * sy; fx = f2x; fy = f2y; fz = f2z; const f3x = fx * cp + ux * sp; const f3y = fy * cp + uy * sp; const f3z = fz * cp + uz * sp; ux = ux * cp - fx * sp; uy = uy * cp - fy * sp; uz = uz * cp - fz * sp; fx = f3x; fy = f3y; fz = f3z;
    }
    const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl; this.fwd[0] = fx; this.fwd[1] = fy; this.fwd[2] = fz; this.right[0] = rx; this.right[1] = ry; this.right[2] = rz; this.up[0] = ux; this.up[1] = uy; this.up[2] = uz;
  }

  lookAt(px, py, pz, tx, ty, tz, roll = 0) { this.pos[0] = px; this.pos[1] = py; this.pos[2] = pz; let fx = tx - px, fy = ty - py, fz = tz - pz; const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl; let rx = fy * 1 - fz * 0, ry = fz * 0 - fx * 1, rz = fx * 0 - fy * 0; const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl; let ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx; if (roll !== 0) { const cr = Math.cos(roll), sr = Math.sin(roll); const r2x = rx * cr + ux * sr, r2y = ry * cr + uy * sr, r2z = rz * cr + uz * sr; ux = ux * cr - rx * sr; uy = uy * cr - ry * sr; uz = uz * cr - rz * sr; rx = r2x; ry = r2y; rz = r2z;
    }
    this.fwd[0] = fx; this.fwd[1] = fy; this.fwd[2] = fz; this.right[0] = rx; this.right[1] = ry; this.right[2] = rz; this.up[0] = ux; this.up[1] = uy; this.up[2] = uz;
  }

  project(px, py, pz, out) { const dx = px - this.pos[0], dy = py - this.pos[1], dz = pz - this.pos[2]; const cx = dx * this.right[0] + dy * this.right[1] + dz * this.right[2]; const cy = dx * this.up[0] + dy * this.up[1] + dz * this.up[2]; const cz = dx * this.fwd[0] + dy * this.fwd[1] + dz * this.fwd[2]; if (cz < this.near) return null; const f = 1 / Math.tan(this.fov / 2); const sx = this.w * 0.5 + (cx / cz) * f * this.h * 0.5; const sy = this.h * 0.5 - (cy / cz) * f * this.h * 0.5; if (out) { out[0] = sx; out[1] = sy; out[2] = cz; return out; }
    return [sx, sy, cz];
  }
}

export function ndcToPx(nx, ny, w, h) { return [(nx * 0.5 + 0.5) * w, (0.5 - ny * 0.5) * h];
}

export function hazeFactor(dist, vis) { const v = Math.min(vis, 60000); const t = clamp(dist / v, 0, 1); return Math.pow(1 - t, 1.6);
}
