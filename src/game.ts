// The game itself: owns the world, runs the loop, and is the toolbox every mission is written against.
import * as THREE from 'three';
import { clamp, damp, smooth } from './core/util.ts';
import { Input } from './core/input.ts';
import { clearSave, fresh, loadPrefs, loadSave, writePrefs, writeSave, type Prefs, type SaveData } from './core/save.ts';
import { Ui } from './ui/ui.ts';
import { Sound } from './systems/audio.ts';
import { CameraRig, type Shot } from './systems/camera.ts';
import { MissionRunner, type Text } from './systems/missions.ts';
import { Atmosphere, type WeatherId } from './world/atmosphere.ts';
import { Village } from './world/village.ts';
import { AREAS, WATER_Y, area, areaAt, plotAt, roadDist, shore, yardAt, type AreaId } from './world/map.ts';
import { U } from './assets/materials.ts';
import { makeCast, type CastId, type Expr } from './assets/characters.ts';
import * as A from './assets/animals.ts';
import { Actor } from './entities/actor.ts';
import { Herd } from './entities/herd.ts';
import { ROOM } from './world/village.ts';
import { Ball, Birds, Critter, Ducks, Npc, PloughTeam } from './entities/npc.ts';
import { PEOPLE } from './content/people.ts';
import { MISSIONS, type GameMission } from './content/missions.ts';
import { Gallery } from './ui/gallery.ts';
import { TALES } from './content/narration.ts';
import { Folk } from './content/folk.ts';
import { Bazar } from './content/bazar.ts';
import { Life } from './content/life.ts';

export interface Interactable { id: string; x: number; z: number; r: number; y?: number; label: Text; act: () => void | Promise<void>; when?: () => boolean; follow?: { pos: THREE.Vector3 } }
export interface Line extends Text { who: CastId; face?: Expr; /** Someone who is not in the regular cast. */ as?: { name: Text; actor: Actor } }
/** Real seconds per game hour: a full day outdoors is about thirteen minutes. */
const HOUR = 48;

const SHOTS: Shot[] = [
  { from: [-24.6, 1.5, 18.2], to: [-26.4, 1.7, 17.2], look: [-38, 2.7, 11.2], look2: [-39.4, 2.6, 11.4], sec: 16 },
  { from: [9, 0.9, 41], to: [4.5, 1.1, 43.5], look: [-9, 0.7, 32], look2: [-12, 1, 28], sec: 14 },
  { from: [-9, 3.4, -15], to: [-20, 3, -17.5], look: [-34, 0.4, -34], look2: [-46, 0.4, -36], sec: 15 },
  { from: [24, 2, 9.5], to: [20, 2.3, 8], look: [14, 2.6, -4], look2: [12, 3, -4], sec: 14 },
];

export class Game {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); input: Input; ui: Ui; sound = new Sound(); village = new Village(); atmo!: Atmosphere; rig!: CameraRig; prefs: Prefs = loadPrefs(); save: SaveData = loadSave() ?? fresh();
  state: 'boot' | 'title' | 'play' | 'scene' | 'book' | 'gallery' = 'boot';
  hour = 5.7; player!: Actor; npcs = new Map<CastId, Npc>(); critters: Critter[] = []; dog!: Critter; folk!: Folk; bazar!: Bazar; life!: Life; herd!: Herd; ball!: Ball; ducks = new Ducks(); birds!: Birds; plough!: PloughTeam; missions: MissionRunner<Game>; things: Interactable[] = []; gallery: Gallery;
  private marker = new THREE.Group(); guide: AreaId | null = null; private near: Interactable | null = null; private areaId: AreaId | null = null; private stepAcc = 0; private saveT = 0; private photo: AreaId | null = null; private photoT = 0; private sitting: { x: number; z: number; yaw: number; lift: number; back: [number, number] } | null = null; private weatherPlan: [number, WeatherId][] = []; private locked = false; private last = 0; private fps = { t: 0, n: 0, cool: 3 }; tier = 2; goals = 0; private rig2 = new THREE.Vector3(); readonly room = ROOM; private boosted = 0; private hasSave = !!loadSave();
  /** Called every frame while the world moves: missions add and remove their own. */
  hooks = new Set<(dt: number) => void>(); /** Takes the action button during scenes. */ onAct: (() => void) | null = null; skipping = false; private floats = new Map<string, { at: () => readonly [number, number, number]; e: HTMLElement; until: number }>(); private clockT = 0;
  /** Tests stop the loop and step frames themselves. */
  manual = false;

  constructor(canvas: HTMLCanvasElement, root: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); const r = this.renderer; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.06;
    this.ui = new Ui(root, {
      begin: (f) => void this.begin(f), gallery: () => this.openGallery(), toTitle: () => void this.toTitle(), prefs: (p) => { this.prefs = p; writePrefs(p); this.applyPrefs(); }, hour: (h) => { this.hour = h; this.locked = true; }, weather: (w) => { this.atmo.set(w); this.locked = true; }, guide: (a) => { this.guide = a; }, startMission: (id) => void this.playMission(id), stopMission: () => this.missions.stop(), reset: () => { clearSave(); this.hasSave = false; this.save = fresh(); this.missions.done.clear(); void this.toTitle(); }, sound: (k) => this.sound.ui(k),
    });
    this.ui.onBook = (t) => this.openBook(t); this.input = new Input(canvas, { stick: this.ui.stick, knob: this.ui.stick.firstElementChild as HTMLElement, act: this.ui.act, run: this.ui.run }); this.input.live = false;
    this.input.on((a) => { if (a === 'act') { if (this.state === 'book') return; if (this.onAct) this.onAct(); else if (this.ui.talking) this.ui.advance(); else if (this.state === 'play') this.interact(); } else if (a === 'menu' || a === 'map') { const t = a === 'map' ? 1 : 0; if (this.state === 'play') this.openBook(t); else if (this.state === 'book') this.closeBook(); } else if (a === 'back') { if (this.state === 'book') this.closeBook(); else if (this.state === 'gallery') this.closeGallery(); else if (this.state === 'scene' && this.canSkip) this.skipping = true; else if (this.state === 'play') this.openBook(3); } });
    this.missions = new MissionRunner<Game>(MISSIONS, this); this.gallery = new Gallery(this.renderer, root, () => this.closeGallery());
    addEventListener('resize', () => this.resize()); document.addEventListener('visibilitychange', () => { this.sound.pause(document.hidden); if (document.hidden) this.persist(); }); addEventListener('pagehide', () => this.persist());
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => this.sound.start());
  }

  // ------------------------------------------------------------ boot
  async boot(progress: (p: number, what: string) => Promise<void>) {
    this.tier = this.prefs.quality === 'auto' ? (this.input.touch ? 1 : 2) : { low: 0, medium: 1, high: 2 }[this.prefs.quality];
    await this.village.build(progress); const v = this.village; await progress(0.9, 'ঘাস গজাচ্ছে'); v.plant([0.35, 0.65, 1][this.tier]); this.scene.add(v.group);
    this.atmo = new Atmosphere([1024, 1024, 2048][this.tier], v.lamps, v.smokes); this.scene.add(this.atmo.group); this.scene.fog = this.atmo.fog; this.atmo.onThunder = () => this.sound.thunder(); this.rig = new CameraRig(v.ground); this.rig.onCut = () => void this.ui.fade(true).then(() => this.ui.fade(false));
    await progress(0.94, 'মানুষজন ঘুম থেকে উঠছে');
    this.player = new Actor(makeCast('raju'), v); this.player.radius = 0.26; this.player.gait.stride = 2.1; this.scene.add(this.player.root); this.player.place(this.save.x, this.save.z, 0);
    for (const p of PEOPLE) { const n = new Npc(p, v, this.hour); this.npcs.set(p.id, n); this.scene.add(n.root); }
    const c = (p: ReturnType<typeof A.goat>, x: number, z: number, o: ConstructorParameters<typeof Critter>[4]) => { const k = new Critter(p, v, x, z, o); this.critters.push(k); this.scene.add(k.root); return k; };
    const cow = { range: 0.01, r: 0.5, pace: 0.6, stride: 0.9 }, cr = c(A.cowRed(), -57.1, 12.4, cow), cw = c(A.cowWhite(), -54.7, 12.4, cow); const calf = c(A.calf(), -54, 18.6, { range: 2.4, r: 0.3, stride: 0.7, pace: 0.8, run: 3.2 }); this.herd = new Herd(v, cr, cw, calf); this.herd.routine = this.save.done.includes('cows'); this.scene.add(this.herd.group);
    const hen = { range: 5, eat: 'peck', shy: 1.5, pace: 0.55, run: 2.6, r: 0.14, stride: 0.55 }; for (let i = 0; i < 5; i++) c(A.hen(i), -39 + i * 2, 17.5, hen); c(A.rooster(), -42, 17, hen); const mum = this.critters[this.critters.length - 2]; for (let i = 0; i < 4; i++) { const q = c(A.chick(), -36, 18, { ...hen, shy: 0, stride: 0.3 }); q.leader = mum; q.radius = 0.09; }
    c(A.goat(), 32, 53, { range: 8, r: 0.24, stride: 0.6 }); c(A.goat('#efe6d8', '#6b4028'), 40, 55, { range: 8, r: 0.24, stride: 0.6 }); c(A.goat('#5a3a28'), -14, 22, { range: 3, r: 0.24, stride: 0.6 }); c(A.goat(), 42, -6, { range: 4, r: 0.24, stride: 0.6 }); for (let i = 0; i < 3; i++) c(A.hen(i), -6 + i, 9, hen);
    this.dog = c(A.dog(), -30, 18.4, { range: 6, eat: 'lie', pace: 1.1, run: 5.6, r: 0.22, stride: 1 }); if (this.save.dog) this.dog.leader = this.player; this.birds = new Birds(v); this.birds.onFlush = () => this.sound.wings(); this.plough = new PloughTeam(v); this.ball = new Ball(v, 12, -43); this.folk = new Folk(this); this.bazar = new Bazar(this); this.life = new Life(this); if (this.folk.has('ball')) this.folk.gild(); this.ball.onKick = (p) => this.sound.kick(p); this.ball.onSplash = () => this.sound.splash(0.25); this.scene.add(this.ducks.group, this.birds.group, this.plough.group, this.ball.mesh);
    const mk = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0).scale(1, 1.5, 1), new THREE.MeshBasicMaterial({ color: 0xffb02e })), ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc04a, transparent: true, opacity: 0.8, depthWrite: false })); ring.renderOrder = 3; this.marker.add(mk, ring); this.marker.visible = false; this.scene.add(this.marker);
    this.addThings(); this.applyPrefs(); this.resize(); this.missions.onChange = (e, m) => this.onMission(e, m); for (const d of this.save.done) this.missions.done.add(d); this.atmo.set('clear', true); await progress(0.98, 'সূর্য উঠছে'); v.room.visible = true; this.renderer.compile(this.scene, this.rig.cam); v.room.visible = false; this.showTitle(); this.last = performance.now(); if (!this.manual) requestAnimationFrame(this.loop);
  }
  private applyPrefs() {
    this.ui.lang(this.prefs.english); this.sound.setVolume(this.prefs.music, this.prefs.sound, this.prefs.voice); const q = this.prefs.quality, want = q === 'auto' ? this.tier : { low: 0, medium: 1, high: 2 }[q]; if (want !== this.tier) { this.tier = want; this.village.plant([0.35, 0.65, 1][want]); } this.applyTier();
  }
  private applyTier() { const pr = Math.min(devicePixelRatio, [1, 1.5, 2][Math.max(0, this.tier)]) * (this.tier < 0 ? 0.75 : 1); this.renderer.setPixelRatio(pr); this.atmo?.setQuality([1024, 1024, 2048][Math.max(0, this.tier)] * (this.tier < 0 ? 0 : 1), pr * innerHeight / 900); this.resize(); }
  private resize() { const w = innerWidth, h = innerHeight; this.renderer.setSize(w, h, false); if (this.rig) { this.rig.cam.aspect = w / h; this.rig.cam.updateProjectionMatrix(); } this.gallery?.resize(); }

  // ------------------------------------------------------------ flow
  private showTitle() { this.state = 'title'; this.input.live = false; this.hour = 5.7; this.atmo.set('clear', true); this.rig.film(SHOTS); this.ui.showHud(false); this.player.root.visible = false; this.ui.showTitle(this.hasSave); }
  private async toTitle() { this.persist(); this.standUp(); this.missions.stop(); this.state = 'scene'; await this.ui.fade(true); this.showTitle(); await this.ui.fade(false); }
  private async begin(isNew: boolean) {
    if (this.state !== 'title') return; this.state = 'scene'; this.ui.hideTitle(); this.sound.ui('open'); if (isNew) { clearSave(); this.save = fresh(); this.missions.done.clear(); this.dog.leader = null; this.folk.fresh(); }
    await this.ui.fade(true, [], isNew ? 0.6 : 0); const s = this.save; this.hour = s.hour; this.locked = false; this.planWeather(); this.herd.routine = s.done.includes('cows'); this.herd.toShed(); this.village.openFair(s.done.includes('prepare')); this.player.place(s.x, s.z, 0.2); this.player.root.visible = true; if (this.dog.leader) this.dog.place(s.x + 1, s.z + 1); for (const n of this.npcs.values()) n.tick(0, this.hour, this.player.pos, false); this.rig.yaw = 0; this.input.yaw = 0; this.areaId = null; this.hasSave = true;
    const id = isNew ? 'cows' : s.active?.id, wm = MISSIONS.find((q) => q.id === id); if (wm?.weather) { this.atmo.set(wm.weather as WeatherId, true); this.locked = true; } if (id && (await this.missions.start(id, isNew ? 0 : s.active!.step))) { if (isNew) setTimeout(() => this.ui.hideKeys(), 20000); if (this.ui.dark) { await this.ui.fade(false); await this.release(true); } this.persist(); return; }
    this.rig.follow(true); await this.ui.fade(false); await this.release(); setTimeout(() => this.ui.hideKeys(), 14000); this.persist();
  }
  /** Hand control back to the player. */
  async release(snap = false) { this.onAct = null; this.ui.skip(null); this.ui.tap(null); this.ui.eyes(null); if (this.rig.mode !== 'follow') this.rig.follow(snap); this.ui.showHud(true); this.state = 'play'; this.input.live = true; }
  /** Take control away for a scene. */
  hold() { this.standUp(); this.ui.gauge(null); this.state = 'scene'; this.input.live = false; this.ui.showHud(false); this.near = null; }
  openBook(tab: number) { if (this.state !== 'play') return; this.state = 'book'; this.input.live = false; this.sound.ui('open'); this.ui.showHud(false); const s = this.save; this.ui.openBook({ save: s, prefs: this.prefs, hour: this.hour, weather: this.atmo.target, x: this.player.pos.x, z: this.player.pos.z, guide: this.guide, states: Object.fromEntries(MISSIONS.map((m) => [m.id, this.missions.state(m)])) }, tab, () => this.closeBook()); }
  closeBook() { this.ui.closeBook(); this.ui.showHud(true); this.sound.ui('page'); this.state = 'play'; this.input.live = true; }
  private back: 'title' | 'play' = 'title';
  openGallery() { this.back = this.state === 'title' ? 'title' : 'play'; this.state = 'gallery'; this.input.live = false; this.ui.showHud(false); this.ui.root.classList.add('in-gallery'); this.ui.hideTitle(); this.gallery.open(); }
  closeGallery() { this.gallery.close(); if (this.back === 'title') { this.state = 'title'; this.ui.showTitle(this.hasSave); } else { this.state = 'play'; this.input.live = true; this.ui.showHud(true); } }
  persist() { if (this.state === 'boot' || this.state === 'title' || !this.hasSave) return; const s = this.save; s.hour = this.hour; if (this.player.pos.z < 300) { s.x = this.player.pos.x; s.z = this.player.pos.z; } s.done = [...this.missions.done]; s.active = this.missions.active ? { id: this.missions.active.id, step: this.missions.active.resume?.(this.missions.step) ?? 0 } : null; writeSave(s); }
  private onMission(e: 'start' | 'step' | 'done' | 'stop', m: GameMission) { if (e === 'start' && !m.ownTitle) this.ui.showPlace(m.title); if (e === 'step') this.sound.ui('tap'); if (e === 'stop' || e === 'done') { if (m.weather) { this.locked = false; for (const [h, w] of this.weatherPlan) if (this.hour >= h) this.atmo.set(w); } this.mini = null; this.hole = 2.3; this.match = false; this.topSpeed = 99; this.ui.gauge(null); this.ui.score(null); this.ui.tap(null); for (const k of [...this.floats.keys()]) this.unlabel(k); } if (e === 'done') { this.sound.ui('good'); const r = this.save.done.includes(m.id) ? undefined : m.reward; for (const [k, n] of Object.entries(r?.friend ?? {})) this.save.friends[k] = (this.save.friends[k] ?? 0) + n; for (const [k, n] of Object.entries(r?.items ?? {})) this.save.items[k] = (this.save.items[k] ?? 0) + n; this.save.reputation += r?.reputation ?? 0; this.ui.toast({ bn: `${m.title.bn}: শেষ!`, en: `${m.title.en}: done!` }, 4); } this.persist(); }
  private planWeather() { const d = this.save.day; this.weatherPlan = d === 1 ? [[0, 'clear']] : d > 200 ? [[0, 'fog'], [9.5, 'clear'], [17.5, 'fog']] : d > 21 && d < 84 ? ([[[0, 'rain'], [9, 'cloudy'], [13, 'rain'], [16, 'cloudy']], [[0, 'cloudy'], [11, 'rain'], [15, 'clear']], [[0, 'clear'], [12, 'cloudy'], [14.5, 'storm'], [17, 'rain']]] as [number, WeatherId][][])[d % 3] : ([[[0, 'clear'], [11, 'hot'], [16, 'clear']], [[0, 'cloudy'], [9, 'clear']], [[0, 'clear'], [12, 'hot'], [15.5, 'cloudy'], [16.6, 'storm'], [17.8, 'cloudy']], [[0, 'clear'], [13, 'cloudy'], [14, 'rain'], [16, 'clear']], [[0, 'clear']]] as [number, WeatherId][][])[(d * 7 + 3) % 5]; this.atmo.set(this.weatherPlan[0][1]); }

  /** Begin a mission from the world or the notebook, moving to the next suitable morning if it is too late. */
  async playMission(id: string) {
    const m = MISSIONS.find((q) => q.id === id); if (!m || this.missions.active || this.state !== 'play') return; this.hold(); this.sound.silence(); const [a, b] = m.hours ?? [0, 24], late = this.hour > b || this.hour < Math.min(a, 4); this.sound.ui('open');
    if (m.day && this.save.day < m.day) { await (m.season ? this.card(m.day < 100 ? 'ashar' : m.day < 200 ? 'ashwin' : 'poush', m.season, 2.8) : this.ui.fade(true)); this.save.day = m.day; this.hour = a; this.locked = false; this.planWeather(); this.herd.home(this.hour); } else if (m.ownTitle) await this.ui.fade(true); else if (late) { await this.ui.fade(true, [(a < 10 ? { bn: 'পরদিন সকালে...', en: 'The next morning...' } : { bn: 'পরদিন...', en: 'The next day...' })], 1.4); if (this.hour > b) this.save.day++; this.hour = a; this.locked = false; this.planWeather(); this.herd.home(this.hour); } else { await this.ui.fade(true); if (this.hour < a) this.hour = a; }
    if (m.weather) { this.atmo.set(m.weather as WeatherId, true); this.locked = true; }
    if (await this.missions.start(id)) { if (this.ui.dark) { await this.ui.fade(false); await this.release(true); } } else { await this.ui.fade(false); await this.release(true); }
  }
  /** The next story mission waiting for Raju, if any. */
  get next(): GameMission | null { return this.missions.active ? null : MISSIONS.find((m) => !m.optional && m.steps && this.missions.state(m) === 'open') ?? null; }
  /** Run a scene without the player's control, then hand it back. */
  async scenePlay(fn: () => Promise<void>) { this.hold(); await fn(); await this.release(); }

  // ------------------------------------------------------------ toolbox for missions
  npc(id: CastId) { return this.npcs.get(id)!; }
  near2(x: number, z: number, r: number) { return Math.hypot(this.player.pos.x - x, this.player.pos.z - z) < r; }
  add(t: Interactable) { this.things.push(t); return t; }
  remove(id: string) { this.things = this.things.filter((t) => t.id !== id); }
  toast(t: Text, sec?: number) { this.ui.toast(t, sec); }
  /** Hang a label over a moving point. */
  label(id: string, at: () => readonly [number, number, number], html: string, cls = 'bubble', sec = Infinity) { this.unlabel(id); const e = this.ui.float(cls, html); this.floats.set(id, { at, e, until: this.clockT + sec }); return e; }
  unlabel(id: string) { this.floats.get(id)?.e.remove(); this.floats.delete(id); }
  /** A line shouted in passing: a bubble, no stop to the game. */
  bark(who: CastId, t: Text, sec = 3.6, cls = 'bubble') { const n = this.npc(who); n.puppet.talk(Math.min(sec, 1.8)); this.label('bark-' + who, () => [n.pos.x, n.pos.y + n.puppet.height + 0.3, n.pos.z], `${t.bn}<span class="en">${t.en}</span>`, cls, sec); this.sound.talk(who === 'sister' ? 420 : 175); }
  canSkip = false;
  /** Wait that ends at once when the player skips the scene. */
  async pause(sec: number) { const end = this.clockT + sec; while (this.clockT < end && !(this.skipping && this.canSkip)) await this.wait(0.04); }
  /** The narrator speaks over the picture, with subtitles that follow the voice even when frames are slow. With the sound off they keep the same time. */
  async narrate(id: keyof typeof TALES) { const t = TALES[id]; const heard = !!(await this.sound.narrate(id)) && !this.manual, from = heard ? this.sound.time : this.clockT, till = async (at: number) => { while ((heard ? this.sound.time : this.clockT) < from + at && !(this.skipping && this.canSkip)) await this.wait(0.04); }; for (const [at, line] of t.lines) { await till(at); if (this.skipping && this.canSkip) break; this.ui.caption(line); } await till(t.sec); this.ui.caption(null); }
  /** Words on a black screen, read out by the narrator. */
  async card(id: string, lines: Text[], hold = 2.4) { const p = await this.sound.narrate(id); await this.ui.fade(true, lines, Math.max(hold, (p?.sec ?? 0) - 0.4)); }
  /** Cut to a shot through black, hold it, and go on. */
  async shot(s: Shot, cut = true) { if (this.skipping) return; if (cut) await this.ui.fade(true); this.rig.film([s], false); if (cut) await this.ui.fade(false); await this.pause(s.sec); }
  /** Keep the current view as a memory for the album. */
  memory(id: string) { this.sound.shutter(); this.snap(('m-' + id) as AreaId, false); }
  /** Play a conversation. The camera frames whoever is speaking with Raju. */
  async talk(lines: Line[], partner?: CastId, keepShot = false) {
    const was = this.state; this.state = 'scene'; this.input.live = false; this.ui.showHud(false); const p = partner ? this.npc(partner) : null; if (p) { p.busy = true; p.path = []; this.player.face(p.pos.x, p.pos.z); if (!p.who.still && ['idle', 'talk', undefined].includes(p.settled && !p.hired ? p.here.pose : p.gait.idle)) p.face(this.player.pos.x, this.player.pos.z); if (!keepShot) this.rig.talk(this.player.pos, p.pos); }
    for (const l of lines) { if (this.skipping && this.canSkip) break; const a = l.as?.actor ?? (l.who === 'raju' ? this.player : this.npcs.get(l.who)); a?.puppet.face(l.face ?? 'calm'); const k = a?.puppet.height ?? 1.5, pitch = l.who === 'sister' ? 420 : k < 1.45 ? 330 : ['mother', 'villagerF', 'schoolgirl', 'grandma'].includes(l.who) ? 265 : 165; const pose = a?.gait.idle; if (a && pose === 'idle') a.gait.idle = 'talk'; await this.ui.say(l.as?.name ?? l.who, l, () => { this.sound.talk(pitch); a?.puppet.talk(0.22); }); if (a && pose) a.gait.idle = pose; a?.puppet.face('calm'); }
    this.ui.endTalk(); if (p) p.busy = false; if (keepShot) return; this.rig.follow(); this.ui.showHud(was !== 'scene'); this.state = was === 'scene' ? 'scene' : 'play'; this.input.live = this.state === 'play';
  }
  wait(sec: number) { return new Promise<void>((r) => this.timers.push({ t: sec, r })); } private timers: { t: number; r: () => void }[] = [];

  private addThings() {
    for (const n of this.npcs.values()) this.add({ id: 'npc-' + n.who.id, x: 0, z: 0, r: n.who.still ? 2.6 : 1.9, y: n.puppet.height + 0.35, follow: n, label: { bn: 'কথা বলো', en: 'Talk' }, act: () => this.chat(n) });
    for (const m of MISSIONS) if (m.optional && m.begin) this.add({ id: 'side-' + m.id, x: m.begin.at[0], z: m.begin.at[1], r: 2, y: 1.6, label: m.begin.label, when: () => !this.missions.active && !!m.steps && ['open', 'done'].includes(this.missions.state(m)), act: () => this.playMission(m.id) });
    const v = this.village, sit = (id: string, x: number, z: number, yaw: number, lift: number, back: [number, number], label: Text = { bn: 'বসো', en: 'Sit' }) => this.add({ id, x: back[0], z: back[1], r: 1.15, label, when: () => !this.sitting, act: () => { this.sitting = { x, z, yaw, lift, back }; this.rig.mode = 'rest'; this.ui.toast({ bn: 'একটু চুপ করে বসে থাকো...', en: 'Just sit for a while. Move to stand up.' }); } });
    this.add({ id: 'pump', x: -27.1, z: 20.9, r: 1.5, label: { bn: 'কল চাপো', en: 'Pump water' }, act: async () => { this.state = 'scene'; this.input.live = false; this.player.face(-27.4, 20); this.player.gait.idle = 'pump'; for (let i = 0; i < 3; i++) { this.sound.pump(); await this.wait(1.2); } this.player.gait.idle = 'idle'; this.state = 'play'; this.input.live = true; this.ui.toast({ bn: 'আহ্, কী ঠান্ডা পানি!', en: 'Ahh, cold water!' }); } });
    this.add({ id: 'sleep', x: -38, z: 11.9, r: 1.5, label: { bn: 'ঘুমাতে যাও', en: 'Go to sleep' }, when: () => this.hour > 18.5 || this.hour < 4.5, act: async () => { this.state = 'scene'; this.input.live = false; this.ui.showHud(false); this.sound.silence(); await this.card('sleep', [{ bn: 'ঝিঁঝিঁ পোকার ডাক শুনতে শুনতে, কখন যে ঘুমিয়ে পড়তাম।', en: 'Listening to the crickets, I would fall asleep without knowing when.' }], 1.8); if (this.hour > 12) this.save.day++; this.hour = 5.6; this.locked = false; this.planWeather(); this.player.place(-36, 13.4, 0); this.herd.toShed(); this.rig.follow(true); this.persist(); await this.ui.fade(false); this.ui.showHud(true); this.state = 'play'; this.input.live = true; this.sound.rooster(0.2); } });
    this.add({ id: 'dog', x: 0, z: 0, r: 1.5, y: 0.95, follow: this.dog, label: { bn: 'ভুলুকে আদর করো', en: 'Pet Bhulu' }, act: async () => { const f = !this.save.dog; this.save.dog = f; this.sound.bark(); this.player.face(this.dog.pos.x, this.dog.pos.z); this.dog.face(this.player.pos.x, this.player.pos.z); this.player.gait.idle = 'squat'; this.state = 'scene'; this.input.live = false; await this.wait(1.3); this.player.gait.idle = 'idle'; this.state = 'play'; this.input.live = true; this.dog.leader = f ? this.player : null; if (!f) this.dog.home = [this.dog.pos.x, this.dog.pos.z]; this.ui.toast(f ? { bn: 'ভুলু এখন তোমার সাথে যাবে!', en: 'Bhulu will follow you now!' } : { bn: 'ভুলু এখানেই থাকবে।', en: 'Bhulu will stay here.' }); } });
    this.add({ id: 'radio', x: 30.6, z: 0.4, r: 1.0, label: { bn: 'রেডিও ছাড়ো', en: 'Turn on the radio' }, act: () => this.folk.radio() });
    sit('sit-ghat', -5.2, 25.05, 0, 0.0, [-5.2, 24.4], { bn: 'পুকুরঘাটে বসো', en: 'Sit on the pond steps' }); sit('sit-jetty', 81.3, 22, Math.PI / 2, -0.02, [80.6, 22], { bn: 'নদীর ধারে বসো', en: 'Sit by the river' }); sit('sit-banyan', 14.6, -1.25, 0.1, 0.32, [14.8, -0.2], { bn: 'বটতলায় বসো', en: 'Sit under the banyan' }); sit('sit-school', 60.5, -42.8, 0, 0.14, [60.5, -42]); sit('sit-ghat2', 70.6, 19.6, 1.2, 0.14, [71.4, 19.9]); void v;
  }
  private async chat(n: Npc) { const id = n.who.id, m = n.who.lines, l = m[n.line++ % m.length]; await this.talk([{ who: id, ...l }], id); const k = 'day-' + id; if (this.save.items[k] !== this.save.day) { this.save.items[k] = this.save.day; this.save.friends[id] = (this.save.friends[id] ?? 0) + 1; } }
  private standUp() { if (!this.sitting) return; const [x, z] = this.sitting.back; this.player.gait.idle = 'idle'; this.player.lift = 0; this.player.place(x, z); this.sitting = null; this.rig.follow(); }
  private interact() { if (this.sitting) { this.standUp(); return; } if (this.near) { this.ui.setPrompt(null); void this.near.act(); } }

  // ------------------------------------------------------------ frame
  private loop = (now: number) => { requestAnimationFrame(this.loop); const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.frame(dt); };
  frame(dt: number) {
    if (this.state === 'boot') return; if (this.state === 'gallery') { this.gallery.frame(dt); return; } this.input.update(dt); this.ui.update(dt); if (this.state !== 'book') this.step(dt); this.draw(dt);
    if (this.prefs.quality === 'auto' && !this.manual && !document.hidden && this.state === 'play') { const f = this.fps; if ((f.cool -= dt) < 0) { f.t += dt; f.n++; if (f.t > 2.5) { const r = f.n / f.t; f.t = f.n = 0; if (r < 34 && this.tier > -1) { this.tier--; this.applyTier(); f.cool = 2; } } } }
  }
  /** Advance the world by dt seconds. */
  step(dt: number) {
    this.clockT += dt; for (const f of [...this.hooks]) f(dt); if (this.skipping && this.canSkip && this.ui.talking) { this.ui.advance(); this.ui.advance(); }
    const p = this.player, play = this.state === 'play'; for (const t of [...this.timers]) if ((t.t -= dt) < 0) { this.timers.splice(this.timers.indexOf(t), 1); t.r(); }
    if (play && !this.missions.active) for (const [h, t] of [[4.6, { bn: 'দূরে ফজরের আজান হচ্ছে...', en: 'Far away, the dawn call to prayer...' }], [this.save.day > 200 ? 17.5 : 18.4, { bn: 'দূরে মাগরিবের আজান হচ্ছে...', en: 'Far away, the evening call to prayer...' }]] as [number, Text][]) if (this.hour < h && this.hour + dt / HOUR >= h) void this.sound.azaan(0.2).then((p) => { if (p) this.ui.toast(t, 5); });
    if (play) { this.hour += (dt / HOUR) * (this.missions.active ? 0.5 : 1); if (this.hour >= 24) { this.hour -= 24; this.save.day++; } if (!this.locked) for (const [h, w] of this.weatherPlan) if (this.hour >= h && this.hour < h + 0.1 && this.atmo.target !== w) this.atmo.set(w); } else if (this.state === 'title') this.hour = Math.min(6.9, this.hour + dt / 90);
    if (play) this.control(dt); else if (this.state === 'scene') p.walk(0, 0, 0, dt); if (this.state !== 'title') p.update(dt);
    Npc.raining = this.atmo.now.rain > 0.3; for (const n of this.npcs.values()) { const d = Math.hypot(n.pos.x - p.pos.x, n.pos.z - p.pos.z); n.tick(dt, this.hour, p.pos, d < 62); } const f = this.npcs.get('father'), ploughing = this.hour >= 5.4 && this.hour < 11.2 && this.atmo.now.rain < 0.3; const pd = Math.hypot(this.plough.x - this.rig.focus.x, this.plough.z - this.rig.focus.z) < 85; this.plough.group.visible = pd; if (pd || ploughing) this.plough.tick(dt, f, ploughing);
    const foc = this.state === 'title' ? this.rig.focus : p.pos; for (const c of this.critters) c.tick(dt, foc); this.herd.tick(dt, foc, this.hour, (x, z) => Math.hypot(foc.x - x, foc.z - z) < 46); this.ducks.tick(dt, foc); this.birds.tick(dt, foc, p.speed < 3); this.ball.tick(dt, p); this.folk.tick(dt); this.bazar.tick(dt); this.life.tick(dt); for (const t of this.village.tick) t(dt); if (p.gait.idle === 'pump') this.village.tubeWell.tick!(dt);
    if (this.ball.vel.lengthSq() > 0.5 && this.boosted <= 0 && !this.match) for (const g of [-1, 1]) { const gx = 12 + g * 13; if (Math.abs(this.ball.pos.x - gx) < 0.28 && Math.abs(this.ball.pos.z + 47) < 1.6 && this.ball.pos.y < 2) { this.boosted = 3; this.goals++; this.folk.goal(this.goals); this.sound.ui('good'); this.ui.toast({ bn: 'গোওওওল!', en: 'Goal!' }); setTimeout(() => this.ball.reset(), 2200); for (const id of ['babu', 'montu', 'kader'] as CastId[]) { const n = this.npc(id); if (Math.hypot(n.pos.x - gx, n.pos.z + 47) < 40) { n.gait.idle = 'cheer'; n.puppet.face('happy'); setTimeout(() => { n.gait.idle = 'idle'; n.puppet.face('calm'); }, 2200); } } } } this.boosted -= dt;
    void this.missions.update(dt); if ((this.saveT += dt) > 12 && play) { this.saveT = 0; this.persist(); }
  }
  /** Sitting quietly somewhere. */
  get resting() { return !!this.sitting; }
  get ground2() { return this.village.ground; }
  /** A mini-game reads the stick itself while this is set; Raju does not walk. */
  mini: ((dt: number, i: { x: number; y: number; run: boolean }) => void) | null = null;
  /** A real match keeps its own score. */
  match = false;
  /** How wide leaves open up around Raju; bigger under trees where he must see the ground. */
  hole = 2.3;
  /** Top speed a mission allows, e.g. when carrying water. */
  topSpeed = 99;
  /** Seconds the player has been straining against a rope. */
  taut = 0;
  private control(dt: number) {
    const i = this.input, p = this.player; this.rig.yaw += i.yaw; i.yaw = 0; if (i.zoom) { this.rig.zoom(i.zoom); i.zoom = 0; }
    if (this.mini) { this.near = null; this.ui.setPrompt(null); this.mini(dt, i); return; }
    if (this.sitting) { const s = this.sitting; if (Math.hypot(i.x, i.y) > 0.3) this.standUp(); else { p.pos.x = damp(p.pos.x, s.x, 9, dt); p.pos.z = damp(p.pos.z, s.z, 9, dt); p.goalYaw = s.yaw; p.lift = damp(p.lift, s.lift, 9, dt); p.gait.idle = 'sit'; p.speed = 0; } this.near = null; this.ui.setPrompt(null); return; }
    const c = Math.cos(this.rig.yaw), s = Math.sin(this.rig.yaw), l = Math.hypot(i.x, i.y), pl = plotAt(p.pos.x, p.pos.z), slow = pl && pl.edge > 0.6 ? 0.62 : this.village.ground.y(p.pos.x, p.pos.z) < WATER_Y ? 0.6 : 1; p.walk(i.x * c + i.y * s, -i.x * s + i.y * c, Math.min((i.run ? 5.4 : 2.5) * slow, this.topSpeed, this.herd.cap * (i.run ? 1.42 : 1)), dt); this.taut = this.herd.restrain(p) ? this.taut + dt : 0; if (l < 0.05) p.speed = damp(p.speed, 0, 12, dt);
    if (p.speed > 0.3 && (this.stepAcc += p.speed * dt) > (p.speed > 3.4 ? 1.25 : 0.8)) { this.stepAcc = 0; const x = p.pos.x, z = p.pos.z, wet = U.wet.value > 0.5; this.sound.step(this.village.ground.y(x, z) < WATER_Y ? 'water' : x > 75 && Math.abs(z - 22) < 1 ? 'wood' : pl ? 'mud' : roadDist(x, z) < 0 || yardAt(x, z) > 0.5 ? (wet ? 'mud' : 'dirt') : 'grass'); }
    const nm = this.next, sm = this.things.find((t) => t.id === 'start'); if (nm?.begin) { if (!sm) this.add({ id: 'start', x: 0, z: 0, r: 2.4, y: 2.1, label: nm.begin.label, act: () => this.playMission(this.next!.id) }); const t = this.things.find((q) => q.id === 'start')!; t.x = nm.begin.at[0]; t.z = nm.begin.at[1]; t.label = nm.begin.label; } else if (sm) this.remove('start');
    // nearest thing to do, favouring what is in front
    let best: Interactable | null = null, bd = 1e9; for (const t of this.things) { if (t.follow) { t.x = t.follow.pos.x; t.z = t.follow.pos.z; } const dx = t.x - p.pos.x, dz = t.z - p.pos.z, d = Math.hypot(dx, dz); if (d > t.r || (t.when && !t.when())) continue; const f = d > 0.3 ? (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / d : 1, q = d - f * 0.7 - (t.id === 'start' ? 1.2 : 0) + (this.missions.active && /^(npc-|dog|radio|sit)/.test(t.id) ? 2 : 0); if (q < bd) { bd = q; best = t; } } this.near = best;
    const a = areaAt(p.pos.x, p.pos.z); if (a && a.id !== this.areaId) { this.areaId = a.id; const busy = !!this.missions.active; if (!busy) this.ui.showPlace(a.name); if (this.guide === a.id) this.guide = null; if (!this.save.seen.includes(a.id)) { this.save.seen.push(a.id); this.photo = a.id; this.photoT = 1.6; if (this.save.seen.length === AREAS.length) setTimeout(() => this.ui.toast({ bn: 'পুরো গ্রাম চেনা হয়ে গেছে!', en: 'You know the whole village now!' }, 5), 4200); } } else if (!a) this.areaId = null;
    if (this.photo && (this.photoT -= dt) < 0) { this.snap(this.photo, !this.missions.active); this.photo = null; }
  }
  /** Take the album picture straight from the game view. */
  private hideMarker = false;
  private snap(id: AreaId, tell = true) { this.hideMarker = true; this.draw(0); this.hideMarker = false; const s = this.renderer.domElement, c = document.createElement('canvas'), k = s.width / s.height > 1.6 ? s.height / 1.6 : s.width / 2.56, h = s.width / s.height > 1.6 ? s.height : s.width / 1.6, w = h * 1.6; c.width = 288; c.height = 180; const x = c.getContext('2d')!; x.filter = 'sepia(.28) contrast(1.04)'; x.drawImage(s, (s.width - w) / 2, (s.height - h) / 2, w, h, 0, 0, 288, 180); this.save.photos[id] = c.toDataURL('image/jpeg', 0.74); void k; if (tell) this.sound.shutter(); if (tell) this.ui.toast({ bn: 'অ্যালবামে একটা ছবি জমা হলো', en: 'A photo was added to your album' }); }

  private draw(dt: number) {
    const p = this.player, cam = this.rig.cam; this.rig.update(dt || 1e-4, p.pos, { x: Math.sin(p.yaw) * p.speed, z: Math.cos(p.yaw) * p.speed }, innerWidth < innerHeight); this.atmo.update(dt, this.hour, this.rig.focus, cam); cam.updateMatrixWorld();
    const h = this.rig2.set(p.pos.x, p.pos.y + 0.75, p.pos.z).applyMatrix4(cam.matrixWorldInverse); U.hero.value.set(h.x, h.y, -h.z, this.state === 'title' || this.rig.mode === 'film' ? 0 : this.rig.mode === 'talk' ? 1.5 : this.hole);
    this.guides(); this.renderer.render(this.scene, cam);
    const x = this.rig.focus.x, z = this.rig.focus.z; this.sound.update(dt, { hour: this.hour, rain: this.atmo.now.rain, wind: U.wind.value, fog: this.atmo.now.fog, nearWater: 1 - smooth(1, 16, shore(x, z)), nearRoof: 1 - smooth(4, 14, Math.min(...[[-38, 9], [-31, -5], [-6, 5], [28, 38], [34, -12], [56, -48], [29, -1]].map(([a, b]) => Math.hypot(a - x, b - z)))), nearHome: 1 - smooth(8, 34, Math.hypot(x + 40, z - 15)), joy: this.life.joy, market: this.bazar.life * (1 - smooth(10, 46, Math.hypot(x - 50, z - 20))), outdoors: true });
  }
  private guides() {
    const v = this.village, cam = this.rig.cam, W = innerWidth, H = innerHeight; for (const [id, f] of this.floats) { if (this.clockT > f.until) { this.unlabel(id); continue; } const q = this.rig2.set(...(f.at() as [number, number, number])).project(cam), far = f.e.classList.contains('bubble') ? 3 : 1.15, show = q.z < 1 && Math.abs(q.x) < far && Math.abs(q.y) < far && this.state !== 'book'; f.e.style.visibility = show ? '' : 'hidden'; const hw = f.e.offsetWidth / 2 + 6; f.e.style.transform = `translate(${clamp((q.x * 0.5 + 0.5) * W, hw, W - hw)}px, ${clamp((-q.y * 0.5 + 0.5) * H, f.e.offsetHeight + 8, H - 30)}px) translate(-50%, -100%)`; }
    const m = this.missions.current; if (this.state !== 'play') { this.marker.visible = false; return; } this.ui.clock(this.hour, this.save.day);
    let t: readonly [number, number] | null = null; if (m) { t = m.at?.(this) ?? null; this.ui.setTask(this.missions.active!.title, typeof m.text === 'function' ? m.text(this) : m.text); }
    else if (this.next?.begin && !this.guide) { const n = this.next, b = n.begin!; t = b.at; this.ui.setTask({ bn: `মিশন ${this.bn(n.no)}: ${n.title.bn}`, en: '' }, b.hint); } else { const s = this.save.seen, nx = this.guide ? area(this.guide) : AREAS.filter((a) => !s.includes(a.id)).sort((a, b) => Math.hypot(a.x - this.player.pos.x, a.z - this.player.pos.z) - Math.hypot(b.x - this.player.pos.x, b.z - this.player.pos.z))[0]; if (nx) { t = nx.spawn; this.ui.setTask(this.guide ? { bn: 'পথ দেখাচ্ছি', en: '' } : { bn: `গ্রাম ঘুরে দেখো ${this.bn(s.length)}/${this.bn(AREAS.length)}`, en: '' }, this.guide ? { bn: `${nx.name.bn} যাও`, en: `Go to: ${nx.name.en}` } : { bn: `কাছেই আছে ${nx.name.bn}`, en: `Nearby: ${nx.name.en}` }); } else this.ui.setTask(null); }
    this.marker.visible = !!t && !this.hideMarker; if (t) { const y = v.y(t[0], t[1]), b = Math.sin(U.time.value * 3) * 0.12; this.marker.position.set(t[0], y, t[1]); this.marker.children[0].position.y = 2.5 + b; this.marker.children[0].rotation.y = U.time.value * 1.8; this.marker.children[1].position.y = 0.08; this.marker.children[1].scale.setScalar(1 + b * 0.8); const q = this.rig2.set(t[0], y + 1.6, t[1]).project(cam), off = q.z > 1 || Math.abs(q.x) > 0.94 || Math.abs(q.y) > 0.9; if (off) { let dx = q.x, dy = q.y; if (q.z > 1) { dx = -dx; dy = -dy; } const a = Math.atan2(dy * H, dx * W), mx = W / 2 - 60, my = H / 2 - 92, k = Math.min(mx / Math.max(1e-3, Math.abs(Math.cos(a))), my / Math.max(1e-3, Math.abs(Math.sin(a)))); this.ui.setArrow({ x: W / 2 + Math.cos(a) * k, y: H / 2 - Math.sin(a) * k, a: Math.PI / 2 - a }); } else this.ui.setArrow(null); } else this.ui.setArrow(null);
    const n = this.near; if (n) { const y = v.y(n.x, n.z) + (n.y ?? 1.5), q = this.rig2.set(n.x, y, n.z).project(cam); this.ui.setPrompt(n.label, clamp((q.x * 0.5 + 0.5) * W, 90, W - 90), clamp((-q.y * 0.5 + 0.5) * H, 60, H - 40)); } else this.ui.setPrompt(null); if (this.onAct) this.ui.act.style.opacity = '1';
  }
  private bn(n: number) { return String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[+d]); }
}
