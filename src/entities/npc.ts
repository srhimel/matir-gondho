// Villagers follow a timetable; animals follow their stomachs.
import * as THREE from 'three';
import { clamp, damp, rng, wrapAngle } from '../core/util.ts';
import { CAST, makeCast, person, type Puppet } from '../assets/characters.ts';
import { give } from './hold.ts';
import { asset } from '../assets/registry.ts';
import * as A from '../assets/animals.ts';
import { ox } from '../assets/animals.ts';
import * as P from '../assets/props.ts';
import type { Act, Person, Spot } from '../content/people.ts';
import type { Village } from '../world/village.ts';
import { PLOUGH_PLOT, WATER_Y, shore } from '../world/map.ts';
import { Actor } from './actor.ts';

export class Npc extends Actor {
  who: Person; spot: Spot; line = 0; busy = false; /** Set by a mission to take the villager over. */ hired = false; gone = false;
  private wait = 0; private prop: THREE.Object3D | null = null; private propId = ''; private r: ReturnType<typeof rng>; settled = false; private n = 0; private left = 0;
  constructor(who: Person, v: Village, hour: number) {
    super(who.change ? person({ ...CAST[who.id].look, ...who.change }, true) : makeCast(who.id), v); this.who = who; const key = who.key ?? who.id; this.r = rng(key.length * 97 + key.charCodeAt(0) + key.charCodeAt(key.length - 1) * 7); this.spot = this.at(hour); this.gone = !!this.spot.away; this.n = this.spot.acts ? Math.floor(this.r() * this.spot.acts.length) : 0; this.gait.stride = this.puppet.height > 1.45 ? 1.6 : 1.45; this.settle(true);
  }
  /** Set by the game each frame. */
  static raining = false;
  private at(h: number) { if (Npc.raining && this.who.shelter) return this.who.shelter; let s = this.who.spots[this.who.spots.length - 1]; for (const q of this.who.spots) if (h >= q.h) s = q; return s; }
  /** The small job in hand, if this hour has any. */
  get act(): Act | null { return this.spot.acts?.[this.n % this.spot.acts.length] ?? null; }
  /** Where they are meant to be right now, and how they stand there. */
  get here(): { x: number; z: number; yaw: number; pose?: string; seat?: number; hold?: string } { const s = this.spot, a = this.act; return a ? { x: a.x, z: a.z, yaw: a.yaw ?? s.yaw, pose: a.pose, seat: a.seat, hold: a.hold } : { x: s.x, z: s.z, yaw: s.yaw, pose: s.pose, seat: s.seat, hold: s.prop }; }
  /** The effect the world should add, while they are really at it. */
  get fx() { return this.settled && !this.hired && !this.busy && !this.moving && !this.gone ? this.act?.fx : undefined; }
  private settle(jump = false) { const s = this.here; if (jump) { this.path = []; this.onArrive = undefined; this.speed = 0; this.place(s.x, s.z, s.yaw); } this.goalYaw = s.yaw; this.settled = true; this.lift = s.seat ?? 0; this.setProp(s.hold ?? ''); this.gait.idle = s.pose ?? 'idle'; this.left = (this.act?.sec ?? 10) * (0.85 + this.r() * 0.3); }
  private go(pace = 1.5) { const s = this.here; this.settled = false; this.lift = 0; this.gait.idle = 'idle'; if ((s.hold ?? '') !== this.propId) this.setProp(''); if (Math.hypot(s.x - this.pos.x, s.z - this.pos.z) < 0.35) this.settle(); else this.goTo(s.x, s.z, pace, () => this.settle()); }
  /** Leave this job for the next one. */
  next() { const a = this.spot.acts; if (!a) return; this.n = (this.n + 1) % a.length; this.path = []; this.go(this.act!.pace ?? 1.45); }
  /** Give the villager back to their timetable: they walk to where they should be. */
  goHome(pace = 1.5) { this.hired = false; this.puppet.face('calm'); this.go(pace); }
  private setProp(id: string) { if (id === this.propId) return; this.prop?.removeFromParent(); this.prop = null; this.propId = id; if (!id) return; const held = give(this.puppet, id); if (held) { this.prop = held; return; } const o = asset(id).make().root; if (id === 'rod') this.puppet.hold(o, 'handR', [0, -0.05, 0.05], [1.15, 0, 0]); else { o.position.set(0.95, 0, 0.1); this.root.add(o); } this.prop = o; }
  /** A mission borrows this villager: empty hands, standing, going nowhere. */
  take(x?: number, z?: number, yaw?: number, pose = 'idle') { this.hired = true; this.path = []; this.onArrive = undefined; this.root.rotation.x = 0; this.lift = 0; this.speed = 0; this.gait.walk = 'walk'; this.gait.run = 'run'; this.gait.idle = pose; this.setProp(''); this.puppet.look = undefined; if (x !== undefined && z !== undefined) this.place(x, z, yaw ?? this.yaw); return this; }
  /** Called when a small job begins with something to say. */
  static onSay?: (n: Npc, w: [string, string]) => void;
  tick(dt: number, hour: number, player: THREE.Vector3, near: boolean) {
    if (this.hired && this.propId) this.setProp(''); const far = !near || !!this.who.still;
    if (!this.hired) {
      const s = this.at(hour), was = this.gone, linger = !!s.away && !was && near && Math.hypot(player.x - this.pos.x, player.z - this.pos.z) < 40 && hour < s.h + 1.2; // nobody melts away in plain sight
      if (s !== this.spot && !this.busy && !linger) { this.spot = s; this.gone = !!s.away; this.n = 0; if (far || was || this.gone) this.settle(true); else this.go(1.7); }
      else if (this.settled && s.acts && !this.busy && !this.moving && (this.left -= dt) < 0) { this.n = (this.n + 1) % s.acts.length; if (!near) this.settle(true); else this.go(this.act!.pace ?? 1.45); if (this.act!.say && near) Npc.onSay?.(this, this.act!.say); }
      if (this.settled && s.roam && !this.busy && !this.moving && near && (this.wait -= dt) < 0) { this.wait = 3 + this.r() * 6; const a = this.r() * 6.28, d = this.r() * s.roam, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; if (this.v.nav.walkable(x, z)) this.goTo(x, z, this.puppet.height < 1.3 && this.r() < 0.4 ? 3.6 : 1.2); }
    }
    const dx = player.x - this.pos.x, dz = player.z - this.pos.z, d = Math.hypot(dx, dz), yaw = wrapAngle(Math.atan2(dx, dz) - this.yaw), idle = this.gait.idle === 'idle' || this.gait.idle === 'floor' || this.gait.idle === 'sit'; this.puppet.look = d < 5 && Math.abs(yaw) < 1.9 && !this.moving && (idle || this.busy) ? { yaw: clamp(yaw, -1, 1) * 0.85, pitch: clamp((this.puppet.height - 1.25) * 0.5, -0.1, 0.25) } : undefined;
    this.root.visible = d < 75 && !(this.gone && !this.hired); this.update(near ? dt : Math.min(dt, 0.05), d < 48 && this.root.visible);
  }
}

/** Father, two oxen and the plough working down the rows: the morning view from the road. */
export class PloughTeam {
  /** A mission has the reins: it sets x, z, yaw and calls pose() itself. */
  driven = false; /** Oxen standing loose before they are yoked: [x, z, yaw]. */ loose: ([number, number, number] | null)[] = [null, null];
  group = new THREE.Group(); oxen: Puppet[]; active = false; private s = 0; private dir = 1; private row = 0; private v: Village; private plough: THREE.Group; private yoke: THREE.Group; x = 0; z = 0; yaw = Math.PI / 2;
  /** Where the share cuts the earth. */
  tip: readonly [number, number] = [0, 0];
  constructor(v: Village) { this.v = v; this.oxen = [ox(false), ox(true)]; this.plough = P.plough().build(); this.yoke = P.yoke().build(); this.group.add(...this.oxen.map((o) => o.group), this.plough, this.yoke); this.x = PLOUGH_PLOT.x0 + 3; }
  tick(dt: number, father: Npc | undefined, on: boolean) {
    if (this.driven) return;
    const p = PLOUGH_PLOT, x0 = p.x0 + 3.2, x1 = p.x1 - 3.2, len = x1 - x0, moving = on; if (moving) { this.s += dt * 0.62; if (this.s > len) { this.s = 0; this.dir *= -1; this.row = (this.row + 1) % 8; } }
    const tz = p.z0 + 2.4 + this.row, tx = this.dir > 0 ? x0 + this.s : x1 - this.s; this.z = damp(this.z || tz, tz, 1.4, dt); this.x = damp(this.x, tx, 3, dt); const gy = this.dir > 0 ? Math.PI / 2 : -Math.PI / 2; this.yaw += wrapAngle(gy - this.yaw) * (1 - Math.exp(-2.4 * dt)); this.pose(dt, moving, father && on && !father.hired && father.spot.pose === 'plough' ? father : undefined); if (father && !(on && !father.hired && father.spot.pose === 'plough')) { father.gait.walk = 'walk'; father.gait.stride = 1.6; }
  }
  pose(dt: number, moving: boolean, father?: Npc) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), at = (f: number, r: number) => [this.x + s * f + c * r, this.z + c * f - s * r] as const;
    this.oxen.forEach((o, i) => { const L = this.loose[i], [x, z] = L ?? at(1.15, i ? 0.52 : -0.52); o.group.position.set(x, this.v.y(x, z), z); o.group.rotation.y = L ? L[2] : this.yaw; o.speed = 0.62; o.play(L ? 'graze' : moving ? 'walk' : 'idle'); o.update(dt); });
    let [x, z] = at(-1.35, 0); this.plough.position.set(x, this.v.y(x, z) + 0.04, z); this.plough.rotation.y = this.yaw; [x, z] = at(1.55, 0); this.yoke.position.set(x, this.v.y(x, z) + 1.42, z); this.yoke.rotation.y = this.yaw;
    this.tip = at(-1.35, 0); if (father) { [x, z] = at(-2.15, 0); father.place(x, z, this.yaw); father.speed = moving ? 0.7 : 0; father.gait.walk = 'plough'; father.gait.stride = 1; }
  }
}

type Mode = 'idle' | 'eat' | 'go' | 'follow';
/** Hens, goats, the calf and Bhulu the dog. */
export class Critter extends Actor {
  /** Something else (the herd, a mission) is moving this animal. */
  hired = false;
  home: [number, number]; range: number; mode: Mode = 'idle'; leader: { pos: THREE.Vector3; speed?: number } | null = null; eat: string; shy: number; private t = Math.random() * 4; private r = Math.random; vRun: number;
  constructor(p: Puppet, v: Village, x: number, z: number, o: { range?: number; eat?: string; shy?: number; pace?: number; run?: number; r?: number; stride?: number }) { super(p, v); this.home = [x, z]; this.range = o.range ?? 4; this.eat = o.eat ?? 'graze'; this.shy = o.shy ?? 0; this.pace = o.pace ?? 0.7; this.vRun = o.run ?? 3; this.radius = o.r ?? 0.2; this.gait.stride = o.stride ?? 0.9; this.gait.runAt = this.pace * 2; if (!p.poses.run) this.gait.run = p.poses.flap ? 'flap' : 'walk'; this.place(x + (this.r() - 0.5) * 2, z + (this.r() - 0.5) * 2, this.r() * 6.28); }
  private tx = 0; private tz = 0;
  tick(dt: number, player: THREE.Vector3) {
    if (this.hired) return; const dx = this.pos.x - player.x, dz = this.pos.z - player.z, d = Math.hypot(dx, dz); this.root.visible = d < 60; if (d > 60 && !this.leader) return;
    if (this.leader) { const L = this.leader.pos, q = Math.hypot(L.x - this.pos.x, L.z - this.pos.z), stop = this.leader === (player as unknown) ? 1.5 : 1.3; if (q > stop + (this.speed > 0.2 ? 0 : 0.8)) this.walk((L.x - this.pos.x) / q, (L.z - this.pos.z) / q, q > 4 ? this.vRun : q > 2.2 ? Math.max(this.pace * 1.6, Math.min(this.vRun, (this.leader.speed ?? 1.5) * 1.05)) : this.pace, dt); else this.walk(0, 0, 0, dt); this.gait.idle = 'idle'; this.update(dt); return; }
    if (this.shy && d < this.shy) { this.walk(dx / d, dz / d, this.vRun, dt); this.mode = 'idle'; this.t = 1; this.update(dt); return; }
    if ((this.t -= dt) < 0) { const k = this.r(); this.mode = k < 0.45 ? 'eat' : k < 0.75 ? 'go' : 'idle'; this.t = 2 + this.r() * 5; if (this.mode === 'go') { const a = this.r() * 6.28, q = this.r() * this.range; this.tx = this.home[0] + Math.cos(a) * q; this.tz = this.home[1] + Math.sin(a) * q; } }
    if (this.mode === 'go') { const X = this.tx - this.pos.x, Z = this.tz - this.pos.z, q = Math.hypot(X, Z); if (q < 0.4) this.mode = 'eat'; else this.walk(X / q, Z / q, this.pace, dt); } else this.walk(0, 0, 0, dt); this.gait.idle = this.mode === 'eat' ? this.eat : 'idle'; this.update(dt);
  }
}

export class Ducks {
  group = new THREE.Group(); private d: { p: Puppet; x: number; z: number; yaw: number; off: number }[] = []; private t = 0;
  constructor() { for (let i = 0; i < 7; i++) { const p = A.duck(i % 3 === 1 ? 1 : 0); p.play('swim'); this.group.add(p.group); this.d.push({ p, x: -10 + i, z: 38, yaw: 1, off: i }); } }
  tick(dt: number, player: THREE.Vector3) { if (Math.hypot(player.x + 6, player.z - 36) > 60) { this.group.visible = false; return; } this.group.visible = true; this.t += dt * 0.09; for (const q of this.d) { const a = this.t - q.off * 0.085 - (q.off > 4 ? 2.4 : 0), R = 0.62 + Math.sin(a * 2.3) * 0.12, tx = -6 + Math.cos(a) * 16 * R + Math.sin(q.off * 5) * 0.4, tz = 37 + Math.sin(a) * 9 * R; if (shore(tx, tz) < -0.5) { const dx = tx - q.x, dz = tz - q.z; if (Math.hypot(dx, dz) > 0.02) q.yaw += wrapAngle(Math.atan2(dx, dz) - q.yaw) * Math.min(1, dt * 3); q.x += dx * Math.min(1, dt * 1.4); q.z += dz * Math.min(1, dt * 1.4); } q.p.group.position.set(q.x, WATER_Y, q.z); q.p.group.rotation.y = q.yaw; q.p.update(dt); } }
}

/** Birds feed on the ground, then burst up and settle elsewhere when Raju runs at them. */
export class Birds {
  group = new THREE.Group(); private b: { p: Puppet; pos: THREE.Vector3; from: THREE.Vector3; to: THREE.Vector3; t: number; air: boolean; idle: number; spots: number[][]; yaw: number }[] = []; private v: Village; onFlush?: (kind: string) => void;
  constructor(v: Village) {
    this.v = v; const add = (f: () => Puppet, n: number, spots: number[][]) => { for (let i = 0; i < n; i++) { const p = f(), s = spots[i % spots.length], pos = new THREE.Vector3(s[0] + Math.random() * 4 - 2, 0, s[1] + Math.random() * 4 - 2); pos.y = v.ground.y(pos.x, pos.z); this.group.add(p.group); this.b.push({ p, pos, from: pos.clone(), to: pos.clone(), t: 0, air: false, idle: Math.random() * 20, spots, yaw: Math.random() * 6 }); } };
    add(A.egret, 7, [[-60, -32], [-20, -31], [-58, -44], [-24, -46], [18, -52], [-6, 25], [68, 30], [-34, -33]]); add(A.myna, 8, [[-30, 18], [4, 12], [16, 5], [50, 18], [54, -36], [10, -40]]); add(A.crow, 4, [[-24, 14], [46, 12], [30, 4], [56, 20], [-34, 18]]);
  }
  tick(dt: number, player: THREE.Vector3, calm: boolean) {
    for (const b of this.b) {
      const d = Math.hypot(b.pos.x - player.x, b.pos.z - player.z); b.p.group.visible = d < 70; if (!b.air) { b.idle -= dt; if (b.idle < 0 || d < (calm ? 2 : 4.4)) { const s = b.spots[Math.floor(Math.random() * b.spots.length)]; b.from.copy(b.pos); b.to.set(s[0] + Math.random() * 5 - 2.5, 0, s[1] + Math.random() * 5 - 2.5); b.to.y = Math.max(WATER_Y, this.v.ground.y(b.to.x, b.to.z)); b.t = 0; b.air = true; if (d < 5) this.onFlush?.(b.p.height > 0.5 ? 'egret' : 'small'); } }
      if (b.air) { const L = b.from.distanceTo(b.to); b.t += (dt * (b.p.height > 0.5 ? 5.2 : 7)) / Math.max(4, L); if (b.t >= 1) { b.air = false; b.idle = 8 + Math.random() * 26; b.pos.copy(b.to); } else { const y0 = b.pos.x, z0 = b.pos.z; b.pos.lerpVectors(b.from, b.to, b.t); b.pos.y += Math.sin(b.t * Math.PI) * Math.min(9, 2.5 + L * 0.13); if (b.pos.x !== y0) b.yaw = Math.atan2(b.pos.x - y0, b.pos.z - z0); } }
      if (d < 70) { b.p.play(b.air ? 'fly' : Math.sin(b.idle * 0.7) > 0.2 ? 'peck' : 'idle'); b.p.group.position.copy(b.pos); b.p.group.rotation.y = b.yaw; b.p.update(dt); }
    }
  }
}

/** A football you can kick anywhere. */
export class Ball {
  mesh = P.football().build(); pos: THREE.Vector3; vel = new THREE.Vector3(); private v: Village; onKick?: (power: number) => void; onSplash?: () => void; home: [number, number];
  constructor(v: Village, x: number, z: number) { this.v = v; const m = this.mesh.children[0] as THREE.Mesh; m.geometry.translate(0, -0.15, 0); m.position.y = 0.15; this.home = [x, z]; this.pos = new THREE.Vector3(x, v.y(x, z), z); this.mesh.position.copy(this.pos); }
  /** Raju's feet move the ball; off during a match, which has its own rules. */
  feet = true;
  private ax = new THREE.Vector3(); private q = new THREE.Quaternion();
  reset() { this.pos.set(this.home[0], this.v.y(...this.home), this.home[1]); this.vel.set(0, 0, 0); this.mesh.position.copy(this.pos); }
  kick(dx: number, dz: number, p: number, up = 0.3) { this.vel.set(dx * p, p * up, dz * p); this.onKick?.(p); }
  tick(dt: number, player: Actor) {
    const dx = this.pos.x - player.pos.x, dz = this.pos.z - player.pos.z, d = Math.hypot(dx, dz); if (this.feet && d < 0.5 && this.pos.y < player.pos.y + 0.7) { const s = Math.max(1.4, player.speed); if (this.vel.x * dx + this.vel.z * dz < s * d) { const f = 0.55, X = (dx / (d || 1)) * (1 - f) + Math.sin(player.yaw) * f, Z = (dz / (d || 1)) * (1 - f) + Math.cos(player.yaw) * f; this.kick(X, Z, s * (player.speed > 3.4 ? 1.95 : 1.4), player.speed > 3.4 ? 0.3 : 0.05); } }
    if (this.vel.lengthSq() < 0.0004) return; const g = this.v.y(this.pos.x, this.pos.z), wet = WATER_Y > g; this.vel.y -= 9.8 * dt; this.pos.addScaledVector(this.vel, dt);
    const t = { x: this.pos.x, z: this.pos.z }; if (this.pos.y < g + 2.2 && this.v.solid.resolve(t, 0.16)) { const nx = t.x - this.pos.x, nz = t.z - this.pos.z, l = Math.hypot(nx, nz) || 1, dot = (this.vel.x * nx + this.vel.z * nz) / l; if (dot < 0) { this.vel.x -= (1.6 * dot * nx) / l; this.vel.z -= (1.6 * dot * nz) / l; } this.pos.x = t.x; this.pos.z = t.z; }
    const fl = Math.max(this.v.y(this.pos.x, this.pos.z), WATER_Y - 0.1); if (this.pos.y < fl) { this.pos.y = fl; if (wet && this.vel.y < -1.5) this.onSplash?.(); this.vel.y = Math.abs(this.vel.y) > 0.8 && !wet ? -this.vel.y * 0.52 : 0; const k = Math.exp(-(wet ? 3 : 1.05) * dt * 1.4); this.vel.x *= k; this.vel.z *= k; if (Math.hypot(this.vel.x, this.vel.z) < 0.06 && Math.abs(this.vel.y) < 0.1) this.vel.set(0, 0, 0); }
    if (wet && this.pos.distanceTo(player.pos) > 25) this.reset(); this.mesh.position.copy(this.pos); const c = this.mesh.children[0]; const sp = Math.hypot(this.vel.x, this.vel.z); if (sp > 0.01) { this.ax.set(this.vel.z / sp, 0, -this.vel.x / sp); c.quaternion.premultiply(this.q.setFromAxisAngle(this.ax, (sp * dt) / 0.15)); }
  }
}
