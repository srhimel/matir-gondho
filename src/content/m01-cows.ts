// Mission 1, গরু মাঠে নেওয়া: the morning call, then Lali and Dholi to the green field.
// Dialogue marked (S) is word for word from the storyboard.
import * as THREE from 'three';
import type { Game } from '../game.ts';
import type { Mission } from '../systems/missions.ts';
import { rope as ropeCoil } from '../assets/props.ts';
import { quilt } from '../assets/buildings.ts';
import { GAP, STAKES, type Cow } from '../entities/herd.ts';

const R = { x: 0, z: 400 };
/** Marker points along the cow road, so the way past the garden is clear. */
const WAY: [number, number][] = [[-63, 11], [-64, -2], [-58, -15.4], [-43, -19.2], [-28, -20.4], [-8, -21.4], [1.5, -24.5], [1, -32.6]];
const LEAF = '<svg viewBox="0 0 46 46"><path d="M12 35C9 18 20 9 37 9c1 17-8 28-25 26z" fill="#5f8f3c"/><path d="M12 36c5-10 11-16 19-21" stroke="#2f5a2a" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>';

interface State { awake: boolean; rope: boolean; coil: THREE.Object3D | null; hung: THREE.Object3D | null; open: boolean; way: number; eaten: number; strays: number; hintT: number; tugT: number; quilt: THREE.Object3D | null; tick: ((dt: number) => void) | null; praised: boolean; ended: boolean; bellT: number; scold: number }
let s: State;
const cow = (g: Game, i: number) => g.herd.cows[i];
const over = (c: Cow) => () => [c.body.pos.x + Math.sin(c.body.yaw) * 0.7, c.body.pos.y + 1.75, c.body.pos.z + Math.cos(c.body.yaw) * 0.7] as const;

// ------------------------------------------------------------------ opening
async function morning(g: Game) {
  const raju = g.player, ma = g.npc('mother'), room = g.village.room; g.hold(); g.canSkip = true; g.skipping = false; g.ui.skip(() => { g.skipping = true; g.sound.silence(); g.ui.caption(null); }); g.hour = 4.75; g.atmo.set('clear', true); ma.hired = true; raju.root.visible = false;
  // Before sunrise: the azaan from far off, over the misty fields, the pond and the sleeping yard. Nothing speaks or plays over it.
  const dawn = (dt: number) => { if (g.hour < 5.62) g.hour += dt * 0.0245; }; g.hooks.add(dawn);
  g.rig.film([{ from: [-7, 3.2, -13.5], to: [-17, 3, -17], look: [-36, 0.6, -33], look2: [-44, 0.8, -36], sec: 10 }], false); await Promise.race([g.sound.azaan(0.5), new Promise((r) => setTimeout(r, 2500))]); g.ui.caption({ bn: 'দূরে ফজরের আজান হচ্ছে...', en: 'Far away, the dawn call to prayer...' }); await g.ui.fade(false); await g.pause(5); g.ui.caption(null); await g.pause(3.4);
  await g.shot({ from: [8.5, 0.5, 42.5], to: [5.5, 0.7, 43.2], look: [-9, 0.8, 32], look2: [-11, 1.2, 28], sec: 8.4 });
  await g.shot({ from: [-24.6, 1.5, 18.2], to: [-26.4, 1.7, 17.2], look: [-38, 2.7, 11.2], look2: [-39.4, 2.6, 11.4], sec: 8.6 });
  // the sun comes up, and the grown-up Raju begins to remember
  g.hooks.delete(dawn); if (!g.skipping) { await g.ui.fade(true); g.hour = 5.8; g.rig.film([{ from: [24, 5.4, 26], to: [10, 4.6, 24], look: [-20, 1, 4], look2: [-26, 1, 2], sec: 9.2 }], false); await g.ui.fade(false); if (!g.skipping) { g.sound.tune(); g.sound.rooster(0.1, -0.5); const told = g.narrate('open'); await g.pause(7.4); if (!g.skipping) g.rig.film([{ from: [-19.5, 1.7, 14.5], to: [-20.6, 2, 13.4], look: [-26, 1.5, 7.6], look2: [-26.2, 2.2, 7.4], sec: 5 }], false); await g.pause(4.4); if (!g.skipping) g.rig.film([{ from: [-34.4, 2.2, 19], to: [-35.6, 1.62, 10.7], look: [-36.2, 1.8, 9], look2: [-35.64, 1.55, 9], sec: 5.4 }], false); await told; } }
  g.hour = 5.8; g.ui.caption(null);
  await g.ui.fade(true);
  // Raju's room
  room.visible = true; raju.root.visible = true; s.quilt = quilt().build(); s.quilt.position.set(R.x - 0.95, 0.72, R.z - 1.1); g.scene.add(s.quilt);
  raju.place(R.x - 1.18, R.z - 1.1, Math.PI / 2); raju.lift = 0.7; raju.gait.idle = 'sleep'; raju.puppet.face('sleepy'); ma.place(R.x + 0.5, R.z - 1.35, -Math.PI / 2 - 0.1); ma.gait.idle = 'idle'; raju.update(0.4); ma.update(0.4);
  g.rig.film([{ from: [R.x + 0.5, 2.05, R.z + 2.9], to: [R.x - 0.1, 1.8, R.z + 2.0], look: [R.x - 0.7, 0.55, R.z - 1.2], look2: [R.x - 0.75, 0.55, R.z - 1.2], sec: 16, fov: 46 }], false); await g.ui.fade(false); await g.pause(0.8);
  await g.talk([
    { who: 'mother', bn: 'রাজু! ও রাজু! আর কত ঘুমাবি? ওঠ, বেলা হয়ে যাচ্ছে!', en: "Raju! Oh Raju! How long will you sleep? Get up, it's getting late!" }, // (S)
    { who: 'raju', bn: 'আর পাঁচ মিনিট মা...', en: 'Five more minutes, Ma...', face: 'sleepy' }, // (S)
    { who: 'mother', bn: 'তোর বাবা সেই কখন থেকে ডাকাডাকি করছে!', en: 'Your father has been calling you for ages!', face: 'angry' }, // (S)
  ], undefined, true);
  raju.puppet.face('sleepy'); if (!g.skipping) await wakeUp(g);
  raju.puppet.face('calm'); g.canSkip = false; g.ui.skip(null); await g.ui.fade(true); g.ui.eyes(null); room.visible = false; s.quilt?.removeFromParent(); s.quilt = null;
  // out in the yard
  g.hour = 6.05; raju.lift = 0; raju.gait.idle = 'idle'; raju.place(-31.2, 12.7, 1.2); ma.place(-28.9, 12.9, -1.6); ma.spot = ma.who.spots[0]; raju.update(0.4); ma.update(0.4); g.rig.talk(raju.pos, ma.pos); for (let i = 0; i < 20; i++) g.rig.update(0.2, raju.pos, { x: 0, z: 0 }, innerWidth < innerHeight); await g.ui.fade(false);
  await g.talk([
    { who: 'mother', bn: 'লালি আর ধলিকে মাঠে দিয়ে আয় বাবা। গোয়ালে দড়ি ঝোলানো আছে।', en: 'Take Lali and Dholi to the field, dear. The rope is hanging in the cowshed.' },
    { who: 'mother', bn: 'রহিম চাচার সবজি বাগানটা খেয়াল রাখিস। গরু ঢুকলে কিন্তু রক্ষা নাই!', en: "Mind Rahim Chacha's vegetable garden. If the cows get in, there'll be no mercy!" },
    { who: 'raju', bn: 'আচ্ছা মা, যাবো আর আসবো!', en: "Okay Ma, I'll be back in no time!", face: 'happy' },
  ], 'mother');
  ma.goHome(); g.skipping = false; s.awake = true; await g.release(); g.ui.showPlace({ bn: 'গরু মাঠে নেওয়া', en: 'Take the cows to the field' });
}
/** Tap to fight off sleep; stop and the eyes fall shut again. */
function wakeUp(g: Game) {
  return new Promise<void>((done) => {
    let open = 0.12, taps = 0, over = false; g.ui.eyes(open);
    const finish = () => { if (over) return; over = true; g.hooks.delete(tick); g.onAct = null; g.ui.tap(null); g.ui.eyes(1); g.sound.ui('good'); const r = g.player; r.puppet.face('wow'); if (s.quilt) s.quilt.visible = false; r.gait.idle = 'sit'; r.place(R.x - 1.15, R.z - 0.42, 0.25); r.lift = 0.36; r.puppet.update(0, true); void g.pause(1.5).then(done); };
    const tap = () => { if (over) return; taps++; open += 0.2; g.sound.ui('tap'); g.ui.pulse(); if (taps === 3) g.player.puppet.face('sad'); if (open >= 1) finish(); };
    const tick = (dt: number) => { open = Math.max(0.1, open - dt * 0.17); if (!over) g.ui.eyes(open); if (g.skipping) finish(); };
    g.hooks.add(tick); g.onAct = tap; g.ui.tap({ bn: 'চোখ খোলো!', en: 'Open your eyes! Keep tapping' }, tap);
  });
}

// ------------------------------------------------------------------ on the road
function herdTick(g: Game, dt: number) {
  const H = g.herd; s.tugT -= dt; s.bellT -= dt; if (s.bellT < 0 && H.held.some((c) => c.body.speed > 0.4)) { s.bellT = 0.7 + Math.random() * 0.9; g.sound.bell(); }
  const leading = H.held.some((c) => c.state === 'led' || c.state === 'refuse'); g.player.gait.walk = leading ? 'pull' : 'walk'; g.player.gait.stride = leading ? 1.7 : 2.1;
  for (const c of H.cows) {
    const id = 'greed-' + c.id; if (c.state === 'led' && c.greed > 0.3) { let e = document.querySelector<HTMLElement>(`[data-k="${id}"]`); if (!e) { e = g.label(id, over(c), LEAF, 'greed'); e.dataset.k = id; } e.style.setProperty('--v', c.greed.toFixed(2)); e.classList.toggle('hot', c.greed > 0.66); } else g.unlabel(id);
    // a sulking cow has a soft spot behind her
    const pid = 'm1-pat-' + c.id, has = g.things.find((t) => t.id === pid); if (c.state === 'refuse') { const [x, z] = H.rump(c); if (has) { has.x = x; has.z = z; } else g.add({ id: pid, x, z, r: 1.35, y: 1.5, label: { bn: 'আলতো চাপড় দাও', en: 'Give her a gentle pat' }, act: () => void pat(g, c) }); } else if (has) g.remove(pid);
    const kid = 'm1-catch-' + c.id, k2 = g.things.find((t) => t.id === kid); if (c.state === 'stray' || c.state === 'eating') { if (k2) { k2.x = c.body.pos.x; k2.z = c.body.pos.z; } else g.add({ id: kid, x: c.body.pos.x, z: c.body.pos.z, r: 2.3, y: 1.9, label: { bn: `${c.bn}র দড়ি ধরো`, en: `Grab ${c.en}'s rope` }, act: () => { H.catch(c); g.sound.hey(); g.toast({ bn: 'ধরেছি! এবার বাগান থেকে বের করো।', en: 'Got her! Now lead her out of the garden.' }); } }); } else if (k2) g.remove(kid);
  }
  const hungry = H.cows.filter((c) => c.state === 'led' && c.greed > 0.3).sort((a, b) => b.greed - a.greed)[0], tug = g.things.find((t) => t.id === 'm1-tug'); if (hungry) { const p = g.player.pos; if (tug) { tug.x = p.x; tug.z = p.z; } else g.add({ id: 'm1-tug', x: p.x, z: p.z, r: 3, y: -0.55, label: { bn: 'দড়িতে টান দাও', en: 'Tug the rope' }, act: () => { if (s.tugT > 0) return; s.tugT = 0.42; for (const c of H.cows) if (c.state === 'led' && c.greed > 0.2) H.tug(c); g.sound.hey(); g.player.puppet.talk(0.4); g.label('hey', () => [g.player.pos.x, g.player.pos.y + 1.55, g.player.pos.z], 'হেঁই হেঁই!', 'bubble', 0.6); } }); } else if (tug) g.remove('m1-tug');
  if (g.taut > 1.3 && H.held.some((c) => c.state === 'refuse') && s.hintT < 0) { s.hintT = 9; g.toast({ bn: 'সামনে থেকে টানলে আরও গোঁ ধরবে। পেছনে গিয়ে চাপড় দাও।', en: 'Pulling makes her more stubborn. Go behind and pat her.' }, 4); } s.hintT -= dt;
  while (s.way < WAY.length - 1 && g.near2(WAY[s.way][0], WAY[s.way][1], 4.6)) s.way++; for (let i = WAY.length - 1; i > s.way; i--) if (g.near2(WAY[i][0], WAY[i][1], 4.6)) { s.way = i; break; }
  if (!s.praised && s.strays === 0 && s.way >= 5 && cow(g, 1).body.pos.x > -37 && H.held.length === 2) { s.praised = true; const r = g.npc('rahim'); if (Math.hypot(r.pos.x - g.player.pos.x, r.pos.z - g.player.pos.z) < 26) { r.puppet.face('happy'); g.bark('rahim', { bn: 'হুম, আজ তো দেখি গরু সামলাতে শিখেছিস!', en: "Hm, so you've learned to handle cows after all!" }, 4.5); } }
}
async function pat(g: Game, c: Cow) { const p = g.player; p.face(c.body.pos.x, c.body.pos.z); g.hold(); p.gait.idle = 'push'; g.sound.pat(); await g.wait(0.65); p.gait.idle = 'idle'; g.herd.pat(c); g.sound.moo(0.25); g.rig.follow(); await g.release(); }
function wire(g: Game) {
  g.herd.on = (e, c) => {
    if (e === 'refuse') { g.sound.moo(0.3); g.label('no-' + c.id, over(c), `হাম্বা! যাবো না।<span class="en">Moo! Not going.</span>`, 'bubble', 3); if (s.hintT < 0) s.hintT = 2.2; }
    if (e === 'stray') { s.strays++; g.sound.moo(0.3); g.toast({ bn: `${c.bn} দড়ি ছাড়িয়ে বাগানে ছুটলো! ধরো!`, en: `${c.en} slipped the rope and ran for the garden! Catch her!` }); const r = g.npc('rahim'); r.hired = true; r.puppet.face('angry'); r.goTo(GAP[0] + 5.6, GAP[1] - 1.6, 3.4, () => { r.face(c.body.pos.x, c.body.pos.z); r.gait.idle = 'shout'; }); }
    if (e === 'reach' || e === 'bite') { if (e === 'bite') { s.eaten++; g.sound.munch(); } if (e === 'reach' || s.eaten % 2 === 0) { const L = [{ bn: 'এই রাজু! তোর গরু আমার বেগুন ক্ষেতে!', en: 'Hey Raju! Your cow is in my brinjals!' }, { bn: 'আমার লাউ! ওরে আমার লাউ!', en: 'My gourds! Oh, my gourds!' }, { bn: 'তোর বাবাকে আজ বলবোই!', en: 'I am telling your father today!' }]; g.bark('rahim', L[s.scold++ % 3], 3.4, 'bubble angry'); } }
    if (e === 'yard') { const r = g.npc('rahim'); r.puppet.face('angry'); g.bark('rahim', { bn: 'আমার উঠানে গরু কেন রে? সরা, সরা!', en: 'Why is there a cow in my yard? Move it, move it!' }, 3.4, 'bubble angry'); }
  };
}
const calmRahim = (g: Game) => { const r = g.npc('rahim'); if (r.hired && !g.herd.cows.some((c) => c.state === 'stray' || c.state === 'eating')) { r.goHome(1.4); } };

// ------------------------------------------------------------------ the mission
export const cows: Partial<Mission<Game>> = {
  ownTitle: true, resume: (i) => (i > 0 ? 1 : 0), reward: { reputation: 1, friend: { mother: 1 } },
  setup(g, at) {
    s = { awake: false, rope: false, coil: null, hung: null, open: false, way: 0, eaten: 0, strays: 0, hintT: 0, tugT: 0, quilt: null, tick: null, praised: false, ended: false, bellT: 0, scold: 0 };
    if (at === 0 && g.hour > 7) { g.save.day++; } if (at > 0) { g.player.place(-50, 17.5, -1.2); g.hour = Math.min(g.hour, 8); }
    g.herd.toShed(); g.herd.routine = false; g.herd.sulks = [4, 60]; wire(g);
    s.hung = ropeCoil().build(); s.hung.position.set(-58, g.village.y(-58, 13.7) + 0.98, 13.82); s.hung.rotation.set(Math.PI / 2, 0.25, 0); s.hung.scale.setScalar(1.25); g.scene.add(s.hung);
    s.tick = (dt) => { if (g.state === 'play') herdTick(g, dt); calmRahim(g); }; g.hooks.add(s.tick);
  },
  steps: [
    { text: { bn: 'ঘুম থেকে ওঠো', en: 'Wake up' }, enter: morning, done: () => s.awake },
    { text: { bn: 'গোয়ালঘর থেকে দড়ি নাও', en: 'Take the rope from the cowshed' }, at: () => [-58, 14.7], done: () => s.rope,
      enter(g) { g.add({ id: 'm1-rope', x: -58, z: 14.5, r: 1.5, y: 1.6, label: { bn: 'দড়ি নাও', en: 'Take the rope' }, act: async () => { g.player.face(-58, 13.7); s.hung?.removeFromParent(); s.hung = null; const c = ropeCoil().build(); s.coil = g.player.puppet.hold(c, 'handR', [0, -0.16, 0.02], [0.2, 0, 1.45]); g.sound.ui('good'); s.rope = true; } }); }, exit: (g) => g.remove('m1-rope') },
    { text: { bn: 'গোয়ালের ঝাঁপ খোলো', en: 'Open the cowshed gate' }, at: () => [-55.6, 15], done: () => s.open,
      enter(g) { g.add({ id: 'm1-gate', x: -55.9, z: 14.7, r: 1.45, y: 1.6, label: { bn: 'ঝাঁপ খোলো', en: 'Open the gate' }, act: async () => { g.player.face(-56, 13.9); g.village.setGate(true); g.sound.creak(); s.open = true; } }); }, exit: (g) => g.remove('m1-gate') },
    { text: (g) => ({ bn: `দুই গরুর গলায় দড়ি বাঁধো (${'০১২'[g.herd.held.length]}/২)`, en: `Tie the rope to both cows (${g.herd.held.length}/2)` }), at: (g) => { const c = g.herd.cows.find((q) => q.state === 'shed'); return c ? [c.body.pos.x, 13.2] : null; }, done: (g) => g.herd.held.length === 2,
      enter(g) { for (const c of g.herd.cows) g.add({ id: 'm1-tie-' + c.id, x: c.body.pos.x, z: 13.3, r: 1.7, y: 1.7, when: () => c.state === 'shed', label: { bn: `${c.bn}কে বাঁধো`, en: `Rope ${c.en}` }, act: async () => { g.hold(); g.player.face(c.body.pos.x, c.body.pos.z); g.player.gait.idle = 'push'; await g.wait(0.7); g.player.gait.idle = 'idle'; g.herd.attach(c, g.player); g.sound.moo(0.22); g.sound.bell(); await g.release(); } }); },
      exit(g) { for (const c of g.herd.cows) g.remove('m1-tie-' + c.id); s.coil?.removeFromParent(); s.coil = null; g.herd.setOff(); g.herd.calf.leader = { pos: cow(g, 0).body.pos }; g.toast({ bn: 'হাঁটো, গরু পিছে পিছে আসবে। দৌড়ালে ভড়কে যাবে।', en: 'Walk and they will follow. Running makes them nervous.' }, 4.5); } },
    { text: (g) => { const H = g.herd, x = H.cows.find((c) => c.state === 'stray' || c.state === 'eating'), r = H.cows.find((c) => c.state === 'refuse'); return x ? { bn: `${x.bn}কে বাগান থেকে বের করো`, en: `Get ${x.en} out of the garden` } : r ? { bn: `${r.bn} গোঁ ধরেছে! পেছনে যাও`, en: `${r.en} won't budge! Go behind her` } : { bn: 'রাস্তা ধরে সবুজ মাঠে নিয়ে যাও', en: 'Lead them along the road to the green field' }; },
      at: (g) => { const x = g.herd.cows.find((c) => c.state === 'stray' || c.state === 'eating'); if (x) return [x.body.pos.x, x.body.pos.z]; const r = g.herd.cows.find((c) => c.state === 'refuse'); return r ? g.herd.rump(r) : WAY[s.way]; },
      done: (g) => g.herd.held.length === 2 && g.near2(1, -34, 6.5) && g.herd.cows.every((c) => c.state === 'led' && Math.hypot(c.body.pos.x - 1, c.body.pos.z + 34) < 11) },
    { text: (g) => ({ bn: `খুঁটিতে বেঁধে দাও (${'০১২'[2 - g.herd.held.length]}/২)`, en: `Tie them to the stakes (${2 - g.herd.held.length}/2)` }), at: (g) => STAKES[g.herd.cows.filter((c) => c.stake >= 0).length] ?? null, done: (g) => g.herd.cows.every((c) => c.stake >= 0),
      enter(g) { g.herd.sulks = []; STAKES.slice(0, 2).forEach(([x, z], i) => g.add({ id: 'm1-stake-' + i, x, z, r: 1.7, y: 1.1, when: () => !g.herd.cows.some((c) => c.stake === i), label: { bn: 'এখানে বাঁধো', en: 'Tie here' }, act: async () => { const c = g.herd.held.sort((a, b) => Math.hypot(a.body.pos.x - x, a.body.pos.z - z) - Math.hypot(b.body.pos.x - x, b.body.pos.z - z))[0]; if (!c) return; g.hold(); g.player.face(x, z); g.player.gait.idle = 'squat'; await g.wait(1); g.player.gait.idle = 'idle'; g.herd.tie(c, i); g.sound.ui('good'); await g.release(); } })); },
      exit(g) { for (const i of [0, 1]) g.remove('m1-stake-' + i); } },
  ],
  async finish(g) {
    g.hold(); const raju = g.player; g.herd.calf.leader = null; await g.ui.fade(true); raju.place(4.2, -34.7, -Math.PI / 2 - 0.35); g.herd.toField(); raju.gait.walk = 'walk'; raju.update(0.4);
    g.rig.film([{ from: [-0.3, 1.25, -27.2], to: [0.4, 1.4, -28], look: [1.5, 0.45, -36], look2: [1.4, 0.45, -36], sec: 9 }], false); await g.ui.fade(false); await g.pause(1.2); g.memory('cows'); g.sound.moo(0.2);
    await g.talk([{ who: 'raju', bn: 'যা, এবার পেট ভরে ঘাস খা।', en: 'There you go. Eat all the grass you like.', face: 'happy' }, s.eaten === 0 && s.strays === 0 ? { who: 'raju', bn: 'রহিম চাচার একটা পাতাও নষ্ট হয়নি। মা শুনলে খুশি হবে!', en: "Not one leaf of Rahim Chacha's was touched. Ma will be pleased!", face: 'happy' } : { who: 'raju', bn: 'রহিম চাচা বাবাকে বলে দিলে আজ আর রক্ষা নাই...', en: "If Rahim Chacha tells Baba, I'm finished...", face: 'sad' }], undefined, true);
    if (s.eaten === 0) g.save.reputation++; else g.save.reputation -= Math.min(2, s.eaten); g.save.items['m1-clean'] = Math.max(g.save.items['m1-clean'] ?? 0, s.strays === 0 ? 1 : 0); s.ended = true; await g.release();
  },
  cleanup(g) {
    if (s.tick) g.hooks.delete(s.tick); g.things = g.things.filter((t) => !t.id.startsWith('m1-')); s.hung?.removeFromParent(); s.coil?.removeFromParent(); s.quilt?.removeFromParent(); g.herd.on = () => {}; g.herd.sulks = []; g.player.gait.walk = 'walk'; g.player.gait.stride = 2.1; g.player.gait.idle = 'idle'; g.player.lift = 0; g.player.puppet.face('calm'); g.village.room.visible = false;
    for (const id of ['mother', 'rahim'] as const) { const n = g.npc(id); if (n.hired) { if (n.pos.z > 300) n.place(-34.6, 13.5); n.goHome(); } } if (g.player.pos.z > 300) g.player.place(-36, 13.4, 0);
    if (!s.ended) g.herd.toShed(); g.herd.routine = s.ended || g.missions.done.has('cows');
  },
};
