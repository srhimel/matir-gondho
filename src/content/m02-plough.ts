// Mission 2, বাবাকে হাল চাষে সাহায্য: gamcha and water, yoke the oxen, then lead them down five rows.
// Father's line at the end is word for word from the storyboard.
import * as THREE from 'three';
import type { Game } from '../game.ts';
import type { Mission } from '../systems/missions.ts';
import { wrapAngle, clamp } from '../core/util.ts';
import { PLOUGH_PLOT as P } from '../world/map.ts';
import { gamchaProp } from '../assets/props.ts';
import { waterPot } from '../assets/buildings.ts';
import { tuft } from '../assets/nature.ts';
import { model } from '../assets/kit.ts';
import { Props, L, T2, action, bn, cut, peek, tidy } from './tools.ts';

const ROWS = [0, 1, 2, 3, 4].map((i) => P.z0 + 2 + i * 2.15), X0 = P.x0 + 3.4, X1 = P.x1 - 3.4;
/** Where the team waits at first. */
const START: [number, number] = [X0 - 0.4, ROWS[0]];
interface Block { x: number; z: number; o: THREE.Object3D; kind: 'weed' | 'stone'; row: number }
interface State { props: Props; cloth: boolean; jug: boolean; clothO: THREE.Object3D | null; hang: THREE.Object3D | null; jugO: THREE.Object3D | null; lead: number; yoked: boolean[]; row: number; seen: boolean[]; blocks: Block[]; tick: ((dt: number) => void) | null; moving: boolean; barkT: number; hint: number; waits: number; done: boolean }
let s: State;
const rowLine = (i: number): [number, number][] => { const z = ROWS[i], a: [number, number][] = []; for (let k = 0; k <= 7; k++) a.push([X0 - 0.4 + ((X1 - X0 - 0.4) * k) / 7, z]); return i % 2 ? a.reverse() : a; };
const nextSpot = (): [number, number] => { const l = rowLine(s.row), i = s.seen.indexOf(false); if (i < 0) return l[7]; const q = l[Math.min(7, i + 3)], d = s.row % 2 ? -1 : 1; return i + 3 > 7 ? [l[7][0] + d * 5, q[1]] : [q[0] + d * 1.2, q[1]]; };

function team(g: Game, dt: number) {
  const t = g.plough, f = g.npc('father'), p = g.player.pos; let go = false;
  if (s.yoked[0] && s.yoked[1] && g.state === 'play' && g.missions.step === 4) {
    const hx = t.x + Math.sin(t.yaw) * 2.1, hz = t.z + Math.cos(t.yaw) * 2.1, dx = p.x - hx, dz = p.z - hz, d = Math.hypot(dx, dz), want = Math.atan2(p.x - t.x, p.z - t.z), off = wrapAngle(want - t.yaw);
    const b = s.blocks.find((q) => Math.hypot(q.x - hx, q.z - hz) < 1.05); go = !b && d > 0.75 && d < 6.5 && s.row < 5; const sp = go ? clamp(d, 1, 2.1) : 0;
    if (go) { t.yaw += clamp(off, -1.7 * dt, 1.7 * dt); t.x += Math.sin(t.yaw) * sp * dt; t.z += Math.cos(t.yaw) * sp * dt; t.x = clamp(t.x, P.x0 + 1, P.x1 - 1); t.z = clamp(t.z, P.z0 + 0.9, P.z1 - 0.7); g.ground2.furrow(t.tip[0], t.tip[1], 0.95); }
    if ((s.barkT -= dt) < 0 && !go) { if (b) { s.barkT = 6; g.bark('father', b.kind === 'weed' ? T2('সামনে আগাছা! তুলে ফেল।', 'Weeds ahead! Pull them out.') : T2('ঢেলাটা সরা, ফলা আটকাবে!', 'Move that clod, it will jam the share!')); } else if (d >= 6.5) { s.barkT = 5; s.waits++; g.bark('father', T2('আস্তে রে! বলদ তোর মতো দৌড়ায় না!', "Slow down! Oxen don't run like you!")); } }
    else if (s.barkT < -7 && go) { s.barkT = 7; g.bark('father', [T2('হট হট! ডাইনে!', 'Hut hut! Easy, right!'), T2('সোজা রাখ, সোজা!', 'Keep it straight!'), T2('শাবাশ! এইতো হইতেছে।', "That's it! Well done.")][s.row % 3], 2.6); g.sound.hey(); }
    if (go && Math.random() < dt * 1.1) g.sound.step('mud'); if (go && Math.random() < dt * 0.6) g.sound.bell();
    const l = rowLine(s.row); if (s.row < 5) { l.forEach((q, i) => { if (!s.seen[i] && Math.hypot(q[0] - t.tip[0], (q[1] - t.tip[1]) * 0.8) < 1.15) for (let k = 0; k <= i; k++) s.seen[k] = true; }); if (s.seen.every(Boolean)) { s.row++; s.seen = Array(8).fill(false); g.sound.ui('good'); if (s.row < 5) g.toast(T2(`${bn(s.row)} সারি শেষ! এবার ঘুরে পরের সারি।`, `Row ${s.row} done! Turn into the next one.`)); } }
    g.ui.gauge(T2('জমি চাষ', 'Field ploughed'), (Math.min(5, s.row) + s.seen.filter(Boolean).length / 8) / 5, { tone: 'green' });
  }
  s.moving = go; const both = s.yoked[0] && s.yoked[1]; t.pose(dt, go, both && !s.done ? f : undefined);
  // an ox on the lead walks behind Raju until it reaches its side of the yoke
  if (s.lead >= 0) { const o = t.loose[s.lead]!, q = seat(g, s.lead), near = Math.hypot(q[0] - o[0], q[1] - o[1]); if (near < 1.4 || (near < 6.5 && Math.hypot(p.x - q[0], p.z - q[1]) < 3.2)) { const v = Math.min(near, 1.5 * dt), k = near || 1; o[0] += ((q[0] - o[0]) / k) * v; o[1] += ((q[1] - o[1]) / k) * v; o[2] += wrapAngle((near < 0.9 ? t.yaw : Math.atan2(q[0] - o[0], q[1] - o[1])) - o[2]) * Math.min(1, dt * 4); t.oxen[s.lead].play('walk'); t.oxen[s.lead].update(dt); if (near < 0.05) { t.loose[s.lead] = null; s.yoked[s.lead] = true; s.lead = -1; g.sound.bell(); g.sound.ui('good'); if (!s.yoked.every(Boolean)) g.toast(T2('একটা হলো। এবার অন্যটা!', 'One in place. Now the other!')); } } else { const dx = p.x - o[0], dz = p.z - o[1], d = Math.hypot(dx, dz); if (d > 1.9) { const v = Math.min(2.2, d * 0.9) * dt; o[0] += (dx / d) * v; o[1] += (dz / d) * v; o[2] += wrapAngle(Math.atan2(dx, dz) - o[2]) * Math.min(1, dt * 5); t.oxen[s.lead].play('walk'); } else t.oxen[s.lead].play('idle'); t.oxen[s.lead].update(dt); } }
}
const seat = (g: Game, i: number): [number, number] => { const t = g.plough, c = Math.cos(t.yaw), q = Math.sin(t.yaw), r = i ? 0.52 : -0.52; return [t.x + q * 1.15 + c * r, t.z + c * 1.15 - q * r]; };

export const plough: Partial<Mission<Game>> = {
  needs: ['cows'], hours: [5.6, 8.6], begin: { at: [-24.4, -26.2], label: T2('বাবাকে ডাকো', 'Call father'), hint: T2('ধানক্ষেতে বাবার কাছে যাও', 'Go to father in the paddy field') }, reward: { reputation: 1, friend: { father: 2 } },
  setup(g) {
    const f = g.npc('father'), t = g.plough; s = peek({ props: new Props(g), cloth: false, jug: false, clothO: null, hang: null, jugO: null, lead: -1, yoked: [false, false], row: 0, seen: Array(8).fill(false), blocks: [], tick: null, moving: false, barkT: 0, hint: 0, waits: 0, done: false });
    f.hired = true; f.path = []; f.gait.walk = 'walk'; f.gait.stride = 1.6; f.gait.idle = 'idle'; f.lift = 0; t.driven = true; t.x = START[0]; t.z = START[1]; t.yaw = Math.PI / 2; t.loose = [[-28.6, -34.4, 2.2], [-34.4, -35.4, -0.8]]; g.ground2.tillAll(0);
    f.place(-28.4, -27.6, 0.6); g.player.place(-26.6, -25.9, -2.4);
    const weed = () => model((m) => { for (let i = 0; i < 7; i++) m.use(tuft('grass', 0.5, 0.62, i % 2 ? '#7d9a3a' : '#9aa646'), [Math.cos(i * 2.4) * 0.24, 0, Math.sin(i * 2.4) * 0.24], [0, i * 1.1, 0]); }), clod = () => model((m) => { m.ball(0.3, { p: [0, 0.13, 0], s: [1.15, 0.75, 1], c: '#7a5a3e', t: 'mud', uv: 2, seg: 9 }); m.ball(0.17, { p: [0.28, 0.08, 0.14], s: [1, 0.8, 1], c: '#8a674a', t: 'mud', uv: 2, seg: 8 }); });
    ([[0, 5.4, 'weed'], [1, 3.6, 'stone'], [2, 2.6, 'weed'], [2, 5.8, 'weed'], [3, 4, 'stone'], [4, 3.1, 'weed']] as const).forEach(([r, d, kind]) => { const x = r % 2 ? X1 - d + 0.8 : X0 + d, z = ROWS[r]; s.blocks.push({ x, z, row: r, kind, o: s.props.put((kind === 'weed' ? weed : clod)(), x, z, { rot: d }) }); });
    s.hang = s.props.put(gamchaProp(), -31.4, 21.45, { y: 1.28, rot: 0.35 }); s.hang.rotation.x = 1.45; s.tick = (dt) => team(g, dt); g.hooks.add(s.tick);
  },
  steps: [
    { text: T2('বাবার কথা শোনো', 'Listen to father'), done: () => s.hint > 0, async enter(g) {
      const f = g.npc('father'); f.face(g.player.pos.x, g.player.pos.z); g.player.update(0.4); f.update(0.4); g.rig.talk(g.player.pos, f.pos); await g.ui.fade(false);
      await g.talk([L('father', 'আইছস রাজু? গরু মাঠে দিছস?', "There you are, Raju. Are the cows in the field?", 'happy'), L('raju', 'হ বাবা, দুইটাই বাঁইধা আসছি।', 'Yes Baba, both tied up.', 'happy'), L('father', 'ভালো। গামছা আর পানির ঘটিটা বাড়িতে ফালায়া আইছি। দৌড়ায়া নিয়া আয় তো বাবা, তারপর বলদ জুতমু।', "Good. I left my gamcha and the water pot at home. Run and fetch them, son, then we'll yoke the oxen.")], 'father'); f.gait.idle = 'squat'; s.hint = 1; await g.release(); } },
    { text: () => T2(`বাড়ি থেকে গামছা আর পানি আনো (${bn(+s.cloth + +s.jug)}/২)`, `Fetch the gamcha and water from home (${+s.cloth + +s.jug}/2)`), at: () => (!s.cloth ? [-31.2, 20.6] : [-28.2, 8.8]), done: () => s.cloth && s.jug,
      enter(g) {
        const ma = g.npc('mother'); ma.hired = true; ma.path = []; ma.lift = 0; ma.place(-27.15, 7.7, 1.97); ma.gait.idle = 'floor';
        action(g, 'm2-cloth', [-31.2, 20.8], T2('গামছা নামাও', 'Take the gamcha down'), 'wave', 0.6, () => { s.hang?.removeFromParent(); s.clothO = s.props.hold(gamchaProp(), 'raju', 'spine', [0.02, 0.34, 0.03], [0, 0.2, 0], 0.62); s.cloth = true; g.remove('m2-cloth'); g.sound.ui('good'); }, { r: 1.8, face: [-31.4, 21.5] });
        g.add({ id: 'm2-jug', x: -28.3, z: 8.8, r: 1.9, label: T2('মায়ের কাছে পানি চাও', 'Ask mother for water'), act: async () => { g.remove('m2-jug'); await g.talk([L('raju', 'মা, বাবা পানি চাইছে!', 'Ma, Baba wants his water!'), L('mother', 'এই নে ঘটি। বাবাকে বলিস, রোদ চড়ার আগেই যেন ফেরে।', 'Here is the pot. Tell him to be back before the sun gets high.', 'happy')], 'mother'); s.jugO = s.props.hold(waterPot('#c2a14e'), 'raju', 'handR', [0, -0.3, 0.03], [0, 0, 0], 0.5); s.jug = true; g.sound.ui('good'); } });
      }, exit: (g) => { g.npc('mother').goHome(); } },
    { text: T2('বাবাকে গামছা আর পানি দাও', 'Take them to father'), at: () => [-28.4, -27], done: () => s.hint > 1, enter: (g) => { g.add({ id: 'm2-give', x: -28.4, z: -27.6, r: 2.2, y: 1.7, label: T2('বাবাকে দাও', 'Give them to father'), act: async () => {
      g.remove('m2-give'); const f = g.npc('father'); f.gait.idle = 'idle'; g.hold(); f.face(g.player.pos.x, g.player.pos.z); s.props.drop(s.jugO); s.props.drop(s.clothO); s.props.hold(gamchaProp(), 'father', 'spine', [0.02, 0.42, 0.03], [0, 0.2, 0], 0.7); g.sound.splash(0.12);
      await g.talk([L('father', 'আহ্! জানটা জুড়াইলো।', 'Ahh! That brings me back to life.', 'happy'), L('father', 'এইবার বলদ দুইটারে জোয়ালের কাছে আন। আস্তে হাঁটিস, পিছে পিছে আসবো।', "Now bring the two oxen to the yoke. Walk slowly and they'll follow.")], 'father'); s.hint = 2; await g.release(); } }); } },
    { text: () => T2(s.lead >= 0 ? 'বলদটাকে জোয়ালের কাছে নাও' : `বলদ জোয়ালে জোড়ো (${bn(s.yoked.filter(Boolean).length)}/২)`, s.lead >= 0 ? 'Lead the ox to the yoke' : `Yoke the oxen (${s.yoked.filter(Boolean).length}/2)`), at: (g) => { if (s.lead >= 0) { const q = seat(g, s.lead); return q; } const o = g.plough.loose.find(Boolean); return o ? [o[0], o[1]] : null; }, done: () => s.yoked.every(Boolean),
      enter(g) { const f = g.npc('father'); f.goTo(START[0] - 1.9, START[1] - 0.6, 1.8, () => { f.face(START[0] + 2, START[1]); });
        [0, 1].forEach((i) => g.add({ id: 'm2-ox' + i, x: 0, z: 0, r: 2.1, y: 1.9, when: () => s.lead < 0 && !!g.plough.loose[i], label: T2(i ? 'কালো বলদের দড়ি ধরো' : 'সাদা বলদের দড়ি ধরো', i ? 'Take the dark ox' : 'Take the white ox'), act: () => { s.lead = i; g.sound.moo(0.2); g.remove('m2-ox' + i); } })); const place = () => { [0, 1].forEach((i) => { const t = g.things.find((q) => q.id === 'm2-ox' + i), o = g.plough.loose[i]; if (t && o) { t.x = o[0]; t.z = o[1]; } }); }; place(); } },
    { text: () => T2(`বলদের আগে আগে হাঁটো: সারি ${bn(Math.min(5, s.row + 1))}/৫`, `Walk ahead of the oxen: row ${Math.min(5, s.row + 1)}/5`), at: (g) => { const t = g.plough, hx = t.x + Math.sin(t.yaw) * 2.1, hz = t.z + Math.cos(t.yaw) * 2.1, b = s.blocks.find((q) => Math.hypot(q.x - hx, q.z - hz) < 1.6); return b ? [b.x, b.z] : s.row < 5 ? nextSpot() : null; }, done: () => s.row >= 5,
      enter(g) { g.toast(T2('বলদের সামনে থেকে হাঁটো, ওরা তোমার পিছে আসবে। আগাছা পেলে তুলে দাও।', 'Walk in front and they follow you. Clear weeds as you find them.'), 5); s.barkT = 5;
        s.blocks.forEach((b, i) => action(g, 'm2-b' + i, [b.x, b.z], b.kind === 'weed' ? T2('আগাছা তোলো', 'Pull the weeds') : T2('ঢেলা সরাও', 'Move the clod'), 'squat', 0.8, () => { g.remove('m2-b' + i); s.props.drop(b.o); s.blocks = s.blocks.filter((q) => q !== b); g.sound.munch(); }, { r: 1.45, y: 1.2 })); },
      exit: (g) => { g.ui.gauge(null); } },
  ],
  async finish(g) {
    g.hold(); const f = g.npc('father'), r = g.player, t = g.plough; await cut(g, () => { t.x = -33; t.z = -29.6; t.yaw = Math.PI / 2; g.ground2.tillAll(255); g.hour = Math.max(g.hour, 7); t.pose(0.1, false, f); r.place(-29.4, -26.9, Math.PI + 0.75); r.gait.idle = 'idle'; }, { from: [-27.6, 1.9, -22.6], to: [-28.4, 1.75, -23.3], look: [-32.4, 0.95, -28.4], look2: [-32.6, 1, -28.6], sec: 8 }, 2.4);
    r.puppet.look = { yaw: 0, pitch: 0 }; await g.ui.fade(true); s.done = true; f.place(-31.2, -27.6, 0.95); f.gait.walk = 'walk'; f.speed = 0; f.gait.idle = 'idle'; r.place(-29.7, -26.9, -1.95); f.puppet.face('happy'); f.update(0.4); r.update(0.4); g.rig.film([{ from: [-28.2, 1.75, -23.9], to: [-28.9, 1.6, -24.3], look: [-31, 1.12, -27.6], look2: [-31.1, 1.15, -27.6], sec: 7 }], false); await g.ui.fade(false); await g.wait(0.7); g.memory('plough');
    await g.talk([L('father', 'বড় হইলে তুইও আমার মতো সব কাজ শিখবি।', "When you grow up, you'll learn to do everything I do.", 'happy'), L('raju', 'আমি কিন্তু এখনই অনেক কিছু পারি, বাবা!', 'I can already do a lot, Baba!', 'happy'), L('father', 'হ, তা তো দেখলামই। যা, এইবার একটু জিরায়া নে।', 'So I saw. Go on now, rest a little.', 'happy')], undefined, true); await g.release();
  },
  cleanup(g) { if (s.tick) g.hooks.delete(s.tick); s.props.clear(); g.plough.driven = false; g.plough.loose = [null, null]; g.ground2.tillAll(255); tidy(g, 'm2-'); g.npc('father').goHome(); if (g.npc('mother').hired) g.npc('mother').goHome(); },
};
