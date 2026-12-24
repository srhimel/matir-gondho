// নতুন দম্পতি: Jasim and Parul, grown up and just married, who come to the canal bend to be alone with the water.
import * as THREE from 'three';
import type { Game } from '../game.ts';
import { CAST, loveBeat, person } from '../assets/characters.ts';
import { Actor } from '../entities/actor.ts';
import { damp } from '../core/util.ts';
import { LOG } from '../world/land.ts';
import { T2 } from './tools.ts';

const heart = () => { const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(-0.9, 0.1, -0.5, 0.75, 0, 0.3); s.bezierCurveTo(0.5, 0.75, 0.9, 0.1, 0, -0.5); return new THREE.ShapeGeometry(s, 8); };

export class Couple {
  private g: Game; private he: Actor; private she: Actor; private t = 0; private apart = 0; private hearts: { m: THREE.Mesh; t: number; dx: number }[] = []; private next = 0; private n = 0; private hushed = 0; private busy = false;
  constructor(g: Game) {
    this.g = g; const mk = (l: Parameters<typeof person>[0]) => { const a = new Actor(person(l), g.village); a.ghost = true; a.root.visible = false; g.scene.add(a.root); return a; };
    this.he = mk({ ...CAST.father.look, h: 1.68, build: 1, hair: 'side', hairColor: '#1d130f', moustache: '#1d130f', beard: undefined, gamcha: undefined, top: 'punjabi', topColor: '#e9e4d2', bottom: 'lungi', bottomColor: '#35608a' }); this.she = mk({ ...CAST.notunbou.look, h: 1.55, top: 'sari', topColor: '#a81f30', bottom: 'sari', bottomColor: '#c22a3a', veil: false, hair: 'bun', jewels: true });
    const geo = heart(); for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#e8384f', transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; g.scene.add(m); this.hearts.push({ m, t: 9, dx: 0 }); }
    g.add({ id: 'couple', x: LOG.x, z: LOG.z + 1.1, r: 1.7, y: 1.9, label: T2('কথা বলো', 'Talk'), when: () => this.he.root.visible && !g.missions.active, act: () => this.chat() });
  }
  private async chat() {
    const g = this.g, a = this.he, b = this.she, H = { name: { bn: 'জসিম ভাই', en: 'Jasim Bhai' }, actor: a }, S = { name: { bn: 'পারুল ভাবি', en: 'Parul Bhabi' }, actor: b }; this.busy = true; g.player.face(LOG.x, LOG.z); g.hold(); g.rig.talk(g.player.pos, a.pos);
    const L = [[{ who: 'raju' as const, bn: 'আরে রাজু! এই... আমরা একটু নদীর হাওয়া খাইতেছি।', en: "Oh, Raju! We're, um... just enjoying the river breeze.", as: H }, { who: 'raju' as const, bn: 'তোমার মাকে আমার সালাম দিও, কেমন?', en: 'Give your mother my salaam, all right?', face: 'happy' as const, as: S }], [{ who: 'raju' as const, bn: 'গত মাসে আমাদের বিয়া হইলো, মনে আছে? তুই তিন প্লেট পোলাও খাইছিলি!', en: 'Remember our wedding last month? You ate three plates of polao!', face: 'happy' as const, as: H }, { who: 'raju' as const, bn: 'বিকালে এইখানে বসলে মনটা জুড়ায়া যায়।', en: 'Sitting here in the afternoon sets my heart at rest.', face: 'happy' as const, as: S }]][this.n++ % 2];
    await g.talk(L, undefined, true); this.busy = false; await g.release();
  }
  tick(dt: number, inside: boolean) {
    const g = this.g, f = g.rig.focus, p = g.player.pos, h = g.hour, d = Math.hypot(LOG.x - f.x, LOG.z - f.z), on = !inside && d < 60 && h > 7.5 && h < 18.7 && g.atmo.now.rain < 0.3 && g.missions.active?.id !== 'boat'; this.he.root.visible = this.she.root.visible = on; for (const q of this.hearts) if (!on) q.m.visible = false; if (!on) return;
    // they move apart when somebody comes right up to them
    const close = this.busy || Math.hypot(LOG.x - p.x, LOG.z - p.z) < 2.6; if (close && this.apart < 0.1 && this.hushed <= 0 && !this.busy) { this.hushed = 20; g.label('couple', () => [this.she.pos.x, this.she.pos.y + 2.55, this.she.pos.z], 'এই, কেউ আসতেছে!<span class="en">Hey, somebody\'s coming!</span>', 'bubble', 2.2); } this.hushed -= dt; this.apart = damp(this.apart, close ? 1 : 0, 3, dt); if (close) this.t = 0; else this.t += dt;
    const y = g.village.y(LOG.x, LOG.z), w = 0.19 + this.apart * 0.13; for (const [a, s, pose] of [[this.he, 1, 'loveHe'], [this.she, -1, 'loveShe']] as const) { a.gait.idle = close ? 'bashful' : pose; a.lift = 0.12; a.place(LOG.x + s * w, LOG.z, LOG.yaw); a.puppet.t = close ? a.puppet.t : this.t; a.puppet.face(loveBeat(this.t).kiss > 0.3 && !close ? 'blink' : 'happy'); a.update(dt); }
    if (!close && loveBeat(this.t).kiss > 0.8 && (this.next -= dt) < 0) { this.next = 0.75; const q = this.hearts.find((k) => k.t > 2.6); if (q) { q.t = 0; q.dx = Math.random() * 0.5 - 0.25; } }
    for (const q of this.hearts) { q.t += dt; const u = q.t / 2.6; q.m.visible = u < 1; if (u >= 1) continue; q.m.position.set(LOG.x + q.dx + Math.sin(q.t * 3 + q.dx * 9) * 0.07, y + 1.55 + u * 1.1, LOG.z); q.m.scale.setScalar(0.17 * Math.min(1, u * 6)); q.m.quaternion.copy(g.rig.cam.quaternion); (q.m.material as THREE.MeshBasicMaterial).opacity = Math.min(1, (1 - u) * 2) * 0.9; }
  }
}
