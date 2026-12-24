// Rod fishing, used by Missions 9 and 12: cast, watch the bobber, strike when it goes under, then play the fish in.
import * as THREE from 'three';
import type { Game } from '../game.ts';
import { clamp } from '../core/util.ts';
import { WATER_Y } from '../world/map.ts';
import { FISH, fish, type FishId } from '../assets/animals.ts';
import { bobber, fishingRod } from '../assets/props.ts';
import { T2, Thread, mini, type Props } from './tools.ts';

export const FISH_IDS = Object.keys(FISH) as FishId[];
/** Pull strength and how lively each fish is. */
const FIGHT: Record<FishId, number> = { punti: 0, tilapia: 0.45, shing: 0.6, magur: 0.7, katla: 0.9, rui: 1 };
export interface Water { x: number; z: number; /** Which way the water is. */ yaw: number; odds: Partial<Record<FishId, number>> }

export class Angler {
  rod: THREE.Object3D; bob: THREE.Object3D; line = new Thread(0xdcd6c4); g: Game; w: Water; props: Props; state: 'aim' | 'fly' | 'wait' | 'bite' | 'fight' | 'show' | 'off' = 'aim'; worms = 6; caught: FishId[] = []; onCatch: (f: FishId) => void = () => {}; onMiss: () => void = () => {};
  private t = 0; private pow = 0; private at = new THREE.Vector3(); private from = new THREE.Vector3(); private dip = 0; private next = 0; private fishId: FishId = 'punti'; private pull = 0.5; private prog = 0; private end: () => void; private shown: THREE.Object3D | null = null; private lost = 0; private run = 0; private y: number | null;
  /** `y` fixes the standing height, for fishing from a boat. */
  constructor(g: Game, w: Water, props: Props, y: number | null = null) {
    this.g = g; this.w = w; this.props = props; this.y = y; this.rod = props.hold(fishingRod(), 'raju', 'handR', [0, -0.05, 0.05], [1.15, 0, 0]); this.bob = props.put(bobber(), w.x, w.z, { s: 2.8 }); this.bob.visible = false; g.scene.add(this.line.line); props.list.push(this.line.line);
    const p = g.player; if (y === null) p.place(w.x, w.z, w.yaw); p.gait.idle = 'fish'; const c = Math.sin(w.yaw), d = Math.cos(w.yaw), b = (y ?? g.village.y(w.x, w.z)); g.rig.film([{ from: [w.x - c * 4.2 + d * 1.7, b + 3.1, w.z - d * 4.2 - c * 1.7], to: [w.x - c * 3.9 + d * 1.6, b + 2.9, w.z - d * 3.9 - c * 1.6], look: [w.x + c * 4, WATER_Y + 0.2, w.z + d * 4], sec: 2, fov: 39 }], false); this.aim(); this.end = mini(g, null, () => this.press(), (dt) => this.tick(dt)); this.label();
  }
  private label() { const s = this.state; this.g.ui.tap(s === 'aim' ? T2('বড়শি ফেলো', 'Cast') : s === 'wait' || s === 'bite' ? T2('টান দাও', 'Pull!') : s === 'fight' ? T2('টানো, ছাড়ো', 'Tap to reel') : null, () => this.press()); }
  private aim() { this.state = 'aim'; this.t = 0; this.bob.visible = false; if (this.shown) { this.props.drop(this.shown); this.shown = null; } this.label(); }
  private press() {
    const g = this.g; if (this.state === 'aim') { if (this.worms <= 0) { this.onMiss(); return; } this.state = 'fly'; this.t = 0; const d = 2.6 + this.pow * 4.6; this.from.copy(this.tip()); this.at.set(this.w.x + Math.sin(this.w.yaw) * d, WATER_Y, this.w.z + Math.cos(this.w.yaw) * d); this.bob.visible = true; g.ui.gauge(null); g.player.gait.idle = 'throw'; g.player.puppet.t = 0.55; g.sound.wings(); this.label(); }
    else if (this.state === 'wait') { this.worms--; g.sound.splash(0.1); g.toast(T2(this.dip > 0 ? 'এত জলদি না! শুধু ঠোকর দিচ্ছিল।' : 'এখনো কিছু ধরেনি!', this.dip > 0 ? 'Too soon! It was only nibbling.' : 'Nothing was biting yet!'), 1.8); this.onMiss(); this.aim(); }
    else if (this.state === 'bite') { this.pull = 0.45; this.prog = 0; this.lost = 0; this.run = 0; if (FIGHT[this.fishId] < 0.1) this.land(); else { this.state = 'fight'; g.sound.splash(0.3); g.toast(T2('বড় মাছ! সুতা সবুজে রাখো!', 'A big one! Keep the line in the green!'), 2); this.label(); } }
    else if (this.state === 'fight') { this.pull = Math.min(1.05, this.pull + 0.13); g.ui.pulse(); g.sound.ui('tap'); }
  }
  private tip() { return this.rod.localToWorld(new THREE.Vector3(0, 2.3, 0.46)); }
  private choose() { const far = this.pow, w = FISH_IDS.map((f) => (this.w.odds[f] ?? 0) * (FIGHT[f] > 0.8 ? 0.3 + far * 1.5 : FIGHT[f] < 0.1 ? 1.3 - far : 1)), n = w.reduce((a, b) => a + b, 0); let r = Math.random() * n; for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return FISH_IDS[i]; return 'punti' as FishId; }
  private land() { const g = this.g, f = this.fishId; this.state = 'show'; this.t = 0; this.worms--; g.ui.gauge(null); this.label(); g.sound.splash(0.45); this.shown = this.props.put(fish(f), this.at.x, this.at.z); this.shown.scale.setScalar(f === 'punti' ? 1.7 : 1.25); this.bob.visible = false; }
  private tick(dt: number) {
    const g = this.g, p = g.player; this.t += dt; if (this.state !== 'fly') p.gait.idle = 'fish'; if (this.y === null) p.goalYaw = this.w.yaw;
    if (this.state === 'aim') { this.pow = 1 - Math.abs(((this.t * 0.9) % 2) - 1); g.ui.gauge(T2('কত দূরে ফেলবে?', 'How far will you cast?'), this.pow); }
    else if (this.state === 'fly') { const k = clamp(this.t / 0.7); this.bob.position.lerpVectors(this.from, this.at, k); this.bob.position.y += Math.sin(k * Math.PI) * 1.6; if (k >= 1) { this.state = 'wait'; this.t = 0; this.dip = 0; this.next = 1.6 + Math.random() * 2.2; this.run = 1 + Math.floor(Math.random() * 3); this.fishId = this.choose(); g.sound.splash(0.12); this.label(); } }
    else if (this.state === 'wait') { this.dip = Math.max(0, this.dip - dt * 2.6); if ((this.next -= dt) < 0) { if (this.run-- > 0) { this.dip = 1; this.next = 0.8 + Math.random() * 1.5; g.sound.ui('tap'); } else { this.state = 'bite'; this.t = 0; g.sound.splash(0.2); } } this.bob.position.set(this.at.x, WATER_Y - 0.02 + Math.sin(this.t * 2.4) * 0.018 - this.dip * 0.07, this.at.z); this.bob.rotation.z = Math.sin(this.t * 1.7) * 0.12 + this.dip * 0.3; }
    else if (this.state === 'bite') { this.bob.position.y = WATER_Y - 0.3; const lim = 1.15 - FIGHT[this.fishId] * 0.25; if (this.t > lim) { this.worms--; g.toast(T2('ইশ! টোপ খেয়ে পালালো।', 'Drat! It ate the bait and fled.'), 1.8); this.onMiss(); this.aim(); } }
    else if (this.state === 'fight') { const f = FIGHT[this.fishId]; this.pull -= dt * (0.3 + f * 0.32 + Math.max(0, Math.sin(this.t * 2.3)) * f * 0.35); const good = this.pull > 0.34 && this.pull < 0.8; this.prog += good ? dt * (0.34 - f * 0.12) : 0; this.lost = good ? Math.max(0, this.lost - dt) : this.lost + dt; g.ui.gauge(T2(this.pull >= 0.8 ? 'সুতা ছিঁড়বে! ছাড়ো' : this.pull <= 0.34 ? 'ঢিল পড়ছে! টানো' : 'এইতো, এভাবেই!', this.pull >= 0.8 ? 'It will snap! Ease off' : this.pull <= 0.34 ? 'Too slack! Pull' : 'Just like that!'), this.prog, { zone: [0.34, 0.8], needle: clamp(this.pull), tone: 'water' });
      const k = 1 - this.prog * 0.75; this.bob.position.set(this.w.x + (this.at.x - this.w.x) * k + Math.sin(this.t * 3.1) * 0.7 * f, WATER_Y - 0.12, this.w.z + (this.at.z - this.w.z) * k + Math.cos(this.t * 2.6) * 0.4 * f); if (Math.random() < dt * 2) g.sound.splash(0.14); if (this.prog >= 1) this.land(); else if (this.lost > 1.5) { this.worms--; g.toast(this.pull >= 0.8 ? T2('সুতা ছিঁড়ে গেল!', 'The line snapped!') : T2('মাছ ছুটে গেল!', 'It got away!'), 1.8); g.sound.creak(); this.onMiss(); this.aim(); } }
    else if (this.state === 'show' && this.shown) { const k = clamp(this.t / 0.7), h = new THREE.Vector3(p.pos.x + Math.cos(p.yaw) * -0.62, p.root.position.y + 1.45, p.pos.z + Math.sin(p.yaw) * 0.62); this.shown.position.lerpVectors(this.at, h, k); this.shown.position.y += Math.sin(k * Math.PI) * 1.3 ; this.shown.rotation.set(0, p.yaw + Math.PI / 2, k >= 1 ? 0.5 + Math.sin(this.t * 14) * 0.25 : this.t * 9); p.puppet.face('happy'); if (this.t > 0.75 && this.t - dt <= 0.75) { const f = FISH[this.fishId]; g.sound.ui('good'); this.caught.push(this.fishId); g.save.items['fish-' + this.fishId] = (g.save.items['fish-' + this.fishId] ?? 0) + 1; g.toast(T2(`${f.bn} মাছ ধরেছ!`, `You caught a ${f.en}!`), 2.4); } if (this.t > 2.6) { p.puppet.face('calm'); this.aim(); this.onCatch(this.fishId); } }
    const tip = this.tip(), on = this.bob.visible; this.line.line.visible = on || this.state === 'show'; if (on || this.shown) this.line.set(tip, on ? this.bob.position : this.shown!.position, this.state === 'fight' ? 0.02 : 0.35);
  }
  stop() { if (this.state === 'off') return; this.state = 'off'; this.end(); this.g.ui.gauge(null); this.props.drop(this.rod); this.props.drop(this.bob); this.props.drop(this.shown); this.line.line.removeFromParent(); this.g.player.gait.idle = 'idle'; }
}
