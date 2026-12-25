
export function mulberry32(seed) { let a = seed >>> 0; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class RNG { constructor(seed) { this.next = mulberry32(seed); }
  f() { return this.next(); }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  pick(arr) { return arr[Math.floor(this.next() * arr.length) % arr.length]; }
  sign() { return this.next() < 0.5 ? -1 : 1; }
}

export function makeNoise2D(seed) { const rng = new RNG(seed); const perm = new Uint8Array(512); const p = new Uint8Array(256); for (let i = 0; i < 256; i++) p[i] = i; for (let i = 255; i > 0; i--) { const j = Math.floor(rng.f() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t;
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; const val = new Float32Array(256); for (let i = 0; i < 256; i++) val[i] = rng.f(); const fade = (t) => t * t * (3 - 2 * t); function noise(x, y) { const xi = Math.floor(x), yi = Math.floor(y); const xf = x - xi, yf = y - yi; const X = xi & 255, Y = yi & 255; const v00 = val[perm[(perm[X] + Y) & 255]]; const v10 = val[perm[(perm[X + 1] + Y) & 255]]; const v01 = val[perm[(perm[X] + Y + 1) & 255]]; const v11 = val[perm[(perm[X + 1] + Y + 1) & 255]]; const u = fade(xf), v = fade(yf); return (v00 + (v10 - v00) * u) * (1 - v) + (v01 + (v11 - v01) * u) * v;
  }
  return noise;
}

export function fbm(noise, x, y, octaves = 5, lacunarity = 2.0, gain = 0.5) { let amp = 1, freq = 1, sum = 0, norm = 0; for (let i = 0; i < octaves; i++) { sum += amp * noise(x * freq, y * freq); norm += amp; amp *= gain; freq *= lacunarity;
  }
  return (sum / norm) * 2 - 1;
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v); export const lerp = (a, b, t) => a + (b - a) * t; export const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t);
}; export const DEG = Math.PI / 180; export const wrapDeg = (d) => ((d % 360) + 360) % 360; export const wrapPi = (a) => {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI; return a;
}; export const wrapPi180 = (d) => { let a = ((d + 180) % 360 + 360) % 360 - 180; return a;
}; export const dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy;
};

export const v3 = { set(o, x, y, z) { o[0] = x; o[1] = y; o[2] = z; return o; }, copy(o, a) { o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; return o; }, add(o, a, b) { o[0] = a[0] + b[0]; o[1] = a[1] + b[1]; o[2] = a[2] + b[2]; return o; }, sub(o, a, b) { o[0] = a[0] - b[0]; o[1] = a[1] - b[1]; o[2] = a[2] - b[2]; return o; }, scale(o, a, s) { o[0] = a[0] * s; o[1] = a[1] * s; o[2] = a[2] * s; return o; }, madd(o, a, b, s) { o[0] = a[0] + b[0] * s; o[1] = a[1] + b[1] * s; o[2] = a[2] + b[2] * s; return o; }, dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }, len(a) { return Math.hypot(a[0], a[1], a[2]); }, norm(o, a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; o[0] = a[0] / l; o[1] = a[1] / l; o[2] = a[2] / l; return o;
  }, cross(o, a, b) { const x = a[1] * b[2] - a[2] * b[1]; const y = a[2] * b[0] - a[0] * b[2]; const z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; return o;
  },
};

export const quat = { ident(q) { q[0] = 1; q[1] = 0; q[2] = 0; q[3] = 0; return q; }, mul(o, a, b) { const aw = a[0], ax = a[1], ay = a[2], az = a[3]; const bw = b[0], bx = b[1], by = b[2], bz = b[3]; o[0] = aw * bw - ax * bx - ay * by - az * bz; o[1] = aw * bx + ax * bw + ay * bz - az * by; o[2] = aw * by - ax * bz + ay * bw + az * bx; o[3] = aw * bz + ax * by - ay * bx + az * bw; return o;
  }, integrate(q, wx, wy, wz, dt) { const hw = 0.5 * dt; const w = q[0], x = q[1], y = q[2], z = q[3]; const dw = (-x * wx - y * wy - z * wz) * hw; const dx = (w * wx + y * wz - z * wy) * hw; const dy = (w * wy + z * wx - x * wz) * hw; const dz = (w * wz + x * wy - y * wx) * hw; q[0] = w + dw; q[1] = x + dx; q[2] = y + dy; q[3] = z + dz; return norm4(q);
  }, rotate(o, q, v) { const w = q[0], x = q[1], y = q[2], z = q[3]; const vx = v[0], vy = v[1], vz = v[2]; const tx = 2 * (y * vz - z * vy); const ty = 2 * (z * vx - x * vz); const tz = 2 * (x * vy - y * vx); o[0] = vx + w * tx + (y * tz - z * ty); o[1] = vy + w * ty + (z * tx - x * tz); o[2] = vz + w * tz + (x * ty - y * tx); return o;
  }, toEuler(q) { const w = q[0], x = q[1], y = q[2], z = q[3]; const m00 = 1 - 2 * (y * y + z * z); const m01 = 2 * (x * y - w * z); const m02 = 2 * (x * z + w * y); const m10 = 2 * (x * y + w * z); const m11 = 1 - 2 * (x * x + z * z); const m12 = 2 * (y * z - w * x); const m20 = 2 * (x * z - w * y); const m21 = 2 * (y * z + w * x); const m22 = 1 - 2 * (x * x + y * y); const pitch = Math.asin(clamp(m02, -1, 1)); return { m00, m01, m02, m10, m11, m12, m20, m21, m22, pitch };
  }, normalize(q) { return norm4(q); },
}; function norm4(q) { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l; return q;
}

export function eulerToQuat(roll, pitch, yawDeg, q) { const psi = yawDeg * DEG; const th = pitch; const ph = roll; const cy = Math.cos(psi / 2), sy = Math.sin(psi / 2); const cp = Math.cos(th / 2), sp = Math.sin(th / 2); const cr = Math.cos(ph / 2), sr = Math.sin(ph / 2); const f0x = Math.sin(psi), f0y = Math.cos(psi), f0z = 0; const r0x = Math.cos(psi), r0y = -Math.sin(psi), r0z = 0; const ct = Math.cos(th), st = Math.sin(th); const fx = f0x * ct, fy = f0y * ct, fz = f0z * ct + st; const ux = -f0x * st, uy = -f0y * st, uz = ct; const cp2 = Math.cos(ph), sp2 = Math.sin(ph); const rx = r0x * cp2 - ux * sp2; const ry = r0y * cp2 - uy * sp2; const rz = r0z * cp2 - uz * sp2; const wx = ux * cp2 + r0x * sp2; const wy = uy * cp2 + r0y * sp2; const wz = uz * cp2 + r0z * sp2; const m00 = fx, m01 = rx, m02 = -ux; const m10 = fy, m11 = ry, m12 = -uy; const m20 = fz, m21 = rz, m22 = -wz; const tr = m00 + m11 + m22; let qw, qx, qy, qz; if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; qw = 0.25 * s; qx = (m21 - m12) / s; qy = (m02 - m20) / s; qz = (m10 - m01) / s;
  } else if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; qw = (m21 - m12) / s; qx = 0.25 * s; qy = (m01 + m10) / s; qz = (m02 + m20) / s;
  } else if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; qw = (m02 - m20) / s; qx = (m01 + m10) / s; qy = 0.25 * s; qz = (m12 + m21) / s;
  } else { const s = Math.sqrt(1 + m22 - m00 - m11) * 2; qw = (m10 - m01) / s; qx = (m02 + m20) / s; qy = (m12 + m21) / s; qz = 0.25 * s;
  }
  q[0] = qw; q[1] = qx; q[2] = qy; q[3] = qz; return norm4(q);
}

export function quatToEuler(q) { const w = q[0], x = q[1], y = q[2], z = q[3]; const m00 = 1 - 2 * (y * y + z * z); const m01 = 2 * (x * y - w * z); const m02 = 2 * (x * z + w * y); const m10 = 2 * (x * y + w * z); const m11 = 1 - 2 * (x * x + z * z); const m12 = 2 * (y * z - w * x); const m20 = 2 * (x * z - w * y); const m21 = 2 * (y * z + w * x); const m22 = 1 - 2 * (x * x + y * y); const fl = Math.hypot(m00, m10, m20) || 1; const fz = m20 / fl; const pitch = Math.asin(clamp(fz, -1, 1)); const yaw = Math.atan2(m00, m10); const ux = -m02, uy = -m12, uz = -m22; const fd = [m00 / fl, m10 / fl, m20 / fl]; const d = ux * fd[0] + uy * fd[1] + uz * fd[2]; const px = ux - d * fd[0], py = uy - d * fd[1], pz = uz - d * fd[2]; const d2 = fd[2]; const rx = -d2 * fd[0], ry = -d2 * fd[1], rz = 1 - d2 * fd[2]; const pl = Math.hypot(px, py, pz) || 1, rl = Math.hypot(rx, ry, rz) || 1; const cosr = clamp((px * rx + py * ry + pz * rz) / (pl * rl), -1, 1); const sinr = -(fd[0] * (py * rz - pz * ry) + fd[1] * (pz * rx - px * rz) + fd[2] * (px * ry - py * rx)) / (pl * rl); const roll = Math.atan2(sinr, cosr); return { roll, pitch, yaw: ((yaw * 180 / Math.PI) % 360 + 360) % 360 };
}

export function quatFromForward(fwd, upHint, q) { const fl = Math.hypot(fwd[0], fwd[1], fwd[2]) || 1; const fx = fwd[0] / fl, fy = fwd[1] / fl, fz = fwd[2] / fl; const rx = fy * upHint[2] - fz * upHint[1]; const ry = fz * upHint[0] - fx * upHint[2]; const rz = fx * upHint[1] - fy * upHint[0]; const rl = Math.hypot(rx, ry, rz) || 1; const nrx = rx / rl, nry = ry / rl, nrz = rz / rl; const ux = -(nry * fz - nrz * fy), uy = -(nrz * fx - nrx * fz), uz = -(nrx * fy - nry * fx); const m00 = fx, m01 = nrx, m02 = ux; const m10 = fy, m11 = nry, m12 = uy; const m20 = fz, m21 = nrz, m22 = uz; const tr = m00 + m11 + m22; let qw, qx, qy, qz; if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; qw = 0.25 * s; qx = (m21 - m12) / s; qy = (m02 - m20) / s; qz = (m10 - m01) / s;
  } else if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; qw = (m21 - m12) / s; qx = 0.25 * s; qy = (m01 + m10) / s; qz = (m02 + m20) / s;
  } else if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; qw = (m02 - m20) / s; qx = (m01 + m10) / s; qy = 0.25 * s; qz = (m12 + m21) / s;
  } else { const s = Math.sqrt(1 + m22 - m00 - m11) * 2; qw = (m10 - m01) / s; qx = (m02 + m20) / s; qy = (m12 + m21) / s; qz = 0.25 * s;
  }
  q[0] = qw; q[1] = qx; q[2] = qy; q[3] = qz; return norm4(q);
}

export function formatTime(sec) { sec = Math.max(0, Math.floor(sec)); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatDist(m) { if (m >= 1000) return `${(m / 1000).toFixed(m >= 10000 ? 0 : 1)} km`; return `${Math.round(m)} m`;
}
