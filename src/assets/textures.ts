// Every texture is painted here on a canvas at start-up. Nothing is downloaded.
// Most are near-white "brush" layers: a vertex colour tints them, so one texture serves many objects.
import * as THREE from 'three';
import { rng, noise, TAU, type Rng } from '../core/util.ts';

type Ctx = CanvasRenderingContext2D;
type Painter = (c: Ctx, s: number, r: Rng) => void;

const grey = (v: number, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;

function canvas(w: number, h = w) {
  const el = document.createElement('canvas');
  el.width = w; el.height = h;
  return [el, el.getContext('2d')!] as const;
}
function toTexture(el: HTMLCanvasElement, repeat = true) {
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
/** Draw something at (x,y) and again across the edges, so the tile repeats without seams. */
function wrap(c: Ctx, s: number, x: number, y: number, m: number, fn: () => void) {
  for (const ox of x < m ? [0, s] : x > s - m ? [0, -s] : [0])
    for (const oy of y < m ? [0, s] : y > s - m ? [0, -s] : [0]) {
      c.save(); c.translate(x + ox, y + oy); fn(); c.restore();
    }
}
function strokes(c: Ctx, s: number, r: Rng, n: number, o: { len: number; w: number; lo: number; hi: number; a: number; ang?: number; spread?: number }) {
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = r() * s, y = r() * s, l = o.len * r.range(0.4, 1), an = (o.ang ?? 0) + (r() - 0.5) * (o.spread ?? TAU);
    c.strokeStyle = grey(r.range(o.lo, o.hi), o.a * r.range(0.4, 1));
    c.lineWidth = o.w * r.range(0.4, 1);
    wrap(c, s, x, y, o.len, () => {
      c.rotate(an); c.beginPath(); c.moveTo(-l / 2, 0); c.quadraticCurveTo(0, r.range(-3, 3), l / 2, 0); c.stroke();
    });
  }
}
function leaf(c: Ctx, len: number, w: number, shade: number, vein = true) {
  c.beginPath(); c.moveTo(0, 0);
  c.bezierCurveTo(w, -len * 0.25, w * 0.8, -len * 0.7, 0, -len);
  c.bezierCurveTo(-w * 0.8, -len * 0.7, -w, -len * 0.25, 0, 0);
  c.fillStyle = grey(shade); c.fill();
  c.save(); c.clip(); c.fillStyle = grey(shade * 0.86); c.fillRect(-w, -len, w, len); c.restore();
  if (vein) { c.strokeStyle = grey(Math.min(255, shade * 1.12), 0.8); c.lineWidth = Math.max(1, w * 0.1); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -len * 0.92); c.stroke(); }
}

const PAINT = {
  plain: [256, (c, s, r) => {
    c.fillStyle = grey(246); c.fillRect(0, 0, s, s);
    strokes(c, s, r, 260, { len: 70, w: 12, lo: 226, hi: 255, a: 0.35, spread: 1.4 });
  }],
  mud: [512, (c, s, r) => {
    c.fillStyle = grey(236); c.fillRect(0, 0, s, s);
    // hand-smeared lepa: arcs left by a palm
    for (let i = 0; i < 520; i++) {
      const x = r() * s, y = r() * s, R = r.range(20, 62), a0 = r() * TAU;
      c.strokeStyle = grey(r.range(196, 255), r.range(0.08, 0.3)); c.lineWidth = r.range(2, 9);
      wrap(c, s, x, y, 70, () => { c.beginPath(); c.arc(0, 0, R, a0, a0 + r.range(0.5, 1.5)); c.stroke(); });
    }
    for (let i = 0; i < 90; i++) {
      const x = r() * s, y = r() * s; c.fillStyle = grey(r.range(150, 200), 0.35);
      wrap(c, s, x, y, 6, () => { c.fillRect(0, 0, r.range(2, 7), 1.5); });
    }
    c.lineWidth = 1.4;
    for (let i = 0; i < 9; i++) {
      let x = r() * s, y = r() * s, a = r() * TAU; c.strokeStyle = grey(140, 0.4); c.beginPath(); c.moveTo(x, y);
      for (let k = 0; k < 7; k++) { a += r.range(-0.7, 0.7); x += Math.cos(a) * 12; y += Math.sin(a) * 12; c.lineTo(x, y); }
      c.stroke();
    }
  }],
  thatch: [512, (c, s, r) => {
    c.fillStyle = grey(180); c.fillRect(0, 0, s, s);
    for (let row = 0; row < 6; row++) {
      const y0 = (row * s) / 6;
      c.fillStyle = grey(110, 0.5); c.fillRect(0, y0, s, 9);
      for (let i = 0; i < 420; i++) {
        const x = r() * s, l = r.range(60, 100);
        c.strokeStyle = grey(r.range(150, 255), 0.75); c.lineWidth = r.range(1, 3.4);
        c.beginPath(); c.moveTo(x, y0 + r.range(4, 14)); c.lineTo(x + r.range(-7, 7), y0 + l); c.stroke();
      }
    }
  }],
  tin: [512, (c, s, r) => {
    const n = 16, w = s / n;
    for (let i = 0; i < n; i++) {
      const g = c.createLinearGradient(i * w, 0, (i + 1) * w, 0);
      g.addColorStop(0, grey(150)); g.addColorStop(0.3, grey(238)); g.addColorStop(0.55, grey(252)); g.addColorStop(1, grey(160));
      c.fillStyle = g; c.fillRect(i * w, 0, w + 1, s);
    }
    for (let i = 0; i < 90; i++) { // rust runs down the flutes
      const x = r() * s, y = r() * s, l = r.range(30, 150), rw = r.range(5, 26);
      const g = c.createLinearGradient(0, 0, 0, l);
      g.addColorStop(0, `rgba(168,84,38,${r.range(0.15, 0.55)})`); g.addColorStop(1, 'rgba(168,84,38,0)');
      wrap(c, s, x, y, 150, () => { c.fillStyle = g; c.fillRect(-rw / 2, 0, rw, l); });
    }
    c.fillStyle = grey(90, 0.35); c.fillRect(0, 0, s, 5); c.fillRect(0, s / 2, s, 5);
    c.fillStyle = grey(70, 0.6);
    for (let i = 0; i < n; i += 2) { c.beginPath(); c.arc((i + 0.5) * w, 14, 3, 0, TAU); c.arc((i + 0.5) * w, s / 2 + 14, 3, 0, TAU); c.fill(); }
  }],
  wood: [256, (c, s, r) => {
    c.fillStyle = grey(226); c.fillRect(0, 0, s, s);
    for (let i = 0; i < 130; i++) {
      const x = r() * s; c.strokeStyle = grey(r.range(160, 255), r.range(0.15, 0.5)); c.lineWidth = r.range(1, 5);
      c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + r.range(-7, 7), s / 3, x + r.range(-7, 7), (2 * s) / 3, x, s); c.stroke();
    }
    c.fillStyle = grey(110, 0.5); for (let i = 0; i < 4; i++) c.fillRect((i * s) / 4, 0, 2.5, s);
    for (let i = 0; i < 3; i++) { const x = r() * s, y = r() * s; c.strokeStyle = grey(140, 0.6); for (let k = 1; k < 4; k++) { c.beginPath(); c.ellipse(x, y, k * 2.5, k * 5, 0, 0, TAU); c.stroke(); } }
  }],
  weave: [256, (c, s, r) => { // bamboo mat wall (বেড়া)
    const n = 8, w = s / n;
    c.fillStyle = grey(130); c.fillRect(0, 0, s, s);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const over = (i + j) % 2 === 0, v = r.range(205, 250);
      for (let k = 0; k < 3; k++) {
        c.fillStyle = grey(v - k * 9 + r.range(-8, 8));
        if (over) c.fillRect(i * w + 1, j * w + 2 + (k * (w - 3)) / 3, w - 1, (w - 5) / 3);
        else c.fillRect(i * w + 2 + (k * (w - 3)) / 3, j * w + 1, (w - 5) / 3, w - 1);
      }
      c.fillStyle = grey(60, 0.16); if (over) { c.fillRect(i * w, j * w, 4, w); c.fillRect((i + 1) * w - 4, j * w, 4, w); }
    }
  }],
  bark: [256, (c, s, r) => {
    c.fillStyle = grey(196); c.fillRect(0, 0, s, s);
    for (let i = 0; i < 230; i++) {
      const x = r() * s, y = r() * s, l = r.range(20, 80); c.strokeStyle = grey(r.range(110, 255), r.range(0.25, 0.6)); c.lineWidth = r.range(1.5, 6);
      wrap(c, s, x, y, 80, () => { c.beginPath(); c.moveTo(0, -l / 2); c.quadraticCurveTo(r.range(-9, 9), 0, r.range(-4, 4), l / 2); c.stroke(); });
    }
  }],
  ringbark: [256, (c, s, r) => { // coconut and palm trunks
    c.fillStyle = grey(222); c.fillRect(0, 0, s, s);
    strokes(c, s, r, 160, { len: 40, w: 4, lo: 170, hi: 255, a: 0.4, ang: 0, spread: 0.3 });
    for (let i = 0; i < 8; i++) { const y = (i * s) / 8; c.fillStyle = grey(110, 0.55); c.fillRect(0, y, s, 5); c.fillStyle = grey(255, 0.4); c.fillRect(0, y + 5, s, 5); }
  }],
  plaster: [512, (c, s, r) => {
    c.fillStyle = grey(244); c.fillRect(0, 0, s, s);
    strokes(c, s, r, 200, { len: 130, w: 22, lo: 222, hi: 255, a: 0.3, spread: TAU });
    for (let i = 0; i < 26; i++) { const x = r() * s, y = r() * s, R = r.range(6, 30); wrap(c, s, x, y, 40, () => { c.fillStyle = grey(196, 0.3); c.beginPath(); for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU, q = R * r.range(0.5, 1); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); }); }
  }],
  cloth: [128, (c, s, r) => {
    c.fillStyle = grey(244); c.fillRect(0, 0, s, s);
    for (let i = 0; i < s; i += 4) { c.fillStyle = grey(r.range(215, 240), 0.5); c.fillRect(i, 0, 1.5, s); c.fillRect(0, i, s, 1.5); }
  }],
  stripe: [128, (c, s) => { // Raju's half-sleeve shirt
    c.fillStyle = grey(250); c.fillRect(0, 0, s, s);
    for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(150,60,40,.75)'; c.fillRect((i * s) / 4 + 6, 0, 7, s); c.fillStyle = 'rgba(60,80,110,.55)'; c.fillRect((i * s) / 4 + 18, 0, 3, s); }
  }],
  check: [128, (c, s) => { // lungi check
    c.fillStyle = grey(250); c.fillRect(0, 0, s, s);
    for (let i = 0; i < 4; i++) for (const v of [0, 1]) {
      const p = (i * s) / 4; c.fillStyle = grey(70, 0.42);
      v ? c.fillRect(p, 0, 9, s) : c.fillRect(0, p, s, 9);
      c.fillStyle = 'rgba(255,240,190,.75)'; v ? c.fillRect(p + 15, 0, 3, s) : c.fillRect(0, p + 15, s, 3);
    }
  }],
  gamcha: [128, (c, s) => {
    c.fillStyle = '#c9372c'; c.fillRect(0, 0, s, s);
    for (let i = 0; i < 4; i++) for (const v of [0, 1]) {
      const p = (i * s) / 4; c.fillStyle = 'rgba(250,236,200,.6)'; v ? c.fillRect(p, 0, 11, s) : c.fillRect(0, p, s, 11);
      c.fillStyle = 'rgba(40,90,60,.5)'; v ? c.fillRect(p + 17, 0, 4, s) : c.fillRect(0, p + 17, s, 4);
    }
  }],
  sari: [256, (c, s, r) => { // border sits at v = 0 (hem)
    c.fillStyle = grey(250); c.fillRect(0, 0, s, s);
    strokes(c, s, r, 90, { len: 120, w: 7, lo: 215, hi: 255, a: 0.4, ang: 1.57, spread: 0.2 });
    c.fillStyle = grey(255, 0.85); for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { c.beginPath(); c.arc(((i + (j % 2) / 2) * s) / 8 + 8, j * 36 + 14, 3.2, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(150,20,20,.92)'; c.fillRect(0, s - 30, s, 30);
    c.fillStyle = 'rgba(245,200,80,1)'; c.fillRect(0, s - 34, s, 3); c.fillRect(0, s - 5, s, 3);
    for (let i = 0; i < 10; i++) { c.beginPath(); c.moveTo((i * s) / 10, s - 8); c.lineTo(((i + 0.5) * s) / 10, s - 27); c.lineTo(((i + 1) * s) / 10, s - 8); c.fill(); }
  }],
  // ---- cut-out foliage
  leaves: [256, (c, s, r) => {
    for (let i = 0; i < 74; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * s * 0.33;
      c.save(); c.translate(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d); c.rotate(a + Math.PI / 2 + r.range(-0.8, 0.8));
      leaf(c, r.range(36, 58), r.range(8, 13), 150 + (i / 74) * 105); c.restore();
    }
  }],
  roundleaves: [256, (c, s, r) => {
    for (let i = 0; i < 80; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * s * 0.36;
      c.save(); c.translate(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d); c.rotate(r() * TAU);
      leaf(c, r.range(24, 38), r.range(11, 16), 150 + (i / 80) * 105); c.restore();
    }
  }],
  bambooleaf: [256, (c, s, r) => {
    for (let i = 0; i < 60; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * s * 0.28;
      c.save(); c.translate(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d); c.rotate(Math.PI + r.range(-0.9, 0.9));
      leaf(c, r.range(44, 74), r.range(4, 7), 160 + (i / 60) * 95); c.restore();
    }
  }],
  blossom: [256, (c, s, r) => {
    for (let i = 0; i < 110; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * s * 0.4, R = r.range(7, 13);
      c.save(); c.translate(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d); c.fillStyle = grey(170 + (i / 110) * 85);
      for (let k = 0; k < 5; k++) { c.rotate(TAU / 5); c.beginPath(); c.ellipse(0, -R * 0.7, R * 0.5, R * 0.75, 0, 0, TAU); c.fill(); } c.restore();
    }
  }],
  frond: [256, (c, s, r) => { // coconut frond: stem along +v, leaflets hang both sides
    for (let i = 0; i < 34; i++) for (const side of [-1, 1]) {
      const t = i / 34, y = s - t * s * 0.95, l = s * 0.47 * Math.sin(Math.PI * (0.16 + t * 0.8)) * r.range(0.86, 1);
      c.save(); c.translate(s / 2, y); c.rotate(side * (1.95 - t * 0.75)); leaf(c, l, 5.5, r.range(176, 255)); c.restore();
    }
    c.strokeStyle = grey(235); c.lineWidth = 7; c.beginPath(); c.moveTo(s / 2, s); c.lineTo(s / 2, 8); c.stroke();
  }],
  bananaleaf: [256, (c, s, r) => {
    c.fillStyle = grey(224); c.beginPath(); c.ellipse(s / 2, s / 2, s * 0.44, s * 0.49, 0, 0, TAU); c.fill();
    c.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 60; i++) for (const side of [-1, 1]) { const y = (i / 60) * s; c.strokeStyle = grey(r.range(168, 255), 0.55); c.lineWidth = 3; c.beginPath(); c.moveTo(s / 2, y); c.lineTo(s / 2 + side * s * 0.5, y - 16); c.stroke(); }
    c.fillStyle = grey(255); c.fillRect(s / 2 - 5, 0, 10, s);
    c.globalCompositeOperation = 'destination-out'; // wind tears
    for (let i = 0; i < 9; i++) { const side = r() < 0.5 ? -1 : 1, y = r.range(20, s - 20); c.beginPath(); c.moveTo(s / 2 + side * s * 0.5, y); c.lineTo(s / 2 + side * r.range(20, 60), y + 12); c.lineTo(s / 2 + side * s * 0.5, y + r.range(6, 13)); c.fill(); }
  }],
  fan: [256, (c, s, r) => { // palmyra (তাল) leaf
    c.translate(s / 2, s * 0.62);
    for (let i = 0; i < 30; i++) { const a = -2.35 + (i / 29) * 4.7; c.save(); c.rotate(a); leaf(c, s * 0.56 * r.range(0.88, 1), 11, r.range(170, 250)); c.restore(); }
  }],
  grass: [256, (c, s, r) => {
    for (let i = 0; i < 46; i++) {
      const x = s * 0.5 + (r() - 0.5) * s * 0.55, h = s * r.range(0.4, 0.93), b = (x - s / 2) * 0.55 + r.range(-24, 24), w = r.range(4, 9);
      const g = c.createLinearGradient(0, s, 0, s - h); g.addColorStop(0, grey(178)); g.addColorStop(1, grey(r.range(214, 255)));
      c.fillStyle = g; c.beginPath(); c.moveTo(x - w, s); c.quadraticCurveTo(x - w / 2 + b * 0.3, s - h * 0.6, x + b, s - h); c.quadraticCurveTo(x + w / 2 + b * 0.3, s - h * 0.6, x + w, s); c.fill();
    }
  }],
  paddy: [256, (c, s, r) => { // upper third carries the grain heads
    for (let i = 0; i < 34; i++) {
      const x = s * 0.5 + (r() - 0.5) * s * 0.5, h = s * r.range(0.55, 0.9), b = (x - s / 2) * 0.6 + r.range(-16, 16);
      const g = c.createLinearGradient(0, s, 0, s - h); g.addColorStop(0, grey(120)); g.addColorStop(1, grey(r.range(200, 250)));
      c.strokeStyle = g; c.lineWidth = r.range(3, 6); c.lineCap = 'round'; c.beginPath(); c.moveTo(x, s); c.quadraticCurveTo(x + b * 0.2, s - h * 0.7, x + b, s - h); c.stroke();
      if (i % 2) for (let k = 0; k < 8; k++) { c.fillStyle = grey(r.range(225, 255)); c.beginPath(); c.ellipse(x + b + Math.sign(b || 1) * k * 3.2, s - h + k * k * 0.7 + 2, 4, 6.5, 0.5, 0, TAU); c.fill(); }
    }
  }],
  // ---- ground tiles
  g_grass: [512, (c, s, r) => {
    c.fillStyle = '#9db267'; c.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) { const x = r() * s, y = r() * s, R = r.range(30, 90); wrap(c, s, x, y, 90, () => { const g = c.createRadialGradient(0, 0, 0, 0, 0, R); const cl = r.pick(['128,156,78', '176,186,106', '142,166,86', '192,188,116']); g.addColorStop(0, `rgba(${cl},.45)`); g.addColorStop(1, `rgba(${cl},0)`); c.fillStyle = g; c.fillRect(-R, -R, R * 2, R * 2); }); }
    for (let i = 0; i < 2600; i++) { const x = r() * s, y = r() * s; c.strokeStyle = r.pick(['rgba(116,146,70,.5)', 'rgba(188,200,120,.5)', 'rgba(142,170,88,.6)', 'rgba(208,206,136,.35)']); c.lineWidth = r.range(1.2, 3); wrap(c, s, x, y, 14, () => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(r.range(-3, 3), -6, r.range(-6, 6), -r.range(7, 14)); c.stroke(); }); }
  }],
  g_dirt: [512, (c, s, r) => {
    c.fillStyle = '#caa27a'; c.fillRect(0, 0, s, s);
    for (let i = 0; i < 160; i++) { const x = r() * s, y = r() * s, R = r.range(14, 70); wrap(c, s, x, y, 70, () => { const g = c.createRadialGradient(0, 0, 0, 0, 0, R), cl = r.pick(['218,184,142', '176,138,100', '204,166,126', '188,150,112']); g.addColorStop(0, `rgba(${cl},.5)`); g.addColorStop(1, `rgba(${cl},0)`); c.fillStyle = g; c.fillRect(-R, -R, R * 2, R * 2); }); }
    for (let i = 0; i < 520; i++) { const x = r() * s, y = r() * s, R = r.range(1, 4.5); wrap(c, s, x, y, 6, () => { c.fillStyle = 'rgba(96,66,42,.35)'; c.beginPath(); c.ellipse(1.2, 1.6, R, R * 0.7, 0, 0, TAU); c.fill(); c.fillStyle = r.pick(['#d6b58a', '#a98260', '#c4a077']); c.beginPath(); c.ellipse(0, 0, R, R * 0.7, 0, 0, TAU); c.fill(); }); }
  }],
  g_yard: [512, (c, s, r) => { // courtyard, swept with a broom
    c.fillStyle = '#d9b68e'; c.fillRect(0, 0, s, s);
    for (let i = 0; i < 260; i++) { const x = r() * s, y = r() * s, R = r.range(40, 90), a = r() * TAU; c.lineWidth = 1.6; wrap(c, s, x, y, 100, () => { for (let k = 0; k < 5; k++) { c.strokeStyle = r() < 0.5 ? 'rgba(232,200,158,.32)' : 'rgba(158,116,78,.22)'; c.beginPath(); c.arc(0, 0, R + k * 3.4, a, a + 0.9); c.stroke(); } }); }
  }],
  g_soil: [512, (c, s, r) => { // ploughed earth
    c.fillStyle = '#7d5c45'; c.fillRect(0, 0, s, s);
    for (let i = 0; i < 1500; i++) { const x = r() * s, y = r() * s, R = r.range(3, 12); wrap(c, s, x, y, 14, () => { c.fillStyle = 'rgba(48,30,20,.4)'; c.beginPath(); c.ellipse(1.5, 2.5, R, R * 0.66, 0, 0, TAU); c.fill(); c.fillStyle = r.pick(['#8d6950', '#9b795c', '#70523d', '#836049']); c.beginPath(); c.ellipse(0, 0, R, R * 0.62, r() * 3, 0, TAU); c.fill(); }); }
  }],
} satisfies Record<string, [number, Painter]>;
export type TexName = keyof typeof PAINT;

const CUTOUT = new Set(['leaves', 'roundleaves', 'bambooleaf', 'blossom', 'frond', 'bananaleaf', 'fan', 'grass', 'paddy']);
const cache = new Map<string, THREE.Texture>();
export function tex(name: TexName) {
  let t = cache.get(name);
  if (!t) {
    const [s, fn] = PAINT[name];
    const [el, c] = canvas(s);
    fn(c, s, rng([...name].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7)));
    t = toTexture(el, !CUTOUT.has(name));
    cache.set(name, t);
  }
  return t;
}
export const TEXTURE_NAMES = Object.keys(PAINT);

/** Tileable greyscale noise used by ground, water and clouds. */
export const noiseTexture = (() => {
  let t: THREE.DataTexture | null = null;
  return () => {
    if (t) return t;
    const n = 256, d = new Uint8Array(n * n * 4);
    // blend four offset copies so the tile has no seam
    const f = (x: number, y: number, q: number) => noise(x * q + 3, y * q + 9) * 0.6 + noise(x * q * 2.3 + 40, y * q * 2.3 + 8) * 0.4;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x / n, v = y / n, i = (y * n + x) * 4;
      for (const [k, q] of [[0, 8], [1, 22], [2, 50]] as const) {
        const a = f(u, v, q), b = f(u - 1, v, q), e = f(u, v - 1, q), g = f(u - 1, v - 1, q);
        d[i + k] = ((a * (1 - u) + b * u) * (1 - v) + (e * (1 - u) + g * u) * v) * 255;
      }
      d[i + 3] = 255;
    }
    t = new THREE.DataTexture(d, n, n);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    return t;
  };
})();

/** A painted sign or label: Bangla text on a board. */
export function signTexture(lines: { text: string; size: number; color?: string; font?: string }[], o: { w: number; h: number; bg: string; border?: string }) {
  const [el, c] = canvas(o.w, o.h);
  c.fillStyle = o.bg; c.fillRect(0, 0, o.w, o.h);
  if (o.border) { c.strokeStyle = o.border; c.lineWidth = 8; c.strokeRect(10, 10, o.w - 20, o.h - 20); }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const total = lines.reduce((a, l) => a + l.size * 1.35, 0);
  let y = (o.h - total) / 2;
  for (const l of lines) { c.font = `${l.size}px "${l.font ?? 'Hind Siliguri'}"`; c.fillStyle = l.color ?? '#fff'; c.fillText(l.text, o.w / 2, y + l.size * 0.7); y += l.size * 1.35; }
  const r = rng(o.w); for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(60,40,20,${r.range(0.02, 0.1)})`; c.fillRect(r() * o.w, r() * o.h, r.range(2, 40), r.range(1, 4)); }
  return toTexture(el, false);
}
/** Rice-paste floor and wall motif (আলপনা). */
export const alponaTexture = (() => {
  let t: THREE.Texture | null = null;
  return () => {
    if (t) return t;
    const [el, c] = canvas(512); c.translate(256, 256); c.strokeStyle = c.fillStyle = 'rgba(255,250,236,.92)'; c.lineCap = 'round';
    const ring = (n: number, R: number, fn: () => void) => { for (let i = 0; i < n; i++) { c.save(); c.rotate((i / n) * TAU); c.translate(0, -R); fn(); c.restore(); } };
    ring(8, 26, () => { c.beginPath(); c.moveTo(0, 14); c.quadraticCurveTo(26, -14, 0, -44); c.quadraticCurveTo(-26, -14, 0, 14); c.lineWidth = 6; c.stroke(); });
    for (const [R, w] of [[92, 5], [102, 2.5], [172, 5], [240, 7]]) { c.lineWidth = w; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke(); }
    ring(16, 112, () => { c.lineWidth = 5; c.beginPath(); c.moveTo(-13, 4); c.quadraticCurveTo(-13, -46, 0, -52); c.quadraticCurveTo(13, -46, 13, 4); c.stroke(); c.beginPath(); c.arc(0, -16, 5, 0, TAU); c.fill(); });
    ring(24, 184, () => { c.lineWidth = 4.5; c.beginPath(); c.arc(0, -14, 14, 0.4, 4.6); c.stroke(); c.beginPath(); c.arc(9, -36, 5, 0, TAU); c.fill(); });
    c.beginPath(); c.arc(0, 0, 11, 0, TAU); c.fill();
    t = toTexture(el, false); return t;
  };
})();
