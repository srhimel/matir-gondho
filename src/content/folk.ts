// Folk who live outside the missions: three women fetching river water, a baul, the bioscope man. And the village's twelve secrets.
import * as THREE from 'three';
import type { Game } from '../game.ts';
import { CAST, makeCast, type CastId } from '../assets/characters.ts';
import { fish } from '../assets/animals.ts';
import { waterPot } from '../assets/buildings.ts';
import { bioscopeBox, ektara, scarecrow } from '../assets/props.ts';
import type { Model } from '../assets/kit.ts';
import { Actor } from '../entities/actor.ts';
import { clamp, wrapAngle } from '../core/util.ts';
import type { Text } from '../systems/missions.ts';
import { WATER_Y } from '../world/map.ts';
import { CARDS, phone, scope } from '../ui/extras.ts';
import { SECRETS } from './secrets.ts';
import { bn, Drips, L, T2 } from './tools.ts';

type Says = [string, string, ('happy' | 'sad' | 'angry' | 'wow')?][];
const E = Math.PI / 2, YARD: [number, number][] = [[30.6, 41.6], [32, 42.4], [29.2, 42.6]], BANK: [number, number][] = [[75.6, 31.6], [75.7, 33.1], [75.6, 30.1]];
const near = (a: { x: number; z: number }, x: number, z: number, r: number) => Math.hypot(a.x - x, a.z - z) < r;

/** One of the women, with her কলসি. */
class Woman {
  a: Actor; pot = new THREE.Group(); full = false; line = 0; id: CastId; says: Says;
  constructor(g: Game, id: CastId, metal: boolean, says: Says, i: number) { this.id = id; this.says = says; this.a = new Actor(makeCast(id), g.village); this.a.gait.stride = 1.45; this.a.ghost = true; const p = waterPot(metal ? '#a9b0b2' : i ? '#8e4228' : '#a5502f').build(); p.scale.setScalar(0.74); this.pot.add(p); this.a.puppet.bones.hips.add(this.pot); this.carry(); g.scene.add(this.a.root); }
  carry() { this.pot.position.set(-0.33, 0, 0.05); this.pot.rotation.set(0.05, 0, 0.2); this.a.gait.idle = this.a.gait.walk = this.a.gait.run = 'kolshi'; }
  dip() { this.pot.position.set(0, -0.12, 0.62); this.pot.rotation.set(1.15, 0, 0); this.a.gait.idle = 'dip'; }
  rest() { this.pot.position.set(-0.56, -0.07, 0.22); this.pot.rotation.set(0, 0, 0); this.a.gait.idle = 'floor'; }
}

export class Folk {
  private g: Game; women: Woman[]; phase: 'home' | 'out' | 'dip' | 'back' = 'home'; private t = 3; private trail: [number, number][] = []; private busy = false; private bumped = 0; private drips: Drips;
  baul: Actor; private song = 0; private heard = 0; private verse = 0; showman: Actor; private box: THREE.Object3D; private boxCol: object | null = null;
  crow: THREE.Object3D; private crowAt: [number, number] = [-20.6, -22.4]; private salaam = false; private hen = 0; private henT = 0; private henWas = false; private revolt = 0;
  ghost: THREE.Group; private ghostT = 0; private still = 0; private radioN = 0; private glow: THREE.Mesh; private flies: THREE.Points; private time = 0; private jump: { o: THREE.Object3D; t: number } | null = null;

  constructor(g: Game) {
    this.g = g; this.drips = new Drips(g); const v = g.village;
    this.women = [
      new Woman(g, 'fulbanu', false, [['কিরে রাজু, কলসি কাঁখে হাঁটা কি সোজা কাজ? একদিন নিয়া দেখিস!', 'So, Raju, you think walking with a kolshi on the hip is easy? Try it one day!', 'happy'], ['নদীর পানি টলটলা। এই পানি দিয়া রান্ধলে ভাতের স্বাদই আলাদা।', 'The river is clear as glass. Rice cooked in it tastes different.'], ['দিনে দুইবার নদী, আর দুইবার গল্প। নাইলে দিন চলে?', 'Twice a day to the river, twice a day a good gossip. How else would we get by?', 'happy']], 0),
      new Woman(g, 'jamila', true, [['আমার বিয়ার কলসি এইটা। তিরিশ বছর ধইরা টানতেছি।', 'This kolshi came with my wedding. Thirty years I have carried it.'], ['পান খাবি? না না, তুই ছোট। দাঁত লাল হইয়া যাইবো।', "Want some paan? No, no, you're small. Your teeth will turn red.", 'happy'], ['আমারে কিছু জিগাইস না, আমি কাউরে কিছু কই না। শুধু শোন...', "Don't ask me anything, I never tell a soul. Just listen..."]], 1),
      new Woman(g, 'notunbou', false, [['...ও, তুমি রাজু? সবাই তোমার কথা বলে।', "...Oh, you're Raju? Everyone talks about you."], ['আমাদের গ্রামে নদী ছিল না। এখানে রোজ নদী দেখি, ভালো লাগে।', 'My village had no river. Here I see it every day. I like it.', 'happy'], ['পথটা এখনো ঠিক চিনি না, তাই ওদের পেছনে পেছনে হাঁটি।', "I still don't know the way, so I walk behind them."]], 2)];
    this.women.forEach((w, i) => { w.a.place(...YARD[i], 0.3 - i * 0.3); w.rest(); g.add({ id: 'npc-' + w.id, x: 0, z: 0, r: 1.9, y: 1.95, follow: w.a, label: T2('কথা বলো', 'Talk'), when: () => w.a.root.visible && !this.busy, act: () => this.gossip(w) }); });
    this.baul = new Actor(makeCast('baul'), v); this.baul.ghost = true; this.baul.puppet.hold(ektara().build(), 'handR', [0, -0.05, 0.03], [1.9, 0, 0]); g.scene.add(this.baul.root); g.add({ id: 'npc-baul', x: 0, z: 0, r: 2.4, y: 2, follow: this.baul, label: T2('গান শোনাও', 'Ask for a song'), when: () => this.baul.root.visible && this.song <= 0, act: () => this.sing() });
    this.showman = new Actor(makeCast('bioscope'), v); this.showman.place(18.9, 6.4, 0.2); g.scene.add(this.showman.root); this.box = this.put(bioscopeBox(), 17.7, 6.7, 0.15); g.add({ id: 'npc-bioscope', x: 17.8, z: 7.6, r: 1.9, y: 1.7, label: T2('বায়োস্কোপ দেখো', 'Look in the bioscope'), when: () => this.showman.root.visible, act: () => this.show() });
    this.crow = this.put(scarecrow(), ...this.crowAt, 0.4); v.solid.circle(...this.crowAt, 0.14); g.add({ id: 'secret-crow', x: this.crowAt[0], z: this.crowAt[1], r: 1.9, y: 2.1, label: T2('সালাম দাও', 'Say salaam'), act: () => { this.salaam = true; g.player.face(...this.crowAt); g.player.puppet.talk(0.8); g.label('salaam', () => [g.player.pos.x, g.player.pos.y + 1.6, g.player.pos.z], 'আসসালামু আলাইকুম!<span class="en">Assalamu alaikum!</span>', 'bubble', 1.8); g.sound.talk(330); } });
    // the ghost: a bedsheet, two holes, and somebody's checked towel
    this.ghost = new THREE.Group(); const sheet = new THREE.Mesh(new THREE.LatheGeometry([[0, 1.5], [0.13, 1.48], [0.2, 1.36], [0.2, 1.24], [0.27, 1.05], [0.32, 0.7], [0.4, 0.3], [0.46, 0.12]].map(([a, b]) => new THREE.Vector2(a, b)), 22), new THREE.MeshLambertMaterial({ color: '#f4f6ff', emissive: '#6f86b8', emissiveIntensity: 0.55, side: THREE.DoubleSide, transparent: true, opacity: 0.93 })); this.ghost.add(sheet); const dark = new THREE.MeshBasicMaterial({ color: '#120d18' }); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), dark); e.position.set(s * 0.07, 1.34, 0.18); e.scale.z = 0.5; this.ghost.add(e); } const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), dark); m.position.set(0, 1.23, 0.195); m.scale.z = 0.4; this.ghost.add(m); const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.035, 6, 20), new THREE.MeshLambertMaterial({ color: '#c3372b' })); scarf.rotation.x = E; scarf.position.y = 1.14; this.ghost.add(scarf); this.ghost.visible = false; g.scene.add(this.ghost);
    this.glow = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.17, 0.02), new THREE.MeshBasicMaterial({ color: '#9fe4ff' })); this.glow.position.set(14.1, v.y(14, -7.4) + 0.62, -7.35); this.glow.rotation.set(-0.35, 0, 0.3); g.scene.add(this.glow); g.add({ id: 'secret-phone', x: 14, z: -7.9, r: 1.5, y: 1.1, label: T2('কোটরে কী জ্বলছে?', 'What is glowing in the hollow?'), when: () => !g.missions.active, act: () => this.call() });
    g.add({ id: 'secret-dig', x: -61, z: 47.6, r: 2.6, y: 1, label: T2('ভুলু মাটি শুঁকছে... খুঁড়ে দেখো', 'Bhulu is sniffing at the ground... dig'), when: () => !this.has('treasure') && g.save.dog && near(g.dog.pos, -61, 47.6, 7) && !g.missions.active, act: () => this.dig() });
    const pos = new Float32Array(48 * 3); this.flies = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ color: '#d8ff7a', size: 0.1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.flies.frustumCulled = false; this.flies.visible = false; g.scene.add(this.flies);
  }
  private put(m: Model, x: number, z: number, rot: number) { const o = m.build(); o.position.set(x, this.g.village.y(x, z), z); o.rotation.y = rot; this.g.scene.add(o); return o; }
  private as(id: CastId, actor: Actor, bnT: string, en: string, face?: 'happy' | 'sad' | 'angry' | 'wow') { return { who: 'raju' as CastId, bn: bnT, en, face, as: { name: { bn: CAST[id].bn, en: CAST[id].en }, actor } }; }

  // ---------------------------------------------------------------- keeping count
  has(id: string) { return !!this.g.save.items['secret-' + id]; }
  get count() { return SECRETS.filter((s) => this.has(s.id)).length; }
  find(id: string) {
    if (this.has(id)) return; this.g.save.items['secret-' + id] = 1; const s = SECRETS.find((q) => q.id === id)!; this.g.sound.ui('good'); this.g.ui.showPlace({ bn: s.title.bn, en: s.title.en }); this.g.toast({ bn: `গোপন কথা ${bn(this.count)}/${bn(SECRETS.length)}: ${s.note.bn}`, en: `Secret ${this.count}/${SECRETS.length}: ${s.note.en}` }, 5); this.g.persist();
    if (this.count === SECRETS.length) void this.g.wait(5.5).then(() => { this.g.sound.tune(); this.g.toast(T2('গ্রামের সব গোপন কথা এখন তোমার জানা। রাতে জোনাকিরা তোমার সাথে হাঁটবে।', 'Every secret of the village is yours. At night the fireflies will walk with you.'), 8); });
  }

  // ---------------------------------------------------------------- the women
  private async gossip(w: Woman) {
    const g = this.g; this.busy = true; const a = w.a, squat = this.phase === 'home' || this.phase === 'dip'; g.player.face(a.pos.x, a.pos.z); if (!squat) a.face(g.player.pos.x, g.player.pos.z); g.rig.talk(g.player.pos, a.pos); const [b, e, f] = w.says[w.line % w.says.length], lines = [this.as(w.id, a, b, e, f)];
    const h = SECRETS.filter((s) => !this.has(s.id)), q = h.find((s) => !g.save.items['hint-' + s.id]) ?? h[w.line % Math.max(1, h.length)]; if (q && w.line % 2 === 1 || q && w.id === 'jamila') { lines.push(this.as(w.id, a, q.hint.bn, q.hint.en, 'wow')); g.save.items['hint-' + q.id] = 1; } w.line++; await g.talk(lines); this.busy = false; const k = 'day-' + w.id; if (g.save.items[k] !== g.save.day) { g.save.items[k] = g.save.day; g.save.friends[w.id] = (g.save.friends[w.id] ?? 0) + 1; }
  }
  private async spill(w: Woman) {
    const g = this.g, a = w.a; this.busy = true; this.bumped = 25; g.hold(); w.full = false; this.drips.at(a.pos.x, a.pos.y + 1, a.pos.z, 34, 2.4, 3.2); g.sound.splash(0.8); g.player.gait.idle = 'fall'; g.player.puppet.face('wow'); w.pot.rotation.z = 1.2; g.rig.talk(g.player.pos, a.pos); await g.wait(0.9); g.player.gait.idle = 'idle'; w.carry(); a.face(g.player.pos.x, g.player.pos.z);
    await g.talk([this.as(w.id, a, w.id === 'notunbou' ? 'আয় হায়! আমার কলসি!' : 'এই রাজু! চোখ কি কপালে তুইলা দৌড়াস?! সব পানি গেল!', w.id === 'notunbou' ? 'Oh no! My kolshi!' : 'Raju! Do you run with your eyes on your forehead?! All my water, gone!', w.id === 'notunbou' ? 'wow' : 'angry')], undefined, true);
    const [c] = await g.ui.choose(T2('এখন কী করবে?', 'What now?'), [{ id: 'sorry', bn: 'মাফ করো, আমি ভরে আনি', en: "Sorry! I'll fill it again" }, { id: 'run', bn: 'দৌড় দাও!', en: 'Run for it!' }], 1, true);
    if (c === 'sorry') { await g.ui.fade(true, [T2('নদী থেকে কলসি ভরে, টলতে টলতে ফিরে এলো রাজু।', 'Raju filled the kolshi at the river and wobbled all the way back.')], 2.2); w.full = true; await g.ui.fade(false); await g.talk([L('raju', 'উফ... এত ভারী! তোমরা রোজ এইটা টানো?', "Oof... it's so heavy! You carry this every day?", 'wow'), this.as(w.id, a, 'হ রে বাপ, রোজ। দিনে দুইবার। ...ভালো পোলা তুই।', "Yes, child. Every day, twice. ...You're a good boy.", 'happy')], undefined, true); g.save.friends[w.id] = (g.save.friends[w.id] ?? 0) + 2; await g.release(); this.find('kolshi'); }
    else { await g.release(); g.sound.hey(); g.label('bark-' + w.id, () => [a.pos.x, a.pos.y + 1.9, a.pos.z], 'দাঁড়া! তোর মায়েরে কইতেছি!<span class="en">Stop! I\'m telling your mother!</span>', 'bubble', 3); g.save.reputation = Math.max(0, g.save.reputation - 1); }
    this.busy = false;
  }
  private walkers(dt: number, rain: boolean) {
    const g = this.g, h = g.hour, p = g.player, W = this.women, lead = W[0].a, day = (h > 5.7 && h < 10.6) || (h > 15 && h < 17.7), asleep = h > 20 || h < 5.2; this.bumped -= dt;
    if (!this.busy) {
      if (this.phase === 'home') { if ((this.t -= dt) < 0 && day && !rain) { this.phase = 'out'; this.trail = []; for (const w of W) w.carry(); lead.goTo(...BANK[0], 1.5, () => { this.phase = 'dip'; this.t = 12; }); } }
      else if (this.phase === 'dip') { if ((this.t -= dt) < 0) { this.phase = 'back'; this.trail = []; for (const w of W) { w.carry(); w.full = true; } lead.goTo(...YARD[0], 1.2, () => { this.phase = 'home'; this.t = 22; }); } }
      // the others follow in file, in her footsteps
      if (this.phase === 'out' || this.phase === 'back') { const q = this.trail[this.trail.length - 1]; if (!q || Math.hypot(q[0] - lead.pos.x, q[1] - lead.pos.z) > 0.3) this.trail.push([lead.pos.x, lead.pos.z]); }
      W.forEach((w, i) => { const a = w.a, rest = this.phase === 'home' || this.phase === 'dip', to = rest ? (this.phase === 'home' ? YARD : BANK)[i] : this.trail[this.trail.length - 1 - i * 5]; if (!to || (!i && (!rest || a.moving))) return; const dx = to[0] - a.pos.x, dz = to[1] - a.pos.z, d = Math.hypot(dx, dz); if (d > (rest ? 0.12 : 0.25)) a.walk(dx / d, dz / d, rest ? Math.min(1.3, d * 2 + 0.4) : clamp(d * 1.6, 0.8, 1.9), dt); });
      W.forEach((w, i) => { const a = w.a, to = (this.phase === 'home' ? YARD : BANK)[i]; if ((this.phase !== 'home' && this.phase !== 'dip') || !near(a.pos, to[0], to[1], 0.24)) return; if (this.phase === 'dip') { if (a.gait.idle !== 'dip') { w.dip(); if (near(p.pos, to[0], to[1], 20)) g.sound.splash(0.15); } a.goalYaw = E; if (Math.random() < dt * 0.8) this.drips.at(to[0] + 0.75, WATER_Y + 0.05, to[1], 3, 0.8, 0.8); } else { if (a.gait.idle !== 'floor') w.rest(); a.goalYaw = 0.3 - i * 0.3; } });
      if (g.state === 'play' && p.speed > 4 && this.phase === 'back' && this.bumped < 0 && !g.missions.active) for (const w of W) if (w.full && near(p.pos, w.a.pos.x, w.a.pos.z, 0.62)) { void this.spill(w); break; }
    }
    const cam = g.rig.cam.position, film = g.rig.mode === 'film'; for (const w of W) { const a = w.a, d = Math.hypot(a.pos.x - g.rig.focus.x, a.pos.z - g.rig.focus.z); if (this.busy) { const y = a.path; a.path = []; a.speed = 0; a.update(dt, true); a.path = y; } else a.update(dt, d < 48); a.root.visible = d < 75 && !(asleep && this.phase === 'home') && !(rain && this.phase === 'home') && !(film && Math.hypot(a.pos.x - cam.x, a.pos.z - cam.z) < 4) && g.player.pos.z < 300; const L2 = wrapAngle(Math.atan2(p.pos.x - a.pos.x, p.pos.z - a.pos.z) - a.yaw); a.puppet.look = near(p.pos, a.pos.x, a.pos.z, 5) && Math.abs(L2) < 1.8 ? { yaw: clamp(L2, -1, 1) * 0.8, pitch: 0.12 } : undefined; }
  }

  // ---------------------------------------------------------------- the baul and the bioscope
  private sing() { const g = this.g; this.song = g.sound.ektara() || 16; this.heard = 0; this.verse = 0; this.baul.puppet.face('happy'); g.toast(T2('চুপ করে পুরো গানটা শোনো...', 'Stay close and hear the whole song...'), 3); }
  private wanderer(dt: number) {
    const g = this.g, a = this.baul, h = g.hour, to: [number, number, number] = h > 16.5 || h < 5 ? [70.6, 24.8, 0.4] : h < 11 ? [18.6, -1.6, 0.6] : [48.4, 20.8, 0.3], far = Math.hypot(a.pos.x - to[0], a.pos.z - to[1]); if (far > 0.8 && !a.moving && this.song <= 0) { if (far > 60 || Math.hypot(a.pos.x - g.player.pos.x, a.pos.z - g.player.pos.z) > 50) a.place(...to); else a.goTo(to[0], to[1], 1.2, () => { a.goalYaw = to[2]; }); }
    a.gait.idle = this.song > 0 ? 'baul' : 'idle'; const d = Math.hypot(a.pos.x - g.rig.focus.x, a.pos.z - g.rig.focus.z); a.root.visible = d < 70 && !(h > 22 || h < 5.4) && g.player.pos.z < 300 && !(g.village.fair.visible && g.missions.active); a.update(dt, d < 45);
    if (this.song > 0) {
      const V = [['মাটির ঘরে মাটির মানুষ, মাটির গন্ধ গায়...', 'Earthen folk in earthen homes, the smell of earth upon them...'], ['যে দিন গেল নদীর জলে, ফিরে কি আর পায়?', 'The day that left on the river, who ever finds it again?'], ['ও মন, একটু বসো ঘাটের ধারে, বেলা বয়ে যায়...', 'O heart, sit a while by the landing, the day is slipping by...']]; const total = 16, i = Math.floor(((total - this.song) / total) * 3); if (i >= this.verse && this.verse < 3) { const [b, e] = V[this.verse++]; a.puppet.talk(3.5); g.label('song', () => [a.pos.x, a.pos.y + 2, a.pos.z], `${b}<span class="en">${e}</span>`, 'bubble', 4.8); }
      this.song -= dt; if (near(g.player.pos, a.pos.x, a.pos.z, 6)) this.heard += dt; if (this.song <= 0) { a.puppet.face('calm'); if (this.heard > total * 0.85 && h > 16.5) this.find('baul'); else if (this.heard > total * 0.85) g.toast(T2('বাউল: "সন্ধ্যায় নদীর ঘাটে আইসো, আসল গান তখন।"', 'Baul: "Come to the river ghat at dusk. That is when the real song comes."'), 5); }
    }
  }
  private async show() {
    const g = this.g, s = this.showman; g.hold(); g.player.place(17.7, 7.75, Math.PI + 0.1); g.player.gait.idle = 'squat'; g.rig.talk(g.player.pos, s.pos); await g.talk([this.as('bioscope', s, 'আসো আসো! তিন ফুটায় চোখ দাও, সারা দুনিয়া দেইখা যাও! এক টাকা... আচ্ছা, তোর জন্য মাগনা।', 'Come, come! Put your eye to the hole and see the whole world! One taka... all right, free for you.', 'happy')], undefined, true);
    // the last picture is Raju himself, this very minute
    const p = g.player.pos, slides = CARDS.map((c) => ({ img: c.img(), text: c.text })); await g.ui.fade(true); g.player.gait.idle = 'wave'; g.player.puppet.face('happy'); g.player.yaw = g.player.goalYaw = 0.25; g.player.update(0.4); g.rig.film([{ from: [p.x + 0.9, 1.45, p.z + 3.1], to: [p.x + 0.9, 1.45, p.z + 3.1], look: [p.x, 0.98, p.z], sec: 9 }], false); g.frame(0.02); g.frame(0.001); const src = g.renderer.domElement, k = document.createElement('canvas'), q = Math.min(src.width, src.height); k.width = k.height = 480; const c = k.getContext('2d')!; c.filter = 'sepia(.35) contrast(1.05)'; c.drawImage(src, (src.width - q) / 2, (src.height - q) / 2, q, q, 0, 0, 480, 480); slides.push({ img: k.toDataURL('image/jpeg', 0.85), text: T2('তারপরেতে কে আইলো? ওরে বাপরে বাপ!', 'And after that, who comes along? My oh my!') });
    await scope(g.ui, slides, () => { g.sound.creak(); g.sound.ui('page'); }, (f) => { g.onAct = f; }); g.player.gait.idle = 'idle'; g.player.puppet.face('wow'); g.player.yaw = g.player.goalYaw = Math.PI + 0.1; g.rig.talk(p, s.pos); await g.ui.fade(false);
    await g.talk([L('raju', 'এইটা তো আমি! আমার ছবি আপনের বাক্সে আইলো কেমনে?!', "But that's me! How did my picture get into your box?!", 'wow'), this.as('bioscope', s, 'বায়োস্কোপ সব দেখে রে বাবা... সব দেখে।', 'The bioscope sees everything, my boy... everything.', 'happy')], undefined, true); await g.release(); this.find('bioscope');
  }

  // ---------------------------------------------------------------- secrets
  private async call() { const g = this.g; g.hold(); g.player.face(14, -6); g.player.gait.idle = 'squat'; g.sound.ui('bell'); await g.wait(0.7); await phone(g.ui, (f) => { g.onAct = f; }); g.player.gait.idle = 'idle'; await g.talk([L('raju', 'কালো একটা আয়না... ভেতরে আলো! কোনো বোতামও নাই।', 'A black mirror... with light inside! And not one button.', 'wow'), L('raju', '"বড় রাজু"? ...আমার নামে আরেকজন আছে নাকি?', '"Grown-up Raju"? ...Is there someone else with my name?')], undefined, true); await g.release(); this.find('phone'); }
  private async dig() { const g = this.g, d = g.dog; g.hold(); g.player.face(-61, 47.6); g.sound.bark(); g.player.gait.idle = 'dig'; for (let i = 0; i < 4; i++) { await g.wait(0.6); g.sound.pat(); } g.player.gait.idle = 'idle'; d.face(g.player.pos.x, g.player.pos.z); await g.talk([L('raju', 'একটা টিনের কৌটা! ভেতরে... মিনুর পুতুল! আর তিনটা বিস্কুট।', "A tin! And inside... Minu's doll! And three biscuits.", 'wow'), L('raju', 'ভুলু!! চোর তাহলে তুই!', 'Bhulu!! So you were the thief!', 'happy')], undefined, true); g.sound.bark(); g.save.friends.sister = (g.save.friends.sister ?? 0) + 2; await g.release(); this.find('treasure'); }
  /** Kalam Bhai's radio: a flute most times; keep trying and it picks up next year. */
  async radio() {
    const g = this.g; if (++this.radioN % 5) { g.sound.tune(); g.toast(this.radioN % 5 === 4 ? T2('ঘ্যাড়ড়... ঘ্যাড়ড়... কী যেন বলছে!', 'Kzzzt... kzzzt... it is saying something!') : T2('রেডিওতে বাঁশি বাজছে।', 'A flute tune is on the radio.')); return; }
    g.hold(); const k = g.npc('kalam'), R: Text = T2('রেডিও', 'Radio'); g.rig.talk(g.player.pos, k.pos); const say = async (b: string, e: string) => { await g.ui.say(R, T2(b, e), () => g.sound.talk(150)); };
    await say('ঘ্যাড়ড়... কুয়ালালামপুর থেকে বলছি... ১৩ এপ্রিল, ১৯৯৭...', 'Kzzzt... coming to you from Kuala Lumpur... 13 April, 1997...'); await say('শেষ বল! দরকার এক রান... দৌড়! দৌড়!! বাংলাদেশ জিতে গেছে! বাংলাদেশ আইসিসি ট্রফির চ্যাম্পিয়ন!!', 'Last ball! One run needed... they run! They run!! Bangladesh have won! Bangladesh are the ICC Trophy champions!!'); g.sound.ui('good'); g.player.gait.idle = 'cheer';
    await g.talk([L('kalam', 'জিতছে!! ...খাড়া। কী কইলো? উনিশশো সাতানব্বই? এখন না ছিয়ানব্বই?', 'We won!! ...Wait. What did it say? Ninety-seven? Isn\'t it ninety-six now?', 'wow'), L('raju', 'কালাম ভাই, আপনের রেডিও আগামী বছরে চইলা গেছে!', 'Kalam Bhai, your radio has gone to next year!', 'happy'), L('kalam', 'কাউরে কইস না। আমি আগে সবার সাথে বাজি ধরি।', "Don't tell anyone. Let me place some bets first.", 'happy')], undefined, true); g.player.gait.idle = 'idle'; g.ui.endTalk(); await g.release(); this.find('radio');
  }
  goal(n: number) { if (n < 5 || this.has('ball')) return; this.gild(); this.find('ball'); }
  /** Five goals turn the football gold, for good; a new game gives the old one back. */
  gild(on = true) { this.g.ball.mesh.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; o.userData.plain ??= o.material; o.material = on ? new THREE.MeshStandardMaterial({ color: '#f2b92e', metalness: 0.35, roughness: 0.35, emissive: '#7a4a00', emissiveIntensity: 0.5 }) : o.userData.plain; }); }
  /** Forget everything for a new game. */
  fresh() { this.gild(false); this.radioN = this.hen = this.song = 0; this.salaam = false; this.g.goals = 0; }
  private async star() {
    const g = this.g; g.hold(); await g.ui.fade(true); g.rig.film([{ from: [79, 1.4, 24], to: [79.2, 1.5, 23.8], look: [96, 9, 14], look2: [96, 9.6, 14], sec: 9, fov: 52 }], false); await g.ui.fade(false); await g.wait(0.8); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.3, 9, 6), new THREE.MeshBasicMaterial({ color: '#fff8d8', transparent: true, fog: false, depthWrite: false, blending: THREE.AdditiveBlending })), a = new THREE.Vector3(150, 78, -70), b = new THREE.Vector3(176, 34, 8); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), b.clone().sub(a).normalize()); g.scene.add(s); let t = 0; const h = (dt: number) => { t += dt / 1.7; s.position.lerpVectors(a, b, t); s.material.opacity = Math.sin(Math.min(1, t) * Math.PI); if (t > 1) { g.hooks.delete(h); s.removeFromParent(); } }; g.hooks.add(h); g.sound.wings(); await g.wait(2.2);
    await g.ui.choose(T2('তারা খসলো! কী চাইবে?', 'A falling star! What will you wish for?'), [{ id: 'a', bn: 'একটা সাইকেল', en: 'A bicycle' }, { id: 'b', bn: 'সবাই যেন ভালো থাকে', en: 'That everyone stays well' }, { id: 'c', bn: 'ছুটি যেন শেষ না হয়', en: 'That the holidays never end' }], 1, true); await g.ui.fade(true); await g.release(true); await g.ui.fade(false); this.find('star');
  }
  private hens(dt: number) { // chase them ten times and the flock turns
    const g = this.g, p = g.player, H = g.critters.filter((c) => c.shy && c.puppet.poses.flap); if (this.revolt > 0) { this.revolt -= dt; let hit = false; H.forEach((c, i) => { if (Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z) > 30) return; const dx = p.pos.x + Math.sin(i * 2.4) * 0.7 - c.pos.x, dz = p.pos.z + Math.cos(i * 2.4) * 0.7 - c.pos.z, d = Math.hypot(dx, dz) || 1; c.hired = true; c.walk(dx / d, dz / d, d > 0.4 ? 4.3 : 0, dt); c.update(dt); if (d < 0.6) hit = true; }); if (hit && (this.henT -= dt) < 0) { this.henT = 0.8; g.sound.wings(); p.puppet.face('wow'); } if (this.revolt <= 0) { for (const c of H) c.hired = false; p.puppet.face('calm'); this.hen = 0; this.find('hens'); } return; }
    const run = p.speed > 3 && H.some((c) => near(p.pos, c.pos.x, c.pos.z, 1.4)); if (run && !this.henWas) { this.hen++; this.henWas = true; this.henT = 1.1; if (this.hen === 6) g.toast(T2('মুরগিগুলো কেমন করে যেন তাকাচ্ছে...', 'The hens are giving you a strange look...'), 3); if (this.hen >= 10) { this.revolt = 9; g.sound.rooster(0.3); g.ui.showPlace(T2('মুরগির বিদ্রোহ!', 'Revolt of the hens!')); } } if (this.henWas && (this.henT -= dt) < 0) this.henWas = false;
  }
  private haunt(dt: number) {
    const g = this.g, o = this.ghost, x = -14.6, z = 53.4, p = g.player.pos, on = !this.has('ghost') && (g.hour > 19.6 || g.hour < 4); if (this.ghostT > 0) { this.ghostT -= dt; o.position.y += dt * 2.4; o.rotation.y += dt * 9; o.scale.setScalar(Math.max(0.05, this.ghostT / 1.4)); if (this.ghostT <= 0) { o.visible = false; o.scale.setScalar(1); } return; }
    o.visible = on && near(p, x, z, 40); if (!o.visible) return; const px = x + Math.sin(this.time * 0.6) * 1.4; o.position.set(px, g.village.y(px, z) + 0.12 + Math.sin(this.time * 1.7) * 0.1, z); o.rotation.y = Math.atan2(p.x - px, p.z - z); const d = Math.hypot(p.x - px, p.z - z); if (d < 13 && Math.floor(this.time / 4) !== Math.floor((this.time - dt) / 4)) { g.label('ghost', () => [o.position.x, o.position.y + 1.75, o.position.z], ['মাঁছ দেঁ...<span class="en">Give me fiiish...</span>', 'এঁকটা মাঁছ দেঁ রেঁ...<span class="en">Just one fiiish...</span>'][Math.floor(this.time / 4) % 2], 'bubble', 2.6); g.sound.talk(520); }
    if (d < 2.6 && g.state === 'play') { this.ghostT = 1.4; g.sound.hey(); g.player.puppet.face('wow'); void (async () => { await g.wait(1.5); if (g.state !== 'play') { this.find('ghost'); return; } g.hold(); await g.talk([L('raju', 'ভূ-ভূ-ভূত!! ...খাড়া। একটা গামছা ফালায় গেছে।', 'G-g-ghost!! ...Wait. It dropped a gamcha.', 'wow'), L('raju', 'এইটা তো মন্টুর গামছা! মন্টুউউ!', "This is Montu's gamcha! MONTUUU!", 'angry')], undefined, true); await g.release(); this.find('ghost'); })(); }
  }
  private pond(dt: number) { // sit still, late in the day
    const g = this.g, p = g.player, sat = g.resting && !g.missions.active, h = g.hour; this.still = sat ? this.still + dt : 0; if (sat && this.still > 5 && !this.jump && !this.has('rui') && h > 16 && h < 19.2 && near(p.pos, -5.2, 25.05, 1.6)) { const o = fish('rui').build(); o.scale.setScalar(2.9); g.scene.add(o); this.jump = { o, t: 0 }; g.sound.splash(0.6); this.drips.at(-13.8, WATER_Y, 27.4, 26, 3, 3); }
    if (this.jump) { const j = this.jump; j.t += dt / 2.1; const q = j.t; j.o.position.set(-13.8 + q * 5.2, WATER_Y - 0.5 + Math.sin(q * Math.PI) * 2.6, 27.4); j.o.rotation.z = Math.cos(q * Math.PI) * 0.95; if (q > 1) { this.drips.at(-8.6, WATER_Y, 27.4, 40, 3.4, 3.6); g.sound.splash(1); j.o.removeFromParent(); this.jump = null; p.puppet.face('wow'); this.find('rui'); } }
    if (sat && this.still > 6 && !this.has('star') && (h > 19.4 || h < 4.2) && near(p.pos, 81.3, 22, 1.6)) { this.still = -99; void this.star(); }
  }

  tick(dt: number) {
    const g = this.g, p = g.player, free = g.state === 'play' && !g.missions.active; this.time += dt; this.drips.tick(dt); if (g.state === 'title') { for (const w of this.women) w.a.root.visible = false; this.baul.root.visible = this.showman.root.visible = this.box.visible = false; return; }
    this.walkers(dt, g.atmo.now.rain > 0.3); this.wanderer(dt);
    const on = g.hour > 8 && g.hour < 18.4 && g.atmo.now.rain < 0.3, s = this.showman; s.root.visible = this.box.visible = on && p.pos.z < 300 && near(g.rig.focus, 18, 6.5, 75); if (on !== !!this.boxCol) { if (on) this.boxCol = g.village.solid.box(17.7, 6.7, 1.1, 0.55, 0.15); else { g.village.solid.remove(this.boxCol as Parameters<typeof g.village.solid.remove>[0]); this.boxCol = null; } } if (s.root.visible) { s.goalYaw = near(p.pos, 18.9, 6.4, 7) ? Math.atan2(p.pos.x - 18.9, p.pos.z - 6.4) : 0.2; s.update(dt); if (free && near(p.pos, 18.9, 6.4, 14) && Math.floor(this.time / 11) !== Math.floor((this.time - dt) / 11)) { s.puppet.talk(1.6); g.label('bark-show', () => [s.pos.x, s.pos.y + 2, s.pos.z], 'বায়োস্কোপ! বায়োস্কোপ! তিন ফুটায় দুনিয়া!<span class="en">Bioscope! The world through three holes!</span>', 'bubble', 3.2); g.sound.talk(190); } }
    this.glow.visible = !g.missions.active && Math.sin(this.time * 2.2) > -0.4; this.crow.rotation.z = Math.sin(this.time * 1.3) * 0.02;
    const all = this.count === SECRETS.length && (g.hour > 18.8 || g.hour < 5); this.flies.visible = all; if (all) { const a = this.flies.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) { const q = this.time * (0.22 + (i % 5) * 0.05) + i * 1.7, r = 1.2 + (i % 7) * 0.55; a.setXYZ(i, p.pos.x + Math.cos(q) * r, p.pos.y + 0.5 + (i % 6) * 0.3 + Math.sin(q * 2.3) * 0.25, p.pos.z + Math.sin(q * 1.1) * r); } a.needsUpdate = true; (this.flies.material as THREE.PointsMaterial).opacity = 0.65 + Math.sin(this.time * 3) * 0.3; }
    this.haunt(dt); this.pond(dt); if (!free) { if (this.revolt > 0 && g.missions.active) { this.revolt = 0; for (const c of g.critters) if (c.shy) c.hired = false; } return; }
    this.hens(dt); if (this.salaam) { const [x, z] = this.crowAt, d = Math.hypot(p.pos.x - x, p.pos.z - z), away = Math.sin(p.yaw) * (p.pos.x - x) + Math.cos(p.yaw) * (p.pos.z - z) > 0; if (d > 4 && d < 12 && away) { this.salaam = false; this.crow.rotation.y = Math.atan2(p.pos.x - x, p.pos.z - z); g.label('salaam', () => [x, g.village.y(x, z) + 2.1, z], 'ওয়ালাইকুম আসসালাম।<span class="en">Wa alaikum assalam.</span>', 'bubble', 3.2); g.sound.talk(120); p.puppet.face('wow'); void g.wait(2.6).then(() => { p.puppet.face('calm'); this.find('scarecrow'); }); } }
  }
}
