
import { clamp, lerp, wrapPi, wrapPi180, DEG, formatTime, RNG } from './core/math.js'; import { ensureTerrain, heightAt } from './world/terrain.js'; import { AIRPORTS } from './world/airports.js'; import { Weather } from './world/weather.js'; import { AIRCRAFT, aircraftById, vspeeds } from './sim/aircraft.js'; import { FlightModel, isa, RHO0, nearestAirport } from './sim/physics.js'; import { Autopilot, AP_OFF, AL_OFF } from './sim/autopilot.js'; import { MissionManager } from './sim/missions.js'; import { ATC } from './sim/atc.js'; import { Camera } from './render/camera.js'; import { drawSky, drawTerrain, drawClouds, drawAirports, drawTrees, drawContrail, drawRaptors, drawPrecip, drawGrain, drawVignette, initCloudSprites, initClouds, initTrees, initThermals, SUN_DIR, setPrecipTime } from './render/worldView.js'; import { drawAircraft, drawGroundCrew } from './render/aircraftMesh.js'; import { drawCockpitShell, drawCowling, drawYoke, computePanelTransform, eyePosition, bodyToWorld } from './render/cockpit.js'; import { drawPanel } from './render/instruments.js'; import { drawHUD, drawCockpitWarnings } from './render/hud.js'; import { drawWeatherMap } from './render/weatherMap.js'; import { drawMenu, drawAircraftSelect, drawBriefing, drawDebrief, drawHelp, drawPause } from './ui/screens.js'; import { Input } from './input.js'; import { GameAudio } from './audio.js'; import { thermalAt } from './render/worldView.js';

const DT = 1 / 120; const VIEWS = ['cockpit', 'cockpitR', 'chase', 'tower'];

export class Game { constructor(canvas, opts = {}) { this.cv = canvas; this.ctx = canvas.getContext('2d'); this.w = canvas.width; this.h = canvas.height; this.opts = opts; this.cam = new Camera(); this.cam.setSize(this.w, this.h); this.input = new Input(); this.audio = new GameAudio(); this.weather = new Weather(opts.seed ?? 20261220); this.missions = new MissionManager(opts.seed ?? 99); this.atc = new ATC(); this.ap = new Autopilot(); this.state = 'menu'; this.view = 'cockpit'; this.rightSeat = false; this.acIndex = 0; this.ac = AIRCRAFT[this.acIndex]; this.fm = null; this.time = 0; this.simTime = 0; this.acc = 0; this.lastT = 0; this.env = null; this.ui = null; this.calls = []; this.msgs = []; this.contrails = []; this.chasePos = null; this.mapOpen = false; this.helpOpen = false; this.debrief = null; this.menuItems = [ { label: 'FLEET', sub: 'choose aircraft', action: 'select' }, { label: 'START SORTIE', sub: 'rescue · freight · charter contracts', action: 'brief' }, { label: 'HELP', sub: 'controls & flying notes', action: 'help' },
    ]; this.menuHot = 1; this.menuItems.forEach((it, i) => { it.hot = i === 1; }); this._initWorld(); this._newAircraft(this.acIndex); this._parkAtAirport(AIRPORTS[2] || AIRPORTS[0], 0.5);
  }

  _initWorld() { ensureTerrain(); initCloudSprites(); initClouds(); initTrees(); initThermals();
  }

  _newAircraft(i) { this.acIndex = i; this.ac = AIRCRAFT[i]; this.fm = new FlightModel(this.ac, { fuel: this.ac.fuelCap * 0.85, cargo: 0, passengers: 0 }); this.ap.reset(); this.simTime = 0; this.contrails.length = 0;
  }

  _parkAtAirport(ap, frac = 0.5) { this.fm.placeAt(ap, { frac }); this.fm.controls.gear = true; this.fm.controls.flaps = 0; this.fm.controls.thr = 0; this.home = ap;
  }

  toBrief() { const origin = this.home || nearestAirport(this.fm.pos[0], this.fm.pos[1]) || AIRPORTS[0]; this.missions.generate(origin, null, this.ac); this.state = 'brief';
  }

  startSortie() { const m = this.missions.active; if (!m) return; this.fm.cargo = 0; this.fm.passengers = 0; this.fm.fuel = this.ac.fuelCap * 0.9; this.fm.placeAt(m.origin, { frac: 0.06 }); this.ap.reset(); this.simTime = 0; this.debrief = null; this.state = 'fly'; this.atc.reset(m, this.ac.name); this.msgs.push({ text: `${m.title}: ${m.origin.id} → ${m.dest.id}. ${m.brief[0]}`, t: 8, sev: 'info' }); this.audio.ensure();
  }

  endSortie(crashed) { const m = this.missions.active; let pay = this._lastPay || 0, landing = this._lastLanding || { score: 0, tags: [] }, result = 'Sortie complete'; if (crashed) { result = 'Aircraft destroyed'; pay = 0; this.missions.abort();
    } else if (m && !this._pendingComplete) { landing = this.missions.scoreLanding(this.fm, this.fm.groundedOn); result = 'Sortie ended before delivery'; this.missions.abort();
    } else if (m) { result = 'Mission complete'; this.missions.abort();
    }
    this.debrief = { mission: m ? `${m.title} ${m.origin.id}→${m.dest.id}` : 'Practice', result, ok: !crashed && !!m, time: this.simTime, dist: this.fm.distTraveled, fuelUsed: Math.max(0, this.ac.fuelCap * 0.9 - this.fm.fuel), landingScore: landing.score, tags: landing.tags, pay, total: this.missions.completed.length, crashReason: this.fm.crashReason,
    }; this.state = 'debrief'; if (crashed) this.audio.thud();
  }

  _distNm(m) { return Math.hypot(m.dest.x - m.origin.x, m.dest.y - m.origin.y) / 1852;
  }

  frame(now) { const dt = Math.min(0.1, (now - this.lastT) / 1000 || 0.016); this.lastT = now; this.time += dt; this.input.updateLook(dt);

    if (this.input.hit('KeyM') && this.state === 'fly') { this.mapOpen = !this.mapOpen; this.audio.chirp(660, 0.05, 0.06); } if (this.input.hit('KeyH')) { this.helpOpen = !this.helpOpen; } if (this.input.hit('Escape')) { if (this.helpOpen) this.helpOpen = false;
      else if (this.mapOpen) this.mapOpen = false;
      else if (this.state === 'fly') { this.state = 'pause'; }
      else if (this.state === 'pause') { this.state = 'fly'; }
      else if (this.state === 'brief') { this.state = 'menu'; }
      else if (this.state === 'select') { this.state = 'menu'; }
    }
    if (this.input.hit('KeyP') && this.state === 'fly') this.state = this.state === 'pause' ? 'fly' : 'pause';

    switch (this.state) {
      case 'menu': this._menuKeys(); break;
      case 'select': this._selectKeys(); break;
      case 'brief': this._briefKeys(); break;
      case 'debrief': if (this.input.hit('KeyN')) { this._parkAtAirport(this.home || AIRPORTS[0]); this.toBrief(); } else if (this.input.hit('Enter') || this.input.hit('Space')) { this.state = 'menu'; this._parkAtAirport(this.home || AIRPORTS[0]); } break;
      case 'fly': this._flyKeys(dt); break;
      case 'pause': break;
    }

    if (this.state !== 'pause' && this.state !== 'debrief' && this.state !== 'brief' && this.state !== 'select') { this._step(dt);
    }

    this._render(); this.input.endFrame();
  }

  _menuKeys() { if (this.input.hit('ArrowUp') || this.input.hit('KeyW')) { this.menuHot = (this.menuHot + 2) % 3; this.audio.chirp(520, 0.04, 0.05); } if (this.input.hit('ArrowDown') || this.input.hit('KeyS')) { this.menuHot = (this.menuHot + 1) % 3; this.audio.chirp(520, 0.04, 0.05); } if (this.input.hit('Enter') || this.input.hit('Space')) { const it = this.menuItems[this.menuHot]; this.audio.chirp(760, 0.07, 0.08); if (it.action === 'select') this.state = 'select';
      else if (it.action === 'brief') this.toBrief();
      else if (it.action === 'help') this.helpOpen = true;
    }
    this.menuItems.forEach((it, i) => { it.hot = i === this.menuHot; });
  }

  _selectKeys() { if (this.input.hit('ArrowLeft') || this.input.hit('KeyA')) { this.acIndex = (this.acIndex + AIRCRAFT.length - 1) % AIRCRAFT.length; this.audio.chirp(500, 0.04, 0.05); } if (this.input.hit('ArrowRight') || this.input.hit('KeyD')) { this.acIndex = (this.acIndex + 1) % AIRCRAFT.length; this.audio.chirp(500, 0.04, 0.05); } if (this.input.hit('Enter') || this.input.hit('Space')) { this._newAircraft(this.acIndex); this._parkAtAirport(this.home || AIRPORTS[2] || AIRPORTS[0]); this.state = 'menu'; this.menuHot = 1; this.audio.chirp(760, 0.07, 0.08);
    }
  }

  _briefKeys() { if (this.input.hit('Tab')) { const types = ['courier', 'rescue', 'medevac', 'supply', 'freight', 'charter']; const cur = this.missions.active ? types.indexOf(this.missions.active.kind) : 0; const origin = this.missions.active ? this.missions.active.origin : (this.home || AIRPORTS[0]); this.missions.abort(); this.missions.generate(origin, types[(cur + 1) % types.length], this.ac); this.audio.chirp(600, 0.05, 0.06);
    }
    if (this.input.hit('Enter') || this.input.hit('Space')) this.startSortie();
  }

  _flyKeys(dt) { const fm = this.fm, c = fm.controls; const ax = this.input.axes(dt); const fd = fm._flightData || {}; const hdg = fd.heading || 0; const altM = fm.pos[2]; const apOut = this.ap.update(fm, dt, hdg, altM, fd.vs || 0, fd.ias ? fd.ias * 1.944 : 0); c.ail = clamp(ax.ail + apOut.ail, -1, 1); c.ele = clamp(ax.ele + apOut.ele, -1, 1); c.rud = clamp(ax.rud + apOut.rud, -1, 1); c.thr = clamp(c.thr + this.input.throttleRate(dt), 0, 1); if (this.input.hit('KeyF')) { const n = this.ac.flapSettings.length; const fi = Math.round(c.flaps * (n - 1) / 3); const nf = clamp(fi + (this.input.down('ShiftLeft') ? -1 : 1), 0, n - 1); c.flaps = (nf / (n - 1)) * 3; this.audio.chirp(440, 0.05, 0.07);
    }
    if (this.input.hit('KeyG')) { c.gear = !c.gear; this.msgs.push({ text: c.gear ? 'Gear down' : 'Gear up', t: 3, sev: 'info' }); this.audio.chirp(c.gear ? 520 : 392, 0.08, 0.08); }
    c.brakes = this.input.down('KeyB'); if (this.input.down('BracketLeft')) c.trim = clamp(c.trim - dt * 0.8, -1, 1); if (this.input.down('BracketRight')) c.trim = clamp(c.trim + dt * 0.8, -1, 1); if (this.input.down('Semicolon')) c._mixture = clamp((c._mixture ?? 0.8) - dt * 0.5, 0.2, 1); if (this.input.down('Quote')) c._mixture = clamp((c._mixture ?? 0.8) + dt * 0.5, 0.2, 1); if (this.input.hit('KeyV')) { const order = ['cockpit', 'cockpitR', 'chase', 'tower']; const nv = order[(order.indexOf(this.view) + 1) % order.length]; this.view = nv; this.rightSeat = nv === 'cockpitR'; if (nv === 'cockpit') this.input.resetLook(); this.audio.chirp(600, 0.05, 0.06);
    }
    if (this.input.hit('KeyE')) { const r = this.missions.interact(fm); if (r === 'delivered') { this._pendingComplete = true; this._missionDoneTimer = 0.1; this.msgs.push({ text: 'Delivered — signing the contract', t: 5, sev: 'good' }); } else if (r) this.msgs.push({ text: r, t: 6, sev: 'info' }); else this.msgs.push({ text: 'Nothing to load here — follow the objective', t: 4, sev: 'caution' }); }
    if (this.input.hit('KeyJ') && this.missions.active && this.missions.active.kind === 'supply' && !this.missions.active.dropped) { this.fm.cargo = 0; this.missions.active.dropped = true; this.msgs.push({ text: 'Cargo away', t: 4, sev: 'info' }); this.audio.chirp(700, 0.1, 0.09);
    }
    if (this.input.hit('KeyO')) { for (const a of this.atc.talk(this._atcCtx())) this.msgs.push({ text: (a.who === 'atc' ? 'ATC: ' : 'YOU: ') + a.text, t: 9, sev: a.sev }); this.audio.chirp(980, 0.06, 0.06); }
    if (this.input.hit('Digit1')) { this.ap.engageHDG(hdg); this.msgs.push({ text: 'AP1 HDG', t: 2.5, sev: 'info' }); }
    if (this.input.hit('Digit2')) { this.ap.engageALT(altM); this.msgs.push({ text: 'AP2 ALT', t: 2.5, sev: 'info' }); }
    if (this.input.hit('Digit3')) { this.ap.engageVS(0); this.msgs.push({ text: 'AP2 VS 0', t: 2.5, sev: 'info' }); }
    if (this.input.hit('Digit0')) { this.ap.disconnect(); this.msgs.push({ text: 'AP off', t: 2.5, sev: 'info' }); }
  }

  _step(dt) { const fm = this.fm; const alt = fm.pos[2]; const wx = this.weather.sample(fm.pos[0], fm.pos[1], alt); const isaV = isa(alt); const pk = this.weather.precipKind(fm.pos[0], fm.pos[1], alt); this.env = { windX: wx.windX, windY: wx.windY, turb: wx.turb, rho: isaV.rho, tempC: wx.temp, qnh: wx.qnh, vis: wx.vis, cover: wx.cover, precip: wx.precip, storm: wx.storm, precipKind: pk, ceiling: wx.ceiling,
    }; this.acc += dt; let n = 0;
    while (this.acc >= DT && n < 10) { fm.step(DT, this.env); this.acc -= DT; n++; this.simTime += DT; if (fm.crashed) break;
    }
    if (n >= 10) this.acc = 0; this.weather.update(dt);

    if (this.state === 'fly') { for (const a of this.atc.update(this._atcCtx(), dt)) this.msgs.push({ text: 'ATC: ' + a.text, t: 9, sev: a.sev }); const evs = this.missions.update(fm); for (const e of evs) { if (e.type === 'phase') this.msgs.push({ text: e.text, t: 7, sev: 'info' }); if (e.type === 'drop') this.msgs.push({ text: e.text, t: 6, sev: 'info' }); if (e.type === 'complete') { this._pendingComplete = true; this.msgs.push({ text: 'Mission complete — recovering at ' + (fm.groundedOn ? fm.groundedOn.id : 'field'), t: 8, sev: 'good' }); this.audio.chirp(880, 0.15, 0.1); this._missionDoneTimer = 1.2;
        }
        if (e.type === 'timeout') this.msgs.push({ text: 'TIME — mission failed', t: 8, sev: 'warn' });
      }
      if (this._missionDoneTimer !== undefined) { this._missionDoneTimer -= dt; if (this._missionDoneTimer <= 0 && fm.onGround) { this._missionDoneTimer = undefined; const m = this.missions.active; if (m && this._pendingComplete) { const landing = this.missions.scoreLanding(fm, fm.groundedOn); const pay = this.missions.completeReward(fm, landing, this._distNm(m)); this._lastPay = pay; this._lastLanding = landing; this.msgs.push({ text: `Contract paid: $${pay}`, t: 6, sev: 'good' });
          }
          this._pendingComplete = false; this.endSortie(false);
        }
      }
    }

    this._gpws(dt); for (const m of this.msgs) m.t -= dt; this.msgs = this.msgs.filter((m) => m.t > 0); for (const c of this.calls) c.t -= dt; this.calls = this.calls.filter((c) => c.t > 0);

    this._updateContrails(dt);

    if (fm.crashed && this.state === 'fly') { this.endSortie(true);
    }

    const fd = fm._flightData || {}; this.audio.update(fd, fm.controls.thr, fm.stalled, fm.onGround, this.view === 'cockpit' || this.view === 'cockpitR'); setPrecipTime(this.time);
  }

  _atcCtx() { const m = this.missions.active; return { fm: this.fm, wxOrigin: m ? this.weather.stationBrief(m.origin) : null, wxDest: m ? this.weather.stationBrief(m.dest) : null }; }

  _gpws(dt) { const fm = this.fm, fd = fm._flightData || {}; const terr = heightAt(fm.pos[0], fm.pos[1]); const agl = fm.pos[2] - terr; const ias = fd.ias || 0; const push = (text, sev, t = 2.2) => { if (!this.calls.some((c) => c.text === text)) this.calls.push({ text, sev, t });
    }; if (fm.stalled && !fm.onGround) push('STALL', 'warn', 1.2); if (agl < 120 && (fd.vs || 0) < -1 && !fm.onGround) { const hdg = (fd.heading || 0) * DEG; const ax = fm.pos[0] + Math.sin(hdg) * 400, ay = fm.pos[1] + Math.cos(hdg) * 400; const ahead = heightAt(ax, ay); if (fm.pos[2] + (fd.vs || 0) * 8 < ahead + 60) push('TERRAIN — PULL UP', 'warn', 1.6);
      else push('TOO LOW', 'caution', 1.4);
    }
    if (agl < 60 && !fm.onGround && !fm.controls.gear) push('TOO LOW — GEAR', 'warn', 1.6); if (fm.fuel < this.ac.fuelCap * 0.12 && !fm.onGround) push('FUEL LOW', 'caution', 3); if (fm.onGround && fm.groundedOn === 'water' && fm.ac.gearType !== 'float' && ias > 30) push('DITCHING', 'warn', 2);
  }

  _updateContrails(dt) { const fm = this.fm; const fd = fm._flightData || {}; const agl = fm.pos[2] - heightAt(fm.pos[0], fm.pos[1]); const humid = this.env ? this.env.cover : 0; if (agl > 2600 && humid < 0.55 && (fd.ias || 0) > 40 && !fm.onGround) { const q = fm.q; for (const side of [-1, 1]) { const bx = -fm.ac.fuselageLen * 0.15, by = side * fm.ac.span / 2, bz = 0; const w = q[0], x = q[1], y = q[2], z = q[3]; const tx = 2 * (y * bz - z * by), ty = 2 * (z * bx - x * bz), tz = 2 * (x * by - y * bx); const wx = fm.pos[0] + bx + w * tx + (y * tz - z * ty); const wy = fm.pos[1] + by + w * ty + (z * tx - x * tz); const wz = fm.pos[2] + bz + w * tz + (x * ty - y * tx); this.contrails.push({ x: wx, y: wy, z: wz, age: 0, side });
      }
    }
    for (const p of this.contrails) p.age += dt; this.contrails = this.contrails.filter((p) => p.age < 14); if (this.contrails.length > 240) this.contrails.splice(0, this.contrails.length - 240);
  }

  _updateCamera() { const fm = this.fm, cam = this.cam; if (this.state === 'menu' || this.state === 'select' || this.state === 'brief') { const q = fm.q; let fx = 1 - 2 * (q[2] * q[2] + q[3] * q[3]), fy = 2 * (q[1] * q[2] + q[0] * q[3]); let rx = 2 * (q[1] * q[2] - q[0] * q[3]), ry = 1 - 2 * (q[1] * q[1] + q[3] * q[3]); const fl = Math.hypot(fx, fy) || 1, rl = Math.hypot(rx, ry) || 1; fx /= fl; fy /= fl; rx /= rl; ry /= rl; const side = (SUN_DIR[0] * rx + SUN_DIR[1] * ry) >= 0 ? 1 : -1; const menuCam = this.state === 'menu'; const bx = -fx * (menuCam ? 19 : 32) + rx * side * (menuCam ? 11 : 9), by = -fy * (menuCam ? 19 : 32) + ry * side * (menuCam ? 11 : 9), bz = (menuCam ? 3.4 : 6.8) + Math.sin(this.time * 0.07) * 0.5; cam.lookAt(fm.pos[0] + bx, fm.pos[1] + by, fm.pos[2] + bz, fm.pos[0] + fx * 5, fm.pos[1] + fy * 5, fm.pos[2] + 1.2); return;
    }
    if (this.view === 'tower') { const ap = this.missions.active ? this.missions.active.origin : (this.home || AIRPORTS[0]); const hdg = ap.heading * DEG; const tx = ap.x - Math.sin(hdg) * (ap.rwLen * 0.5 + 120); const ty = ap.y - Math.cos(hdg) * (ap.rwLen * 0.5 + 120); const tz = heightAt(tx, ty) + 9; if (!this._towerPos) this._towerPos = [tx, ty, tz]; cam.lookAt(this._towerPos[0], this._towerPos[1], this._towerPos[2], fm.pos[0], fm.pos[1], fm.pos[2]); return;
    }
    if (this.view === 'chase') { const q = fm.q; const f = [1 - 2 * (q[2] * q[2] + q[3] * q[3]), 2 * (q[1] * q[2] + q[0] * q[3]), 2 * (q[1] * q[3] - q[0] * q[2])]; const back = 13 + Math.min(10, (fm._flightData?.ias || 0) * 0.05); const sl = Math.hypot(f[0], f[1]) || 1; const tx = fm.pos[0] - f[0] * back + (f[1] / sl) * 4.6, ty = fm.pos[1] - f[1] * back - (f[0] / sl) * 4.6, tz = fm.pos[2] - f[2] * back + 3.2; if (!this.chasePos) this.chasePos = [tx, ty, tz]; const k = 1 - Math.exp(-this._lastDt * 4); this.chasePos[0] = lerp(this.chasePos[0], tx, k); this.chasePos[1] = lerp(this.chasePos[1], ty, k); this.chasePos[2] = lerp(this.chasePos[2], tz, k); cam.lookAt(this.chasePos[0], this.chasePos[1], this.chasePos[2], fm.pos[0] + f[0] * 30, fm.pos[1] + f[1] * 30, fm.pos[2] + f[2] * 30 + 1); return;
    }
    const right = this.view === 'cockpitR'; const eye = eyePosition(fm.ac, right); const w = fm.q[0], x = fm.q[1], y = fm.q[2], z = fm.q[3]; const bx = eye[0], by = eye[1], bz = eye[2]; const tx = 2 * (y * bz - z * by), ty = 2 * (z * bx - x * bz), tz = 2 * (x * by - y * bx); const ex = fm.pos[0] + bx + w * tx + (y * tz - z * ty); const ey = fm.pos[1] + by + w * ty + (z * tx - x * tz); const ez = fm.pos[2] + bz + w * tz + (x * ty - y * tx); cam.setFromQuat(ex, ey, ez, fm.q, this.input.lookYaw, this.input.lookPitch - 0.38);
  }

  _lastDt = 0.016;

  _buildUI() { const fm = this.fm, fd = fm._flightData || {}; const hdg = fd.heading || 0; const velH = Math.hypot(fm.vel[0], fm.vel[1]); const trk = velH > 2 ? ((Math.atan2(fm.vel[0], fm.vel[1]) * 180 / Math.PI) % 360 + 360) % 360 : hdg; const crab = wrapPi180(hdg - trk); const m = this.missions.active; const dest = this.ap.navTarget || (m ? m.dest : null); const vspeedsNow = vspeeds(this.ac, fm.weightN, this.env ? this.env.rho : RHO0); const apText = this.ap.annunciation; const pos = fm.pos; const airports = AIRPORTS.map((a) => { const d = Math.hypot(a.x - pos[0], a.y - pos[1]); return { x: a.x, y: a.y, id: a.id, name: a.name, kind: a.kind, d, label: (m && (m.dest === a || m.origin === a)) || d < 28000 ? a.id : null, active: m && (m.dest === a || m.origin === a) };
    }).filter((a) => a.d < 120000); const route = m ? [{ x: m.origin.x, y: m.origin.y, label: m.origin.id }, { x: m.dest.x, y: m.dest.y, label: m.dest.id }] : null; const missionLine = m ? `${m.title}: ${m.phase === 'pickup' ? 'return to ' + m.origin.id : 'deliver to ' + m.dest.id} (${(Math.hypot((dest ? dest.x : pos[0]) - pos[0], (dest ? dest.y : pos[1]) - pos[1]) / 1852).toFixed(0)} nm)` : ''; const msgs = this.msgs.map((mm) => ({ text: mm.text, sev: mm.sev === 'warn' ? 'warn' : mm.sev === 'good' ? 'info' : 'caution', t: mm.t })); this.ui = { fd, altM: pos[2], qnh: this.env ? this.env.qnh : 1013, fuel: fm.fuel, vs0: vspeedsNow.vs0 * 1.944, vs: vspeedsNow.vs * 1.944, greenArc: [vspeedsNow.vs * 1.944 * 1.1, Math.min(this.ac.vne * 0.8, 140)], trk, crab, selHdg: this.ap.ap1 === 1 ? this.ap._hdgBug : hdg, apText, destXY: dest ? [dest.x, dest.y] : null, destName: dest ? (dest.id || dest.name) : null, destAltM: dest ? heightAt(dest.x, dest.y) : null, airports, pos: [pos[0], pos[1]], route, activeAp: m ? m.dest.id : null, briefs: null, mapRange: 60, cells: this.weather.cells, com1: this.atc.freq, nav1: '113.900', xpdr: this.atc.squawk, atc: this.atc.banner(), calls: this.calls.concat(msgs), missionLine, objective: this.missions.objective(fm), earnings: this.missions.completed.reduce((a, c) => a + c.pay, 0), contracts: this.missions.completed.length, time: this.simTime, viewLabel: this.view.toUpperCase(), reticle: this.view === 'tower', clock: formatTime(this.weather.time), heading: hdg,
    };
  }

  _render() { const ctx = this.ctx, w = this.w, h = this.h; this._lastDt = 1 / 60; this._updateCamera(); this._buildUI(); const cam = this.cam; const env = this.env || { vis: 40000, cover: 0.3, turb: 0, windX: 0, windY: 0, precip: 0, precipKind: 'none', qnh: 1013, tempC: 10, storm: 0 };

    if (this.mapOpen && this.state === 'fly') { drawWeatherMap(ctx, w, h, this.ui, this.time); return;
    }
    if (this.helpOpen) { this._renderWorld(ctx, env, false); drawHelp(ctx, w, h); return;
    }

    switch (this.state) {
      case 'menu': this._renderWorld(ctx, env, false); drawMenu(ctx, w, h, { menuItems: this.menuItems }); break;
      case 'select': this._renderWorld(ctx, env, false); drawAircraftSelect(ctx, w, h, { selIndex: this.acIndex }); break;
      case 'brief': this._renderWorld(ctx, env, false); drawBriefing(ctx, w, h, { mission: this.missions.active, acName: this.ac.name, distNm: this.missions.active ? this._distNm(this.missions.active).toFixed(0) : '—',
        }); break;
      case 'pause': this._renderWorld(ctx, env, true); drawPause(ctx, w, h); break;
      case 'debrief': drawDebrief(ctx, w, h, { debrief: this.debrief, crashed: this.fm && this.fm.crashed, crashReason: this.debrief ? this.debrief.result : '' }); break;
      case 'fly': this._renderWorld(ctx, env, true); break;
    }
  }

  _renderWorld(ctx, env, inGame) { const w = this.w, h = this.h, cam = this.cam; drawSky(ctx, cam, w, h, env, this.time); drawClouds(ctx, cam, w, h, env, this.time, env.vis); drawTerrain(ctx, cam, w, h, env, this.time, 1); drawAirports(ctx, cam, w, h, env, this.time, this.view !== 'cockpit' && this.view !== 'cockpitR'); drawTrees(ctx, cam, w, h, env, this.time); drawRaptors(ctx, cam, this.time); if (this.contrails.length) { const pts = this.contrails.map((p) => ({ x: p.x, y: p.y, z: p.z, age: p.age, width: 2.2, alpha: clamp(0.5 * (1 - p.age / 14), 0, 0.5),
      })); drawContrailSegments(ctx, cam, pts);
    }
    drawPrecip(ctx, cam, w, h, env, 1 / 60, this.view === 'cockpit' || this.view === 'cockpitR'); const menus = this.state === 'menu' || this.state === 'select' || this.state === 'brief'; const isCockpit = (this.view === 'cockpit' || this.view === 'cockpitR') && !menus; if (inGame && this.ui && this.ui.objective) { const o = this.ui.objective; const bp = cam.project(o.x, o.y, heightAt(o.x, o.y)); if (bp && bp[2] < 90000) { const bh = Math.max(26, Math.min(190, 90000 / bp[2])); const bg = ctx.createLinearGradient(0, bp[1] - bh, 0, bp[1]); bg.addColorStop(0, 'rgba(255,207,90,0)'); bg.addColorStop(1, 'rgba(255,207,90,0.38)'); ctx.fillStyle = bg; ctx.fillRect(bp[0] - 3, bp[1] - bh, 6, bh); ctx.strokeStyle = 'rgba(255,207,90,0.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(bp[0], bp[1], Math.max(10, bh * 0.35), Math.max(4, bh * 0.12), 0, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = '#ffcf5a'; ctx.font = '700 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`${o.distNm.toFixed(0)} nm`, bp[0], bp[1] - bh - 6); } }
    if (!isCockpit) { drawAircraft(ctx, cam, this.fm, env, this.time, { heightAt }); drawGroundCrew(ctx, cam, this.fm, this.time);
    }
    if (isCockpit && inGame) { const t = computePanelTransform(cam, this.fm, this.view === 'cockpitR'); drawCockpitShell(ctx, cam, this.fm, this.ac, this.view === 'cockpitR', t && t.body); drawCowling(ctx, cam, this.fm, this.ac); if (t) drawPanel(ctx, t, this.ui, this.fm); drawYoke(ctx, w, h, this.fm); const rg = ctx.createLinearGradient(0, 0, w * 0.7, h * 0.5); rg.addColorStop(0, 'rgba(200,220,240,0.05)'); rg.addColorStop(0.4, 'rgba(200,220,240,0.0)'); rg.addColorStop(1, 'rgba(200,220,240,0.03)'); ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
    }
    if (inGame && this.state === 'fly') { if (isCockpit) drawCockpitWarnings(ctx, w, h, this.ui);
      else drawHUD(ctx, w, h, this.ui);
    } else if (this.state === 'menu' || this.state === 'select' || this.state === 'brief') {
    } else if (this.state === 'pause') { drawHUD(ctx, w, h, this.ui);
    }
    drawGrain(ctx, w, h, 0.045); drawVignette(ctx, w, h, 0.30);
  }

  renderOnce() { this._render(); }
  stepOnce(dt = 1 / 60) { this._lastDt = dt; this.time += dt; this.weather.update(dt); const fm = this.fm; const alt = fm.pos[2]; const wx = this.weather.sample(fm.pos[0], fm.pos[1], alt); const isaV = isa(alt); this.env = { windX: wx.windX, windY: wx.windY, turb: wx.turb, rho: isaV.rho, tempC: wx.temp, qnh: wx.qnh, vis: wx.vis, cover: wx.cover, precip: wx.precip, storm: wx.storm, precipKind: this.weather.precipKind(fm.pos[0], fm.pos[1], alt), ceiling: wx.ceiling }; fm.step(dt, this.env); this._gpws(dt); this._updateContrails(dt); setPrecipTime(this.time);
  }
}

function drawContrailSegments(ctx, cam, pts) { const bySide = [[], []]; for (const p of pts) bySide[p.side === undefined ? 0 : (p.side < 0 ? 0 : 1)].push(p); for (const arr of bySide) { for (let i = 1; i < arr.length; i++) { const a = arr[i - 1], b = arr[i]; const pa = cam.project(a.x, a.y, a.z); const pb = cam.project(b.x, b.y, b.z); if (!pa || !pb) continue; const al = Math.min(a.alpha, b.alpha); if (al <= 0.01) continue; ctx.strokeStyle = `rgba(228,236,244,${al})`; ctx.lineWidth = Math.max(0.7, (a.width + b.width) * 0.4 / Math.min(pa[2], pb[2]) * 260); ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
    }
  }
}
