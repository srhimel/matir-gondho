// Small helpers shared by the missions.
import * as THREE from 'three';
import type { Game } from '../game.ts';
import { CAST, person, type CastId, type Look } from '../assets/characters.ts';
import { Actor } from '../entities/actor.ts';
import type { Model } from '../assets/kit.ts';
import type { Text } from '../systems/missions.ts';

export const bn = (n: number | string) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[+d]);
/** Props a mission puts into the world, all removed together at the end. */
export class Props {
  list: THREE.Object3D[] = []; private g: Game; constructor(g: Game) { this.g = g; }
  put(m: Model | THREE.Object3D, x: number, z: number, o: { y?: number; rot?: number; s?: number } = {}) { const r = m instanceof THREE.Object3D ? m : m.build(); r.position.set(x, this.g.village.y(x, z) + (o.y ?? 0), z); r.rotation.y = o.rot ?? 0; if (o.s) r.scale.setScalar(o.s); this.g.scene.add(r); this.list.push(r); return r; }
  hold(m: Model | THREE.Object3D, who: CastId | 'raju', bone: string, p: [number, number, number] = [0, 0, 0], r: [number, number, number] = [0, 0, 0], s = 1) { const o = m instanceof THREE.Object3D ? m : m.build(); o.scale.setScalar(s); (who === 'raju' ? this.g.player : this.g.npc(who)).puppet.hold(o, bone, p, r); this.list.push(o); return o; }
  drop(o: THREE.Object3D | null) { o?.removeFromParent(); }
  clear() { for (const o of this.list) o.removeFromParent(); this.list = []; }
}
/** Something to pick up or press, with a short action pose. */
export function action(g: Game, id: string, at: [number, number], label: Text, pose: string, sec: number, done: () => void | Promise<void>, o: { r?: number; y?: number; when?: () => boolean; face?: [number, number] } = {}) {
  g.add({ id, x: at[0], z: at[1], r: o.r ?? 1.5, y: o.y ?? 1.5, label, when: o.when, act: async () => { g.hold(); const f = o.face ?? at; g.player.face(f[0], f[1]); g.player.gait.idle = pose; await g.wait(sec); g.player.gait.idle = 'idle'; await done(); if (g.state === 'scene') await g.release(); } });
}
/** Friends who walk with Raju, choosing their own way round obstacles. */
export class Crew {
  ids: CastId[] = []; private t = 0; private g: Game; /** Off while a scene moves them by hand. */ on = true; constructor(g: Game) { this.g = g; }
  join(id: CastId) { if (!this.ids.includes(id)) this.ids.push(id); const n = this.g.npc(id); n.hired = true; n.lift = 0; n.gait.idle = 'idle'; n.path = []; }
  leave() { for (const id of this.ids) this.g.npc(id).goHome(); this.ids = []; }
  tick = (dt: number) => { if (!this.on || (this.t -= dt) > 0) return; this.t = 0.35; const p = this.g.player; this.ids.forEach((id, i) => { const n = this.g.npc(id), a = p.yaw + Math.PI + (i - (this.ids.length - 1) / 2) * 0.75, tx = p.pos.x + Math.sin(a) * (1.5 + (i % 2) * 0.5), tz = p.pos.z + Math.cos(a) * (1.5 + (i % 2) * 0.5), d = Math.hypot(n.pos.x - tx, n.pos.z - tz); if (d > 26) { n.place(tx, tz); return; } if (d > 1.3) { const ok = this.g.village.nav.walkable(tx, tz); n.goTo(ok ? tx : p.pos.x, ok ? tz : p.pos.z, d > 5 ? 5.2 : Math.max(2.2, p.speed * 1.08)); } else if (p.speed < 0.2 && n.moving && d < 0.8) n.path = []; }); };
}
/** Take over the stick and the action button until the returned function is called. */
export function mini(g: Game, tapLabel: Text | null, onTap: () => void, tick: (dt: number, i: { x: number; y: number; run: boolean }) => void) {
  g.mini = tick; g.onAct = onTap; g.ui.tap(tapLabel, onTap); return () => { g.mini = null; g.onAct = null; g.ui.tap(null); };
}
/** Put Raju back to normal and drop everything whose id starts with the prefix. */
export function tidy(g: Game, prefix: string) {
  g.things = g.things.filter((t) => !t.id.startsWith(prefix)); g.mini = null; g.onAct = null; g.topSpeed = 99; g.canSkip = false; g.skipping = false; const p = g.player; Object.assign(p.gait, { idle: 'idle', walk: 'walk', run: 'run', stride: 2.1, runAt: 3.4 }); p.lift = 0; p.ghost = false; p.puppet.face('calm'); p.root.visible = true;
}
export const L = (who: CastId, bn: string, en: string, face?: 'happy' | 'sad' | 'angry' | 'wow' | 'sleepy') => ({ who, bn, en, face });
export const T2 = (bn: string, en: string): Text => ({ bn, en });
/** Fade out, move things, fade in on a held shot. */
export async function cut(g: Game, move: () => void, shot: Parameters<Game['rig']['film']>[0][0], hold = 1) { await g.ui.fade(true); move(); g.player.update(0.4); g.rig.film([shot], false); await g.ui.fade(false); await g.wait(hold); }
/** The end of a chapter. */
export async function chapterEnd(g: Game, a: Text, b: Text) { await g.card('ch' + a.en.replace(/\D/g, ''), [a, b], 2.8); }
export const stopSpeech = (g: Game) => g.unlabel('bark-raju');
/** Height of whatever is overhead at a spot: roofs, ledges. */
export function topY(g: Game, x: number, z: number) { const r = new THREE.Raycaster(new THREE.Vector3(x, 30, z), new THREE.Vector3(0, -1, 0)); let y = g.village.y(x, z); for (const h of r.intersectObjects(g.village.group.children, true)) if (h.object !== g.village.ground.mesh && h.object !== g.village.ground.grass) { y = Math.max(y, h.point.y); break; } return y; }
/** A thin line that sags between two points: kite string, fishing line. */
export class Thread { line: THREE.Line; private p: THREE.BufferAttribute; private n = 16; constructor(c = 0xf4efe0) { this.p = new THREE.BufferAttribute(new Float32Array((this.n + 1) * 3), 3); const q = new THREE.BufferGeometry(); q.setAttribute('position', this.p); this.line = new THREE.Line(q, new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.85 })); this.line.frustumCulled = false; }
  set(a: THREE.Vector3, b: THREE.Vector3, sag = 0) { for (let i = 0; i <= this.n; i++) { const t = i / this.n; this.p.setXYZ(i, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - 4 * t * (1 - t) * sag, a.z + (b.z - a.z) * t); } this.p.needsUpdate = true; } }
export const boneAt = (p: { puppet: { bones: Record<string, THREE.Bone> } }, b = 'handR') => p.puppet.bones[b].getWorldPosition(new THREE.Vector3());
const DROP = new THREE.SphereGeometry(0.035, 6, 5), WATER = new THREE.MeshBasicMaterial({ color: 0x9fd0e4 });
/** Little splashes and drips. Call tick every frame. */
export class Drips { private d: { m: THREE.Mesh; v: THREE.Vector3; t: number }[] = []; private g: Game; private m: THREE.Material; constructor(g: Game, color?: number) { this.g = g; this.m = color === undefined ? WATER : new THREE.MeshLambertMaterial({ color }); }
  at(x: number, y: number, z: number, n = 6, up = 1, wide = 1.4) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(DROP, this.m); m.position.set(x, y, z); this.g.scene.add(m); this.d.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * wide, up * (0.6 + Math.random() * 0.8), (Math.random() - 0.5) * wide), t: 0.75 }); } }
  tick(dt: number) { for (const q of [...this.d]) { q.v.y -= 9 * dt; q.m.position.addScaledVector(q.v, dt); if ((q.t -= dt) < 0) { q.m.removeFromParent(); this.d.splice(this.d.indexOf(q), 1); } } }
  clear() { for (const q of this.d) q.m.removeFromParent(); this.d = []; } }
/** Put someone at an exact height: in a boat, in the water, on a roof. */
export function setAt(a: { place(x: number, z: number, yaw?: number): unknown; pos: THREE.Vector3; lift: number; root: THREE.Object3D }, x: number, y: number, z: number, yaw: number) { a.place(x, z, yaw); a.lift = y - a.pos.y; a.root.position.y = y; }
/** A visitor for one mission: somebody from the cast in other clothes, with a name of their own. */
export class Guest { actor: Actor; name: Text; private g: Game; private hook: (dt: number) => void;
  constructor(g: Game, from: CastId, change: Partial<Look>, name: Text, x: number, z: number, yaw = 0, pose = 'idle') { this.g = g; this.name = name; this.actor = new Actor(person({ ...CAST[from].look, ...change }), g.village); this.actor.gait.idle = pose; this.actor.gait.stride = 1.6; this.actor.place(x, z, yaw); g.scene.add(this.actor.root); this.hook = (dt) => { const p = g.player.pos; this.actor.root.visible = Math.hypot(p.x - this.actor.pos.x, p.z - this.actor.pos.z) < 70; this.actor.update(dt); }; g.hooks.add(this.hook); }
  say(bn: string, en: string, face?: 'happy' | 'sad' | 'angry' | 'wow') { return { who: 'raju' as CastId, bn, en, face, as: { name: this.name, actor: this.actor } }; }
  bark(t: Text, sec = 2.6) { const a = this.actor; a.puppet.talk(1.2); this.g.label('bark-' + this.name.en, () => [a.pos.x, a.pos.y + a.puppet.height + 0.3, a.pos.z], `${t.bn}<span class="en">${t.en}</span>`, 'bubble', sec); this.g.sound.talk(220); }
  remove() { this.g.hooks.delete(this.hook); this.actor.root.removeFromParent(); } }
/** Change clothes: swaps the body, keeps the place. */
export function dress(g: Game, a: Actor, look: Look) { const old = a.root, n = person(look); a.puppet = n; a.root = n.group; a.root.position.copy(old.position); a.root.rotation.copy(old.rotation); a.root.visible = old.visible; old.removeFromParent(); g.scene.add(a.root); }
const KIDS = ['babu', 'montu', 'kader', 'rival', 'schoolgirl'] as const;
/** Everyone into school uniform, or back out of it. */
export function uniforms(g: Game, on: boolean, raju = true) { const U = CAST.rajuSchool.look; if (raju) dress(g, g.player, on ? U : CAST.raju.look); for (const id of KIDS) { const L = CAST[id].look; dress(g, g.npc(id), !on ? L : id === 'schoolgirl' ? { ...L, topColor: '#2f5f9a', bottomColor: '#f0ece0' } : { ...L, top: 'shirt', topColor: '#f7f5ec', topTex: U.topTex, bottom: 'shorts', bottomColor: U.bottomColor, bottomTex: U.bottomTex, gamcha: undefined }); } }
/** A countdown shown at the top of the screen. */
export const clockText = (g: Game, sec: number, label: string) => { const t = Math.max(0, Math.ceil(sec)); g.ui.score(`<em style="color:${t < 16 ? '#ff9a7a' : '#ffd86b'}">${bn(Math.floor(t / 60))}:${bn(String(t % 60).padStart(2, '0'))}</em><small>${label}</small>`); };
/** Lets the test driver look at a mission's state. */
export const peek = <T,>(s: T): T => { (globalThis as { MS?: unknown }).MS = s; return s; };
