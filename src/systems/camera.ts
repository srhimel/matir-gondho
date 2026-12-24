// A three-quarter follow camera that can also frame conversations, quiet moments and title shots.
import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth } from '../core/util.ts';
import type { Ground } from '../world/ground.ts';
export type Shot = { from: readonly [number, number, number]; to: readonly [number, number, number]; look: readonly [number, number, number]; look2?: readonly [number, number, number]; sec: number; fov?: number };
export class CameraRig {
  cam = new THREE.PerspectiveCamera(36, 1, 0.3, 520); yaw = 0; dist = 13.5; focus = new THREE.Vector3(); mode: 'follow' | 'talk' | 'rest' | 'film' = 'follow';
  private goal = 13.5; private pitch = 0.6; private p = new THREE.Vector3(); private l = new THREE.Vector3(); private talkAt = new THREE.Vector3(); private talkYaw = 0; private shots: Shot[] = []; private si = 0; private loop = true; private st = 0; onCut?: () => void; private g: Ground; private d = 13.5;
  constructor(g: Ground) { this.g = g; }
  /** Follow distance; returns the old one so it can be put back. */
  setDist(d: number) { const o = this.goal; this.goal = clamp(d, 6, 24); return o; }
  zoom(n: number) { this.goal = clamp(this.goal * (1 + n * 0.11), 6, 24); }
  talk(a: THREE.Vector3, b: THREE.Vector3) { this.mode = 'talk'; this.talkAt.copy(a).lerp(b, 0.5); let y = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2; if (Math.cos(y - this.yaw) < 0) y += Math.PI; this.talkYaw = this.yaw + clamp(Math.atan2(Math.sin(y - this.yaw), Math.cos(y - this.yaw)), -0.75, 0.75); }
  /** Play shots; `loop` cycles them, otherwise the last frame holds. */
  film(s: Shot[], loop = true) { this.mode = 'film'; this.loop = loop; this.shots = s; this.si = 0; this.st = 0; }
  follow(snap = false) { this.mode = 'follow'; if (snap) this.snap = true; } private snap = false;
  update(dt: number, target: THREE.Vector3, vel: { x: number; z: number }, portrait: boolean) {
    const c = this.cam;
    if (this.mode === 'film') { const s = this.shots[this.si]; this.st += dt; const t = smooth(-0.15, 1.15, clamp(this.st / s.sec)), v = (a: readonly number[], b: readonly number[], o: THREE.Vector3) => o.set(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)); v(s.from, s.to, c.position); v(s.look, s.look2 ?? s.look, this.l); c.position.y = Math.max(c.position.y, this.g.y(c.position.x, c.position.z) + 0.5); this.focus.copy(this.l); const half = Math.tan(((s.fov ?? 42) * Math.PI) / 360); c.fov = (Math.atan(c.aspect < 1.2 ? Math.min(1, (half * 0.9) / c.aspect) : half) * 360) / Math.PI; c.updateProjectionMatrix(); c.lookAt(this.l); if (this.loop && this.st > s.sec) { this.st = 0; this.si = (this.si + 1) % this.shots.length; this.onCut?.(); } return; }
    const k = this.snap ? 1e5 : 1, talk = this.mode === 'talk', rest = this.mode === 'rest'; this.snap = false;
    this.pitch = damp(this.pitch, talk ? 0.27 : rest ? 0.3 : lerp(0.27, 0.58, clamp((this.goal - 6) / 15)), 3 * k, dt); this.d = damp(this.d, talk ? (portrait ? 8 : 5.4) : rest ? 11 : this.goal * (portrait ? 1.28 : 1), 3.2 * k, dt); const yaw = talk ? this.talkYaw : this.yaw; this.vy = dampAngle(this.vy, yaw, 7 * k, dt);
    this.p.copy(talk ? this.talkAt : target); if (!talk) { this.p.x += vel.x * 0.38; this.p.z += vel.z * 0.38; } this.p.y += talk ? 0.86 : rest ? 1.2 : 1.55; const f = this.focus; f.set(damp(f.x, this.p.x, 5 * k, dt), damp(f.y, this.p.y, 5 * k, dt), damp(f.z, this.p.z, 5 * k, dt));
    const h = Math.cos(this.pitch) * this.d; c.position.set(f.x + Math.sin(this.vy) * h, f.y + Math.sin(this.pitch) * this.d, f.z + Math.cos(this.vy) * h); c.position.y = Math.max(c.position.y, this.g.y(c.position.x, c.position.z) + 0.6); if (Math.abs(c.fov - 36) > 0.1) { c.fov = 36; c.updateProjectionMatrix(); } c.lookAt(f);
  }
  private vy = 0;
}
