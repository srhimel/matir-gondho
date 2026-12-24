// Mission 3, নলকূপ থেকে পানি আনা: pump in rhythm, carry a full pitcher without spilling, then breakfast.
import * as THREE from 'three';
import type { Game } from '../game.ts';
import type { Mission } from '../systems/missions.ts';
import { clamp, damp } from '../core/util.ts';
import { breakfast, pitcher } from '../assets/props.ts';
import { model } from '../assets/kit.ts';
import { Props, L, T2, chapterEnd, cut, mini, peek, tidy } from './tools.ts';

const WELL: [number, number] = [-27.4, 20], SPOT: [number, number] = [-27.95, 20.75];
interface State { props: Props; pot: THREE.Object3D | null; given: boolean; fill: number; t: number; off: (() => void) | null; tick: ((dt: number) => void) | null; vx: number; vz: number; sway: number; carry: boolean; warn: number; events: { x: number; z: number; r: number; who: 'dog' | 'goat' | 'sister'; done: boolean; t: number }[]; drops: { m: THREE.Mesh; v: THREE.Vector3; t: number }[]; given2: boolean; ate: boolean; beat: number; last: number }
let s: State;
const DROP = new THREE.SphereGeometry(0.035, 6, 5), WATER = new THREE.MeshBasicMaterial({ color: 0x9fd0e4 });

function drip(g: Game, n: number, at: THREE.Vector3, up = 1) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(DROP, WATER); m.position.copy(at); g.scene.add(m); s.drops.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 1.4, up + Math.random(), (Math.random() - 0.5) * 1.4), t: 0.7 }); } }
function spill(g: Game, k: number) { const p = g.player; s.fill = Math.max(0, s.fill - k); drip(g, Math.ceil(k * 60), new THREE.Vector3(p.pos.x + Math.sin(p.yaw) * 0.35, p.pos.y + 0.95, p.pos.z + Math.cos(p.yaw) * 0.35)); g.sound.splash(clamp(k * 2.5, 0.05, 0.3)); }

function carry(g: Game, dt: number) {
  for (const d of [...s.drops]) { d.v.y -= 9 * dt; d.m.position.addScaledVector(d.v, dt); if ((d.t -= dt) < 0) { d.m.removeFromParent(); s.drops.splice(s.drops.indexOf(d), 1); } }
  if (!s.carry || g.state !== 'play') return; const p = g.player, vx = Math.sin(p.yaw) * p.speed, vz = Math.cos(p.yaw) * p.speed, a = Math.hypot(vx - s.vx, vz - s.vz) / Math.max(dt, 0.01); s.vx = vx; s.vz = vz;
  // water sways with every change of pace or direction, and running keeps it going
  s.sway = clamp(damp(s.sway, 0, 1.5, dt) + Math.min(a, 16) * dt * 0.095 + (p.speed > 2.7 ? (p.speed - 2.4) * dt * 0.42 : 0)); if (s.sway > 0.72 && (s.warn -= dt) < 0) { s.warn = 0.45; spill(g, 0.025 + (s.sway - 0.72) * 0.16); s.sway *= 0.8; }
  for (const e of s.events) { if (e.done) continue; const d = Math.hypot(p.pos.x - e.x, p.pos.z - e.z); if (e.t < 0 && d < 9) { e.t = 0; run(g, e); } if (e.t >= 0) { e.t += dt; const b = body(g, e.who), q = Math.hypot(b.x - p.pos.x, b.z - p.pos.z); if (q < 1.15 && p.speed > 0.6) { e.done = true; spill(g, 0.13); g.toast(T2('ইশ! ধাক্কা লেগে পানি পড়ে গেল!', 'Oh no! A bump, and water everywhere!')); } if (e.t > 6) e.done = true; } }
  g.ui.gauge(T2('কলসির পানি', 'Water in the pitcher'), s.fill, { tone: 'water', needle: s.sway > 0.05 ? clamp(s.fill + Math.sin(g.hour * 4000) * s.sway * 0.12) : undefined });
}
const body = (g: Game, w: 'dog' | 'goat' | 'sister') => (w === 'dog' ? g.dog.pos : w === 'goat' ? g.critters.find((c) => c.home[0] === -14)?.pos ?? g.dog.pos : g.npc('sister').pos);
/** Someone comes tearing across the path: stand still and they pass. */
function run(g: Game, e: State['events'][0]) {
  g.toast(T2(e.who === 'dog' ? 'ভুলু ছুটে আসছে! দাঁড়াও!' : 'মিনু দৌড়ে আসছে! দাঁড়াও!', e.who === 'dog' ? 'Bhulu is charging over! Stand still!' : 'Minu is running over! Stand still!'), 2.4);
  if (e.who === 'dog') { g.dog.leader = null; g.dog.hired = true; g.dog.place(e.x + 7, e.z - 3); g.dog.gait.idle = 'idle'; g.sound.bark(); const p = g.player.pos; g.dog.goTo(p.x + 0.7, p.z - 0.6, 5, () => { g.sound.bark(); g.dog.goTo(e.x - 9, e.z + 4, 5, () => { g.dog.hired = false; if (g.save.dog) g.dog.leader = g.player; g.dog.home = [-30, 18.4]; }); }); }
  else { const m = g.npc('sister'), p = g.player.pos; m.hired = true; m.gait.idle = 'idle'; m.place(e.x - 6, e.z + 4); m.goTo(p.x - 0.5, p.z + 0.7, 3.8, () => { g.bark('sister', T2('ভাইয়া! পানি খাবো!', 'Bhaiya! I want some too!')); m.goTo(e.x + 5, e.z - 4, 3.6, () => m.goHome(3)); }); }
}

export const water: Partial<Mission<Game>> = {
  needs: ['plough'], hours: [6, 10.4], begin: { at: [-29.4, 18.2], label: T2('মাকে সাহায্য করো', 'Help mother'), hint: T2('কলপাড়ে মায়ের কাছে যাও', 'Go to mother at the tube well') }, reward: { reputation: 1, friend: { mother: 2, father: 1 } },
  setup(g) {
    s = peek({ props: new Props(g), pot: null, given: false, fill: 0, t: 0, off: null, tick: null, vx: 0, vz: 0, sway: 0, carry: false, warn: 0, events: [{ x: -21, z: 12, r: 9, who: 'sister', done: false, t: -1 }, { x: -18, z: -7, r: 9, who: 'dog', done: false, t: -1 }], drops: [], given2: false, ate: false, beat: 0, last: -9 });
    const ma = g.npc('mother'); ma.hired = true; ma.path = []; ma.lift = 0; ma.gait.idle = 'idle'; ma.place(-29.6, 20.2, 0.4); g.player.place(-28.9, 21.7, Math.PI - 0.3); s.pot = s.props.put(pitcher(), -28.6, 20.2, { s: 0.92 }); s.tick = (dt) => carry(g, dt); g.hooks.add(s.tick);
  },
  steps: [
    { text: T2('মায়ের কথা শোনো', 'Listen to mother'), done: () => s.given, async enter(g) { const ma = g.npc('mother'); g.player.update(0.4); ma.update(0.4); g.rig.talk(g.player.pos, ma.pos); await g.ui.fade(false);
      await g.talk([L('mother', 'এত বেলা হলো, তোর বাবার খাওয়ার পানিটা দিয়ে আয় তো।', "It's getting late. Take your father his drinking water, will you?"), L('raju', 'আবার যাবো?', 'Again?', 'sad'), L('mother', 'ফিরে এলে ডিম ভাজা দিয়ে ভাত। আর শোন, কলসি কিন্তু ভরা থাকা চাই!', "There's rice and a fried egg when you're back. And mind, I want that pitcher full!", 'happy'), L('raju', 'ডিম ভাজা? এই তো যাচ্ছি!', "A fried egg? I'm already gone!", 'happy')], 'mother'); s.given = true; ma.goHome(); await g.release(); } },
    { text: T2('কলসিটা কলের মুখে বসাও', 'Put the pitcher under the spout'), at: () => [-28.6, 20.6], done: () => s.t > 0, enter: (g) => { g.add({ id: 'm3-pot', x: -28.6, z: 20.5, r: 1.7, y: 1.3, label: T2('কলসি বসাও', 'Place the pitcher'), act: async () => { g.remove('m3-pot'); g.hold(); g.player.face(-28.6, 20.2); g.player.gait.idle = 'squat'; await g.wait(0.6); s.pot!.position.set(-27.4 + 0.18, g.village.y(...WELL) + 0.02, 20.62); g.sound.pat(); await g.wait(0.3); s.t = 1; await g.release(); } }); } },
    { text: () => T2(`তালে তালে কল চাপো (${Math.round(s.fill * 100)}%)`.replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[+d]), `Pump in rhythm (${Math.round(s.fill * 100)}%)`), done: () => s.fill >= 1,
      enter(g) {
        const p = g.player; p.place(-28.05, 19.75, 1.2); p.gait.idle = 'idle'; let press = 0, combo = 0; g.rig.film([{ from: [-24.6, 2.1, 24.6], to: [-24.8, 2.05, 24.4], look: [-27.5, 0.75, 20.2], sec: 30 }], false);
        const hit = () => { const v = Math.sin(s.beat) * 0.5 + 0.5, good = v > 0.68; press = 0.62; g.sound.pump(); if (good) { combo++; s.fill = Math.min(1, s.fill + 0.09 + Math.min(combo, 4) * 0.018); g.sound.splash(0.14); drip(g, 9, new THREE.Vector3(-27.25, g.village.y(...WELL) + 0.62, 20.6), 0.2); if (combo === 3) g.toast(T2('এইতো তাল মিলেছে!', "You've got the rhythm!"), 1.6); } else { combo = 0; s.fill = Math.min(1, s.fill + 0.025); if (g.ui.root) g.ui.pulse(); } };
        s.off = mini(g, T2('চাপ দাও!', 'Pump!'), hit, (dt) => { s.beat += dt * 3.5; press -= dt; p.gait.idle = press > 0 ? 'pump' : 'idle'; p.goalYaw = 1.2; g.ui.gauge(T2('সবুজে এলে চাপ দাও', 'Press when it is in the green'), s.fill, { tone: 'water', zone: [0.68, 1], needle: Math.sin(s.beat) * 0.5 + 0.5 }); });
      }, exit(g) { s.off?.(); s.off = null; g.ui.gauge(null); g.player.gait.idle = 'idle'; g.rig.follow(); g.sound.ui('good'); } },
    { text: T2('ভরা কলসি তোলো', 'Lift the full pitcher'), at: () => [-27.2, 21], done: () => s.carry, enter: (g) => { g.add({ id: 'm3-lift', x: -27.3, z: 20.7, r: 1.8, y: 1.3, label: T2('কলসি তোলো', 'Lift the pitcher'), act: () => lift(g) }); } },
    { text: () => (s.fill < 0.3 ? T2('পানি কমে গেছে! কল থেকে আবার ভরো', 'Too little left! Refill at the tube well') : T2('আস্তে হেঁটে বাবাকে পানি দাও', 'Walk gently and take it to father')), at: (g) => (s.fill < 0.3 ? SPOT : [g.npc('father').pos.x, -25.6]), done: () => s.given2,
      enter(g) {
        g.toast(T2('দৌড়ালে বা হঠাৎ ঘুরলে পানি ছলকে পড়বে।', 'Running or turning sharply makes it slosh over.'), 4.5); const f = g.npc('father'); f.hired = true; f.path = []; f.gait.walk = 'walk'; f.gait.stride = 1.6; f.lift = 0; f.place(-26.2, -26.9, 0.5); f.gait.idle = 'idle';
        g.add({ id: 'm3-refill', x: SPOT[0], z: SPOT[1], r: 1.6, label: T2('আবার ভরো', 'Refill'), when: () => s.fill < 0.85, act: async () => { g.hold(); g.player.face(...WELL); for (let i = 0; i < 3; i++) { g.sound.pump(); g.sound.splash(0.12); await g.wait(0.7); } s.fill = 1; s.sway = 0; await g.release(); } });
        g.add({ id: 'm3-give', x: -26.2, z: -26.4, r: 2.1, y: 1.8, when: () => s.fill >= 0.3, label: T2('বাবাকে পানি দাও', 'Give father the water'), act: async () => {
          const left = s.fill; g.remove('m3-give'); s.carry = false; g.ui.gauge(null); g.player.gait.walk = 'walk'; g.player.gait.idle = 'idle'; g.topSpeed = 99; s.props.drop(s.pot); s.pot = s.props.put(pitcher(), -25.5, -26.5, { s: 0.92 }); g.sound.splash(0.15); f.face(g.player.pos.x, g.player.pos.z);
          await g.talk(left > 0.8 ? [L('father', 'একদম কানায় কানায় ভরা! এক ফোঁটাও ফালাস নাই?', "Full to the brim! You didn't spill a drop?", 'wow'), L('raju', 'রাজু পারে না এমন কাজ নাই!', "There's nothing Raju can't do!", 'happy')] : left > 0.5 ? [L('father', 'বাহ্, ভালোই তো আনছস।', 'Well now, that will do nicely.', 'happy'), L('raju', 'একটু ছলকে গেছে বাবা...', 'A little splashed out, Baba...')] : [L('father', 'অর্ধেক পানি তো রাস্তায়ই খাইছে!', 'The road drank half of it!', 'happy'), L('raju', 'কলসিটা খালি নড়ে বাবা!', 'The pitcher keeps wobbling, Baba!', 'sad')], 'father');
          if (left > 0.8) g.save.reputation++; g.save.items['m3-water'] = Math.max(g.save.items['m3-water'] ?? 0, Math.round(left * 100)); await g.talk([L('father', 'যা, তোর মা ভাত বাড়ছে। আমিও আসতেছি।', "Go on, your mother is serving rice. I'm coming too.", 'happy')], 'father'); f.goHome(); s.given2 = true; } });
      }, exit: (g) => { g.remove('m3-refill'); } },
    { text: T2('বাড়ি ফিরে নাস্তা করো', 'Go home for breakfast'), at: () => [-34.6, 15.4], done: () => s.ate, enter: (g) => { g.add({ id: 'm3-eat', x: -35.6, z: 14.9, r: 2.4, y: 1, label: T2('খেতে বসো', 'Sit down to eat'), act: () => { g.remove('m3-eat'); s.ate = true; } }); } },
  ],
  async finish(g) {
    g.hold(); const r = g.player, fam = ['mother', 'father', 'grandma', 'sister'] as const, y = 0.02;
    await cut(g, () => { const at: Record<string, [number, number, number]> = { grandma: [-37.4, 13.6, 0.7], father: [-36.3, 13.1, 0.1], mother: [-35, 13.4, -0.5], sister: [-37.6, 14.8, 1.5] }; for (const id of fam) { const n = g.npc(id), [x, z, a] = at[id]; n.hired = true; n.path = []; n.lift = 0; n.place(x, z, a); n.gait.walk = 'walk'; n.gait.idle = 'floor'; n.speed = 0; n.puppet.face('happy'); n.update(0.4); } r.place(-34.8, 14.7, -1.7); r.gait.idle = 'floor'; [[-36.9, 14.1], [-36.3, 13.9], [-35.55, 14.1], [-37, 14.7], [-35.5, 14.75]].forEach(([x, z], i) => s.props.put(breakfast(), x, z, { y, rot: i * 1.3, s: 0.8 })); g.hour = Math.max(8, g.hour); s.props.put(steam(), -36.2, 14.3, { y: 0.1 }); }, { from: [-33.6, 2, 18.3], to: [-34.4, 1.55, 17.3], look: [-36, 0.45, 14.1], look2: [-36.1, 0.45, 14], sec: 12 }, 1.3); g.memory('water');
    await g.talk([L('mother', 'গরম ভাত, আলু ভর্তা, ডাল আর ডিম ভাজা। পেট ভরে খা।', 'Hot rice, mashed potato, lentils and a fried egg. Eat your fill.', 'happy'), L('sister', 'ভাইয়ার ডিমটা বড় কেন?', "Why is Bhaiya's egg bigger?", 'angry'), L('grandma', 'আজকে ও তিনটা কাজ করছে যে!', "Because he did three jobs today!", 'happy'), L('raju', 'মা, তোমার ভর্তার মতো ভর্তা দুনিয়ায় আর নাই।', "Ma, there's no bhorta in the world like yours.", 'happy'), L('father', 'খাওয়া শেষে তোর ছুটি। যা, বন্ধুদের সাথে খেলগা।', "After this you're free. Go play with your friends.", 'happy'), L('raju', 'সত্যি?!', 'Really?!', 'wow')], undefined, true);
    await chapterEnd(g, T2('প্রথম অধ্যায় শেষ: সকালের গ্রাম', 'End of Chapter 1: A village morning'), T2('কাজ শেষ। এবার বন্ধুদের পালা।', 'Chores done. Now for your friends.')); s.props.clear(); for (const id of fam) { const n = g.npc(id); n.goHome(); n.puppet.face('calm'); } r.gait.idle = 'idle'; r.place(-33.4, 15.6, 0.4); g.hour = Math.max(g.hour, 9.2); await g.ui.fade(false); await g.release(true);
  },
  cleanup(g) { if (s.tick) g.hooks.delete(s.tick); s.off?.(); s.props.clear(); for (const d of s.drops) d.m.removeFromParent(); s.drops = []; tidy(g, 'm3-'); g.dog.hired = false; for (const id of ['mother', 'father', 'sister', 'grandma'] as const) if (g.npc(id).hired) g.npc(id).goHome(); },
};
function lift(g: Game) { const p = g.player; g.remove('m3-lift'); s.props.drop(s.pot); s.pot = s.props.hold(pitcher(), 'raju', 'spine', [0, 0.02, 0.3], [0, 0, 0], 0.72); p.gait.walk = p.gait.run = p.gait.idle = 'carry'; p.gait.stride = 1.9; g.topSpeed = 3.6; s.carry = true; s.sway = 0; g.sound.ui('good'); }
const steam = () => model((m) => { m.lathe([[0, 0], [0.16, 0.01], [0.24, 0.1], [0.22, 0.16], [0, 0.17]], { c: '#a9b0b2', seg: 14 }); m.ball(0.2, { p: [0, 0.15, 0], s: [1, 0.4, 1], c: '#fbf8ef', t: 'plaster', uv: 8 }); });
