// Everything drawn over the world, in plain DOM.
import { bnNum, clamp } from '../core/util.ts';
import { AREAS, BOUNDS, FIELD, GARDEN, YARDS, POND, height, plotAt, roadDist, shore, yardAt, type AreaId } from '../world/map.ts';
import { WEATHER, type WeatherId } from '../world/atmosphere.ts';
import { CHAPTERS, MISSIONS } from '../content/missions.ts';
import type { MissionState, Text } from '../systems/missions.ts';
import type { Prefs, SaveData } from '../core/save.ts';
import { SECRETS } from '../content/secrets.ts';
import { CAST, type CastId } from '../assets/characters.ts';

/** The map reaches a little past the playable edge so it fills the page. */
const MB = { x0: -113, x1: 111, z0: BOUNDS.z0, z1: BOUNDS.z1 };
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
export const T = (t: Text) => `${t.bn}<span class="en">${t.en}</span>`;
const btn = (html: string, f: () => void, cls = '') => { const b = el('button', cls, html); b.type = 'button'; b.addEventListener('click', f); return b; };
export const ICON = {
  book: '<svg viewBox="0 0 26 26"><path d="M4 3h16a2 2 0 0 1 2 2v18H6a2 2 0 0 1-2-2z" fill="#bf3420"/><path d="M7.5 3v20" stroke="#7d1d10" stroke-width="1.6"/><path d="M11 9h7M11 13h7" stroke="#fff4d6" stroke-width="1.8" stroke-linecap="round"/></svg>',
  map: '<svg viewBox="0 0 26 26"><path d="M3 6l6-3 8 3 6-3v17l-6 3-8-3-6 3z" fill="#5f8f3c"/><path d="M9 3v17M17 6v17" stroke="#2f5a2a" stroke-width="1.4"/><path d="M4 15c4-3 7 2 11-2s5-3 8-3" fill="none" stroke="#ffe9a8" stroke-width="2"/></svg>',
  arrow: '<svg viewBox="0 0 46 46"><path d="M23 4l14 27-14-6-14 6z" fill="#f0a428" stroke="#2d1c12" stroke-width="2.5" stroke-linejoin="round"/></svg>',
};
export const period = (h: number): Text => (h < 4 ? { bn: 'রাত', en: 'Night' } : h < 6 ? { bn: 'ভোর', en: 'Dawn' } : h < 11 ? { bn: 'সকাল', en: 'Morning' } : h < 15 ? { bn: 'দুপুর', en: 'Midday' } : h < 17.6 ? { bn: 'বিকেল', en: 'Afternoon' } : h < 19.3 ? { bn: 'সন্ধ্যা', en: 'Evening' } : { bn: 'রাত', en: 'Night' });
const WEEK = ['শনিবার', 'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার'];
/** Story day 1 is Saturday, 25 May 1996: 11 Joishtho 1403. */
export const dateBn = (day: number) => { const M: [string, number][] = [['জ্যৈষ্ঠ', 31], ['আষাঢ়', 31], ['শ্রাবণ', 31], ['ভাদ্র', 31], ['আশ্বিন', 30], ['কার্তিক', 30], ['অগ্রহায়ণ', 30], ['পৌষ', 30], ['মাঘ', 30]]; let d = 10 + day, i = 0; while (i < M.length - 1 && d > M[i][1]) d -= M[i++][1]; return `${bnNum(d)} ${M[i][0]} ১৪০৩, ${WEEK[(day - 1) % 7]}`; };

export interface UiHooks { begin: (fresh: boolean) => void; gallery: () => void; toTitle: () => void; prefs: (p: Prefs) => void; hour: (h: number) => void; weather: (w: WeatherId) => void; guide: (a: AreaId | null) => void; startMission: (id: string) => void; stopMission: () => void; reset: () => void; sound: (k: 'tap' | 'page' | 'open') => void }
export interface BookState { save: SaveData; prefs: Prefs; hour: number; weather: WeatherId; x: number; z: number; guide: AreaId | null; states: Record<string, MissionState> }

/** Credit lines the recordings' licences ask for. */
const CREDITS = `<small class="credits">আজান · Azaan: “Morning call to prayer on Bodufolhudhoo, Maldives” by jrosin, freesound.org/s/861625, CC BY 4.0, shortened and softened<br>গরু · Cow: felix.blume and others, freesound.org, CC0<br>কথক · Narrator: AI voice made with ElevenLabs, elevenlabs.io</small>`;
export class Ui {
  root: HTMLElement; hud = el('div', 'hud off'); stick = el('div', 'stick', '<i></i>'); act: HTMLButtonElement; run: HTMLButtonElement; h: UiHooks;
  private clk = el('div', 'clock'); private hand!: SVGElement; private sun!: SVGElement; private ct!: HTMLElement; private cd!: HTMLElement; private task = el('div', 'task'); private prompt = el('div', 'prompt'); private place = el('div', 'place'); private toastE = el('div', 'toast'); private arrow = el('div', 'arrow', ICON.arrow); private keys = el('div', 'keys'); private black = el('div', 'black'); private title = el('div', 'title'); private talk = el('div', 'talk'); private shade: HTMLElement | null = null;
  bookTab = 0; private chap = 1; private placeT = 0; private toastT = 0; private line: { full: string; i: number; t: number; p: HTMLElement; next: () => void; tick?: () => void } | null = null; private mapImg: HTMLCanvasElement | null = null;
  constructor(root: HTMLElement, h: UiHooks) {
    this.root = root; this.h = h;
    this.clk.innerHTML = `<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="25" fill="#f5e7c5"/><path d="M4 33a22 22 0 0 1 44 0z" fill="#8fc3dc"/><path d="M4 33h44a22 22 0 0 1-44 0z" fill="#7f9a45"/><path d="M4 33q11-6 22 0t22 0v3H4z" fill="#5f8f3c"/><g class="h"><circle cx="26" cy="15" r="5.5" fill="#f0a428"/></g><circle cx="26" cy="26" r="24" fill="none" stroke="#bf3420" stroke-width="3"/></svg><div><b></b><span></span></div>`;
    this.hand = this.clk.querySelector('.h')!; this.sun = this.hand.firstElementChild as SVGElement; this.ct = this.clk.querySelector('b')!; this.cd = this.clk.querySelector('span')!;
    const tools = el('div', 'tools'); const b1 = btn(ICON.book + 'খাতা', () => this.onBook(0)), b2 = btn(ICON.map + 'ম্যাপ', () => this.onBook(1)); b1.setAttribute('aria-label', 'খাতা: missions and settings'); b2.setAttribute('aria-label', 'ম্যাপ: map'); tools.append(b1, b2);
    this.act = btn('করো', () => {}, 'act'); this.run = btn('দৌড়', () => {}, 'run'); this.run.setAttribute('aria-pressed', 'false'); const touch = el('div', 'touch'), pads = el('div', 'pads'); pads.append(this.run, this.act); touch.append(this.stick, pads);
    this.keys.innerHTML = '<span><kbd>WASD</kbd> হাঁটো</span><span><kbd>Shift</kbd> দৌড়াও</span><span><kbd>E</kbd> কথা ও কাজ</span><span><kbd>J</kbd> খাতা</span><span>মাউস টেনে ঘোরাও</span>';
    this.task.hidden = this.prompt.hidden = this.arrow.hidden = this.talk.hidden = true; this.toastE.setAttribute('role', 'status'); this.hud.append(this.clk, tools, this.task, this.keys, touch); root.append(this.arrow, this.prompt, this.hud, this.place, this.toastE, this.talk, this.title, this.black); this.talk.addEventListener('click', () => this.advance()); this.title.hidden = true;
    if (matchMedia('(pointer: coarse)').matches) root.classList.add('is-touch');
  }
  onBook: (tab: number) => void = () => {};
  lang(en: boolean) { this.root.classList.toggle('noen', !en); }
  clock(hour: number, day: number) { const m = Math.floor((hour % 1) * 6) * 10, h12 = Math.floor(hour) % 12 || 12; const s = `${period(hour).bn} ${bnNum(h12)}:${bnNum(String(m).padStart(2, '0'))}`; if (this.ct.textContent !== s) { this.ct.textContent = s; this.cd.textContent = dateBn(day); const dayT = hour > 5.3 && hour < 18.8; this.hand.setAttribute('transform', `rotate(${(dayT ? (hour - 12) / 13.5 : ((hour + 12) % 24 - 12) / 10.5) * 170} 26 33)`); this.sun.setAttribute('fill', dayT ? '#f0a428' : '#fffbe8'); } }
  setTask(kicker: Text | null, text?: Text) { this.task.hidden = !kicker; if (kicker && text) { const h = `<small>${kicker.bn}</small><b>${T(text)}</b>`; if (this.task.innerHTML !== h) this.task.innerHTML = h; } }
  setPrompt(t: Text | null, x = 0, y = 0) { this.prompt.hidden = !t; this.act.style.opacity = t ? '1' : '.5'; if (!t) return; const k = t.bn; if (this.prompt.dataset.k !== k) { this.prompt.dataset.k = k; this.prompt.innerHTML = `<kbd>E</kbd>${T(t)}`; } const hw = Math.min(innerWidth / 2, this.prompt.offsetWidth / 2 + 8); x = Math.max(hw, Math.min(innerWidth - hw, x)); this.prompt.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`; }
  setArrow(p: { x: number; y: number; a: number } | null) { this.arrow.hidden = !p; if (p) this.arrow.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.a}rad)`; }
  showPlace(t: Text) { clearTimeout(this.placeT); this.place.innerHTML = `<b>${t.bn}</b><span class="en">${t.en}</span>`; this.place.classList.add('on'); this.placeT = window.setTimeout(() => this.place.classList.remove('on'), 2600); }
  toast(t: Text, sec = 2.8) { clearTimeout(this.toastT); this.toastE.innerHTML = T(t); this.toastE.classList.add('on'); this.toastT = window.setTimeout(() => this.toastE.classList.remove('on'), sec * 1000); }
  hideKeys() { this.keys.style.opacity = '0'; }
  showHud(on: boolean) { this.hud.classList.toggle('off', !on); if (!on) { this.setPrompt(null); this.setArrow(null); } }
  /** A subtitle for the narrator, or for a sound that matters. */
  caption(t: Text | null) { if (!t) { this.capE?.classList.add('out'); const e = this.capE; this.capE = null; if (e) setTimeout(() => e.remove(), 500); return; } const e = el('div', 'caption', T(t)); this.capE?.remove(); this.capE = e; this.root.append(e); } private capE: HTMLElement | null = null;
  /** The last page: title and thanks, until the player taps. */
  async ending() { await this.fade(true); const e = el('div', 'ending', `<h1>মাটির গন্ধ</h1><p class="en">The Smell of Childhood</p><p>যাদের একটা ছোটবেলা ছিল, তাদের সবার জন্য।</p><p class="en">For everyone who once had a childhood.</p>${CREDITS}`); const b = btn(T({ bn: 'গ্রামে ফিরে যাও', en: 'Back to the village' }), () => {}); e.append(b); this.root.append(e); await new Promise<void>((r) => { b.onclick = () => r(); setTimeout(() => b.focus({ preventScroll: true }), 900); }); e.remove(); }
  /** The screen is still black after a fade out. */
  get dark() { return this.black.classList.contains('on'); }
  async fade(on: boolean, lines: Text[] = [], hold = 0) { this.black.innerHTML = lines.map((l) => `<div>${T(l)}</div>`).join(''); this.black.classList.toggle('on', on); await new Promise((r) => setTimeout(r, 720 + hold * 1000)); }

  // ---- cutscene helpers
  private eyesE: HTMLElement | null = null; private skipE: HTMLElement | null = null; private tapE: HTMLElement | null = null;
  /** Eyelids: 0 shut, 1 fully open, null removes them. */
  eyes(open: number | null) { if (open === null) { this.eyesE?.remove(); this.eyesE = null; return; } if (!this.eyesE) { this.eyesE = el('div', 'eyes', '<i></i><i></i>'); this.root.insertBefore(this.eyesE, this.talk); } this.eyesE.style.setProperty('--o', String(clamp(open))); }
  skip(f: (() => void) | null) { this.skipE?.remove(); this.skipE = null; if (f) { this.skipE = btn(T({ bn: 'এড়িয়ে যাও', en: 'Skip' }), f, 'skip'); this.root.append(this.skipE); } }
  /** A big prompt that wants repeated taps. */
  tap(t: Text | null, f: () => void = () => {}) { this.tapE?.remove(); this.tapE = null; if (t) { this.tapE = btn(`<kbd>E</kbd><span>${T(t)}</span>`, f, 'tapme'); this.root.append(this.tapE); } }
  pulse() { this.tapE?.animate?.([{ transform: 'translateX(-50%) scale(1.12)' }, { transform: 'translateX(-50%) scale(1)' }], 160); }
  private gaugeE: HTMLElement | null = null;
  /** A bar at the top of the screen. `zone` marks the good part, `needle` a moving pointer (all 0..1). */
  gauge(t: Text | null, v = 0, o: { zone?: [number, number]; needle?: number; tone?: 'water' | 'gold' | 'red' | 'green' } = {}) {
    if (!t) { this.gaugeE?.remove(); this.gaugeE = null; return; } if (!this.gaugeE) { this.gaugeE = el('div', 'gauge', '<b></b><div><i></i><s></s><u></u></div>'); this.root.append(this.gaugeE); }
    const e = this.gaugeE, h = T(t), b = e.querySelector('b')!; if (b.dataset.k !== t.bn) { b.dataset.k = t.bn; b.innerHTML = h; } e.dataset.tone = o.tone ?? 'gold'; const [f, z, n] = [e.querySelector('i')!, e.querySelector('s')!, e.querySelector('u')!] as HTMLElement[]; f.style.width = `${clamp(v) * 100}%`; z.style.display = o.zone ? '' : 'none'; if (o.zone) { z.style.left = `${o.zone[0] * 100}%`; z.style.width = `${(o.zone[1] - o.zone[0]) * 100}%`; } n.style.display = o.needle === undefined ? 'none' : ''; if (o.needle !== undefined) n.style.left = `${clamp(o.needle) * 100}%`;
  }
  private scoreE: HTMLElement | null = null;
  score(html: string | null) { this.root.classList.toggle('scored', html !== null); if (html === null) { this.scoreE?.remove(); this.scoreE = null; return; } if (!this.scoreE) { this.scoreE = el('div', 'score'); this.root.append(this.scoreE); } if (this.scoreE.innerHTML !== html) this.scoreE.innerHTML = html; }
  /** Ask the player to pick `n` things. */
  choose(title: Text, opts: { id: string; bn: string; en: string; note?: Text }[], n = 1, low = false) {
    return new Promise<string[]>((done) => { const sh = el('div', low ? 'shade low' : 'shade'), c = el('div', 'choice', `<h2>${T(title)}</h2>`), w = el('div', 'opts'), got: string[] = []; for (const o of opts) { const b = btn(`<b>${T(o)}</b>${o.note ? `<span>${T(o.note)}</span>` : ''}`, () => { const i = got.indexOf(o.id); if (i >= 0) { got.splice(i, 1); b.setAttribute('aria-pressed', 'false'); return; } got.push(o.id); b.setAttribute('aria-pressed', 'true'); this.h.sound('tap'); if (got.length === n) setTimeout(() => { sh.remove(); done(got); }, n > 1 ? 260 : 120); }); b.dataset.v = o.id; w.append(b); } c.append(w); sh.append(c); this.root.append(sh); (w.firstElementChild as HTMLElement).focus({ preventScroll: true }); });
  }
  /** A label or speech bubble that hangs over something in the world. */
  float(cls: string, html: string) { const e = el('div', 'float ' + cls, html); this.root.insertBefore(e, this.hud); return e; }

  // ---- title
  showTitle(hasSave: boolean) {
    this.title.hidden = false; this.title.style.opacity = '1'; this.title.innerHTML = '<h1>মাটির গন্ধ</h1><h2>The Smell of Childhood</h2><p>একটু শৈশবে ফিরে যাওয়া।</p>'; const n = el('nav');
    if (hasSave) n.append(btn(T({ bn: 'আবার শুরু করি', en: 'Continue' }), () => this.h.begin(false))); n.append(btn(T({ bn: hasSave ? 'নতুন করে' : 'গ্রামে ঢুকি', en: hasSave ? 'New game' : 'Enter the village' }), () => this.h.begin(true)), btn(T({ bn: 'জিনিসপত্র দেখি', en: 'Asset gallery' }), () => this.h.gallery())); this.title.append(n); (n.firstElementChild as HTMLElement).focus({ preventScroll: true });
  }
  hideTitle() { this.title.style.opacity = '0'; setTimeout(() => (this.title.hidden = true), 700); }

  // ---- dialogue
  get talking() { return !this.talk.hidden; }
  say(who: CastId | Text, t: Text, onChar?: () => void) { const name = typeof who === 'string' ? CAST[who] : who; return new Promise<void>((res) => { this.talk.hidden = false; this.talk.innerHTML = `<h3>${name.bn}</h3><p></p><span class="en">${t.en}</span>`; this.line = { full: t.bn, i: 0, t: 0, p: this.talk.querySelector('p')!, next: res, tick: onChar }; }); }
  advance() { const l = this.line; if (!l) return; if (l.i < l.full.length) { l.i = l.full.length; l.p.textContent = l.full; this.done(); } else { this.line = null; l.next(); } }
  private done() { this.talk.append(el('u')); }
  endTalk() { this.talk.hidden = true; this.line = null; }
  update(dt: number) { const l = this.line; if (!l || l.i >= l.full.length) return; l.t += dt * 34; while (l.t > 1 && l.i < l.full.length) { l.t--; l.i++; if (l.i % 3 === 0) l.tick?.(); } while (l.i < l.full.length && /[\u0981-\u0983\u09bc\u09be-\u09cd\u09d7\u200c\u200d]/.test(l.full[l.i])) l.i++; l.p.textContent = l.full.slice(0, l.i); if (l.i >= l.full.length) this.done(); }

  // ---- exercise book
  get bookOpen() { return !!this.shade; }
  closeBook() { this.shade?.remove(); this.shade = null; }
  openBook(s: BookState, tab = this.bookTab, close: () => void = () => {}) {
    this.closeBook(); this.bookTab = tab; const sh = (this.shade = el('div', 'shade')), book = el('div', 'book'), tabs = el('div', 'tabs'), pages = el('div', 'pages'); book.setAttribute('role', 'dialog'); book.setAttribute('aria-label', 'খাতা'); sh.addEventListener('pointerdown', (e) => { if (e.target === sh) close(); });
    [{ bn: 'কাজ', en: 'Missions' }, { bn: 'ম্যাপ', en: 'Map' }, { bn: 'অ্যালবাম', en: 'Album' }, { bn: 'সেটিংস', en: 'Settings' }, { bn: 'গোপন', en: 'Secrets' }].forEach((t, i) => { const b = btn(t.bn, () => { this.h.sound('page'); this.openBook(s, i, close); }); b.setAttribute('aria-selected', String(i === tab)); b.title = t.en; tabs.append(b); }); const x = btn('বন্ধ', close, 'x'); x.title = 'Close'; tabs.append(x); book.append(tabs, pages); sh.append(book); this.root.append(sh); [this.missions, this.map, this.album, this.settings, this.secrets][tab].call(this, pages, s, close);
  }
  private missions(p: HTMLElement, s: BookState, close: () => void) {
    const L = el('div', 'page', `<h2>কাজের খাতা<span class="en">Mission book</span></h2>`), R = el('div', 'page'); p.append(L, R);
    const right = () => { const c = CHAPTERS[this.chap - 1]; R.innerHTML = `<h2>${c.title.bn}<span class="en">${c.title.en}</span></h2>`; for (const m of MISSIONS.filter((q) => q.chapter === this.chap)) { const st = s.states[m.id], row = el('div', `mis ${st}`, `<i>${bnNum(m.no)}</i><div><b>${m.title.bn}<span class="en">${m.title.en}</span></b><p>${m.brief.bn}<span class="en">${m.brief.en}</span></p></div>`); if (st === 'open') row.append(btn('শুরু', () => { close(); this.h.startMission(m.id); })); else if (st === 'done' && m.steps) row.append(btn('আবার', () => { close(); this.h.startMission(m.id); })); else if (st === 'active') row.append(btn('বাদ দাও', () => { close(); this.h.stopMission(); })); else row.append(el('span', '', { planned: 'শিগগির', locked: 'পরে', active: 'চলছে', done: 'শেষ' }[st as 'planned'])); R.append(row); } };
    for (const c of CHAPTERS) { const ms = MISSIONS.filter((q) => q.chapter === c.no), d = ms.filter((q) => s.states[q.id] === 'done').length; const b = btn(`<i>${bnNum(c.no)}</i><div><b>${T(c.title)}</b></div><span>${c.season.bn}<br>${bnNum(d)}/${bnNum(ms.length)}</span>`, () => { this.chap = c.no; this.h.sound('page'); L.querySelectorAll('.chap').forEach((q, i) => q.setAttribute('aria-current', String(i + 1 === c.no))); right(); }, 'chap'); b.setAttribute('aria-current', String(c.no === this.chap)); L.append(b); } right();
  }
  /** The map is painted from the same data that shapes the ground. */
  private paintMap() {
    if (this.mapImg) return this.mapImg; const W = 896, H = 560, c = (this.mapImg = el('canvas')); c.width = W; c.height = H; const x = c.getContext('2d')!, im = x.createImageData(W, H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const X = MB.x0 + (i / W) * (MB.x1 - MB.x0), Z = MB.z0 + (j / H) * (MB.z1 - MB.z0), n = Math.sin(i * 0.9 + Math.sin(j * 0.5) * 2) * 3 + ((i * 7 + j * 13) % 5); let C = [196, 205, 138]; const sh = shore(X, Z), rd = roadDist(X, Z), pl = plotAt(X, Z); if (pl) C = pl.edge < 0.6 ? [170, 150, 96] : { gold: [232, 198, 102], green: [150, 186, 96], seedling: [160, 200, 160], plough: [158, 122, 88] }[pl.crop]; if (X > GARDEN.x0 && X < GARDEN.x1 && Z > GARDEN.z0 && Z < GARDEN.z1) C = [130, 164, 84]; if (yardAt(X, Z) > 0.45) C = [232, 206, 156]; if (rd < 0.3) C = rd > -0.25 ? [160, 118, 78] : [222, 184, 130]; if (sh < 0.4) C = sh > -0.3 ? [74, 112, 122] : [136, 184, 190]; const k = (j * W + i) * 4; im.data.set([C[0] + n, C[1] + n, C[2] + n, 255], k); }
    x.putImageData(im, 0, 0); const at = (X: number, Z: number): [number, number] => [((X - MB.x0) / (MB.x1 - MB.x0)) * W, ((Z - MB.z0) / (MB.z1 - MB.z0)) * H]; const house = (X: number, Z: number, w = 26, c1 = '#a8452f') => { const [a, b] = at(X, Z); x.fillStyle = '#f0dcb0'; x.strokeStyle = '#4a2c1a'; x.lineWidth = 1.8; x.fillRect(a - w / 2 + 3, b - 3, w - 6, 11); x.strokeRect(a - w / 2 + 3, b - 3, w - 6, 11); x.fillStyle = c1; x.beginPath(); x.moveTo(a - w / 2 - 2, b - 2); x.lineTo(a - w / 4, b - 14); x.lineTo(a + w / 4, b - 14); x.lineTo(a + w / 2 + 2, b - 2); x.closePath(); x.fill(); x.stroke(); }; const tree = (X: number, Z: number, r = 7, c1 = '#5f8f3c') => { const [a, b] = at(X, Z); x.fillStyle = '#5b3a24'; x.fillRect(a - 1.4, b, 2.8, 7); x.fillStyle = c1; x.strokeStyle = '#2f4f22'; x.lineWidth = 1.3; x.beginPath(); for (let i = 0; i < 6; i++) x.arc(a + Math.cos(i) * r * 0.5, b - r * 0.6 + Math.sin(i) * r * 0.42, r * 0.62, 0, 7); x.fill(); };
    for (const [X, Z, w, k] of [[-38, 7, 36], [-25, 8, 20, '#b8954f'], [-48, 12, 22, '#b8954f'], [-56, 12, 28, '#b8954f'], [-31, -7, 26], [-6, 3, 28], [28.5, 36, 26, '#b8954f'], [34, -14, 26], [56, -50, 74], [29, -2, 20, '#8a9ea3'], [42, 7, 17, '#c8752a'], [47, 7, 17, '#3f7a5a'], [55, 7, 17, '#c8752a'], [60, 8, 17, '#a33a4a']] as [number, number, number, string?][]) house(X, Z, w, k); tree(14, -4, 17, '#3f7032'); for (let i = 0; i < 14; i++) tree(-78 + (i % 5) * 5.6, 34 + Math.floor(i / 5) * 7 + (i % 2) * 2, 8); for (let i = 0; i < 60; i++) { const X = MB.x0 + ((i * 47) % 196), Z = MB.z0 + ((i * 83) % 138); if (!plotAt(X, Z) && roadDist(X, Z) > 3 && shore(X, Z) > 2.5 && yardAt(X, Z) < 0.1 && !(X > -12 && X < 36 && Z < -30)) tree(X, Z, 5.5); } void FIELD; void YARDS; void POND; void height; return c;
  }
  private map(p: HTMLElement, s: BookState) {
    const page = el('div', 'page plain wide'), g = el('div', 'mapw'), c = el('canvas', 'mapc'); p.append(page); page.append(g); g.append(c); const img = this.paintMap(), W = Math.max(page.clientWidth || 900, Math.round((page.clientHeight || 600) * 1.5)), H = page.clientHeight || 600, k = Math.max(W / img.width, H / img.height), dpr = Math.min(2, devicePixelRatio); g.style.width = W + 'px'; c.width = W * dpr; c.height = H * dpr; const x = c.getContext('2d')!; x.scale(dpr, dpr); const vis = Math.min(W / img.width, H / img.height), S = Math.max(vis, k * 0.94), ox = (W - img.width * S) / 2, oy = (H - img.height * S) / 2; x.fillStyle = '#c4cd8a'; x.fillRect(0, 0, W, H); x.drawImage(img, ox, oy, img.width * S, img.height * S); const v = x.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.68); v.addColorStop(0, 'rgba(120,70,20,0)'); v.addColorStop(1, 'rgba(120,70,20,.35)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
    const at = (X: number, Z: number) => [clamp(ox + ((X - MB.x0) / (MB.x1 - MB.x0)) * img.width * S, 30, W - 30), clamp(oy + ((Z - MB.z0) / (MB.z1 - MB.z0)) * img.height * S, 16, H - 16)];
    for (const a of AREAS) { const seen = s.save.seen.includes(a.id), b = btn(T(a.name), () => { s.guide = s.guide === a.id ? null : a.id; this.h.guide(s.guide); g.querySelectorAll('.pin').forEach((q) => q.classList.remove('on')); if (s.guide) b.classList.add('on'); }, `pin ${seen ? '' : 'new'} ${s.guide === a.id ? 'on' : ''}`), [X, Y] = at(a.x, a.z + (a.id === 'home' || a.id === 'cowshed' ? 6 : a.id === 'tea' ? 5 : 0) - (a.id === 'cowshed' ? 13 : 0)); b.style.left = X + 'px'; b.style.top = Y + 'px'; g.append(b); } const me = el('div', 'me'), [X, Y] = at(s.x, s.z); page.scrollLeft = X - page.clientWidth / 2; me.style.left = X + 'px'; me.style.top = Y + 'px'; g.append(me, el('div', 'hint', T({ bn: 'জায়গায় চাপ দিলে পথ দেখাবো', en: 'Pick a place and I will show the way' })));
  }
  private album(p: HTMLElement, s: BookState) { const g = el('div', 'page wide', `<h2>স্মৃতির অ্যালবাম<span class="en">Memory album</span></h2>`), a = el('div', 'album'); AREAS.forEach((q, i) => { const src = s.save.photos[q.id], seen = s.save.seen.includes(q.id), f = el('figure', seen ? '' : 'none'); f.style.setProperty('--r', `${((i * 37) % 5) - 2}deg`); if (src) { const im = el('img'); im.src = src; im.alt = q.name.en; f.append(im); } else f.append(el('div', '', seen ? '' : '?')); f.append(el('figcaption', '', T(q.name))); a.append(f); }); for (const m of MISSIONS) { const src = s.save.photos['m-' + m.id]; if (!src) continue; const f = el('figure'), im = el('img'); f.style.setProperty('--r', `${((m.no * 31) % 5) - 2}deg`); im.src = src; im.alt = m.title.en; f.append(im, el('figcaption', '', T(m.title))); a.prepend(f); } g.append(a); p.append(g); }
  private secrets(p: HTMLElement, s: BookState) {
    const got = (id: string) => !!s.save.items['secret-' + id], n = SECRETS.filter((q) => got(q.id)).length, g = el('div', 'page wide', `<h2>গোপন কথা ${bnNum(n)}/${bnNum(SECRETS.length)}<span class="en">Secrets</span></h2><p>${T({ bn: 'নদীতে পানি আনতে যাওয়া চাচিরা অনেক কিছু জানেন। গল্প করে দেখো।', en: 'The women who fetch water from the river know a great deal. Try gossiping with them.' })}</p>`), w = el('div', 'secrets');
    for (const q of SECRETS) { const h = !!s.save.items['hint-' + q.id]; w.append(got(q.id) ? el('div', 'got', `<b>${q.title.bn}</b>${T(q.note)}`) : el('div', '', `<b>???</b>${h ? T(q.hint) : ''}`)); } g.append(w); p.append(g);
  }
  private settings(p: HTMLElement, s: BookState, close: () => void) {
    const L = el('div', 'page', `<h2>সেটিংস<span class="en">Settings</span></h2>`), R = el('div', 'page', `<h2>সময় ও আবহাওয়া<span class="en">Time and weather</span></h2>`); p.append(L, R); const P = s.prefs, save = () => this.h.prefs(P);
    const slide = (t: Text, k: 'music' | 'sound' | 'voice') => { const r = el('label', 'row', `<span>${T(t)}</span>`), i = el('input'); i.type = 'range'; i.min = '0'; i.max = '1'; i.step = '0.05'; i.value = String(P[k]); i.addEventListener('input', () => { P[k] = +i.value; save(); }); r.append(i); L.append(r); }; slide({ bn: 'বাঁশির সুর', en: 'Music' }, 'music'); slide({ bn: 'গ্রামের শব্দ', en: 'Village sounds' }, 'sound'); slide({ bn: 'কথকের গলা', en: 'Narrator' }, 'voice');
    const chips = (to: HTMLElement, t: Text | null, opts: [string, Text][], cur: () => string, set: (v: string) => void) => { if (t) to.append(el('div', '', T(t))); const w = el('div', 'chips'), draw = () => w.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === cur()))); for (const [v, n] of opts) { const b = btn(T(n), () => { set(v); this.h.sound('tap'); draw(); }); b.dataset.v = v; w.append(b); } to.append(w); draw(); };
    chips(L, { bn: 'ইংরেজি সাবটাইটেল', en: 'English subtitles' }, [['1', { bn: 'থাকুক', en: 'On' }], ['', { bn: 'লাগবে না', en: 'Off' }]], () => (P.english ? '1' : ''), (v) => { P.english = !!v; save(); }); chips(L, { bn: 'ছবির মান', en: 'Graphics quality' }, [['auto', { bn: 'নিজে নিজে', en: 'Auto' }], ['low', { bn: 'কম', en: 'Low' }], ['medium', { bn: 'মাঝারি', en: 'Medium' }], ['high', { bn: 'বেশি', en: 'High' }]], () => P.quality, (v) => { P.quality = v as Prefs['quality']; save(); });
    const row = el('div', 'chips'); row.append(btn(T({ bn: 'জিনিসপত্র দেখি', en: 'Asset gallery' }), () => { close(); this.h.gallery(); }), btn(T({ bn: 'প্রথম পাতায়', en: 'Title screen' }), () => { close(); this.h.toTitle(); })); let sure = false; const rs = btn(T({ bn: 'সব মুছে ফেলি', en: 'Erase progress' }), () => { if (!sure) { sure = true; rs.innerHTML = T({ bn: 'সত্যি মুছবো?', en: 'Press again to erase' }); rs.classList.add('btn', 'warn'); } else { close(); this.h.reset(); } }); row.append(rs); L.append(row);
    chips(R, { bn: 'এখন কোন বেলা?', en: 'Time of day' }, [['5.5', { bn: 'ভোর', en: 'Dawn' }], ['8', { bn: 'সকাল', en: 'Morning' }], ['12.5', { bn: 'দুপুর', en: 'Midday' }], ['16.6', { bn: 'বিকেল', en: 'Afternoon' }], ['18.2', { bn: 'সন্ধ্যা', en: 'Dusk' }], ['20.5', { bn: 'রাত', en: 'Night' }]], () => '', (v) => this.h.hour(+v)); chips(R, { bn: 'আকাশ কেমন?', en: 'Weather' }, (Object.keys(WEATHER) as WeatherId[]).map((k) => [k, WEATHER[k]]), () => s.weather, (v) => { s.weather = v as WeatherId; this.h.weather(s.weather); }); R.append(el('div', '', T({ bn: 'গ্রামের সব চেহারা দেখার জন্য এগুলো খোলা রাখা হলো।', en: 'Left open so you can see every mood of the village while the game is in development.' }))); R.append(el('div', '', CREDITS));
  }
}
