// লালি and ধলি: led on a rope, stubborn, greedy, and tied to a stake at the end.
import * as THREE from 'three';
import { clamp, damp } from '../core/util.ts';
import type { Village } from '../world/village.ts';
import { GARDEN, YARDS, ellipse, inGarden } from '../world/map.ts';
import type { Actor } from './actor.ts';
import type { Critter } from './npc.ts';
import { Rope } from './rope.ts';

export type CowState = 'shed' | 'waiting' | 'led' | 'refuse' | 'stray' | 'eating' | 'tied' | 'grazing';
export interface Cow { id: 'lali' | 'dholi'; bn: string; en: string; body: Critter; state: CowState; stall: [number, number]; rope: Rope; stake: number; /** 0..1: how badly she wants the vegetables. */ greed: number; taste: number; calm: number; /** Metres walked on the rope. */ walked: number; stuck: number; eaten: number; bite: number; hop: number }
export const STAKES: [number, number][] = [[-3, -36], [1, -34.6], [5, -35.4]];
/** The gap in Rahim chacha's fence, on the road side. */
export const GAP: [number, number] = [GARDEN.x0 + 4.9, GARDEN.z0];
export const RAHIM_YARD = YARDS[2];
/** Where each cow is when nobody is leading her. */
const DAY = [7, 17.7] as const;

export class Herd {
  cows: Cow[]; calf: Critter; group = new THREE.Group(); trail: [number, number][] = []; handler: Actor | null = null;
  /** Mission 1 is done: they spend their days in the field. */
  routine = false; on: (e: 'refuse' | 'stray' | 'bite' | 'yard' | 'reach', c: Cow) => void = () => {};
  /** How far along the lead walk each planned sulk comes. */
  sulks: number[] = []; private v: Village; private a = new THREE.Vector3(); private b = new THREE.Vector3(); private yardT = 0; private check = 0;
  constructor(v: Village, lali: Critter, dholi: Critter, calf: Critter) {
    this.v = v; this.calf = calf; const mk = (id: Cow['id'], bn: string, en: string, body: Critter, stall: [number, number], taste: number): Cow => { const rope = new Rope(3); this.group.add(rope.mesh); body.hired = true; body.gait.runAt = 2.75; body.gait.stride = 1.25; return { id, bn, en, body, state: 'shed', stall, rope, stake: -1, greed: 0, taste, calm: 0, walked: 0, stuck: 0, eaten: 0, bite: 0, hop: 0 }; };
    this.cows = [mk('lali', 'লালি', 'Lali', lali, [-57.1, 12.4], 1), mk('dholi', 'ধলি', 'Dholi', dholi, [-54.7, 12.4], 0.72)]; this.toShed();
  }
  toShed() { for (const c of this.cows) { c.state = 'shed'; c.stake = -1; c.rope.hide(); Object.assign(c, { greed: 0, walked: 0, eaten: 0, stuck: 0, calm: 0, taste: c.id === 'lali' ? 1 : 0.72 }); c.body.path = []; c.body.ghost = true; c.body.gait.idle = 'idle'; c.body.place(c.stall[0], c.stall[1], Math.PI); } this.calf.leader = null; this.calf.home = [-54, 18.6]; this.calf.place(-54, 18.6); this.trail = []; this.handler = null; this.v.setGate(false, true); }
  toField() { this.cows.forEach((c, i) => { c.stake = i; c.state = 'grazing'; c.body.ghost = false; c.body.path = []; c.body.place(STAKES[i][0] + 1.2, STAKES[i][1] - 1.1, 2.4 + i); }); this.calf.leader = null; this.calf.home = [1, -39]; this.calf.place(1, -38.5); this.handler = null; this.v.setGate(true, true); }
  /** Put them where they belong at this hour. */
  home(hour: number) { this.routine && hour >= DAY[0] && hour < DAY[1] ? this.toField() : this.toShed(); }
  attach(c: Cow, handler: Actor) { this.handler = handler; c.state = 'waiting'; c.body.ghost = true; if (!this.trail.length) this.trail.push([handler.pos.x, handler.pos.z]); }
  get held() { return this.cows.filter((c) => c.state === 'led' || c.state === 'refuse' || c.state === 'waiting'); }
  setOff() { this.trail = [[-56, 13], [-56, 15.4]]; const h = this.handler!; if (Math.hypot(h.pos.x + 56, h.pos.z - 15.4) > 0.5) this.trail.push([h.pos.x, h.pos.z]); for (const c of this.cows) if (c.state === 'waiting') c.state = 'led'; }
  refuse(c: Cow) { c.state = 'refuse'; c.stuck = 0; this.on('refuse', c); }
  /** A friendly pat on the rump gets a sulking cow going. */
  pat(c: Cow) { c.state = 'led'; c.hop = 0.9; c.greed = 0; c.calm = 5; }
  tug(c: Cow) { c.greed = Math.max(0, c.greed - 0.5); }
  catch(c: Cow) { c.state = 'led'; c.greed = 0; c.taste *= 0.6; for (const o of this.cows) o.calm = Math.max(o.calm, 15); c.body.path = []; c.body.ghost = false; }
  rump(c: Cow): [number, number] { return [c.body.pos.x - Math.sin(c.body.yaw) * 1.15, c.body.pos.z - Math.cos(c.body.yaw) * 1.15]; }
  tie(c: Cow, stake: number) { c.state = 'tied'; c.stake = stake; if (!this.held.length) { this.handler = null; this.calf.leader = null; this.calf.home = [STAKES[stake][0], STAKES[stake][1] - 3]; } }
  nearGap(c: Cow) { return Math.hypot(c.body.pos.x - GAP[0], c.body.pos.z - GAP[1]); }

  /** Fastest the handler may go, and how far each taut rope lets them. */
  get cap() { return this.held.some((c) => c.state !== 'waiting') ? 2.15 : 9; }
  restrain(h: Actor) { for (const c of this.held) { const R = c.state === 'refuse' ? 2.9 : c.state === 'waiting' ? 3.4 : c === this.cows[0] ? 4.2 : 6, dx = h.pos.x - c.body.pos.x, dz = h.pos.z - c.body.pos.z, d = Math.hypot(dx, dz); if (d > R && !(c.state === 'led' && c.stuck > 1.6)) { h.pos.x = c.body.pos.x + (dx / d) * R; h.pos.z = c.body.pos.z + (dz / d) * R; if (d > R + 1) h.speed = Math.min(h.speed, 0.6); return c; } } return null; }

  /** Point on the handler's own footsteps, `back` metres behind. */
  private along(back: number, h: Actor): [number, number] { let x = h.pos.x, z = h.pos.z; for (let i = this.trail.length - 1; i >= 0; i--) { const [a, b] = this.trail[i], d = Math.hypot(a - x, b - z); if (d >= back) { const t = back / d; return [x + (a - x) * t, z + (b - z) * t]; } back -= d; x = a; z = b; } return [x, z]; }
  tick(dt: number, player: THREE.Vector3, hour: number, near: (x: number, z: number) => boolean) {
    const h = this.handler; if (h && this.trail.length) { const l = this.trail[this.trail.length - 1]; if (Math.hypot(l[0] - h.pos.x, l[1] - h.pos.z) > 0.35) { this.trail.push([h.pos.x, h.pos.z]); if (this.trail.length > 90) this.trail.shift(); } }
    if (!h && this.routine && (this.check -= dt) < 0) { this.check = 1.5; const day = hour >= DAY[0] && hour < DAY[1], out = this.cows[0].state === 'grazing' || this.cows[0].state === 'tied'; if (day !== out && !near(-56, 12) && !near(1, -36)) day ? this.toField() : this.toShed(); }
    this.yardT -= dt; let order = 0;
    for (const c of this.cows) {
      const b = c.body; c.calm -= dt; c.hop = Math.max(0, c.hop - dt);
      if (c.state === 'led' && h) {
        const [tx, tz] = this.along(1.9 + order * 2.3, h), dx = tx - b.pos.x, dz = tz - b.pos.z, d = Math.hypot(dx, dz), sp = clamp(d * 1.7, 0, c.hop > 0 ? 3.2 : 2.55), x0 = b.pos.x, z0 = b.pos.z; order++;
        if (b.ghost && b.pos.z > 14.9) b.ghost = false; if (d > 0.22) b.walk(dx / d, dz / d, sp, dt); else b.walk(0, 0, 0, dt); const m = Math.hypot(b.pos.x - x0, b.pos.z - z0); c.walked += m; c.stuck = d > 1.1 && m < dt * 0.35 ? c.stuck + dt : Math.max(0, c.stuck - dt * 3); if (c.stuck > 1.6) b.ghost = true; else if (c.stuck === 0 && b.pos.z < 60 && !(b.pos.x > -59.5 && b.pos.x < -52.5 && b.pos.z > 9 && b.pos.z < 15)) b.ghost = false;
        const g = this.nearGap(c); if (g < 10.5 && c.calm < 0) { const pace = h.speed > 2.9 ? 1.6 : h.speed > 1 ? 0.8 : 1.35; c.greed = clamp(c.greed + dt * 0.23 * c.taste * pace * (g < 6.5 ? 1.25 : 0.8)); } else c.greed = Math.max(0, c.greed - dt * 0.2); b.gait.idle = c.greed > 0.55 ? 'refuse' : 'idle';
        if (c.greed >= 1) { c.state = 'stray'; b.ghost = false; const i = this.cows.indexOf(c); b.path = [[GAP[0], GAP[1] - 1.5], [GAP[0], GAP[1] + 1.4], [GARDEN.x0 + 4 + i * 2.6, GARDEN.z0 + 3.4 + i]]; b.pace = 2.6; b.onArrive = () => { c.state = 'eating'; c.stuck = 0; c.bite = 1.2; this.on('reach', c); }; c.stuck = 0; for (const o of this.cows) if (o !== c) { o.calm = Math.max(o.calm, 6); o.greed *= 0.4; } this.on('stray', c); }
        if (this.sulks.length && c.id === 'dholi' && c.walked > this.sulks[0] && g > 11 && b.pos.z !== clamp(b.pos.z, 9, 16.6)) { this.sulks.shift(); this.refuse(c); }
        if (this.yardT < 0 && ellipse(RAHIM_YARD, b.pos.x, b.pos.z) < 0.95) { this.yardT = 9; this.on('yard', c); }
      } else if (c.state === 'refuse') { b.walk(0, 0, 0, dt); b.gait.idle = 'refuse'; order++; }
      else if (c.state === 'waiting') { b.walk(0, 0, 0, dt); b.gait.idle = 'idle'; if (h) b.goalYaw = Math.atan2(h.pos.x - b.pos.x, h.pos.z - b.pos.z) * 0.6; }
      else if (c.state === 'stray') { c.stuck += dt; if (c.stuck > 4.5) b.ghost = true; }
      else if (c.state === 'eating') { b.walk(0, 0, 0, dt); b.gait.idle = 'graze'; if ((c.bite -= dt) < 0) { c.bite = 3.2; c.eaten++; this.on('bite', c); } }
      else if (c.state === 'tied') { const s = STAKES[c.stake], dx = s[0] + 0.9 - b.pos.x, dz = s[1] - 1.3 - b.pos.z, d = Math.hypot(dx, dz); if (d > 0.5) b.walk(dx / d, dz / d, 1, dt); else { c.state = 'grazing'; } b.gait.idle = 'graze'; }
      else if (c.state === 'grazing') { b.walk(0, 0, 0, dt); b.gait.idle = Math.sin(hour * 60 + c.stake * 2) > -0.75 ? 'graze' : 'idle'; }
      const dp = Math.hypot(b.pos.x - player.x, b.pos.z - player.z); b.root.visible = dp < 70; if (dp < 70 || c.state !== 'shed') { b.puppet.speed = 1; b.update(dt, dp < 70); }
      // rope from collar to hand or stake
      if (c.state === 'shed' || c.state === 'stray' || c.state === 'eating' || dp > 60) { c.rope.hide(); continue; } b.puppet.bones.neck.getWorldPosition(this.a); this.a.x += Math.sin(b.yaw) * 0.24; this.a.z += Math.cos(b.yaw) * 0.24; this.a.y -= 0.02;
      if (c.stake >= 0) { const s = STAKES[c.stake]; this.b.set(s[0] + 0.02, this.v.y(s[0], s[1]) + 0.3, s[1]); c.rope.length = 2.6; } else if (h) { h.puppet.bones.handR.getWorldPosition(this.b); c.rope.length = damp(c.rope.length, c.state === 'refuse' || c.greed > 0.6 ? this.a.distanceTo(this.b) * 1.01 : this.a.distanceTo(this.b) * 1.07 + 0.12, 5, dt); } c.rope.set(this.b, this.a, this.v.y(this.a.x, this.a.z));
    }
  }
}
void inGarden;
