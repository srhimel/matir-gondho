// Most sound is synthesised with Web Audio. The azaan, the cows and the narrator are real clips from src/audio, built into the page.
import { clamp, smooth } from '../core/util.ts';
type Dest = AudioNode;
const CLIPS = Object.fromEntries(Object.entries(import.meta.glob<string>('../audio/*.mp3', { eager: true, query: '?inline', import: 'default' })).map(([k, v]) => [k.replace(/^.*\/|\.mp3$/g, ''), v]));
/** A clip that is playing. */
export interface Playing { sec: number; stop: (fade?: number) => void; ended: Promise<void> }
export class Sound {
  private c: AudioContext | null = null; private master!: GainNode; private amb!: GainNode; private sfx!: GainNode; private mus!: GainNode; private hall!: ConvolverNode; private voice!: GainNode; private duck!: GainNode; private clips = new Map<string, Promise<AudioBuffer | null>>(); private call: Playing | null = null; private tale: Playing | null = null; private quietFor = 0; private noise!: AudioBuffer;
  private bed: Record<string, GainNode> = {}; private next: Record<string, number> = {}; private windF!: BiquadFilterNode; vol = { music: 0.6, sound: 0.8, voice: 1 }; private stepT = 0; private tuneAt = 6;
  /** Must be called from a click or key press. */
  start() {
    if (this.c) { void this.c.resume(); return; } try { this.c = new AudioContext(); } catch { return; } const c = this.c;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -9; comp.knee.value = 8; comp.ratio.value = 5; comp.attack.value = 0.012; comp.release.value = 0.3; comp.connect(c.destination); this.master = this.g(comp, 0.9); this.amb = this.g(this.master, 1); this.sfx = this.g(this.master, 1); this.duck = this.g(this.master, 1); this.mus = this.g(this.duck, 1); this.voice = this.g(this.master, 1);
    // A soft open-air tail. A plain echo would lay each flute note over the next and the two pitches would buzz against each other.
    this.hall = c.createConvolver(); const n = Math.floor(c.sampleRate * 1.5), ir = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { const t = i / n; y += (Math.random() * 2 - 1 - y) * (0.3 - 0.22 * t); q[i] = y * (1 - t) ** 3.2 * Math.min(1, i / (c.sampleRate * 0.03)); } } this.hall.buffer = ir; this.hall.connect(this.g(this.mus, 0.2));
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (n: string, type: BiquadFilterType, f: number, q: number) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); this.bed[n] = this.g(this.amb, 0); b.connect(this.bed[n]); s.start(0, Math.random() * 2); return b; };
    this.windF = loop('wind', 'bandpass', 420, 0.7); loop('rain', 'highpass', 1500, 0.3); loop('roof', 'bandpass', 2700, 2.2); loop('water', 'bandpass', 620, 1.1); this.setVolume(this.vol.music, this.vol.sound, this.vol.voice); for (const k of ['azaan', 'moo', 'low', 'n-open']) void this.load(k);
  }
  setVolume(music: number, sound: number, voice = this.vol.voice) { this.vol = { music, sound, voice }; if (!this.c) return; this.amb.gain.value = sound; this.sfx.gain.value = sound; this.mus.gain.value = music; this.voice.gain.value = voice; }

  // ---- real recordings
  private load(k: string) { let p = this.clips.get(k); if (!p) { const u = CLIPS[k], c = this.c; p = !u || !c ? Promise.resolve(null) : (async () => { const s = atob(u.slice(u.indexOf(',') + 1)), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return c.decodeAudioData(b.buffer); })().catch(() => null); if (c) this.clips.set(k, p); } return p; }
  private run(b: AudioBuffer, to: Dest, vol: number, o: { rate?: number; lp?: number; hall?: number } = {}): Playing {
    const c = this.c!, s = c.createBufferSource(), g = this.g(to, vol); s.buffer = b; s.playbackRate.value = o.rate ?? 1; let n: AudioNode = s; if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = 0.4; s.connect(f); n = f; } n.connect(g); s.start(); const sec = b.duration / (o.rate ?? 1);
    return { sec, stop: (fade = 0.5) => { const t = c.currentTime; g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); try { s.stop(t + fade + 0.05); } catch { /* it had already ended */ } }, ended: new Promise((r) => { s.onended = () => r(); }) };
  }
  /** Lower the music (and hold back the flute) while someone is heard. */
  private hush(v: number, sec = 0.6) { if (this.c) this.duck.gain.setTargetAtTime(v, this.c.currentTime, sec / 3); }
  /** The far-off call to prayer: the opening takbirs, whole, with the music silent. Resolves once it has begun. */
  async azaan(vol = 0.3) { const b = await this.load('azaan'); if (!b || !this.c || this.call) return null; this.quietFor = b.duration + 4; this.hush(0); const p = this.call = this.run(b, this.amb, vol, { lp: 2600 }); void p.ended.then(() => { if (this.call === p) { this.call = null; if (!this.tale) this.hush(1, 3); } }); return p; }
  get calling() { return !!this.call; }
  /** The sound clock: it stops when the page is hidden. */
  get time() { return this.c?.currentTime ?? 0; }
  /** The grown-up Raju, remembering. Gives back the clip, or null if there is no sound. */
  async narrate(k: string) { const b = await this.load('n-' + k); if (!b || !this.c || this.c.state !== 'running') return null; this.tale?.stop(0.2); this.quietFor = Math.max(this.quietFor, b.duration + 2); this.hush(0.3); const p = this.tale = this.run(b, this.voice, 1); void p.ended.then(() => { if (this.tale === p) { this.tale = null; if (!this.call) this.hush(1, 2); } }); return p; }
  /** Fade out the azaan and the narrator, when a scene is skipped. */
  silence() { this.call?.stop(1.2); this.tale?.stop(0.4); }

  pause(p: boolean) { if (this.c) void (p ? this.c.suspend() : this.c.resume()); }
  private g(to: Dest, v: number) { const g = this.c!.createGain(); g.gain.value = v; g.connect(to); return g; }
  /** One enveloped tone gliding through the given frequencies. */
  private tone(to: Dest, type: OscillatorType, f: number[], dur: number, vol: number, o: { at?: number; vib?: number; vr?: number; atk?: number; lp?: number } = {}) {
    const c = this.c!, t = c.currentTime + (o.at ?? 0), s = c.createOscillator(), e = c.createGain(); s.type = type; s.frequency.setValueAtTime(f[0], t); f.slice(1).forEach((q, i) => s.frequency.exponentialRampToValueAtTime(q, t + (dur * (i + 1)) / (f.length - 1))); const a = o.atk ?? 0.02; e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(vol, t + a); e.gain.setValueAtTime(vol, t + Math.max(a, dur * 0.6)); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (o.vib) { const v = c.createOscillator(), vg = c.createGain(); v.frequency.value = o.vr ?? 5.5; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(o.vib, t + dur * 0.5); v.connect(vg); vg.connect(s.frequency); v.start(t); v.stop(t + dur); } let n: AudioNode = s; if (o.lp) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = o.lp; s.connect(l); n = l; } n.connect(e); e.connect(to); s.start(t); s.stop(t + dur + 0.05);
  }
  private hiss(to: Dest, f: number, q: number, dur: number, vol: number, at = 0, type: BiquadFilterType = 'bandpass', f2?: number) { const c = this.c!, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), e = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dur); b.Q.value = q; e.gain.setValueAtTime(vol, t); e.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b); b.connect(e); e.connect(to); s.start(t, Math.random() * 2); s.stop(t + dur + 0.02); }
  private at(vol: number, pan: number) { const c = this.c!, g = this.g(this.sfx, vol), p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.disconnect(); g.connect(p); p.connect(this.amb); return g; }
  private every(k: string, a: number, b: number, t: number, fn: () => void) { if (this.next[k] === undefined) this.next[k] = t + Math.random() * b; else if (t > this.next[k]) { this.next[k] = t + a + Math.random() * (b - a); fn(); } }

  // ---- things that happen
  step(surface: 'grass' | 'dirt' | 'mud' | 'wood' | 'water') { if (!this.c) return; const s = { grass: [900, 0.05, 0.09], dirt: [420, 0.09, 0.08], mud: [260, 0.16, 0.14], wood: [220, 0.16, 0.07], water: [700, 0.14, 0.2] }[surface]; this.hiss(this.sfx, s[0] * (0.85 + Math.random() * 0.3), 0.8, s[2], s[1]); if (surface === 'wood') this.tone(this.sfx, 'sine', [130, 80], 0.07, 0.12); }
  ui(k: 'tap' | 'page' | 'open' | 'good' | 'bell') { if (!this.c) return; if (k === 'tap') this.tone(this.sfx, 'triangle', [620, 480], 0.05, 0.07); if (k === 'page' || k === 'open') this.hiss(this.sfx, 1700, 0.6, 0.2, 0.14, 0, 'bandpass', 3400); if (k === 'good') [523, 659, 784].forEach((f, i) => this.tone(this.sfx, 'triangle', [f, f], 0.4, 0.09, { at: i * 0.09 })); if (k === 'bell') for (let i = 0; i < 2; i++) this.tone(this.sfx, 'sine', [2100, 2090], 0.5, 0.07, { at: i * 0.16 }); }
  talk(pitch: number) { if (!this.c) return; const t = this.c.currentTime; if (t < (this.next.talk ?? 0)) return; this.next.talk = t + 0.17 + Math.random() * 0.12; const f = pitch * 1.5 * (0.92 + Math.random() * 0.2); this.tone(this.sfx, 'sine', [f, f * (0.92 + Math.random() * 0.2)], 0.1, 0.028, { atk: 0.025 }); }
  shutter() { if (!this.c) return; this.hiss(this.sfx, 3200, 1, 0.05, 0.22); this.hiss(this.sfx, 2200, 1, 0.07, 0.18, 0.09); }
  kick(p: number) { if (!this.c) return; this.tone(this.sfx, 'sine', [190, 70], 0.12, clamp(p * 0.045, 0.08, 0.4)); this.hiss(this.sfx, 800, 1, 0.05, 0.12); }
  splash(v = 0.4) { if (!this.c) return; this.hiss(this.sfx, 1200, 0.6, 0.7, v, 0, 'bandpass', 500); }
  pump() { if (!this.c) return; this.tone(this.sfx, 'sawtooth', [340, 520, 380], 0.22, 0.02, { lp: 1200 }); this.hiss(this.sfx, 900, 0.7, 0.5, 0.16, 0.25, 'bandpass', 700); }
  bark() { if (!this.c) return; for (const a of [0, 0.22]) this.tone(this.sfx, 'sawtooth', [420, 640, 260], 0.12, 0.13, { at: a, lp: 1500 }); }
  moo(v = 0.2, pan = 0) { if (!this.c) return; const far = v < 0.17, k = far && Math.random() < 0.5 ? 'low' : 'moo'; void this.load(k).then((b) => { if (b && this.c) this.run(b, this.at(v * 2, pan), 1, { rate: 0.88 + Math.random() * 0.16, lp: far ? 1500 : 6000 }); }); }
  /** A seller crying his wares, from a clip. Farther off it is softer and duller. */
  cry(k: string, near: number, pan: number) { if (!this.c || near < 0.04 || this.call || this.tale) return; void this.load(k).then((b) => { if (b && this.c) this.run(b, this.at(0.1 + near * 0.62, pan), 1, { rate: 0.95 + Math.random() * 0.09, lp: 1300 + near * near * 7000 }); }); }
  coins(near = 1, pan = 0) { if (!this.c) return; const to = this.at(0.16 * near, pan); for (let i = 0; i < 3; i++) { const f = 3100 + Math.random() * 1500; this.tone(to, 'sine', [f, f * 0.995], 0.16, 0.3, { at: i * 0.085 + Math.random() * 0.03, atk: 0.002 }); } }
  /** Work sounds: an axe or a hammer, a rubbed stone, the rice pounder, a bicycle bell. `v` is how near it is. */
  knock(v: number, f = 200) { if (!this.c || v < 0.05) return; const to = this.at(0.2 * v, Math.random() * 0.6 - 0.3); this.tone(to, 'triangle', [f, f * 0.55], 0.09, 0.6, { atk: 0.003 }); this.hiss(to, f * 4, 1.2, 0.05, 0.4); }
  rub(v: number) { if (!this.c || v < 0.05) return; this.hiss(this.at(0.1 * v, 0), 900, 0.8, 0.28, 0.5, 0, 'bandpass', 500); }
  thump(v: number) { if (!this.c || v < 0.05) return; const to = this.at(0.4 * v, 0); this.tone(to, 'sine', [120, 52], 0.2, 0.7, { atk: 0.004 }); this.hiss(to, 320, 0.7, 0.09, 0.3); }
  ting(v = 1) { if (!this.c) return; const to = this.at(0.09 * v, 0); for (let i = 0; i < 6; i++) this.tone(to, 'triangle', [2350, 2340], 0.13, 0.4, { at: i * 0.07, atk: 0.002 }); }
  private loops: Record<string, { g: GainNode | null }> = {};
  /** A recorded murmur that is always there, louder when near: `sec` is its loop length. */
  private bedOf(k: string, sec: number, v: number, t: number) { let l = this.loops[k]; if (!l) { if (v < 0.01) return; l = this.loops[k] = { g: null }; void this.load(k).then((b) => { if (!b || !this.c) return; const s = this.c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = 0.3; s.loopEnd = sec + 0.3; l.g = this.g(this.amb, 0); s.connect(l.g); s.start(0, 0.3 + Math.random() * sec * 0.8); }); } l.g?.gain.setTargetAtTime(v * (this.call ? 0.25 : this.tale ? 0.5 : 1), t, 0.7); }
  creak() { if (!this.c) return; this.tone(this.sfx, 'triangle', [180, 260, 210, 320], 0.7, 0.04, { lp: 900, vib: 5, vr: 6 }); this.hiss(this.sfx, 500, 2, 0.3, 0.06, 0.1); }
  pat() { if (!this.c) return; for (const a of [0, 0.2]) { this.hiss(this.sfx, 520, 0.8, 0.09, 0.3, a); this.tone(this.sfx, 'sine', [150, 80], 0.09, 0.22, { at: a }); } }
  bell() { if (!this.c) return; const f = 1150 + Math.random() * 130; this.tone(this.sfx, 'triangle', [f, f * 0.995], 0.34, 0.025); }
  munch() { if (!this.c) return; for (let i = 0; i < 3; i++) this.hiss(this.sfx, 1500, 1.4, 0.08, 0.12, i * 0.16); }
  hey() { if (!this.c) return; this.tone(this.sfx, 'triangle', [330, 470, 380], 0.16, 0.09, { lp: 1700 }); }
  thunder() { if (!this.c) return; const d = 0.3 + Math.random() * 1.4; this.hiss(this.amb, 160, 0.4, 3.6, 1.1, d, 'lowpass', 60); this.hiss(this.amb, 900, 0.5, 0.35, 0.3, d, 'bandpass', 200); }
  wings() { if (!this.c) return; for (let i = 0; i < 6; i++) this.hiss(this.sfx, 1100, 1.2, 0.06, 0.09 - i * 0.012, i * 0.075); }
  rooster(v = 0.12, pan = 0) { if (!this.c) return; const to = this.at(v, pan); ([[520, 700, 0.16, 0], [700, 760, 0.18, 0.2], [760, 1050, 0.2, 0.42], [1060, 980, 0.62, 0.64]] as const).forEach(([a, b, d, at]) => this.tone(to, 'sawtooth', [a, b, b * 0.96], d, 0.4, { at, lp: 2600 })); }
  /** An original little melody on a bamboo flute (বাঁশি). */
  /** The baul's একতারা: soft plucks over one steady string, about sixteen seconds. */
  ektara() {
    if (!this.c) return 0; this.quietFor = Math.max(this.quietFor, 19); const b = 196, N = [7, 9, 7, 4, 2, 4, 7, 4, 2, 0, 2, 4, 2, 0, -3, 0, 7, 9, 12, 9, 7, 4, 7, 9, 7, 4, 2, 0, 2, 4, 2, 0], st = 0.5;
    N.forEach((n, i) => { const f = b * 2 ** (n / 12), at = 0.1 + i * st; for (const [to, v] of [[this.mus, 0.12], [this.hall, 0.1]] as const) { this.tone(to, 'triangle', [f * 1.015, f, f], 0.62, v, { at, atk: 0.006, lp: 1900 }); this.tone(to, 'sine', [f * 2, f * 2], 0.3, v * 0.3, { at, atk: 0.004 }); } if (i % 2 === 0) this.tone(this.mus, 'sine', [b, b], 0.8, 0.05, { at, atk: 0.01 }); }); return N.length * st;
  }
  tune() {
    if (!this.c) return 0; const sc = [0, 2, 4, 7, 9, 12, 14, 16], base = 392; const L = [[[4, 1.2], [5, 0.6], [4, 0.6], [3, 1.6], [2, 0.6], [3, 0.6], [1, 2.2]], [[2, 0.8], [3, 0.8], [5, 1.6], [6, 0.5], [5, 0.5], [4, 2], [3, 0.6], [2, 0.6], [0, 2.4]], [[5, 1.4], [6, 0.5], [7, 1.6], [5, 0.6], [4, 0.6], [3, 1.4], [4, 0.6], [2, 2.4]], [[0, 0.7], [1, 0.7], [2, 1.4], [4, 0.7], [3, 1.6], [1, 0.7], [0, 2.4]]][Math.floor(Math.random() * 4)]; let t = 0.1, prev = 0;
    for (const [n, d] of L) { const f = base * 2 ** (sc[n] / 12), k = d * 0.78; for (const to of [this.mus, this.hall]) { this.tone(to, 'sine', prev ? [prev * 0.6 + f * 0.4, f, f, f] : [f * 0.94, f, f, f], k, 0.1, { at: t, atk: 0.09, vib: k > 0.9 ? f * 0.005 : 0, vr: 4.6 }); this.tone(to, 'triangle', [f * 2, f * 2], k, 0.012, { at: t, atk: 0.1 }); } this.hiss(this.mus, f * 2, 6, k * 0.7, 0.012, t); prev = f; t += k; } for (let i = 0; i < t; i += 1.56) for (const q of [98, 147]) this.tone(this.mus, 'sine', [q * 2, q * 2], 1.3, 0.022, { at: i + (q > 100 ? 0.78 : 0), atk: 0.05 }); return t;
  }
  // ---- the air of the place
  update(dt: number, s: { hour: number; rain: number; wind: number; fog: number; nearWater: number; nearRoof: number; nearHome: number; market: number; joy: number; outdoors: boolean }) {
    const c = this.c; if (!c || c.state !== 'running') return; const t = c.currentTime, set = (k: string, v: number) => this.bed[k].gain.setTargetAtTime(v, t, 0.5), h = s.hour, dry = 1 - clamp(s.rain * 1.6), day = smooth(5, 6, h) * (1 - smooth(17.6, 18.6, h));
    const gust = 0.6 + 0.4 * Math.sin(t * 0.43) * Math.sin(t * 0.17); set('wind', 0.028 + s.wind * 0.13 * gust); this.windF.frequency.setTargetAtTime(300 + s.wind * 330 * gust, t, 0.6); set('rain', s.rain * 0.17); set('roof', s.rain * s.nearRoof * 0.34); set('water', s.nearWater * (0.03 + 0.02 * Math.sin(t * 1.3)));
    const pan = () => Math.random() * 1.6 - 0.8, P = this.at.bind(this); this.bedOf('bazar', 26, s.market * 0.54, t); this.bedOf('kids', 20, s.joy * 0.4, t);
    if (s.market > 0.25) { // small noises of buying and selling
      this.every('pans', 5, 13, t, () => { const to = P(0.05 * s.market, pan()), f = 1900 + Math.random() * 500; for (let i = 0; i < 2; i++) this.tone(to, 'triangle', [f, f * 0.99], 0.32, 0.4, { at: i * 0.17, atk: 0.003 }); }); this.every('hatcoins', 6, 15, t, () => this.coins(0.45 * s.market, pan())); this.every('hathens', 6, 16, t, () => { const to = P(0.05 * s.market, pan()); for (let i = 0; i < 4; i++) this.tone(to, 'triangle', [470, 560, 400], 0.07, 0.4, { at: i * 0.15 + Math.random() * 0.03, lp: 1500 }); });
      this.every('cycle', 14, 38, t, () => { const to = P(0.06 * s.market, pan()); for (let i = 0; i < 5; i++) this.tone(to, 'triangle', [2350, 2340], 0.12, 0.35, { at: i * 0.075, atk: 0.002 }); }); this.every('thud', 8, 22, t, () => { const to = P(0.2 * s.market, pan()); this.hiss(to, 240, 0.8, 0.12, 0.6); this.tone(to, 'sine', [110, 60], 0.12, 0.4); });
    }
    if (day * dry > 0.3) {
      this.every('chirp', 1.2, h < 8.5 ? 3.4 : 8, t, () => { const to = P(0.05 * day, pan()), f = 2600 + Math.random() * 1900, n = 2 + Math.floor(Math.random() * 5), g = 0.08 + Math.random() * 0.07; for (let i = 0; i < n; i++) this.tone(to, 'sine', [f, f * (1.12 + Math.random() * 0.25), f * 0.93], 0.07, 0.6, { at: i * g }); });
      this.every('koel', 16, 44, t, () => { const to = P(0.07, pan()); for (let i = 0; i < 5; i++) { const f = 620 * (1 + i * 0.075); this.tone(to, 'sine', [f, f * 1.05, f * 1.72], 0.42, 0.55, { at: i * 0.72, atk: 0.06 }); } }); // কোকিল
      if (h > 10 && h < 16.5) this.every('dove', 9, 26, t, () => { const to = P(0.09, pan()); [0, 0.34, 0.5, 0.9, 1.24].forEach((a, i) => this.tone(to, 'sine', [430, 480, 420], i % 3 === 2 ? 0.12 : 0.27, 0.5, { at: a, atk: 0.05 })); }); // ঘুঘু
      this.every('crow', 18, 60, t, () => { const to = P(0.04, pan()); for (let i = 0; i < 3; i++) this.tone(to, 'sawtooth', [560, 620, 470], 0.24, 0.4, { at: i * 0.42, lp: 1900 }); });
      this.every('moo', 24, 70, t, () => this.moo(0.05 + s.nearHome * 0.12, pan())); this.every('cluck', 5, 15, t, () => { if (s.nearHome > 0.2) { const to = P(0.05 * s.nearHome, pan()); for (let i = 0; i < 3; i++) this.tone(to, 'square', [430, 520, 380], 0.06, 0.25, { at: i * 0.17, lp: 1500 }); } }); this.every('quack', 7, 22, t, () => { if (s.nearWater > 0.4) { const to = P(0.07 * s.nearWater, pan()); for (let i = 0; i < 3; i++) this.tone(to, 'sawtooth', [330, 290], 0.12, 0.35, { at: i * 0.19, lp: 1300 }); } });
    }
    if (h > 4.6 && h < 7.4 && dry > 0.5) this.every('rooster', 7, 20, t, () => this.rooster(0.05 + s.nearHome * 0.09, pan()));
    if (h > 18.2 || h < 5) { this.every('cricket', 0.42, 0.62, t, () => { const to = P(0.028 * (0.3 + dry * 0.7), Math.sin(t) * 0.7); for (let i = 0; i < 4; i++) this.tone(to, 'sine', [4250, 4270], 0.034, 0.7, { at: i * 0.052, atk: 0.006 }); }); this.every('owl', 24, 70, t, () => { const to = P(0.06, pan()); for (const a of [0, 0.5]) this.tone(to, 'sine', [390, 410, 360], 0.4, 0.5, { at: a, atk: 0.08 }); }); }
    if (s.rain > 0.2 || (h > 18.5 && s.nearWater > 0.3)) this.every('frog', 0.8, 3, t, () => { const to = P(0.06, pan()), f = 150 + Math.random() * 130; for (let i = 0; i < 2 + Math.random() * 3; i++) this.tone(to, 'triangle', [f * 1.6, f * 2, f * 1.6], 0.13, 0.35, { at: i * 0.26, lp: 1100, atk: 0.03 }); });
    this.quietFor = Math.max(0, this.quietFor - dt); this.tuneAt -= dt; if (this.tuneAt < 0 && !this.quietFor) this.tuneAt = this.tune() + 26 + Math.random() * 40; void this.stepT;
  }
}
