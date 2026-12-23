// Anything that walks: position, facing, collision, path following, pose.
import * as THREE from 'three';
import { clamp, damp, dampAngle } from '../core/util.ts';
import type { Puppet } from '../assets/characters.ts';
import type { Village } from '../world/village.ts';
import { BOUNDS } from '../world/map.ts';

export class Actor {
  pos = new THREE.Vector3(); yaw = 0; goalYaw = 0; speed = 0; radius = 0.3; puppet: Puppet; root: THREE.Group; ghost = false;
  /** Poses used for standing, walking and running. */
  gait = { idle: 'idle', walk: 'walk', run: 'run', runAt: 3.4, stride: 2 };
  path: [number, number][] = []; pace = 1.5; onArrive?: () => void; lift = 0;
  protected v: Village;
  constructor(p: Puppet, v: Village) { this.puppet = p; this.root = p.group; this.v = v; }
  place(x: number, z: number, yaw = this.yaw) { this.pos.set(x, this.v.y(x, z), z); this.yaw = this.goalYaw = yaw; this.sync(); return this; }
  protected sync() { this.root.position.set(this.pos.x, this.pos.y + this.lift, this.pos.z); this.root.rotation.y = this.yaw; }
  /** Move by a direction at a speed, sliding along walls and water. */
  private driven = false;
  walk(dx: number, dz: number, speed: number, dt: number) {
    this.driven = true;
    const l = Math.hypot(dx, dz); if (l < 1e-3) { this.speed = damp(this.speed, 0, 14, dt); return; }
    this.speed = damp(this.speed, speed * Math.min(1, l), 10, dt); this.goalYaw = Math.atan2(dx, dz); const st = (this.speed * dt) / l, x0 = this.pos.x, z0 = this.pos.z, t = { x: x0 + dx * st, z: z0 + dz * st };
    if (!this.ghost) { this.v.solid.resolve(t, this.radius); if (this.v.deep(t.x, t.z)) { if (!this.v.deep(t.x, z0)) t.z = z0; else if (!this.v.deep(x0, t.z)) t.x = x0; else { t.x = x0; t.z = z0; } } }
    this.pos.x = clamp(t.x, BOUNDS.x0 + 0.5, BOUNDS.x1 - 0.5); this.pos.z = clamp(t.z, BOUNDS.z0 + 0.5, BOUNDS.z1 - 0.5);
  }
  goTo(x: number, z: number, pace = 1.5, done?: () => void) { this.path = this.v.nav.path(this.pos.x, this.pos.z, x, z).slice(1); this.pace = pace; this.onArrive = done; if (!this.path.length) { this.onArrive = undefined; done?.(); } return this; }
  get moving() { return this.path.length > 0; }
  face(x: number, z: number) { this.goalYaw = Math.atan2(x - this.pos.x, z - this.pos.z); }
  protected follow(dt: number) { const t = this.path[0], dx = t[0] - this.pos.x, dz = t[1] - this.pos.z, d = Math.hypot(dx, dz); if (d < 0.35) { this.path.shift(); if (!this.path.length) { const f = this.onArrive; this.onArrive = undefined; f?.(); } } else this.walk(dx / d, dz / d, this.pace, dt); }
  update(dt: number, animate = true) {
    if (this.path.length) this.follow(dt); else if (this.speed > 0 && !this.driven) this.speed = damp(this.speed, 0, 10, dt); this.driven = false; if (this.speed < 0.04) this.speed = 0;
    this.yaw = dampAngle(this.yaw, this.goalYaw, 11, dt); this.pos.y = damp(this.pos.y, this.v.y(this.pos.x, this.pos.z), 16, dt);
    if (animate) { const g = this.gait; this.puppet.speed = this.speed > 0.15 ? clamp(this.speed / g.stride, 0.55, 1.6) : 0; this.puppet.play(this.speed > g.runAt ? g.run : this.speed > 0.15 ? g.walk : g.idle); this.puppet.update(dt); } this.sync();
  }
}
