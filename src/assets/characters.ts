// The people of Shimultoli. One parametric body, many villagers.
import * as THREE from 'three';
import { clamp, damp, fbm, noise, rng, smooth, TAU } from '../core/util.ts';
import { Rig, tube as loft, type Ring, type V3, type Weights } from './kit.ts';
import { enhance } from './materials.ts';
import type { TexName } from './textures.ts';

export type Expr = 'calm' | 'blink' | 'happy' | 'talk' | 'wow' | 'sad' | 'angry' | 'sleepy';
const EXPR: Expr[] = ['calm', 'blink', 'happy', 'talk', 'wow', 'sad', 'angry', 'sleepy'];

export interface Look {
  h: number; head?: number; build?: number; skin?: string;
  hair?: 'short' | 'messy' | 'curly' | 'side' | 'bald' | 'long' | 'pigtails' | 'bun' | 'crop'; hairColor?: string;
  top?: 'shirt' | 'vest' | 'punjabi' | 'sari' | 'frock' | 'bare' | 'kameez' | 'shari'; topColor?: string; topTex?: TexName;
  bottom?: 'shorts' | 'lungi' | 'sari' | 'skirt' | 'pants'; bottomColor?: string; bottomTex?: TexName;
  veil?: boolean; cap?: boolean; gamcha?: 'shoulder' | 'head' | 'waist'; beard?: string; moustache?: string; glasses?: boolean;
  feet?: 'sandals' | 'bare'; brow?: number; lashes?: boolean; lips?: string; bindi?: boolean; /** Earrings and a necklace. */ jewels?: boolean; wrinkles?: boolean; ribbon?: string; belly?: number; stick?: boolean;
}

function faceTexture(o: Look, k = 1) {
  const W = 256, el = document.createElement('canvas'); el.width = W * 4 * k; el.height = W * 2 * k; const c = el.getContext('2d')!; c.scale(k, k);
  const bc = o.hairColor && o.wrinkles ? '#8f8a84' : '#24150e', lip = o.lips ?? '#8c4a3a', ex = 43, ey = 124, ek = o.h < 1.45 ? 1.32 : 1.12;
  EXPR.forEach((e, i) => {
    c.save(); c.translate((i % 4) * W + W / 2, Math.floor(i / 4) * W); c.beginPath(); c.rect(-W / 2, 0, W, W); c.clip(); c.lineCap = c.lineJoin = 'round';
    for (const s of [-1, 1]) { // blush
      const g = c.createRadialGradient(s * 66, 164, 0, s * 66, 164, 26); g.addColorStop(0, 'rgba(206,82,52,.3)'); g.addColorStop(1, 'rgba(206,82,52,0)'); c.fillStyle = g; c.fillRect(s * 66 - 30, 134, 60, 60);
    }
    for (const s of [-1, 1]) {
      c.save(); c.translate(s * ex, ey); c.scale(ek, ek);
      const closed = e === 'blink' || e === 'sleepy', big = e === 'wow' ? 1.18 : e === 'angry' ? 0.82 : 1;
      if (closed || e === 'happy') { c.strokeStyle = '#24150e'; c.lineWidth = 6; c.beginPath(); e === 'happy' ? c.arc(0, 8, 17, Math.PI * 1.12, Math.PI * 1.88) : c.arc(0, -6, 17, Math.PI * 0.14, Math.PI * 0.86); c.stroke(); }
      else {
        c.fillStyle = '#fffaf0'; c.beginPath(); c.ellipse(0, 0, 18, 22 * big, 0, 0, TAU); c.fill(); c.save(); c.clip();
        c.fillStyle = '#4a2a18'; c.beginPath(); c.ellipse(-s * 1.5, 3, 13, 16, 0, 0, TAU); c.fill(); c.fillStyle = '#160b07'; c.beginPath(); c.ellipse(-s * 1.5, 3, 7.5, 9.5, 0, 0, TAU); c.fill();
        c.fillStyle = '#8c5a34'; c.beginPath(); c.ellipse(-s * 1.5, 12, 7, 4, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(-s * 1.5 + 5, -4, 4.4, 0, TAU); c.fill(); c.fillStyle = 'rgba(70,40,30,.22)'; c.fillRect(-20, -26, 40, 11); c.restore();
        c.strokeStyle = '#24150e'; c.lineWidth = o.lashes ? 6.5 : 5; c.beginPath(); c.ellipse(0, 0, 19, 22 * big, 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); if (o.lashes) { c.beginPath(); c.moveTo(s * 17, -10); c.lineTo(s * 26, -17); c.stroke(); }
      }
      const by = { calm: -35, blink: -34, happy: -40, talk: -37, wow: -46, sad: -36, angry: -28, sleepy: -31 }[e], tilt = { sad: -0.3, angry: 0.42 }[e as 'sad'] ?? 0.04;
      c.translate(0, by); c.rotate(s * tilt); c.strokeStyle = bc; c.lineWidth = (o.brow ?? 1) * 6; c.beginPath(); c.moveTo(-15, 3 * -s * 0 + 2); c.quadraticCurveTo(0, -6, 16, 2); c.stroke(); c.restore();
    }
    const my = 190; c.strokeStyle = '#5b241a'; c.lineWidth = 5;
    if (e === 'happy') { c.fillStyle = '#6d1f1a'; c.beginPath(); c.moveTo(-25, my - 8); c.quadraticCurveTo(0, my - 2, 25, my - 8); c.quadraticCurveTo(17, my + 21, 0, my + 21); c.quadraticCurveTo(-17, my + 21, -25, my - 8); c.fill(); c.save(); c.clip(); c.fillStyle = '#fffaf0'; c.fillRect(-26, my - 9, 52, 11); c.fillStyle = '#d6695e'; c.beginPath(); c.ellipse(0, my + 20, 12, 8, 0, 0, TAU); c.fill(); c.restore(); }
    else if (e === 'talk' || e === 'wow') { c.fillStyle = '#6d1f1a'; c.beginPath(); c.ellipse(0, my + 3, e === 'wow' ? 11 : 15, e === 'wow' ? 15 : 10, 0, 0, TAU); c.fill(); c.strokeStyle = lip; c.lineWidth = 3.5; c.stroke(); }
    else { c.strokeStyle = o.lips ? lip : '#7a3a2c'; c.lineWidth = o.lips ? 7 : 5; c.beginPath(); const q = { calm: 9, blink: 9, sad: -11, angry: -9, sleepy: 3 }[e as 'calm'] ?? 8; c.moveTo(-17, my - q * 0.3); c.quadraticCurveTo(0, my + q, 17, my - q * 0.3); c.stroke(); }
    if (o.moustache) { c.fillStyle = o.moustache; c.beginPath(); c.moveTo(0, my - 26); c.quadraticCurveTo(26, my - 28, 34, my - 6); c.quadraticCurveTo(16, my - 13, 0, my - 13); c.quadraticCurveTo(-16, my - 13, -34, my - 6); c.quadraticCurveTo(-26, my - 28, 0, my - 26); c.fill(); }
    if (o.bindi) { c.fillStyle = '#b8201c'; c.beginPath(); c.arc(0, 68, 6.5, 0, TAU); c.fill(); }
    if (o.wrinkles) { c.strokeStyle = 'rgba(80,40,24,.35)'; c.lineWidth = 3; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 66, 108); c.lineTo(s * 78, 102); c.moveTo(s * 66, 120); c.lineTo(s * 80, 121); c.moveTo(s * 24, 160); c.quadraticCurveTo(s * 40, 176, s * 38, 194); c.stroke(); } for (const y of [52, 62]) { c.beginPath(); c.moveTo(-28, y); c.quadraticCurveTo(0, y - 5, 28, y); c.stroke(); } }
    c.restore();
  });
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(0.25, 0.5); return t;
}

type PoseFn = (t: number, p: Puppet, s: (bone: string, x?: number, y?: number, z?: number) => void) => void;

export class Puppet {
  group = new THREE.Group();
  bones: Record<string, THREE.Bone> = {};
  pose = 'idle';
  /** 0..1.6: scales stride. */
  speed = 1;
  t = Math.random() * 10;
  base: Record<string, THREE.Vector3> = {};
  goal: Record<string, [number, number, number]> = {};
  lift = 0; liftGoal = 0;
  poses: Record<string, PoseFn>;
  private setFace?: (e: Expr) => void;
  private expr: Expr = 'calm'; private blink = 2; private talkUntil = 0; private shown: Expr = 'calm';
  height: number;
  look?: { yaw: number; pitch: number };

  constructor(rig: Rig, poses: Record<string, PoseFn>, height: number, setFace?: (e: Expr) => void) {
    this.group = rig.build(); this.poses = poses; this.height = height; this.setFace = setFace;
    rig.names.forEach((n, i) => { this.bones[n] = rig.bones[i]; this.base[n] = rig.bones[i].position.clone(); this.goal[n] = [0, 0, 0]; });
  }
  play(pose: string) { if (this.poses[pose]) this.pose = pose; return this; }
  face(e: Expr) { this.expr = e; return this; }
  talk(sec: number) { this.talkUntil = this.t + sec; }
  /** Attach a prop to a bone. */
  hold(o: THREE.Object3D, bone: string, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) { o.position.set(...p); o.rotation.set(...r); this.bones[bone].add(o); return o; }
  update(dt: number, snap = false) {
    this.t += dt;
    for (const g of Object.values(this.goal)) g[0] = g[1] = g[2] = 0;
    this.liftGoal = 0;
    this.poses[this.pose](this.t, this, (b, x = 0, y = 0, z = 0) => { const g = this.goal[b]; if (g) { g[0] += x; g[1] += y; g[2] += z; } });
    if (this.look && this.goal.head) { this.goal.head[1] += clamp(this.look.yaw, -1.1, 1.1); this.goal.head[0] += clamp(this.look.pitch, -0.4, 0.4); }
    for (const n in this.goal) { const r = this.bones[n].rotation, g = this.goal[n], k = snap ? 1 : 1 - Math.exp(-13 * dt); r.set(r.x + (g[0] - r.x) * k, r.y + (g[1] - r.y) * k, r.z + (g[2] - r.z) * k); }
    this.lift = snap ? this.liftGoal : damp(this.lift, this.liftGoal, 13, dt);
    const root = Object.keys(this.bones)[0]; this.bones[root].position.y = this.base[root].y + this.lift;
    if (this.setFace) {
      this.blink -= dt; let e = this.expr;
      if (this.t < this.talkUntil && Math.sin(this.t * 17) > -0.1) e = 'talk'; else if (this.blink < 0 && e !== 'happy' && e !== 'sleepy') { e = 'blink'; if (this.blink < -0.12) this.blink = 1.6 + Math.random() * 3.4; }
      if (e !== this.shown) { this.shown = e; this.setFace(e); }
    }
  }
}

const sin = Math.sin, abs = Math.abs, PI = Math.PI;
/** Rhythms that a moving prop has to share with the pose. */
export const LOVE_ROUND = 24;
/** Watching the water, turning to each other, a kiss, then he points at a boat. */
export const loveBeat = (t: number) => { const q = t % LOVE_ROUND, near = smooth(7, 9, q) * (1 - smooth(15, 16.6, q)); return { near, kiss: smooth(9.4, 10.4, q) * (1 - smooth(13.4, 14.4, q)), point: smooth(17.4, 18.4, q) * (1 - smooth(21, 22, q)) }; };
export const CAST_ROUND = 8, SWING_RATE = 1.85, SKIP_RATE = 7;
/** Forward swing is negative x. L is the character's left (+x). */
export const PEOPLE_POSES: Record<string, PoseFn> = {
  idle: (t, p, s) => { const b = sin(t * 1.7); s('spine', 0.02 + b * 0.012); s('armL', 0.02, 0, 0.1 + b * 0.015); s('armR', 0.02, 0, -0.1 - b * 0.015); s('foreL', -0.2); s('foreR', -0.2); s('head', -0.02, sin(t * 0.37) * 0.22, sin(t * 0.5) * 0.03); p.liftGoal = b * 0.004; },
  walk: (t, p, s) => { const f = t * 8.2 * Math.max(0.6, p.speed), a = sin(f), k = 0.62; s('legL', -a * k); s('legR', a * k); s('shinL', 0.12 + Math.max(0, sin(f - 1.9)) * 0.95); s('shinR', 0.12 + Math.max(0, sin(f + PI - 1.9)) * 0.95); s('armL', a * 0.6, 0, 0.1); s('armR', -a * 0.6, 0, -0.1); s('foreL', -0.4); s('foreR', -0.4); s('spine', 0.05, a * 0.1); s('hips', 0, -a * 0.07, 0); s('head', -0.03, -a * 0.05); p.liftGoal = abs(Math.cos(f)) * 0.035 - 0.02; },
  run: (t, p, s) => { const f = t * 11.5, a = sin(f), k = 1.0; s('legL', -a * k - 0.2); s('legR', a * k - 0.2); s('shinL', 0.35 + Math.max(0, sin(f - 1.8)) * 1.5); s('shinR', 0.35 + Math.max(0, sin(f + PI - 1.8)) * 1.5); s('armL', a * 1.0, 0, 0.16); s('armR', -a * 1.0, 0, -0.16); s('foreL', -1.35); s('foreR', -1.35); s('spine', 0.2, a * 0.17); s('head', -0.12); p.liftGoal = abs(Math.cos(f)) * 0.09 - 0.05; },
  talk: (t, p, s) => { PEOPLE_POSES.idle(t, p, s); s('armR', -0.45 - sin(t * 3.1) * 0.16, 0, -0.12); s('foreR', -0.95 - sin(t * 4.3) * 0.28); s('head', sin(t * 3.7) * 0.05); },
  wave: (t, p, s) => { PEOPLE_POSES.idle(t, p, s); s('armR', 0, 0, -2.5); s('foreR', 0, 0, -0.25 + sin(t * 9) * 0.45); },
  cheer: (t, p, s) => { const b = abs(sin(t * 6)); s('armL', 0, 0, 2.6 + b * 0.2); s('armR', 0, 0, -2.6 - b * 0.2); s('legL', -b * 0.2); s('legR', -b * 0.2); s('shinL', b * 0.4); s('shinR', b * 0.4); p.liftGoal = b * 0.16; },
  carry: (t, p, s) => { p.speed > 0.05 && PEOPLE_POSES.walk(t, p, s); const a = p.speed > 0.05 ? sin(t * 8.2) : 0; s('armL', -0.95 - a * 0.6, 0, -0.25); s('armR', -0.95 + a * 0.6, 0, 0.25); s('foreL', -0.62); s('foreR', -0.62); s('spine', -0.14); },
  // a full কলসি on the right hip: one arm round it, the body leaning the other way
  kolshi: (t, p, s) => { const w = p.speed > 0.05, f = t * 8.2 * Math.max(0.6, p.speed), a = w ? sin(f) : 0; if (w) PEOPLE_POSES.walk(t, p, s); else PEOPLE_POSES.idle(t, p, s); s('armR', w ? a * 0.6 - 0.1 : -0.12, 0, -0.62); s('foreR', w ? -0.35 : -0.55, 0, 0.62); s('armL', 0, 0, 0.12); s('spine', 0, 0, 0.13 + a * 0.02); s('hips', 0, 0, -0.05 - a * 0.03); s('head', 0, 0, -0.08); },
  // a full basket on the head, one hand up to steady it
  load: (t, p, s) => { const w = p.speed > 0.05; if (w) PEOPLE_POSES.walk(t, p, s); else PEOPLE_POSES.idle(t, p, s); s('armR', w ? sin(t * 8.2 * Math.max(0.6, p.speed)) * 0.5 : 0, 0, -2.62); s('foreR', 0, 0, -0.62); s('head', 0.02, w ? 0 : -sin(t * 0.37) * 0.22); },
  // ---- work and play about the village
  sweep: (t, p, s) => { const a = sin(t * 2.6); PEOPLE_POSES.idle(t, p, s); s('spine', 0.5, a * 0.32); s('armR', -0.62, 0, -0.1 + a * 0.3); s('foreR', -0.25); s('armL', -0.3, 0, 0.12); s('legL', -0.22 + a * 0.08, 0, 0.1); s('shinL', 0.25); s('legR', 0.12, 0, -0.1); s('head', -0.12); },
  winnow: (t, p, s) => { const q = (t * 0.9) % 1, u = q < 0.25 ? Math.sin(q * 4 * PI) : 0; PEOPLE_POSES.idle(t, p, s); s('spine', 0.1); for (const n of ['L', 'R']) { s('arm' + n, -0.62 - u * 0.45, 0, n === 'L' ? -0.06 : 0.06); s('fore' + n, -0.75 - u * 0.2); } s('head', 0.25); },
  sew: (t, p, s) => { PEOPLE_POSES.floor(t, p, s); const a = sin(t * 2.2); s('armR', -0.12 - Math.max(0, a) * 0.35, 0, -Math.max(0, a) * 0.35); s('foreR', -0.3 - Math.max(0, a) * 0.3); s('armL', -0.1); s('foreL', -0.45); s('head', 0.34); s('spine', 0.08); },
  cook: (t, p, s) => { PEOPLE_POSES.floor(t, p, s); const a = sin(t * 1.3); s('armR', -0.62 + sin(t * 3.2) * 0.12, 0, sin(t * 3.2) * 0.16); s('foreR', 0.45); s('spine', 0.12 + Math.max(0, a) * 0.08); s('head', 0.2); },
  grind: (t, p, s) => { const a = sin(t * 3.4); PEOPLE_POSES.floor(t, p, s); s('spine', 0.32 + a * 0.16); for (const n of ['L', 'R']) { s('arm' + n, -0.35 - a * 0.22, 0, n === 'L' ? -0.12 : 0.12); s('fore' + n, 0.35 + a * 0.25); } s('head', 0.1); },
  hang: (t, p, s) => { PEOPLE_POSES.idle(t, p, s); const a = sin(t * 1.4); s('armL', -2.25 + a * 0.1, 0, 0.16); s('armR', -2.25 - a * 0.1, 0, -0.16); s('foreL', -0.35 + sin(t * 5) * 0.12); s('foreR', -0.35 - sin(t * 5) * 0.12); s('head', -0.32); },
  // the cast net: twist back, throw, wait, haul in hand over hand. One round is CAST_ROUND seconds.
  cast: (t, p, s) => { const q = t % CAST_ROUND; PEOPLE_POSES.idle(t, p, s); s('legL', -0.25, 0, 0.12); s('legR', 0.2, 0, -0.12); s('shinL', 0.2); if (q < 1.4) { const u = smooth(0, 1.2, q); s('spine', 0.05, -u * 0.95); s('armR', -0.5 - u * 0.3, 0, -0.5 * u); s('armL', -0.9 * u, 0, -0.5 * u); s('foreR', -0.4); s('foreL', -0.5); } else if (q < 2.1) { const u = smooth(1.4, 1.75, q); s('spine', 0.22 * u, -0.95 + u * 1.5); s('armR', -1.75 * u, 0, -0.35); s('armL', -1.6 * u, 0, 0.3); } else if (q < 4) { s('spine', 0.12, 0.2); s('armR', -0.9); s('armL', -0.7); s('foreR', -0.4); s('foreL', -0.5); } else { const a = sin(t * 4.2); s('spine', 0.2 - Math.abs(a) * 0.1); s('armR', -0.95 + a * 0.5, 0, 0.1); s('armL', -0.95 - a * 0.5, 0, -0.1); s('foreR', -0.65 - a * 0.4); s('foreL', -0.65 + a * 0.4); } },
  // bent double in the wet field, setting seedlings
  plant: (t, p, s) => { const a = sin(t * 2.1); s('spine', 1.12); s('legL', -0.42, 0, 0.12); s('legR', -0.3, 0, -0.12); s('shinL', 0.3); s('shinR', 0.22); s('armR', -1.25 + Math.max(0, a) * 0.35, 0, -0.05); s('foreR', -0.15 - Math.max(0, a) * 0.3); s('armL', -0.95, 0, 0.05); s('foreL', -0.75); s('head', -0.35); p.liftGoal = -p.height * 0.03; },
  reap: (t, p, s) => { const a = sin(t * 2.7); s('spine', 0.98, a * 0.28); s('legL', -0.45, 0, 0.16); s('legR', -0.15, 0, -0.16); s('shinL', 0.4); s('shinR', 0.25); s('armR', -1.2, 0, a * 0.35); s('foreR', -0.4 - a * 0.2); s('armL', -1.35, 0, 0.12); s('foreL', -0.2); s('head', -0.4); p.liftGoal = -p.height * 0.03; },
  chop: (t, p, s) => { const q = (t * 0.75) % 1, u = q < 0.55 ? smooth(0, 0.5, q) : 1 - smooth(0.55, 0.66, q); PEOPLE_POSES.idle(t, p, s); s('spine', 0.42 - u * 0.55); for (const n of ['L', 'R']) { s('arm' + n, -0.75 - u * 1.95, 0, n === 'L' ? -0.2 : 0.2); s('fore' + n, -0.2 - u * 0.5); } s('legL', -0.2, 0, 0.14); s('legR', 0.1, 0, -0.14); s('shinL', 0.2); },
  dheki: (t, p, s) => { const a = Math.max(0, sin(t * 2.6)); PEOPLE_POSES.idle(t, p, s); s('armL', -1.45, 0, 0.1); s('armR', -1.45, 0, -0.1); s('legR', -0.62 + a * 0.5); s('shinR', 0.55 - a * 0.45); s('spine', 0.14 - a * 0.08); p.liftGoal = a * 0.03; },
  potter: (t, p, s) => { PEOPLE_POSES.squat(t, p, s); s('spine', 0.16); s('armL', -0.32 + sin(t * 1.7) * 0.05, 0, -0.22); s('armR', -0.32 - sin(t * 1.7) * 0.05, 0, 0.22); s('foreL', 0.1); s('foreR', 0.1); s('head', 0.1); },
  weave: (t, p, s) => { const a = sin(t * 3); PEOPLE_POSES.sit(t, p, s); s('armR', -0.55 + a * 0.35, 0, 0.12); s('armL', -0.55 - a * 0.35, 0, -0.12); s('foreR', 0.2); s('foreL', 0.2); s('shinL', a * 0.25); s('shinR', -a * 0.25); s('head', 0.24); },
  swing: (t, p, s) => { const c = Math.cos(t * SWING_RATE); s('legL', -1.5 - c * 0.12, 0, 0.06); s('legR', -1.5 - c * 0.12, 0, -0.06); s('shinL', 0.95 + c * 0.62); s('shinR', 0.95 + c * 0.62); s('armL', -0.95, 0, 0.12); s('armR', -0.95, 0, -0.12); s('foreL', -1.55); s('foreR', -1.55); s('spine', -0.05 - c * 0.1); s('head', c * 0.1); p.liftGoal = 0; },
  hop: (t, p, s) => { const b = abs(sin(t * 4.4)); s('armL', -0.3, 0, 0.75 + b * 0.3); s('armR', -0.3, 0, -0.75 - b * 0.3); s('legR', -0.35); s('shinR', 1.75); s('legL', -b * 0.25); s('shinL', b * 0.45); s('spine', 0.08); p.liftGoal = b * 0.17; },
  skip: (t, p, s) => { const b = Math.max(0, sin(t * SKIP_RATE + 0.6)); s('armL', -0.25, 0, 0.42); s('armR', -0.25, 0, -0.42); s('foreL', -0.45, 0, 0.5); s('foreR', -0.45, 0, -0.5); s('legL', -b * 0.2); s('legR', -b * 0.2); s('shinL', b * 0.5); s('shinR', b * 0.5); p.liftGoal = b * 0.17; },
  kite: (t, p, s) => { PEOPLE_POSES.idle(t, p, s); const a = sin(t * 2.3) + sin(t * 3.7) * 0.5; s('armR', -1.55 + a * 0.18, 0, 0.12); s('foreR', -0.55 + a * 0.12); s('armL', -0.85 - a * 0.12, 0, -0.15); s('foreL', -0.95); s('head', -0.5, sin(t * 0.6) * 0.25); s('spine', -0.1); },
  clap: (t, p, s) => { PEOPLE_POSES.idle(t, p, s); const a = abs(sin(t * 5.5)); for (const n of ['L', 'R']) { const q = n === 'L' ? 1 : -1; s('arm' + n, -0.95, 0, q * (0.02 + a * 0.22)); s('fore' + n, -0.75, 0, q * (-0.42 + a * 0.2)); } p.liftGoal = a * 0.03; },
  grope: (t, p, s) => { p.speed > 0.05 ? PEOPLE_POSES.walk(t * 0.7, p, s) : PEOPLE_POSES.idle(t, p, s); s('armL', -1.35 + sin(t * 2.4) * 0.2, 0, 0.2 + sin(t * 1.9) * 0.3); s('armR', -1.35 - sin(t * 2.1) * 0.2, 0, -0.2 + sin(t * 1.6) * 0.3); s('spine', 0.1); s('head', -0.1, sin(t * 1.3) * 0.4); },
  feed: (t, p, s) => { const q = (t * 0.55) % 1, u = q < 0.3 ? q / 0.3 : q < 0.5 ? 1 - (q - 0.3) / 0.2 : 0; PEOPLE_POSES.idle(t, p, s); s('armL', -0.7, 0, -0.1); s('foreL', -1.0); s('armR', -0.45 - u * 0.75, 0, 0.12 - u * 0.75); s('foreR', -0.95 + u * 0.7); s('spine', 0.14); s('head', 0.2); },
  pour: (t, p, s) => { const u = sin(t * 1.5) * 0.5 + 0.5; PEOPLE_POSES.idle(t, p, s); s('armR', -1.35 - u * 0.75, 0, 0.1); s('foreR', -0.7); s('armL', -0.7, 0, -0.1); s('foreL', -0.75); s('head', 0.18); },
  sip: (t, p, s) => { const q = (t * 0.16) % 1, u = q > 0.7 ? Math.sin(((q - 0.7) / 0.3) * PI) : 0; PEOPLE_POSES.sit(t, p, s); s('armR', -0.25 - u * 0.65); s('foreR', -0.6 - u * 1.0); s('head', -u * 0.15); },
  read: (t, p, s) => { PEOPLE_POSES.floor(t, p, s); s('armL', -0.25, 0, -0.12); s('armR', -0.2, 0, 0.12); s('foreL', -0.65); s('foreR', -0.55); s('spine', 0.06 + sin(t * 1.4) * 0.05); s('head', 0.32, sin(t * 0.9) * 0.08); },
  doze: (t, p, s) => { PEOPLE_POSES.sit(t, p, s); s('head', 0.45 + sin(t * 0.8) * 0.08, 0.1, 0.12); s('spine', 0.1); },
  wash: (t, p, s) => { const a = sin(t * 4.6); PEOPLE_POSES.squat(t, p, s); s('spine', 0.22 + a * 0.08); s('armL', -0.25 - a * 0.22, 0, -0.16); s('armR', -0.25 - a * 0.22, 0, 0.16); s('foreL', 0.25 + a * 0.2); s('foreR', 0.25 + a * 0.2); },
  milk: (t, p, s) => { const a = sin(t * 5.2); PEOPLE_POSES.squat(t, p, s); s('spine', 0.05); s('armL', -0.45 + a * 0.12); s('armR', -0.45 - a * 0.12); s('foreL', -0.1 - a * 0.25); s('foreR', -0.1 + a * 0.25); },
  mend: (t, p, s) => { const a = Math.max(0, sin(t * 5)); PEOPLE_POSES.squat(t, p, s); s('armR', -0.2 - a * 0.65); s('foreR', -0.35 - a * 0.5); s('armL', -0.15); s('spine', 0.1); },
  tuck: (_t, _p, s) => { s('legL', -2.05, 0, 0.12); s('legR', -2.05, 0, -0.12); s('shinL', 2.2); s('shinR', 2.2); s('spine', 0.35); s('armL', -1.3, 0, 0.5); s('armR', -1.3, 0, -0.5); },
  tyre: (t, p, s) => { PEOPLE_POSES.run(t, p, s); s('armR', 0.4 + sin(t * 11.5) * 0.7, 0, 0.1); s('foreR', 0.9); s('spine', 0.18); },
  water: (t, p, s) => { PEOPLE_POSES.idle(t, p, s); s('armR', -0.8, 0, -0.12 + sin(t * 1.1) * 0.35); s('foreR', -0.3); s('spine', 0.18, sin(t * 1.1) * 0.2); s('head', 0.18); },
  // two newlyweds on a log, sharing one clock: he sits on her right, she on his left
  loveHe: (t, p, s) => { const { near, kiss, point } = loveBeat(t); PEOPLE_POSES.sit(t, p, s); s('armL', 0.3, 0, 0.8); s('foreL', -0.25, 0, 0.15); s('armR', -point * 0.95, 0, 0.05 + kiss * 0.12); s('foreR', point * 0.6 - kiss * 0.15, 0, kiss * 0.25); s('spine', 0.05, near * 0.22, -0.05 - near * 0.05 - kiss * 0.05); s('head', near * 0.2, near * 0.95 - point * 0.3, -0.12 + kiss * 0.04); },
  loveShe: (t, p, s) => { const { near, kiss, point } = loveBeat(t); PEOPLE_POSES.sit(t, p, s); s('armL', -0.05, 0, -0.1); s('foreL', -0.05, 0, -0.3); s('armR', -0.05, 0, 0.02); s('foreR', 0, 0, 0.12); s('spine', 0.05, -near * 0.22, 0.13 + kiss * 0.03); s('head', 0.06 - near * 0.3, -near * 0.95 + point * 0.2, 0.3 * (1 - near)); },
  // a little apart, hands in the lap, when somebody walks up
  bashful: (t, p, s) => { PEOPLE_POSES.sit(t, p, s); s('armL', 0, 0, -0.14); s('armR', 0, 0, 0.14); s('foreL', 0, 0, -0.25); s('foreR', 0, 0, 0.25); s('head', 0.3 + sin(t * 1.1) * 0.04, sin(t * 0.7) * 0.15); },
  // an umbrella, or a bunch of balloons, held up in front of the shoulder
  umbrella: (t, p, s) => { if (p.speed > 0.05) PEOPLE_POSES.walk(t, p, s); else PEOPLE_POSES.idle(t, p, s); s('armR', p.speed > 0.05 ? sin(t * 8.2 * Math.max(0.6, p.speed)) * 0.5 - 0.25 : -0.25, 0, 0.08); s('foreR', -1.6); },
  // দাঁড়িপাল্লা: the hand scales held out while the other hand adds a little more
  weigh: (t, p, s) => { PEOPLE_POSES.idle(t, p, s); s('armR', -1.45 + sin(t * 1.1) * 0.05, 0, 0.12); s('foreR', -0.35); s('armL', -0.75 - Math.max(0, sin(t * 1.9)) * 0.45, 0, -0.16); s('foreL', -0.7); s('spine', 0.08); s('head', 0.2); },
  // standing over the goods: a hand turning one of them
  pick: (t, p, s) => { PEOPLE_POSES.idle(t, p, s); s('spine', 0.26); s('armL', -0.95 + sin(t * 2.1) * 0.14, 0, -0.1); s('foreL', -0.35 + sin(t * 3.3) * 0.12); s('armR', -0.3); s('foreR', -0.5); s('head', 0.16); },
  // stooping at the water's edge to dip it
  dip: (t, p, s) => { PEOPLE_POSES.squat(t, p, s); s('spine', 0.18 + sin(t * 1.6) * 0.05); s('armL', -0.55, 0, -0.2); s('armR', -0.55, 0, 0.2); s('foreL', 0.2); s('foreR', 0.2); },
  // the baul: একতারা held up by the ear, the other hand free to dance
  baul: (t, p, s) => { const b = sin(t * 2.6); PEOPLE_POSES.idle(t, p, s); s('spine', 0, b * 0.14, b * 0.05); s('hips', 0, b * -0.1, 0); s('armR', -1.15, 0, -0.28); s('foreR', -1.35 + sin(t * 10.4) * 0.05); s('armL', -0.3, 0, 1.35 + b * 0.4); s('foreL', -0.4, 0, 0.7 + b * 0.3); s('head', -0.1, b * 0.2, b * 0.1); s('legL', -Math.max(0, b) * 0.25); s('shinL', Math.max(0, b) * 0.45); p.liftGoal = abs(b) * 0.02; },
  pull: (t, p, s) => { PEOPLE_POSES.walk(t, p, s); s('armR', 0.75 + sin(t * 8.2) * 0.6, 0, -0.15); s('foreR', 0.1); s('spine', 0.16); },
  push: (t, p, s) => { const f = t * 4.6, a = sin(f); s('legL', -a * 0.6 + 0.22); s('legR', a * 0.6 + 0.22); s('shinL', 0.35 + Math.max(0, sin(f - 1.9)) * 0.8); s('shinR', 0.35 + Math.max(0, sin(f + PI - 1.9)) * 0.8); s('armL', -1.6, 0, 0.05); s('armR', -1.6, 0, -0.05); s('foreL', -0.15); s('foreR', -0.15); s('spine', 0.55); s('head', -0.4); p.liftGoal = -0.09; },
  pump: (t, _p, s) => { const a = sin(t * 5) * 0.5 + 0.5; s('armL', -1.75 + a * 0.85, 0, -0.1); s('armR', -1.75 + a * 0.85, 0, 0.1); s('foreL', -0.4 - a * 0.3); s('foreR', -0.4 - a * 0.3); s('spine', 0.1 + a * 0.32); s('legL', -0.2); s('shinL', 0.15); s('head', -0.1); },
  sit: (t, p, s) => { s('legL', -1.5, 0, 0.1); s('legR', -1.5, 0, -0.1); s('shinL', 1.45); s('shinR', 1.45); s('armL', -0.5, 0, 0.05); s('armR', -0.5, 0, -0.05); s('foreL', -0.75); s('foreR', -0.75); s('spine', 0.06 + sin(t * 1.6) * 0.014); s('head', 0, sin(t * 0.4) * 0.3); p.liftGoal = -p.height * 0.165; },
  squat: (t, p, s) => { s('legL', -2.2, 0, 0.3); s('legR', -2.2, 0, -0.3); s('shinL', 2.35); s('shinR', 2.35); s('footL', -0.2); s('footR', -0.2); s('spine', 0.4); s('armL', -0.9 + sin(t * 2.2) * 0.12, 0, 0.1); s('armR', -0.9 - sin(t * 2.2) * 0.18, 0, -0.1); s('foreL', -0.5); s('foreR', -0.5); s('head', -0.1, sin(t * 0.6) * 0.15); p.liftGoal = -p.height * 0.33; },
  // cross-legged on the ground: thighs out to the sides, shins folded flat across the front
  floor: (t, p, s) => { s('legL', -PI, 0.926, 1.571); s('legR', -PI, -0.926, -1.571); s('shinL', 2.46, 0, 0); s('shinR', 2.46, 0, 0); s('armL', -0.55, 0, 0.05); s('armR', -0.62 + sin(t * 1.9) * 0.08, 0, -0.05); s('foreL', -0.7); s('foreR', -0.8 - sin(t * 1.9) * 0.1); s('spine', 0.12 + sin(t * 1.6) * 0.012); s('head', 0.02, sin(t * 0.4) * 0.25); p.liftGoal = -p.height * 0.356; },
  sleep: (t, p, s) => { s('hips', -PI / 2); s('spine', sin(t * 1.1) * 0.02); s('armL', 0, 0, 0.35); s('armR', -0.3, 0, -0.2); s('foreR', -1.7); s('legL', 0, 0, 0.12); s('legR', -0.3, 0, -0.1); s('shinR', 0.5); s('head', 0.05, 0.4); p.liftGoal = -p.height * 0.33; },
  fish: (t, p, s) => { PEOPLE_POSES.idle(t, p, s); s('armR', -1.05 + sin(t * 1.3) * 0.03, 0, 0.18); s('armL', -0.95, 0, -0.42); s('foreR', -0.35); s('foreL', -0.45); s('spine', 0.05); },
  plough: (t, p, s) => { p.speed > 0.05 ? PEOPLE_POSES.walk(t * 0.75, p, s) : PEOPLE_POSES.idle(t, p, s); s('spine', 0.3); s('armR', -0.75, 0, 0.1); s('foreR', -0.2); s('armL', -0.35); s('head', -0.2); },
  dig: (t, _p, s) => { const a = sin(t * 4), u = a > 0 ? a : a * 0.5; s('armL', -1.1 - u * 1.3, 0, -0.18); s('armR', -1.1 - u * 1.3, 0, 0.18); s('foreL', -0.35); s('foreR', -0.35); s('spine', 0.45 - u * 0.5); s('legL', -0.3, 0, 0.1); s('shinL', 0.3); s('legR', 0.2, 0, -0.1); s('head', 0.1); },
  throw: (t, p, s) => { PEOPLE_POSES.idle(t, p, s); const a = (t * 1.1) % 1, q = a < 0.6 ? smooth(0, 0.6, a) : 1 - smooth(0.6, 0.8, a) * 1.4; s('armR', q * 1.2 - 1.9 * (1 - q), 0, -0.4); s('foreR', -0.6 - q * 0.8); s('spine', -q * 0.15, -q * 0.4); },
  kick: (t, p, s) => { PEOPLE_POSES.idle(t, p, s); const a = (t * 1.3) % 1, q = a < 0.35 ? smooth(0, 0.35, a) * 0.9 : a < 0.55 ? 0.9 - smooth(0.35, 0.55, a) * 2.1 : -1.2 * (1 - smooth(0.55, 1, a)); s('legR', q); s('shinR', Math.max(0, q) * 1.1); s('armL', -q * 0.7, 0, 0.45); s('armR', q * 0.4, 0, -0.45); s('spine', q * 0.12); },
  row: (t, p, s) => { PEOPLE_POSES.sit(t, p, s); const a = sin(t * 2.4); s('spine', 0.12 - a * 0.3); s('armL', -0.8 + a * 0.4); s('armR', -0.8 + a * 0.4); s('foreL', 0.35 - (a + 1) * 0.35); s('foreR', 0.35 - (a + 1) * 0.35); },
  cycle: (t, p, s) => { const f = t * 6 * p.speed, a = sin(f); s('legL', -1.1 - a * 0.42); s('legR', -1.1 + a * 0.42); s('shinL', 1.25 + Math.cos(f) * 0.4); s('shinR', 1.25 - Math.cos(f) * 0.4); s('spine', 0.35); s('armL', -1.2, 0, 0.12); s('armR', -1.2, 0, -0.12); s('foreL', -0.25); s('foreR', -0.25); s('head', -0.25); },
  shout: (t, p, s) => { PEOPLE_POSES.idle(t, p, s); s('armR', -1.9 + sin(t * 9) * 0.25, 0, -0.35); s('foreR', -0.7); s('armL', 0, 0, 0.55); s('foreL', -1.6, 0, 0); s('spine', 0.12 + sin(t * 9) * 0.04); },
  swim: (t, p, s) => { const f = t * 5, a = sin(f); s('hips', 1.25); s('armL', -2.4 + a, 0, 0.3); s('armR', -2.4 - a, 0, -0.3); s('legL', a * 0.4); s('legR', -a * 0.4); s('shinL', 0.3); s('shinR', 0.3); s('head', -0.9); p.liftGoal = -p.height * 0.12; },
  climb: (t, _p, s) => { const a = sin(t * 4); s('armL', -2.6 + a * 0.4, 0, 0.1); s('armR', -2.6 - a * 0.4, 0, -0.1); s('legL', -1 - a * 0.5, 0, 0.35); s('legR', -1 + a * 0.5, 0, -0.35); s('shinL', 1.5 + a * 0.4); s('shinR', 1.5 - a * 0.4); },
  fall: (t, p, s) => { s('hips', -0.4, 0, sin(t * 11) * 0.2); s('armL', -2 + sin(t * 14), 0, 0.8); s('armR', -2 - sin(t * 14), 0, -0.8); s('legL', -0.8); s('legR', -0.2); s('shinL', 0.8); s('shinR', 0.4); p.liftGoal = 0.02; },
};

/** `lite` people are for crowds: the same shapes with far fewer facets and a smaller face picture. */
export function person(o: Look, lite = false): Puppet {
  const Q = lite ? 0.58 : 1, few = (n: number, min: number) => Math.max(min, Math.ceil(n * Q)), tube: typeof loft = (r, seg = 8, ref) => loft(r, lite ? few(seg, 5) : seg, ref), ball = (r: number, a: number, h: number) => new THREE.SphereGeometry(r, few(a, 6), few(h, 4));
  const R = o.head ?? 0.165, H = o.h, B = o.build ?? 1, body = H - R * 2.02, legL = body * 0.525, tor = body - legL;
  const hip = legL, sh = hip + tor * 0.84, nk = hip + tor * 0.97, hc = nk + R * 0.94, sw = body * 0.14 * B, hw = body * 0.075 * B, up = tor * 0.5, fo = tor * 0.46, lr = body * 0.052 * B, belly = o.belly ?? 0;
  const skin = o.skin ?? '#a86e48', dark = new THREE.Color(skin).multiplyScalar(0.8), hairC = o.hairColor ?? '#1d130f', rig = new Rig();
  rig.bone('hips', [0, hip, 0]); rig.bone('spine', [0, hip + tor * 0.3, 0], 'hips'); rig.bone('head', [0, nk, 0], 'spine');
  const oa = 0.1;
  for (const [n, s] of [['L', 1], ['R', -1]] as const) {
    rig.bone('arm' + n, [s * sw * 0.94, sh, 0], 'spine'); rig.bone('fore' + n, [s * (sw * 0.94 + up * oa), sh - up, 0], 'arm' + n); rig.bone('hand' + n, [s * (sw * 0.94 + (up + fo) * oa), sh - up - fo, 0], 'fore' + n);
    rig.bone('leg' + n, [s * hw, hip, 0], 'hips'); rig.bone('shin' + n, [s * hw, legL * 0.52, 0], 'leg' + n); rig.bone('foot' + n, [s * hw, legL * 0.09, 0], 'shin' + n);
  }
  const torsoW: Weights = [rig.joint('hips', 'spine', tor * 0.22, [0, 1, 0])];
  const torso = (k: number, y0: number, y1: number, seg = 14, hem = 1): THREE.BufferGeometry => {
    const at: [number, number, number][] = [[-0.12, 0.8, 0.72], [0, 0.86, 0.78 + belly * 0.5], [0.22, 0.8, 0.72 + belly], [0.5, 0.92, 0.72 + belly * 0.5], [0.7, 1.02, 0.74], [0.82, 1.1, 0.68], [0.9, 0.98, 0.56], [0.955, 0.62, 0.46], [0.99, 0.36, 0.38]];
    const r: Ring[] = []; for (const [t, w, d] of at) { const y = hip + tor * t; if (y < y0 - 1e-4 || y > y1 + 1e-4) continue; const q = k * (t <= 0 ? hem : t < 0.3 ? 1 + (hem - 1) * 0.6 : 1); r.push([0, y, belly * sw * 0.3 * (t < 0.6 ? 1 : 0), sw * w * q, sw * d * q]); }
    return tube(r, seg);
  };
  const limb = (n: 'L' | 'R', kind: 'arm' | 'leg', a: number, b: number, k: number, k2: number): [THREE.BufferGeometry, Weights] => {
    const s = n === 'L' ? 1 : -1, r: Ring[] = [];
    for (let i = 0; i <= 6; i++) {
      const t = a + ((b - a) * i) / 6, q = k + ((k2 - k) * i) / 6;
      if (kind === 'arm') { const L = up + fo, rr = lr * (0.86 - t * 0.27) * q; r.push([s * (sw * 0.94 + t * L * oa), sh + 0.01 - t * L, 0, rr, rr]); }
      else { const rr = lr * (1.36 - t * 0.52 + Math.max(0, sin((t - 0.5) * 6)) * 0.1) * q; r.push([s * hw, hip * (1 - t) + legL * 0.07 * t, 0, rr, rr]); }
    }
    return [tube(r, 9), kind === 'arm' ? [rig.joint('spine', 'arm' + n, lr * 0.5, [s * 0.8, -0.6, 0]), rig.joint('arm' + n, 'fore' + n, lr * 0.9)] : [rig.joint('leg' + n, 'shin' + n, lr * 1.2)]];
  };
  // ---- skin
  rig.add(torso(0.97, 0, 9), torsoW, { c: dark, c2: skin }); rig.add(tube([[0, sh, 0, R * 0.34, R * 0.34], [0, hc - R * 0.6, 0.005, R * 0.33, R * 0.33]], 10), 'head', { c: dark, ao: 0 });
  for (const n of ['L', 'R'] as const) {
    const s = n === 'L' ? 1 : -1; let [g, w] = limb(n, 'arm', -0.02, 1, 1, 1); rig.add(g, w, { c: dark, c2: skin, ao: 0 }); rig.add(ball(lr * 0.9, 10, 8), 'arm' + n, { p: [s * sw * 0.9, sh - lr * 0.03, 0], c: skin, ao: 0 });
    const hx = s * (sw * 0.94 + (up + fo) * oa), hy = sh - up - fo; rig.add(ball(lr * 0.82, 10, 8), 'hand' + n, { p: [hx, hy - lr * 0.6, 0.004], s: [0.72, 1.25, 1], c: skin, ao: 0 }); rig.add(ball(lr * 0.34, 7, 6), 'hand' + n, { p: [hx - s * lr * 0.2, hy - lr * 0.35, lr * 0.75], s: [0.9, 1.5, 0.9], r: [-0.5, 0, 0], c: skin, ao: 0 });
    [g, w] = limb(n, 'leg', o.bottom === 'lungi' || o.bottom === 'sari' ? 0.6 : 0, 1, 1, 1); rig.add(g, w, { c: dark, c2: skin, ao: 0 });
    rig.add(ball(lr, 12, 8), 'foot' + n, { p: [s * hw, legL * 0.055, lr * 0.75], s: [0.82, 0.55, 1.75], c: dark, c2: skin, ao: 0 });
    if (o.feet !== 'bare') { rig.add(ball(lr, 12, 6), 'foot' + n, { p: [s * hw, 0.014, lr * 0.75], s: [0.95, 0.24, 1.9], c: '#3a5a78', ao: 0 }); for (const q of [-1, 1]) rig.add(tube([[s * hw, legL * 0.055 + lr * 0.5, lr * 1.6, 0.006, 0.006], [s * hw + q * lr * 0.8, legL * 0.04, lr * 0.7, 0.007, 0.007]], 5), 'foot' + n, { c: '#29425a', ao: 0 }); }
  }
  // ---- head
  const shape = (v: THREE.Vector3) => { const j = Math.max(0, -v.y); v.x *= 1 - j * j * 0.34; v.z *= 1 - j * j * 0.12 + (v.z < 0 ? 0.03 : 0); v.y *= v.y < 0 ? 1.06 : 1.02; v.x *= 1 + 0.05 * (1 - v.y * v.y); };
  const headGeo = (r: number, fn?: (d: THREE.Vector3) => number, args: number[] = [26, 20]) => { const g = new THREE.SphereGeometry(1, few(args[0], 12), few(args[1], 9), ...(args.slice(2) as [number, number, number, number])), p = g.attributes.position, v = new THREE.Vector3(), d = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i); v.copy(d); shape(v); v.multiplyScalar(r * (fn ? fn(d) : 1)); p.setXYZ(i, v.x, v.y + hc, v.z); } g.computeVertexNormals(); const N = g.attributes.normal, w = (args[0] as number) + 1; if (args.length === 2) for (let i = 0; i < p.count; i += w) { const e = i + w - 1; v.set(N.getX(i) + N.getX(e), N.getY(i) + N.getY(e), N.getZ(i) + N.getZ(e)).normalize(); N.setXYZ(i, v.x, v.y, v.z); N.setXYZ(e, v.x, v.y, v.z); } return g; };
  rig.add(headGeo(R), 'head', { c: dark, c2: skin, ao: 0.06 });
  for (const s of [-1, 1]) { rig.add(ball(R * 0.2, 9, 7), 'head', { p: [s * R * 1.0, hc - R * 0.06, -R * 0.04], s: [0.45, 1.15, 0.8], r: [0, 0, s * -0.15], c: skin, ao: 0.1 }); }
  rig.add(ball(R * 0.115, 9, 7), 'head', { p: [0, hc - R * 0.2, R * 0.99], s: [1.05, 0.95, 0.9], c: new THREE.Color(skin).lerp(new THREE.Color('#e0906a'), 0.18), ao: 0 });

  const faceMap = faceTexture(o, lite ? 0.5 : 1), fm = enhance(new THREE.MeshLambertMaterial({ map: faceMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), { rim: false }) as THREE.MeshLambertMaterial;
  const setFace = (e: Expr) => { const i = EXPR.indexOf(e); faceMap.offset.set((i % 4) * 0.25, i < 4 ? 0.5 : 0); }; setFace('calm');
  // ---- hair
  const k = rng(Math.round(H * 991) + hairC.length + (o.hair ?? '').length * 7);
  if (o.hair !== 'bald' && !o.veil) {
    const st = o.hair ?? 'short', lowBack = { short: -0.32, messy: -0.42, curly: -0.4, side: -0.35, long: -0.75, pigtails: -0.45, bun: -0.45, crop: -0.2 }[st] ?? -0.35, thick = { messy: 1.12, curly: 1.15, crop: 1.045 }[st as 'messy'] ?? 1.08;
    rig.add(headGeo(R, (d) => {
      const lump = st === 'curly' ? noise(d.x * 5 + 9, d.y * 5 + d.z * 5 + 9) * 0.13 : noise(d.x * 9 + 5, d.z * 9 + 5) * 0.05;
      const line = 0.5 + 0.1 * Math.cos(d.x * 4) + (st === 'side' ? d.x * 0.18 : 0), face = smooth(line + 0.06, line - 0.06, d.y) * smooth(0.12, 0.3, d.z), ear = smooth(0.12, -0.02, d.y) * smooth(-0.35, -0.12, d.z), low = smooth(lowBack + 0.08, lowBack - 0.08, d.y);
      const cut = clamp(Math.max(face, ear, low)); return thick + lump * (1 - cut) - (thick - 0.86) * cut;
    }, [34, 26]), 'head', { c: hairC, c2: new THREE.Color(hairC).offsetHSL(0, 0, 0.05), t: 'wood', uv: 5, ao: 0.1 });
    if (['short', 'messy', 'side', 'pigtails', 'bun', 'long'].includes(st)) for (let i = 0; i < (st === 'messy' ? 9 : 6); i++) { const x = ((i / (st === 'messy' ? 8 : 5)) * 2 - 1) * 0.62, dr = st === 'side' ? 0.3 : (k() - 0.5) * 0.24, f = st === 'messy' ? k.range(0.18, 0.42) : k.range(0.08, 0.2); const pt = (a: number, xx: number, r: number, w: number): Ring => { const c = Math.sqrt(Math.max(0.02, 1 - a * a - xx * xx * 0.8)); return [xx * R * r, hc + a * R * r, c * R * r, w, w * 0.55]; }; rig.add(tube([pt(0.86, x * 0.55, 1.06, R * 0.17), pt(0.66, x * 0.9, 1.12, R * 0.15), pt(0.56 - f, x + dr * 0.6, 1.08, R * 0.015)], 6, [1, 0, 0]), 'head', { c: hairC, c2: new THREE.Color(hairC).offsetHSL(0, 0, 0.06), ao: 0 }); }
    if (st === 'messy') for (let i = 0; i < 7; i++) { const a = i * 0.9; rig.add(new THREE.ConeGeometry(R * 0.13, R * 0.42, 5), 'head', { p: [Math.cos(a) * R * 0.5, hc + R * 1.03, Math.sin(a) * R * 0.5 - R * 0.1], r: [Math.sin(a) * 0.9 - 0.2, 0, -Math.cos(a) * 0.9], c: hairC, ao: 0 }); }
    if (st === 'pigtails') for (const s of [-1, 1]) { rig.add(tube([[s * R * 0.95, hc + R * 0.18, -R * 0.35, R * 0.1, R * 0.1], [s * R * 1.32, hc - R * 0.1, -R * 0.35, R * 0.2, R * 0.2], [s * R * 1.36, hc - R * 0.7, -R * 0.28, R * 0.17, R * 0.17], [s * R * 1.28, hc - R * 1.1, -R * 0.2, R * 0.02, R * 0.02]], 8), 'head', { c: hairC, ao: 0 }); for (const q of [-1, 1]) rig.add(ball(R * 0.17, 8, 6), 'head', { p: [s * R * 1.06, hc + R * 0.16 + q * R * 0.13, -R * 0.33 + q * R * 0.05], s: [0.6, 1.1, 0.5], r: [0, 0, q * 0.5], c: o.ribbon ?? '#d5231f', ao: 0 }); }
    if (st === 'bun') rig.add(ball(R * 0.44, 12, 9), 'head', { p: [0, hc - R * 0.2, -R * 1.18], s: [1, 0.95, 0.8], c: hairC, t: 'wood', uv: 5 });
    if (st === 'long') rig.add(tube([[0, hc - R * 0.3, -R * 0.95, R * 0.3, R * 0.2], [0, hc - R * 1.3, -R * 1.02, R * 0.2, R * 0.16], [0, hc - R * 2.4, -R * 0.95, R * 0.13, R * 0.12], [0, hc - R * 2.9, -R * 0.9, R * 0.03, R * 0.03]], 8), 'head', { c: hairC, t: 'wood', uv: 5, ao: 0 });
  }
  if (o.veil) { // anchal drawn over the head (ঘোমটা), hair just showing
    rig.add(headGeo(R, (d) => 1.05 - 0.25 * smooth(0.58, 0.48, d.y) * smooth(0.1, 0.3, d.z), [40, 30]), 'head', { c: hairC, ao: 0 });
    const g = headGeo(R, (d) => 1.17 + noise(d.x * 4 + 3, d.y * 4 + 3) * 0.04 + (d.y < 0 ? -d.y * 0.32 : 0), [48, 36]), ix = g.index!.array, p = g.attributes.position, keep: number[] = [];
    for (let i = 0; i < ix.length; i += 3) { const x = (p.getX(ix[i]) + p.getX(ix[i + 1]) + p.getX(ix[i + 2])) / 3 / R, y = ((p.getY(ix[i]) + p.getY(ix[i + 1]) + p.getY(ix[i + 2])) / 3 - hc) / R, z = (p.getZ(ix[i]) + p.getZ(ix[i + 1]) + p.getZ(ix[i + 2])) / 3 / R; if (z > 0.12 && y < 0.78 - x * x * 0.25) continue; if (y < -1.05) continue; keep.push(ix[i], ix[i + 1], ix[i + 2]); }
    g.setIndex(keep); rig.add(g, 'head', { t: 'cloth', c: o.bottomColor ?? '#c8542a', uv: 4, ao: 0.2 });
    const edge: Ring[] = []; for (let i = 0; i <= 12; i++) { const a = -1.95 + (i / 12) * 3.9; edge.push([Math.sin(a) * R * 1.12, hc + Math.cos(a) * R * 0.98 - (abs(a) > 1.5 ? R * 0.2 : 0), R * (0.42 - abs(a) * 0.1), R * 0.045, R * 0.05]); } rig.add(tube(edge, 6), 'head', { c: '#9a1c1c', c2: '#d8a02a', ao: 0 });
  }
  if (o.cap) rig.add(tube([[0, hc + R * 0.4, -R * 0.06, R * 1.14, R * 1.17], [0, hc + R * 0.85, -R * 0.08, R * 1.0, R * 1.03], [0, hc + R * 1.2, -R * 0.06, R * 0.62, R * 0.64]], 20), 'head', { t: 'cloth', c: '#f3efe2', uv: 7 });
  if (o.beard) rig.add(headGeo(R, (d) => 1.05 + noise(d.x * 11 + 3, d.y * 5) * 0.09 - 0.26 * Math.max(smooth(-0.66 + Math.abs(d.x) * 0.75, -0.54 + Math.abs(d.x) * 0.75, d.y), smooth(0.0, -0.18, d.z)) + 0.3 * smooth(-0.55, -0.95, d.y) * smooth(-0.2, 0.3, d.z), [36, 30]), 'head', { c: new THREE.Color(o.beard).multiplyScalar(0.86), c2: o.beard, t: 'wood', uv: 6, ao: 0.1 });
  if (o.glasses) for (const s of [-1, 1]) { rig.add(new THREE.TorusGeometry(R * 0.23, R * 0.025, 6, 20), 'head', { p: [s * R * 0.35, hc + R * 0.02, R * 1.03], r: [0, s * 0.3, 0], c: '#2b211c', ao: 0 }); rig.add(tube([[s * R * 0.58, hc + R * 0.04, R * 0.93, 0.004, 0.004], [s * R * 1.03, hc + R * 0.05, 0, 0.004, 0.004]], 4), 'head', { c: '#2b211c', ao: 0 }); }

  // ---- clothes
  const skirt = (y0: number, y1: number, flare: number, folds: number, k0 = 1.1): THREE.BufferGeometry => {
    const S = few(28, 14), N = few(7, 5), pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N; i++) { const t = i / N, y = y0 + (y1 - y0) * t; for (let j = 0; j <= S; j++) { const a = (j / S) * TAU, f = 1 + Math.sin(a * folds) * 0.045 * t, rx = sw * 0.84 * k0 * (1 + flare * t) * f, rz = sw * (0.78 + belly * 0.5) * k0 * (1 + flare * 1.15 * t) * f; pos.push(Math.sin(a) * rx, y, Math.cos(a) * rz); uv.push((j / S) * 2.4, 1 - t); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const L = rig.id('legL'), RR = rig.id('legR'), Hp = rig.id('hips'), sL = rig.id('shinL'), sR = rig.id('shinR'), Sp = rig.id('spine');
  const skirtW: Weights = (x, y) => { const t = smooth(hip * 1.02, hip * 0.62, y) * 0.92, side = smooth(-hw * 1.7, hw * 1.7, x), q = smooth(legL * 0.55, legL * 0.2, y) * 0.55; if (y > hip) { const u = smooth(hip, hip + tor * 0.3, y); return [[Hp, 1 - u], [Sp, u]]; } return q > 0.02 ? [[Hp, 1 - t], [L, t * side * (1 - q)], [RR, t * (1 - side) * (1 - q)], side > 0.5 ? [sL, t * q] : [sR, t * q]] : [[Hp, 1 - t], [L, t * side], [RR, t * (1 - side)]]; };
  const bc = o.bottomColor ?? '#4a5a6a', tc = o.topColor ?? '#e6d6b0', tt = o.topTex ?? 'cloth', waist = hip + tor * 0.24;
  switch (o.bottom ?? 'shorts') {
    case 'shorts': case 'pants': { const e = o.bottom === 'pants' ? 0.93 : 0.44; rig.add(torso(1.05, 0, hip + tor * 0.24), torsoW, { t: 'cloth', c: bc, uv: 4, ao: 0 }); for (const n of ['L', 'R'] as const) { const [g, w] = limb(n, 'leg', -0.03, e, 1.28, o.bottom === 'pants' ? 1.45 : 1.5); rig.add(g, w, { t: 'cloth', c: bc, uv: 4, ao: 0.1 }); } break; }
    case 'lungi': rig.add(skirt(waist, legL * 0.2, 0.2, 5), skirtW, { t: o.bottomTex ?? 'check', c: bc, uv: 3.4, ao: 0.15 }); if (o.top === 'vest' || o.top === 'bare') rig.add(ball(sw * 0.24, 9, 7), 'hips', { p: [0, waist - 0.01, sw * (0.86 + belly)], s: [1.2, 0.8, 0.6], t: 'check', c: bc, uv: 4 }); break;
    case 'sari': rig.add(skirt(waist, legL * 0.1, 0.3, 7), skirtW, { t: 'sari', c: bc, uv: 0, ao: 0.12 }); break;
    case 'skirt': rig.add(skirt(waist, legL * 0.5, 0.75, 9), skirtW, { t: o.bottomTex ?? 'cloth', c: bc, uv: 3, ao: 0.1 }); break;
  }
  const sleeves = (len: number, c: string, t: TexName, k = 1.38) => { for (const n of ['L', 'R'] as const) { const [g, w] = limb(n, 'arm', 0.03, len, k, k * 1.1); rig.add(g, w, { t, c, uv: 4, ao: 0 }); rig.add(ball(lr * 0.86 * k, 12, 9), 'arm' + n, { p: [(n === 'L' ? 1 : -1) * sw * 0.93, sh - lr * 0.12, 0], s: [1.0, 0.9, 1.0], t, c, uv: 4, ao: 0 }); } };
  switch (o.top ?? 'shirt') {
    case 'shirt': rig.add(torso(1.13, 0, 9, 16, 1.17), torsoW, { t: tt, c: tc, uv: 4, ao: 0.1 }); sleeves(0.36, tc, tt, 1.5); for (const s of [-1, 1]) rig.add(new THREE.BoxGeometry(R * 0.36, R * 0.07, R * 0.26), 'spine', { p: [s * R * 0.24, nk + R * 0.02, sw * 0.42], r: [0.7, s * 0.25, s * -0.45], c: new THREE.Color(tc).multiplyScalar(0.93), t: 'cloth', ao: 0 }); for (let i = 0; i < 3; i++) rig.add(ball(0.009, 6, 5), 'spine', { p: [0, sh - tor * (0.14 + i * 0.17), sw * 0.83], c: '#efe6cf', ao: 0 }); break;
    case 'vest': rig.add(torso(1.05, hip + tor * 0.2, hip + tor * 0.9), torsoW, { t: 'cloth', c: tc, uv: 5, ao: 0.1 }); break;
    case 'punjabi': case 'kameez': rig.add(torso(1.14, 0, 9), torsoW, { t: tt, c: tc, uv: 4, ao: 0.05 }); rig.add(skirt(waist, legL * (o.top === 'kameez' ? 0.55 : 0.5), 0.24, 4, 1.2), skirtW, { t: tt, c: tc, uv: 3, ao: 0.1 }); sleeves(0.94, tc, tt, 1.42); break;
    case 'frock': rig.add(torso(1.12, 0, 9), torsoW, { t: tt, c: tc, uv: 4, ao: 0.05 }); rig.add(skirt(waist, legL * 0.56, 0.95, 9, 1.16), skirtW, { t: tt, c: tc, uv: 3, ao: 0.1 }); for (const n of ['L', 'R'] as const) rig.add(ball(lr * 1.5, 10, 8), 'arm' + n, { p: [(n === 'L' ? 1 : -1) * sw * 1.0, sh - lr * 0.4, 0], s: [1, 0.9, 1], t: tt, c: tc, uv: 4 }); rig.add(tube([[0, waist - 0.02, 0, sw * 0.97, sw * 0.9], [0, waist + 0.025, 0, sw * 0.96, sw * 0.88]], 18), torsoW, { c: '#f7efd8', ao: 0 }); break;
    case 'sari': {
      rig.add(torso(1.07, hip + tor * 0.4, 9), torsoW, { t: 'cloth', c: o.topColor ?? '#7a1f2a', uv: 4, ao: 0 }); sleeves(0.34, o.topColor ?? '#7a1f2a', 'cloth', 1.35);
      const g = torso(1.2, 0, 9, 22), ix = g.index!.array, p = g.attributes.position, keep: number[] = []; for (let i = 0; i < ix.length; i += 3) { const x = (p.getX(ix[i]) + p.getX(ix[i + 1]) + p.getX(ix[i + 2])) / 3 / sw, y = ((p.getY(ix[i]) + p.getY(ix[i + 1]) + p.getY(ix[i + 2])) / 3 - hip) / tor, z = p.getZ(ix[i]); if (y > 0.93 && !o.veil) continue; if (z > 0 && y > 0.62 + x * 0.55) continue; if (z <= 0 && y > 0.5 && x < -0.35 && !o.veil) continue; keep.push(ix[i], ix[i + 1], ix[i + 2]); } g.setIndex(keep); rig.add(g, torsoW, { t: 'cloth', c: bc, uv: 4, ao: 0.05 });
      rig.add(tube([[-sw * 0.95, hip + tor * 0.16, sw * 0.62, 0.012, sw * 0.3], [-sw * 0.2, hip + tor * 0.52, sw * 0.98, 0.012, sw * 0.3], [sw * 0.5, hip + tor * 0.82, sw * 0.78, 0.012, sw * 0.3], [sw * 0.66, sh + tor * 0.09, 0, 0.012, sw * 0.3], [sw * 0.55, sh - tor * 0.1, -sw * 0.8, 0.012, sw * 0.3], [sw * 0.5, hip + tor * 0.05, -sw * 1.05, 0.012, sw * 0.3], [sw * 0.5, legL * 0.62, -sw * 1.22, 0.01, sw * 0.3]], 6, [1, 0, 0]), torsoW, { c: new THREE.Color(bc).multiplyScalar(0.8), c2: new THREE.Color(bc).lerp(new THREE.Color('#9a1c1c'), 0.45), t: 'cloth', uv: 5, ao: 0 }); break;
    }
  }
  if (o.top === 'shari') { // গ্রামের শাড়ি, worn the old way without a blouse: wrapped round the body to under the arms, the anchal over the left shoulder
    const prof: [number, number, number][] = [[-0.12, 0.8, 0.72], [0.1, 0.84, 0.76], [0.24, 0.82, 0.74], [0.4, 0.9, 0.76], [0.55, 0.95, 0.78], [0.66, 1.0, 0.77], [0.73, 1.03, 0.74], [0.745, 0.96, 0.66]];
    const g = tube(prof.map(([t, w, d]): Ring => [0, hip + tor * t, belly * sw * 0.3 * (t < 0.6 ? 1 : 0), sw * w * 1.17, sw * d * 1.2]), 26), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = smooth(0.5, 0.74, (p.getY(i) - hip) / tor), z = p.getZ(i) / sw; p.setY(i, p.getY(i) + q * tor * (z > 0 ? z * 0.09 : z * 0.12)); } g.computeVertexNormals(); rig.add(g, torsoW, { t: 'cloth', c: bc, uv: 4, ao: 0.05 });
    const edge = new THREE.Color(bc).lerp(new THREE.Color(o.topColor ?? '#e0b050'), 0.55); const an = (dx: number, w: number, c: THREE.Color, out: number): void => { rig.add(tube([[-sw * 0.8 + dx, hip + tor * 0.26, sw * 0.5, 0.01, w * 0.4], [-sw * 0.3 + dx, hip + tor * 0.56, sw * 1.0 + out, 0.014, w], [sw * 0.32 + dx, hip + tor * 0.78, sw * 0.9 + out, 0.014, w], [sw * 0.6 + dx, sh + tor * 0.06, sw * 0.3, 0.014, w * 0.9], [sw * 0.6 + dx, sh + tor * 0.08, -sw * 0.25, 0.014, w * 0.9], [sw * 0.5 + dx, sh - tor * 0.16, -sw * 0.86 - out, 0.014, w], [sw * 0.4 + dx, hip + tor * 0.1, -sw * 1.06 - out, 0.014, w * 1.05], [sw * 0.4 + dx, legL * 0.7, -sw * 1.24 - out, 0.012, w * 1.1]], 6, [1, 0, 0]), torsoW, { c, c2: new THREE.Color(bc), t: 'cloth', uv: 5, ao: 0 }); };
    an(0, sw * 0.46, new THREE.Color(bc).multiplyScalar(0.86), 0); an(sw * 0.36, sw * 0.07, edge, 0.012);
    for (const n of ['L', 'R'] as const) { const s = n === 'L' ? 1 : -1; for (let i = 0; i < 3; i++) rig.add(new THREE.TorusGeometry(lr * 0.76, 0.0065, 5, 14), 'fore' + n, { p: [s * (sw * 0.94 + (up + fo) * oa), sh - up - fo * (0.92 - i * 0.08), 0], r: [PI / 2, 0, 0], c: i === 1 ? '#c8201c' : '#e0b64a', ao: 0 }); }
  }
  if (o.jewels) { for (const s of [-1, 1]) { rig.add(ball(R * 0.055, 7, 6), 'head', { p: [s * R * 1.08, hc - R * 0.28, 0], c: '#e0b64a', ao: 0 }); rig.add(new THREE.ConeGeometry(R * 0.095, R * 0.16, 9), 'head', { p: [s * R * 1.09, hc - R * 0.41, 0], c: '#d8a836', ao: 0 }); } rig.add(tube(Array.from({ length: 13 }, (_, i): Ring => { const a = -1.5 + (i / 12) * 3; return [sin(a) * sw * 0.52, nk - tor * 0.03 - Math.cos(a) * tor * 0.13, Math.cos(a) * sw * 0.36 + sw * 0.36, 0.005, 0.005]; }), 5), 'spine', { c: '#c89a30', ao: 0 }); }
  if (o.gamcha === 'shoulder') rig.add(tube([[sw * 0.5, sh - tor * 0.42, sw * 0.98, 0.01, sw * 0.27], [sw * 0.6, sh - tor * 0.05, sw * 0.82, 0.012, sw * 0.27], [sw * 0.66, sh + lr * 0.9, 0, 0.012, sw * 0.27], [sw * 0.6, sh - tor * 0.05, -sw * 0.8, 0.012, sw * 0.27], [sw * 0.5, sh - tor * 0.5, -sw * 0.92, 0.01, sw * 0.27]], 8, [1, 0, 0]), 'spine', { t: 'gamcha', uv: 5, ao: 0 });
  if (o.gamcha === 'head') { rig.add(tube([[0, hc + R * 0.42, 0, R * 1.14, R * 1.17], [0, hc + R * 0.7, 0, R * 1.05, R * 1.07]], 22), 'head', { t: 'gamcha', uv: 5, ao: 0 }); rig.add(ball(R * 0.2, 8, 6), 'head', { p: [R * 0.4, hc + R * 0.55, -R * 1.1], t: 'gamcha', uv: 5 }); }
  if (o.gamcha === 'waist') rig.add(tube([[0, waist - 0.05, belly * sw * 0.3, sw * 0.99, sw * (0.92 + belly)], [0, waist + 0.03, belly * sw * 0.3, sw * 0.97, sw * (0.9 + belly)]], 20), torsoW, { t: 'gamcha', uv: 5, ao: 0 });
  if (o.top === 'sari') for (const n of ['L', 'R'] as const) { const s = n === 'L' ? 1 : -1; for (let i = 0; i < 2; i++) rig.add(new THREE.TorusGeometry(lr * 0.78, 0.006, 5, 14), 'fore' + n, { p: [s * (sw * 0.94 + (up + fo) * oa), sh - up - fo * (0.9 - i * 0.1), 0], r: [PI / 2, 0, 0], c: i ? '#c8201c' : '#e0b64a', ao: 0 }); }

  const p = new Puppet(rig, PEOPLE_POSES, H, setFace);
  const fg = headGeo(R * 1.012, undefined, [22, 16, PI / 2 - 1.05, 2.1, 0.85, 1.5]); fg.translate(0, -nk, 0); const face = new THREE.Mesh(fg, fm); face.renderOrder = 1; face.receiveShadow = true; p.bones.head.add(face);
  void fbm; return p;
}

// ------------------------------------------------------------------ the cast
export type CastId = 'raju' | 'mother' | 'father' | 'grandma' | 'sister' | 'babu' | 'montu' | 'kader' | 'rahim' | 'kalam' | 'grandpa' | 'teacher' | 'shopkeeper' | 'fisher' | 'boatman' | 'villagerM' | 'villagerF' | 'schoolgirl' | 'vendor' | 'rival' | 'rajuSchool' | 'fulbanu' | 'jamila' | 'notunbou' | 'baul' | 'bioscope';
export const CAST: Record<CastId, { bn: string; en: string; role: { bn: string; en: string }; look: Look }> = {
  raju: { bn: 'রাজু', en: 'Raju', role: { bn: 'আমাদের দুরন্ত নায়ক, ১১ বছর', en: 'Our restless hero, 11' }, look: { h: 1.28, skin: '#c48a5c', hair: 'messy', top: 'shirt', topColor: '#f0e2bd', topTex: 'stripe', bottom: 'shorts', bottomColor: '#4c6350' } },
  rajuSchool: { bn: 'রাজু (স্কুল ড্রেস)', en: 'Raju (uniform)', role: { bn: 'স্কুলের দিনে', en: 'For the school chapter' }, look: { h: 1.28, skin: '#c48a5c', hair: 'side', top: 'shirt', topColor: '#f7f5ec', bottom: 'shorts', bottomColor: '#24365c' } },
  mother: { bn: 'মা', en: 'Mother', role: { bn: 'রাজুর মা', en: "Raju's mother" }, look: { h: 1.56, head: 0.155, skin: '#cf9a6c', top: 'sari', topColor: '#6d1f2c', bottom: 'sari', bottomColor: '#d8862c', veil: true, lashes: true, lips: '#9c4030', feet: 'bare' } },
  father: { bn: 'বাবা', en: 'Father', role: { bn: 'কৃষক, কথা কম কাজ বেশি', en: 'A farmer of few words' }, look: { h: 1.68, head: 0.155, build: 1.12, skin: '#ad7650', hair: 'short', top: 'vest', topColor: '#f1ead8', bottom: 'lungi', bottomColor: '#4f7f9c', gamcha: 'shoulder', moustache: '#24150e', brow: 1.25, feet: 'bare' } },
  grandma: { bn: 'দাদি', en: 'Grandmother', role: { bn: 'গল্পের ঝুড়ি', en: 'Keeper of all the stories' }, look: { h: 1.42, head: 0.155, build: 1.05, skin: '#c4946c', hairColor: '#d9d5cc', top: 'sari', topColor: '#e6e0d0', bottom: 'sari', bottomColor: '#efe8d8', veil: true, wrinkles: true, glasses: true, feet: 'bare' } },
  sister: { bn: 'মিনু', en: 'Minu', role: { bn: 'রাজুর ছোট বোন, ৬ বছর', en: "Raju's little sister, 6" }, look: { h: 1.02, head: 0.16, skin: '#d09a6c', hair: 'pigtails', top: 'frock', topColor: '#e8553f', bottom: 'shorts', bottomColor: '#f0e2bd', lashes: true, ribbon: '#e02020' } },
  babu: { bn: 'বাবু', en: 'Babu', role: { bn: 'সবচেয়ে কাছের বন্ধু', en: 'Best friend' }, look: { h: 1.25, build: 1.25, belly: 0.3, skin: '#bb8258', hair: 'crop', top: 'shirt', topColor: '#d9a02a', bottom: 'shorts', bottomColor: '#6b3a2c' } },
  montu: { bn: 'মন্টু', en: 'Montu', role: { bn: 'পুকুরপাড়ের রাজা', en: 'King of the pond bank' }, look: { h: 1.2, build: 0.9, skin: '#c08c64', hair: 'curly', top: 'bare', bottom: 'shorts', bottomColor: '#b5432f', gamcha: 'waist', feet: 'bare' } },
  kader: { bn: 'কাদের', en: 'Kader', role: { bn: 'লম্বা, গোলরক্ষক', en: 'The tall one, goalkeeper' }, look: { h: 1.42, build: 0.92, skin: '#b67e55', hair: 'side', top: 'shirt', topColor: '#5f9a8a', bottom: 'shorts', bottomColor: '#3c4256' } },
  rival: { bn: 'সেলিম', en: 'Selim', role: { bn: 'পাশের পাড়ার ঘুড়িবাজ', en: 'Rival kite flyer' }, look: { h: 1.33, skin: '#be885e', hair: 'short', top: 'shirt', topColor: '#b03a5a', bottom: 'pants', bottomColor: '#4a4a52' } },
  schoolgirl: { bn: 'শাপলা', en: 'Shapla', role: { bn: 'ক্লাসের ফার্স্ট গার্ল', en: 'Top of the class' }, look: { h: 1.27, skin: '#ca9264', hair: 'long', top: 'frock', topColor: '#3c7fae', bottom: 'shorts', bottomColor: '#f0e8d8', lashes: true } },
  rahim: { bn: 'রহিম চাচা', en: 'Rahim Chacha', role: { bn: 'সবজি বাগানের কড়া পাহারাদার', en: 'Guards his vegetables fiercely' }, look: { h: 1.62, head: 0.155, build: 1.15, belly: 0.35, skin: '#a9744e', hair: 'bald', top: 'vest', topColor: '#e9e0c8', bottom: 'lungi', bottomColor: '#7a4a3a', moustache: '#3a302a', brow: 1.7, gamcha: 'waist' } },
  kalam: { bn: 'কালাম ভাই', en: 'Kalam Bhai', role: { bn: 'চায়ের দোকানি', en: 'Runs the tea stall' }, look: { h: 1.66, head: 0.155, skin: '#bb8258', hair: 'side', top: 'shirt', topColor: '#8aa6b8', bottom: 'lungi', bottomColor: '#3f6b4c', gamcha: 'shoulder' } },
  grandpa: { bn: 'হাশেম দাদু', en: 'Hashem Dadu', role: { bn: 'পাড়ার মুরুব্বি', en: 'The village elder' }, look: { h: 1.58, head: 0.155, skin: '#c08c64', hair: 'bald', hairColor: '#eee', top: 'punjabi', topColor: '#f3efe4', bottom: 'lungi', bottomColor: '#dcd6c4', bottomTex: 'cloth', cap: true, beard: '#ece8de', wrinkles: true, glasses: true } },
  teacher: { bn: 'হেডস্যার', en: 'Headmaster', role: { bn: 'প্রধান শিক্ষক', en: 'Head of the school' }, look: { h: 1.68, head: 0.155, skin: '#c4946c', hair: 'side', hairColor: '#6a625c', top: 'punjabi', topColor: '#e8dcc0', bottom: 'pants', bottomColor: '#f0ebdc', glasses: true, moustache: '#4a423c' } },
  shopkeeper: { bn: 'মুদি দোকানি', en: 'Grocer', role: { bn: 'দরদাম করেন হাসিমুখে', en: 'Bargains with a smile' }, look: { h: 1.6, head: 0.155, build: 1.25, belly: 0.55, skin: '#be885e', hair: 'side', top: 'shirt', topColor: '#d9c9a0', bottom: 'lungi', bottomColor: '#6a4a7a', moustache: '#24150e' } },
  fisher: { bn: 'জেলে কাকা', en: 'Fisherman', role: { bn: 'জাল আর নদী তাঁর জীবন', en: 'Lives by net and river' }, look: { h: 1.64, head: 0.155, skin: '#93603e', hair: 'curly', top: 'bare', bottom: 'lungi', bottomColor: '#56704a', gamcha: 'head', feet: 'bare' } },
  boatman: { bn: 'মাঝি', en: 'Boatman', role: { bn: 'গান গাইতে গাইতে নৌকা বান', en: 'Sings as he rows' }, look: { h: 1.66, head: 0.155, skin: '#9c6844', hair: 'bald', top: 'vest', topColor: '#d8c8a0', bottom: 'lungi', bottomColor: '#a3482e', gamcha: 'head', beard: '#5a504a', feet: 'bare' } },
  vendor: { bn: 'আইসক্রিমওয়ালা', en: 'Ice cream vendor', role: { bn: 'ঘণ্টা শুনলেই দৌড়', en: 'Everyone runs at his bell' }, look: { h: 1.64, head: 0.155, build: 0.92, skin: '#b07a52', hair: 'short', top: 'shirt', topColor: '#c86a4a', bottom: 'pants', bottomColor: '#6a6a5a', gamcha: 'shoulder' } },
  villagerM: { bn: 'গ্রামবাসী', en: 'Villager', role: { bn: 'হাটে দেখা হয়', en: 'Seen at the market' }, look: { h: 1.65, head: 0.155, skin: '#b67e55', hair: 'short', top: 'punjabi', topColor: '#9fb6a4', bottom: 'lungi', bottomColor: '#8a4a3a', cap: true, beard: '#2b211c' } },
  villagerF: { bn: 'গ্রামের চাচি', en: 'Village aunt', role: { bn: 'কলসি কাঁখে জল আনতে যান', en: 'Fetches water at dawn' }, look: { h: 1.54, head: 0.155, skin: '#c08c64', top: 'sari', topColor: '#24483c', bottom: 'sari', bottomColor: '#3f8a74', veil: true, lashes: true, lips: '#9c4030', bindi: false, feet: 'bare' } },
  // the folk outside the missions
  fulbanu: { bn: 'ফুলবানু', en: 'Fulbanu', role: { bn: 'কলসি কাঁখে নদীতে যান, গ্রামের সব খবর জানেন', en: 'Fetches river water and knows all the news' }, look: { h: 1.56, head: 0.155, build: 0.98, skin: '#b67e55', hair: 'bun', top: 'shari', topColor: '#e8b84a', bottom: 'sari', bottomColor: '#a3302a', lashes: true, lips: '#8f3428', bindi: true, jewels: true, feet: 'bare' } },
  jamila: { bn: 'জমিলা খালা', en: 'Jamila Khala', role: { bn: 'মুখে পান, পেটে গোপন কথা', en: 'Chews paan and cannot keep a secret' }, look: { h: 1.5, head: 0.155, build: 1.12, skin: '#a9744e', hair: 'bun', hairColor: '#6e665f', top: 'shari', topColor: '#c23a2e', bottom: 'sari', bottomColor: '#4f7a58', wrinkles: true, lips: '#a83226', feet: 'bare' } },
  notunbou: { bn: 'নতুন বউ', en: 'The new bride', role: { bn: 'লাজুক, এখনো পথ চিনছে', en: 'Shy, still learning the lanes' }, look: { h: 1.52, head: 0.155, build: 0.95, skin: '#c8935f', top: 'shari', topColor: '#c22a34', bottom: 'sari', bottomColor: '#dba03a', veil: true, lashes: true, lips: '#9c3030', bindi: true, feet: 'bare' } },
  baul: { bn: 'লালু বাউল', en: 'Lalu the baul', role: { bn: 'একতারা হাতে গান গেয়ে বেড়ান', en: 'Wanders and sings with his ektara' }, look: { h: 1.64, head: 0.155, build: 0.95, skin: '#a9744e', hair: 'long', hairColor: '#d8d2c6', top: 'punjabi', topColor: '#dd7a22', bottom: 'lungi', bottomColor: '#e9dcc0', bottomTex: 'cloth', gamcha: 'head', beard: '#e4ded2', wrinkles: true, feet: 'bare' } },
  bioscope: { bn: 'বায়োস্কোপওয়ালা', en: 'The bioscope man', role: { bn: 'এক বাক্সে সারা দুনিয়া', en: 'The whole world in one box' }, look: { h: 1.66, head: 0.155, skin: '#b07a52', hair: 'curly', top: 'shirt', topColor: '#6a3f8a', topTex: 'stripe', bottom: 'lungi', bottomColor: '#b0442e', moustache: '#24150e', gamcha: 'waist', brow: 1.2 } },
};
export const makeCast = (id: CastId) => person(CAST[id].look);
