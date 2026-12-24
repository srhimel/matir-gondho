// Houses, school, market and fair structures.
import * as THREE from 'three';
import { rng, TAU, lerp } from '../core/util.ts';
import { Model, model, type V3 } from './kit.ts';
import { FIRE, GLOW, picture } from './materials.ts';
import { alponaTexture, signTexture, type TexName } from './textures.ts';

export const WOOD = '#7b5234', BAMBOO = '#c2a45f', MUD = '#c79a6b', TIN = '#aab4b6', GREEN = '#2f6b4f';

/** Hipped or gabled roof with a slight sag, eaves at y = 0. */
export function roof(m: Model, w: number, d: number, h: number, o: { t: TexName; c: string; c2?: string; ridge?: number; p?: V3; r?: V3; thick?: number }) {
  const ridge = o.ridge ?? w, pos: number[] = [], uv: number[] = [], idx: number[] = [], N = 5, th = o.thick ?? 0.05;
  const face = (hw0: number, hw1: number, dz: number, turn: number, dz1: number) => {
    for (const under of [0, 1]) {
      const b = pos.length / 3, slope = Math.hypot(dz - dz1, h);
      for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
        const t = i / N, x = lerp(hw0, hw1, t) * ((j / N) * 2 - 1), y = h * Math.pow(t, 1.12) - under * th, z = lerp(dz, dz1, t), c = Math.cos(turn), s = Math.sin(turn);
        pos.push(x * c + z * s, y, -x * s + z * c); uv.push(x * 0.42, t * slope * 0.42);
      }
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = b + i * (N + 1) + j, e = a + N + 1; under ? idx.push(a, e, a + 1, a + 1, e, e + 1) : idx.push(a, a + 1, e, a + 1, e + 1, e); }
    }
  };
  face(w / 2, ridge / 2, d / 2, 0, 0); face(w / 2, ridge / 2, d / 2, Math.PI, 0);
  if (ridge < w) { face(d / 2, 0, w / 2, Math.PI / 2, ridge / 2); face(d / 2, 0, w / 2, -Math.PI / 2, ridge / 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const [px, py, pz] = o.p ?? [0, 0, 0];
  m.add(g, { t: o.t, c: o.c, c2: o.c2 ?? o.c, uv: 0, p: o.p, r: o.r, ao: 0.1 });
  if (!o.r) m.pole([px - ridge / 2 - 0.05, py + h + 0.02, pz], [px + ridge / 2 + 0.05, py + h + 0.02, pz], o.t === 'thatch' ? 0.16 : 0.07, { t: o.t === 'thatch' ? 'thatch' : 'plain', c: o.t === 'thatch' ? '#a98c50' : '#8d9698', seg: 7 });
}
function door(m: Model, x: number, y: number, z: number, w = 0.95, h = 1.75, c = GREEN, open = false) {
  m.box(w + 0.18, h + 0.1, 0.1, { p: [x, y + h / 2 + 0.05, z], c: WOOD, t: 'wood' });
  m.box(w, h, 0.06, { p: [x, y + h / 2, z + 0.035], c: '#2a1c14' });
  if (open) m.box(w * 0.5, h, 0.05, { p: [x - w * 0.62, y + h / 2, z + 0.24], r: [0, -1.9, 0], c, t: 'wood' });
  for (const s of open ? [1] : [-1, 1]) { m.box(w / 2 - 0.02, h - 0.03, 0.05, { p: [x + (s * w) / 4, y + h / 2, z + 0.06], c, t: 'wood', uv: 1.5 }); m.box(w / 2 - 0.16, h * 0.32, 0.02, { p: [x + (s * w) / 4, y + h * 0.72, z + 0.09], c: '#3b7d5e' }); m.box(w / 2 - 0.16, h * 0.32, 0.02, { p: [x + (s * w) / 4, y + h * 0.28, z + 0.09], c: '#3b7d5e' }); }
  m.box(0.16, 0.03, 0.04, { p: [x + 0.05, y + h * 0.5, z + 0.1], c: '#5b5750' });
}
function windowBars(m: Model, x: number, y: number, z: number, w = 0.7, h = 0.75, c = GREEN, glow = true) {
  m.box(w + 0.16, h + 0.16, 0.08, { p: [x, y, z], c: WOOD, t: 'wood' });
  glow ? m.extra(new THREE.PlaneGeometry(w, h), GLOW, [x, y, z + 0.045]) : m.box(w, h, 0.02, { p: [x, y, z + 0.04], c: '#1f1712' });
  for (let i = 1; i < 6; i++) m.cyl(0.013, 0.013, h, { p: [x - w / 2 + (i * w) / 6, y, z + 0.06], c: '#4a3a2c', seg: 5 });
  for (const s of [-1, 1]) m.box(w / 2, h, 0.035, { p: [x + s * w * 0.74, y, z + 0.13], r: [0, s * -0.42, 0], c, t: 'wood' });
}
const board = (t: THREE.Texture, w: number, h: number) => [new THREE.BoxGeometry(w, h, 0.05), picture(t)] as const;

export function mudHouse(o: { w?: number; d?: number; h?: number; roof?: 'tin' | 'thatch'; wall?: string; band?: string; alpona?: boolean; veranda?: boolean; seed?: number; door?: string } = {}) {
  const w = o.w ?? 7.6, d = o.d ?? 4.2, h = o.h ?? 2.35, m = new Model(), k = rng(o.seed ?? 1), wall = o.wall ?? MUD, ver = o.veranda ?? true, fd = d / 2, vd = ver ? 1.5 : 0.35;
  // plinth, wall, painted band at the base
  m.soft(w + 0.7, 0.62, d + 0.5 + vd, { p: [0, 0.09, vd / 2], c: '#9b6f4a', c2: '#c89d70', t: 'mud', uv: 0.55, b: 0.12, ao: 0.25 });
  m.soft(w, h, d, { p: [0, 0.4 + h / 2, 0], c: wall, c2: '#dcb68a', t: 'mud', uv: 0.5, b: 0.07, ao: 0.3 });
  m.soft(w + 0.06, 0.5, d + 0.06, { p: [0, 0.64, 0], c: o.band ?? '#8a4f36', t: 'mud', uv: 0.5, b: 0.05, ao: 0.1 });
  if (o.alpona) { const a = picture(alponaTexture(), { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), pl = new THREE.PlaneGeometry(1, 1); for (const s of [-1, 1]) m.extra(pl, a, [s * w * 0.155, 1.72, fd + 0.02], [0, 0, 0], 0.62); m.extra(pl, a, [0, 0.415, fd + 0.95], [-Math.PI / 2, 0, 0], 1.0); }
  door(m, 0, 0.4, fd + 0.02, 0.95, 1.75, o.door ?? GREEN, true);
  for (const s of [-1, 1]) windowBars(m, s * w * 0.31, 1.55, fd + 0.02, 0.72, 0.75, o.door ?? GREEN);
  windowBars(m, 0, 1.6, -fd - 0.02, 0.7, 0.7, o.door ?? GREEN, false);
  if (ver) {
    for (let i = 0; i < 4; i++) { const x = -w / 2 + 0.25 + (i * (w - 0.5)) / 3; m.pole([x, 0.35, fd + vd - 0.2], [x + k.range(-0.04, 0.04), h + 0.24, fd + vd - 0.2], 0.065, { t: 'wood', c: '#6d4a30', c2: '#8d6442' }); }
    m.pole([-w / 2 - 0.2, h + 0.22, fd + vd - 0.2], [w / 2 + 0.2, h + 0.22, fd + vd - 0.2], 0.055, { t: 'wood', c: WOOD });
  }
  const R = { t: o.roof ?? 'tin', c: o.roof === 'thatch' ? '#a4864b' : '#98a4a8', c2: o.roof === 'thatch' ? '#c9ab68' : '#c3cbcb', thick: o.roof === 'thatch' ? 0.22 : 0.05 } as const;
  roof(m, w + 1.2, d + 1.5, 1.6, { ...R, ridge: w * 0.52, p: [0, h + 0.36, -0.1] });
  if (ver) { // lean-to over the veranda
    const vw = w + 1.1; const g = new THREE.BoxGeometry(vw, 0.05, 1.55, 12, 1, 3); m.add(g, { t: R.t, c: R.c, c2: R.c2, uv: 0.42, p: [0, h + 0.3, fd + vd - 0.42], r: [0.3, 0, 0], ao: 0 });
  }
  return m;
}
export const kitchen = () => model((m) => { // রান্নাঘর, open on the courtyard side
  m.soft(4, 0.36, 3.2, { p: [0, 0.02, 0], c: '#a5774f', c2: '#c89d70', t: 'mud', uv: 0.6, b: 0.1 });
  m.soft(3.6, 1.7, 0.2, { p: [0, 1.02, -1.35], c: MUD, t: 'mud', uv: 0.5, b: 0.06, paint: (x, y, z, c) => { const s = Math.max(0, 1 - Math.hypot(x + 0.8, y - 1.2) / 1.1); c.multiplyScalar(1 - s * 0.62); } });
  m.soft(0.2, 1.7, 2.6, { p: [1.75, 1.02, -0.1], c: MUD, t: 'mud', uv: 0.5, b: 0.06 });
  m.box(0.05, 1, 1.6, { p: [-1.75, 0.7, -0.5], t: 'weave', c: BAMBOO, uv: 1 });
  for (const [x, z] of [[-1.75, 1.25], [1.75, 1.25], [-1.75, -1.3]]) m.pole([x, 0.1, z], [x, 2.05, z], 0.06, { t: 'ringbark', c: BAMBOO });
  roof(m, 4.7, 4, 1.15, { t: 'thatch', c: '#8d7341', c2: '#c0a263', ridge: 2.2, thick: 0.2, p: [0, 1.95, -0.1] });
  m.use(clayStove(), [-0.8, 0.18, -0.65]); m.use(waterPot(), [1.1, 0.2, -0.9]); m.use(waterPot('#7c7f84'), [1.35, 0.2, -0.35], undefined, 0.8);
  m.box(1.2, 0.04, 0.3, { p: [0.8, 1.35, -1.1], c: WOOD, t: 'wood' });
  for (let i = 0; i < 4; i++) m.cyl(0.07, 0.08, 0.16, { p: [0.4 + i * 0.26, 1.45, -1.1], c: ['#c9c6bd', '#8e3b2b', '#d6a13a', '#a8b2b4'][i], seg: 9 });
  for (let i = 0; i < 11; i++) m.pole([-1.4 + (i % 4) * 0.1, 0.24 + Math.floor(i / 4) * 0.1, 0.1], [-1.4 + (i % 4) * 0.1, 0.24 + Math.floor(i / 4) * 0.1, 1.05], 0.045, { t: 'bark', c: '#7a583c', seg: 5 });
});
export const clayStove = (lit = true) => model((m) => { // মাটির চুলা
  m.lathe([[0.5, 0], [0.47, 0.2], [0.4, 0.3], [0.27, 0.32], [0.23, 0.26], [0.2, 0.08], [0, 0.06]], { c: '#8c5b3b', c2: '#b88358', t: 'mud', uv: 1, seg: 14 });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; m.ball(0.07, { p: [Math.cos(a) * 0.29, 0.34, Math.sin(a) * 0.29], c: '#9c6b47', seg: 7 }); }
  m.box(0.2, 0.17, 0.1, { p: [0, 0.09, 0.45], c: '#1c0f0a' });
  if (lit) { for (let i = 0; i < 5; i++) m.extra(new THREE.ConeGeometry(0.05, 0.2, 5), FIRE, [Math.cos(i * 1.3) * 0.09, 0.2, Math.sin(i * 1.3) * 0.09]); m.extra(new THREE.PlaneGeometry(0.16, 0.12), FIRE, [0, 0.09, 0.505]); }
  for (let i = -1; i <= 1; i++) m.pole([i * 0.05, 0.05, 0.4], [i * 0.12, 0.03, 0.95], 0.026, { t: 'bark', c: '#6d4a30' });
  m.lathe([[0, 0.36], [0.2, 0.38], [0.3, 0.5], [0.28, 0.62], [0.2, 0.68], [0.24, 0.72]], { c: '#33302e', c2: '#7c7d7c', seg: 14 }); m.lathe([[0.22, 0.71], [0.12, 0.76], [0, 0.77]], { c: '#9aa0a1', seg: 12 });
});
export const waterPot = (c = '#a5502f') => model((m) => m.lathe([[0, 0], [0.13, 0.01], [0.24, 0.13], [0.25, 0.26], [0.17, 0.38], [0.09, 0.42], [0.09, 0.47], [0.14, 0.51], [0.12, 0.52], [0.07, 0.46], [0, 0.4]], { c, c2: new THREE.Color(c).lerp(new THREE.Color('#ffd9a8'), 0.3), seg: 16, ao: 0.2 })); // কলসি

export const cowshed = () => model((m) => { // গোয়ালঘর
  m.soft(6.4, 0.3, 4.2, { p: [0, 0, 0], c: '#8f6847', c2: '#b48760', t: 'mud', uv: 0.6, b: 0.1 });
  m.box(6, 1.5, 0.08, { p: [0, 0.9, -1.8], t: 'weave', c: '#a88c4e', c2: BAMBOO, uv: 0.9 });
  for (const s of [-1, 1]) m.box(0.08, 1.5, 3.4, { p: [s * 3, 0.9, -0.1], t: 'weave', c: '#a88c4e', c2: BAMBOO, uv: 0.9 });
  for (const x of [-3, -1, 1, 3]) for (const z of [-1.8, 1.7]) m.pole([x, 0, z], [x, 2.15, z], 0.075, { t: 'ringbark', c: '#a08748', c2: BAMBOO });
  for (const y of [0.55, 0.95]) for (const [a, b] of [[-3, -1], [1, 3]]) m.pole([a, y, 1.7], [b, y, 1.7], 0.045, { t: 'ringbark', c: BAMBOO });
  roof(m, 7.3, 5.2, 1.5, { t: 'thatch', c: '#8f7643', c2: '#c4a664', ridge: 4, thick: 0.24, p: [0, 2.1, -0.05] });
  m.soft(4.6, 0.42, 0.62, { p: [0, 0.34, -1.35], c: '#94633f', t: 'mud', b: 0.08 }); m.soft(4.3, 0.2, 0.42, { p: [0, 0.54, -1.35], c: '#a8a04e', t: 'thatch', b: 0.08, uv: 2 }); // feeding trough
  for (let i = 0; i < 3; i++) m.soft(0.9, 0.12, 0.7, { p: [-1.8 + i * 1.7, 0.17, 0.3], c: '#c2a75d', t: 'thatch', uv: 2, b: 0.05 });
});
export const cowshedGate = () => model((m) => { for (const y of [0.4, 0.75, 1.1]) m.pole([0, y, 0], [1.95, y, 0], 0.045, { t: 'ringbark', c: BAMBOO }); for (const x of [0.05, 1, 1.9]) m.pole([x, 0.2, 0.05], [x, 1.25, 0.05], 0.04, { t: 'ringbark', c: '#a08748' }); });
export const haystack = () => model((m) => { m.lathe([[1.55, -0.1], [1.75, 0.4], [1.8, 1.1], [1.5, 1.9], [0.8, 2.7], [0.12, 3.3], [0, 3.32]], { t: 'thatch', c: '#a88743', c2: '#dcc077', uv: 0.6, seg: 18 }); m.pole([0, 3, 0], [0, 3.9, 0], 0.05, { t: 'ringbark', c: BAMBOO }); const k = rng(4); for (let i = 0; i < 60; i++) { const a = k() * TAU, y = k.range(0.1, 2.4), R = 1.82 - Math.max(0, y - 1) * 0.6; m.pole([Math.cos(a) * R, y, Math.sin(a) * R], [Math.cos(a) * (R + 0.16), y - 0.3, Math.sin(a) * (R + 0.16)], 0.012, { c: '#e0c884', seg: 3 }); } });
export const coop = () => model((m) => { // মুরগির খোঁয়াড়
  for (const x of [-0.6, 0.6]) for (const z of [-0.4, 0.4]) m.pole([x, 0, z], [x, 0.5, z], 0.04, { t: 'wood', c: WOOD });
  m.box(1.4, 0.72, 0.95, { p: [0, 0.7, 0], t: 'weave', c: '#a88c4e', c2: BAMBOO, uv: 1.6 }); m.box(0.4, 0.42, 0.03, { p: [-0.2, 0.62, 0.48], c: '#20140d' }); m.box(0.4, 0.44, 0.03, { p: [0.24, 0.62, 0.5], c: WOOD, t: 'wood' });
  roof(m, 1.75, 1.35, 0.42, { t: 'thatch', c: '#8f7643', c2: '#c4a664', p: [0, 1.05, 0], thick: 0.1 }); m.box(0.3, 0.03, 1, { p: [-0.2, 0.22, 0.9], r: [0.5, 0, 0], c: WOOD, t: 'wood' });
});
export const tubeWell = () => model((m) => { // নলকূপ (the handle is separate so it can pump)
  m.cyl(1.25, 1.2, 0.18, { p: [0, 0.05, 0.25], c: '#97948b', c2: '#b9b5aa', t: 'plaster', seg: 20 }); m.box(0.3, 0.12, 1.4, { p: [0, 0.03, 1.9], c: '#8f8c84', t: 'plaster' });
  m.cyl(0.1, 0.1, 0.55, { p: [0, 0.4, 0], c: '#24563f', seg: 12 }); m.cyl(0.13, 0.13, 0.06, { p: [0, 0.68, 0], c: '#1d4a36', seg: 12 }); m.cyl(0.105, 0.12, 0.42, { p: [0, 0.9, 0], c: '#2b6b4e', seg: 12 }); m.cyl(0.14, 0.12, 0.06, { p: [0, 1.13, 0], c: '#1d4a36', seg: 12 });
  m.tube([[0, 0.92, 0.08, 0.05, 0.05], [0, 0.94, 0.26, 0.05, 0.05], [0, 0.86, 0.36, 0.045, 0.045], [0, 0.76, 0.38, 0.045, 0.045]], { c: '#2b6b4e', ref: [1, 0, 0] }); m.box(0.05, 0.26, 0.1, { p: [0, 1.24, -0.06], c: '#1d4a36' });
});
export const tubeWellHandle = () => model((m) => { m.tube([[0, 0, 0.1, 0.022, 0.022], [0, 0.03, -0.2, 0.022, 0.022], [0, -0.1, -0.55, 0.02, 0.02], [0, -0.42, -0.82, 0.026, 0.026]], { c: '#2b6b4e', c2: '#3f8a66', ref: [1, 0, 0] }); m.cyl(0.015, 0.015, 0.2, { p: [0, -0.07, 0.07], c: '#777' }); });

export const school = () => model((m) => {
  m.box(22.6, 0.6, 8.4, { p: [0, 0.1, 0.8], c: '#8d8478', c2: '#a89e8f', t: 'plaster', uv: 0.4 }); m.box(21.6, 3.1, 5.6, { p: [0, 1.95, 0], c: '#d8a94a', c2: '#e9c673', t: 'plaster', uv: 0.3, ao: 0.25 }); m.box(21.7, 0.7, 5.7, { p: [0, 0.75, 0], c: '#8d3c2a', t: 'plaster', uv: 0.4 });
  for (let i = 0; i < 9; i++) { const x = -10.4 + i * 2.6; m.box(0.34, 2.9, 0.34, { p: [x, 1.85, 4.3], c: '#e4d7b6', c2: '#f1e8cf', t: 'plaster' }); m.box(0.46, 0.18, 0.46, { p: [x, 3.2, 4.3], c: '#8d3c2a' }); }
  m.box(21.8, 0.3, 0.3, { p: [0, 3.42, 4.3], c: '#e4d7b6', t: 'plaster' });
  for (const x of [-7.2, 0, 7.2]) { door(m, x, 0.4, 2.84, 1.2, 2.1, '#2c5f7c'); for (const s of [-1, 1]) windowBars(m, x + s * 2.1, 1.85, 2.84, 1, 1.05, '#2c5f7c', false); }
  roof(m, 23.6, 7.2, 2, { t: 'tin', c: '#8f5b48', c2: '#b0806a', p: [0, 3.55, -0.2] }); m.add(new THREE.BoxGeometry(23.4, 0.06, 2.7, 20, 1, 3), { t: 'tin', c: '#8f5b48', c2: '#a87662', uv: 0.42, p: [0, 3.62, 3.75], r: [0.16, 0, 0], ao: 0 });
  m.extra(...board(signTexture([{ text: 'শিমুলতলী সরকারি প্রাথমিক বিদ্যালয়', size: 74 }, { text: 'স্থাপিত ১৯৫৪', size: 46, color: '#ffe08a' }], { w: 1200, h: 230, bg: '#1d4f3d', border: '#f3e6bf' }), 8.4, 1.5), [0, 4.35, 4.15], [-0.12, 0, 0]);
});
export const flagpole = () => model((m) => { m.cyl(0.7, 0.55, 0.4, { p: [0, 0.15, 0], c: '#b9b5aa', t: 'plaster', seg: 12 }); m.pole([0, 0.2, 0], [0, 6, 0], 0.05, { c: '#d9d9d4', r2: 0.03 }); const g = new THREE.PlaneGeometry(1.5, 0.9, 10, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 4) * 0.07); m.add(g, { p: [0.79, 5.5, 0], c: '#0f6b45', t: 'cloth', uv: 0, ao: 0 }); for (const s of [-1, 1]) { const q = new THREE.CircleGeometry(0.29, 20), a = q.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, s * 0.012 + Math.sin((a.getX(i) - 0.07) * 4) * 0.07 * s); m.add(q, { p: [0.72, 5.5, 0], r: [0, s < 0 ? Math.PI : 0, 0], c: '#d5202c', ao: 0 }); } });
export const schoolBench = () => model((m) => { m.box(2, 0.05, 0.36, { p: [0, 0.72, 0], c: WOOD, c2: '#93663f', t: 'wood' }); m.box(2, 0.05, 0.26, { p: [0, 0.42, 0.5], c: WOOD, t: 'wood' }); for (const x of [-0.85, 0.85]) { m.box(0.07, 0.72, 0.3, { p: [x, 0.36, 0], c: '#6d4a30', t: 'wood' }); m.box(0.07, 0.42, 0.22, { p: [x, 0.21, 0.5], c: '#6d4a30', t: 'wood' }); } });
export const blackboard = () => model((m) => { m.extra(...board(signTexture([{ text: 'আজকের পড়া', size: 60, color: '#f3f0e2' }, { text: 'আমার গ্রাম', size: 92, color: '#ffe9a8', font: 'Tiro Bangla' }], { w: 760, h: 440, bg: '#23312b', border: '#7b5234' }), 1.7, 1), [0, 1.35, 0], [-0.1, 0, 0]); for (const s of [-1, 1]) m.pole([s * 0.7, 0, 0.12], [s * 0.6, 1.95, -0.1], 0.03, { t: 'wood', c: WOOD }); m.pole([0, 0, -0.6], [0, 1.8, -0.1], 0.03, { t: 'wood', c: WOOD }); });

export const teaStall = () => model((m) => { // চায়ের দোকান
  m.soft(3.9, 0.3, 3, { p: [0, 0.02, -0.3], c: '#a5774f', c2: '#c0946a', t: 'mud', b: 0.1 }); m.box(3.4, 1.9, 0.07, { p: [0, 1.1, -1.5], t: 'weave', c: '#a88c4e', c2: BAMBOO }); for (const s of [-1, 1]) m.box(0.07, 1.9, 1.7, { p: [s * 1.7, 1.1, -0.65], t: 'weave', c: '#a88c4e', c2: BAMBOO });
  for (const x of [-1.7, 1.7]) for (const z of [-1.5, 0.2, 1.6]) m.pole([x, 0, z], [x, z > 1 ? 2.1 : 2.4, z], 0.06, { t: 'ringbark', c: BAMBOO });
  m.add(new THREE.BoxGeometry(4.4, 0.05, 4.2, 10, 1, 4), { t: 'tin', c: '#8a9498', c2: '#bcc4c4', uv: 0.42, p: [0, 2.42, 0], r: [0.13, 0, 0], ao: 0 });
  m.soft(3, 0.8, 0.6, { p: [0, 0.55, 0.15], c: '#a87548', t: 'mud', b: 0.05 }); m.box(3.15, 0.06, 0.72, { p: [0, 0.98, 0.15], c: WOOD, t: 'wood' });
  m.use(kettle(), [-0.95, 1.13, 0.1]); m.lathe([[0.24, 0], [0.22, 0.16], [0.14, 0.17]], { p: [-0.95, 1, 0.1], c: '#8c5b3b', t: 'mud' });
  for (let i = 0; i < 4; i++) { const x = -0.3 + i * 0.32; m.cyl(0.11, 0.11, 0.24, { p: [x, 1.13, 0], c: ['#d9a34a', '#c77f3a', '#e6cf94', '#b1552f'][i], c2: '#f0e2c0', seg: 12 }); m.cyl(0.09, 0.09, 0.05, { p: [x, 1.27, 0], c: '#b5402b', seg: 12 }); }
  for (let i = 0; i < 5; i++) m.cyl(0.028, 0.04, 0.09, { p: [-0.5 + i * 0.12, 1.06, 0.35], c: '#c98a4a', c2: '#f3efe2', seg: 8 });
  for (let i = 0; i < 6; i++) m.box(0.2, 0.4 + (i % 2) * 0.1, 0.05, { p: [-1.2 + i * 0.45, 1.85, -1.42], c: ['#d5422d', '#e8b636', '#2f7a5b', '#e9e1c8', '#3a6ea5', '#d97a2a'][i] });
  for (let i = 0; i < 6; i++) m.tube([[1.25 + (i % 3) * 0.05, 2.1, 0.55, 0.012, 0.012], [1.2 + (i % 3) * 0.12, 1.75, 0.6 + (i % 2) * 0.06, 0.035, 0.035], [1.2 + (i % 3) * 0.14, 1.55, 0.6, 0.01, 0.01]], { c: '#e3c33c', seg: 5 });
  m.extra(...board(signTexture([{ text: 'কালাম টি স্টল', size: 96, color: '#fff3c9', font: 'Galada' }, { text: 'এখানে ভালো চা পাওয়া যায়', size: 40, color: '#ffd86b' }], { w: 900, h: 230, bg: '#a8301f', border: '#f2b632' }), 3, 0.72), [0, 2.52, 2.17], [-0.1, 0, 0]);
});
export const kettle = () => model((m) => { m.lathe([[0, 0], [0.15, 0.01], [0.17, 0.1], [0.12, 0.2], [0.07, 0.23], [0.02, 0.26], [0, 0.27]], { c: '#55585a', c2: '#c4c8c8', seg: 14 }); m.tube([[0.14, 0.1, 0, 0.03, 0.03], [0.24, 0.17, 0, 0.022, 0.022], [0.29, 0.24, 0, 0.018, 0.018]], { c: '#a4a8a8' }); m.tube([[-0.1, 0.2, 0, 0.012, 0.012], [-0.08, 0.34, 0, 0.012, 0.012], [0.08, 0.34, 0, 0.012, 0.012], [0.1, 0.2, 0, 0.012, 0.012]], { c: '#3a3230', seg: 5 }); });
export const bench = (w = 1.7) => model((m) => { m.box(w, 0.06, 0.32, { p: [0, 0.44, 0], c: WOOD, c2: '#93663f', t: 'wood', uv: 1.4 }); for (const s of [-1, 1]) for (const z of [-0.1, 0.1]) m.pole([s * w * 0.4, 0, z * 1.4], [s * w * 0.4, 0.43, z], 0.03, { t: 'wood', c: '#6d4a30' }); });

type Goods = 'vegetable' | 'fish' | 'spice' | 'pottery' | 'grocery' | 'cloth' | 'toy' | 'sweet';
export const marketStall = (kind: Goods = 'vegetable', seed = 1) => model((m) => {
  const k = rng(seed), roofC = { vegetable: '#7c8a4a', fish: '#5f7f8f', spice: '#b1552f', pottery: '#a88c4e', grocery: '#9a6b3a', cloth: '#a33a4a', toy: '#c8452f', sweet: '#d28f2a' }[kind];
  for (const x of [-1.5, 1.5]) for (const z of [-1.1, 1.1]) m.pole([x, 0, z], [x, z > 0 ? 2 : 2.3, z], 0.055, { t: 'ringbark', c: BAMBOO });
  const cv = new THREE.PlaneGeometry(3.6, 3, 8, 5), P = cv.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, -Math.sin(((P.getX(i) + 1.8) / 3.6) * Math.PI) * 0.14 + Math.sin(P.getY(i) * 5) * 0.02);
  m.add(cv, { t: 'cloth', c: roofC, uv: 0.6, p: [0, 2.24, 0.1], r: [-Math.PI / 2 + 0.14, 0, 0], ao: 0, paint: (x, _y, _z, c) => { if (Math.floor((x + 9) / 0.6) % 2) c.lerp(new THREE.Color('#efe3c4'), 0.75); } });
  m.box(3, 0.08, 1.5, { p: [0, 0.55, 0], c: WOOD, t: 'wood' }); for (const x of [-1.3, 1.3]) for (const z of [-0.6, 0.6]) m.pole([x, 0, z], [x, 0.55, z], 0.045, { t: 'wood', c: '#6d4a30' });
  const heap = (x: number, z: number, c: string, r: number, n = 14, s: V3 = [1, 1, 1]) => { m.cyl(0.3, 0.36, 0.1, { p: [x, 0.64, z], c: '#b08a4a', t: 'weave', uv: 3, seg: 12 }); for (let i = 0; i < n; i++) { const a = k() * TAU, d = Math.sqrt(k()) * 0.27; m.ball(r, { p: [x + Math.cos(a) * d, 0.7 + (0.27 - d) * 0.6, z + Math.sin(a) * d], s, r: [k() * 2, k() * 2, k() * 2], c, c2: new THREE.Color(c).offsetHSL(0, 0, 0.1), seg: 7 }); } };
  if (kind === 'vegetable') { heap(-1.05, 0.3, '#cf3a22', 0.075); heap(-0.35, 0.3, '#4a1f55', 0.075, 12, [0.8, 1.6, 0.8]); heap(0.35, 0.3, '#5f9a35', 0.06, 20, [0.6, 1.8, 0.6]); heap(1.05, 0.3, '#c9a25f', 0.08); heap(-0.7, -0.35, '#e3d9c0', 0.07); heap(0.05, -0.35, '#d97a1f', 0.07, 14, [0.7, 1.8, 0.7]); heap(0.8, -0.35, '#7aa83f', 0.13, 7); }
  if (kind === 'spice') for (let i = 0; i < 8; i++) { const x = -1.05 + (i % 4) * 0.7, z = i < 4 ? 0.32 : -0.32; m.cyl(0.26, 0.28, 0.12, { p: [x, 0.65, z], c: '#a58350', t: 'cloth' }); m.add(new THREE.ConeGeometry(0.25, 0.26, 14), { p: [x, 0.82, z], c: ['#e2a316', '#b8240f', '#7a4a22', '#efe6cf', '#c46a1c', '#5d6b2a', '#d8b870', '#3b2a1f'][i] }); }
  if (kind === 'fish') for (let i = 0; i < 16; i++) m.tube([[-0.17, 0, 0, 0.005, 0.02], [-0.06, 0, 0, 0.025, 0.05], [0.06, 0, 0, 0.02, 0.04], [0.14, 0, 0, 0.006, 0.012], [0.2, 0, 0, 0.004, 0.05]], { p: [-1.1 + (i % 6) * 0.42, 0.63 + (i % 2) * 0.03, -0.4 + Math.floor(i / 6) * 0.4], r: [0, k.range(-0.3, 0.3), 0], s: 1.25, c: '#7f8f96', c2: '#d7dfe0', ref: [0, 1, 0] });
  if (kind === 'pottery') for (let i = 0; i < 9; i++) m.use(waterPot(['#a5502f', '#8e4228', '#b8683d'][i % 3]), [-1.15 + (i % 5) * 0.56, i < 5 ? 0.59 : 0, i < 5 ? -0.1 : 1.1], undefined, k.range(0.7, 1));
  if (kind === 'grocery') { for (let i = 0; i < 5; i++) { m.soft(0.44, 0.5, 0.4, { p: [-1.1 + i * 0.55, 0.28, 1.05], c: '#c7a56e', t: 'cloth', b: 0.12, uv: 3 }); m.ball(0.17, { p: [-1.1 + i * 0.55, 0.5, 1.05], s: [1, 0.5, 1], c: ['#f4efe2', '#c47a2a', '#e8d9a8', '#8a5a30', '#f0b32e'][i] }); } for (let i = 0; i < 8; i++) m.cyl(0.1, 0.1, 0.3, { p: [-1.1 + i * 0.32, 0.74, -0.2], c: ['#d9a34a', '#c23b22', '#2f7a5b', '#e6cf94'][i % 4], seg: 10 }); m.lathe([[0.18, 0], [0.18, 0.5], [0.08, 0.6]], { p: [0.9, 0.59, 0.4], c: '#c99a1c', c2: '#e8c24a' }); }
  if (kind === 'cloth') for (let i = 0; i < 10; i++) m.soft(0.52, 0.1, 0.4, { p: [-1 + (i % 5) * 0.5, 0.65 + Math.floor(i / 5) * 0.11, 0], c: ['#c8351f', '#2f6b4f', '#e0a11b', '#35508a', '#9a3a6a', '#e9ddc0', '#7a2e2e', '#3c8a8a', '#d86f2a', '#5a3b7a'][i], t: i % 2 ? 'check' : 'cloth', b: 0.03 });
  if (kind === 'toy') { for (let i = 0; i < 6; i++) { m.cyl(0.02, 0.12, 0.14, { p: [-1.2 + i * 0.3, 0.67, 0.4], c: ['#d5422d', '#2f7a5b', '#e8b636'][i % 3], c2: '#f3e2b0', seg: 10 }); m.use(clayHorse(['#d5422d', '#e8b636', '#3a6ea5'][i % 3]), [-1.1 + i * 0.42, 0.59, -0.3], [0, 0.6, 0], 0.8); } for (let i = 0; i < 9; i++) { const a = i * 1.1; m.pole([-1 + i * 0.25, 1.9, 0.9], [-1 + i * 0.25, 1.5, 0.95], 0.008, { c: '#777' }); m.ball(0.12, { p: [-1 + i * 0.25, 1.42, 0.95], c: ['#e23a2e', '#f2b632', '#2f8fbf', '#3fa35a', '#d85a9a'][i % 5], s: [1, 1.15, 1] }); void a; } }
  if (kind === 'sweet') for (let i = 0; i < 6; i++) { m.cyl(0.24, 0.27, 0.06, { p: [-1.1 + (i % 3) * 1.05, 0.62, i < 3 ? 0.35 : -0.35], c: '#b9bdbd', seg: 14 }); for (let j = 0; j < 12; j++) { const a = k() * TAU, d = k() * 0.18; m.ball(0.055, { p: [-1.1 + (i % 3) * 1.05 + Math.cos(a) * d, 0.7, (i < 3 ? 0.35 : -0.35) + Math.sin(a) * d], c: ['#f6efe0', '#9a4a1c', '#e08a1a', '#f2d9a0', '#e8a83a', '#fff'][i], seg: 7 }); } }
});
export const clayHorse = (c = '#d5422d') => model((m) => { m.tube([[-0.12, 0.17, 0, 0.05, 0.06], [0.1, 0.17, 0, 0.05, 0.06], [0.17, 0.26, 0, 0.035, 0.04], [0.19, 0.34, 0, 0.035, 0.035], [0.27, 0.3, 0, 0.022, 0.022]], { c, ref: [0, 1, 0] }); for (const x of [-0.1, 0.09]) for (const z of [-0.035, 0.035]) m.cyl(0.022, 0.026, 0.15, { p: [x, 0.075, z], c, seg: 6 }); m.ball(0.02, { p: [0.2, 0.36, 0.03], c: '#f2e6c8', seg: 5 }); m.tube([[-0.16, 0.2, 0, 0.018, 0.018], [-0.2, 0.08, 0, 0.012, 0.012]], { c: '#f2b632' }); });

// ---------------------------------------------------------------- the fair (মেলা)
export function nagordola() { // returned as parts so the wheel can turn
  const frame = model((m) => { for (const z of [-0.8, 0.8]) { for (const s of [-1, 1]) m.pole([s * 1.7, 0, z], [0, 3.6, z], 0.09, { t: 'wood', c: '#6d4a30', c2: WOOD }); m.pole([-1.1, 1.25, z], [1.1, 1.25, z], 0.06, { t: 'wood', c: WOOD }); } m.pole([0, 3.55, -1], [0, 3.55, 1], 0.08, { t: 'wood', c: '#4d3625' }); for (const s of [-1, 1]) m.pole([s * 1.7, 0.1, -0.8], [s * 1.7, 0.1, 0.8], 0.07, { t: 'wood', c: WOOD }); });
  const wheel = model((m) => { for (const z of [-0.55, 0.55]) { for (let i = 0; i < 2; i++) { const a = (i / 2) * Math.PI + 0.78, x = Math.cos(a) * 2.5, y = Math.sin(a) * 2.5; m.pole([-x, -y, z], [x, y, z], 0.07, { t: 'wood', c: ['#c8351f', '#2f7a5b'][i] }); } for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78, b = a + TAU / 4; m.pole([Math.cos(a) * 1.6, Math.sin(a) * 1.6, z], [Math.cos(b) * 1.6, Math.sin(b) * 1.6, z], 0.045, { c: '#e8b636' }); } } for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; m.pole([Math.cos(a) * 2.5, Math.sin(a) * 2.5, -0.62], [Math.cos(a) * 2.5, Math.sin(a) * 2.5, 0.62], 0.05, { c: '#4d3625' }); } });
  const seat = (c: string) => model((m) => { for (const z of [-0.45, 0.45]) { m.pole([-0.35, -0.95, z], [0, 0, z], 0.025, { c: '#4d3625' }); m.pole([0.35, -0.95, z], [0, 0, z], 0.025, { c: '#4d3625' }); } m.box(0.85, 0.07, 0.95, { p: [0, -0.95, 0], c: WOOD, t: 'wood' }); for (const s of [-1, 1]) m.box(0.06, 0.42, 0.95, { p: [s * 0.42, -0.74, 0], c, t: 'wood' }); for (const s of [-1, 1]) m.box(0.85, 0.22, 0.05, { p: [0, -0.82, s * 0.47], c: '#e8b636', t: 'wood' }); });
  return { frame, wheel, seat, hub: 3.55, radius: 2.5 };
}
export const fairGate = () => model((m) => { for (const s of [-1, 1]) for (const z of [-0.25, 0.25]) m.pole([s * 2.4, 0, z], [s * 2.4, 3.6, z], 0.07, { t: 'ringbark', c: BAMBOO }); for (const s of [-1, 1]) m.box(0.3, 3.2, 0.7, { p: [s * 2.4, 1.6, 0], c: '#c8351f', c2: '#e8752a', t: 'cloth', uv: 2 }); m.extra(...board(signTexture([{ text: 'শিমুলতলী পৌষ মেলা', size: 118, color: '#fff3c9', font: 'Galada' }, { text: 'সবাইকে স্বাগতম', size: 50, color: '#ffd86b' }], { w: 1200, h: 290, bg: '#8f1f2b', border: '#f2b632' }), 5.4, 1.3), [0, 3.75, 0]); for (let i = 0; i < 26; i++) { const x = -2.4 + i * 0.192; m.add(new THREE.ConeGeometry(0.11, 0.24, 3), { p: [x, 2.98 - Math.sin((i / 25) * Math.PI) * 0.3, 0.05], r: [Math.PI, 0, 0], c: ['#e23a2e', '#f2b632', '#2f8f5f', '#3a7fbf', '#f3e6c8'][i % 5] }); } });
export const balloonBoard = (balloons = true) => model((m) => { m.box(2.2, 1.5, 0.06, { p: [0, 1.35, 0], c: '#35508a', t: 'wood' }); for (const s of [-1, 1]) m.pole([s, 0, -0.1], [s, 2.2, -0.04], 0.05, { t: 'ringbark', c: BAMBOO }); if (balloons) for (let i = 0; i < 28; i++) m.ball(0.1, { p: [-0.9 + (i % 7) * 0.3, 0.85 + Math.floor(i / 7) * 0.33, 0.1], s: [1, 1.15, 1], c: ['#e23a2e', '#f2b632', '#3fa35a', '#d85a9a', '#f3f0e6'][i % 5], seg: 9 }); });
export const ringToss = () => model((m) => { for (let s = 0; s < 3; s++) m.box(2.4, 0.3 + s * 0.3, 0.5, { p: [0, (0.3 + s * 0.3) / 2, -s * 0.5], c: ['#c8351f', '#e8b636', '#2f7a5b'][s], t: 'cloth', uv: 2 }); for (let i = 0; i < 9; i++) { const s = Math.floor(i / 3), x = -0.8 + (i % 3) * 0.8, y = 0.3 + s * 0.3; [() => m.use(clayHorse(), [x, y, -s * 0.5], undefined, 0.9), () => m.lathe([[0.05, 0], [0.06, 0.18], [0.02, 0.26], [0.025, 0.3]], { p: [x, y, -s * 0.5], c: '#2f8f5f' }), () => m.cyl(0.08, 0.08, 0.16, { p: [x, y + 0.08, -s * 0.5], c: '#e9ddc0' })][i % 3](); } });
export const ghat = () => model((m) => { for (let i = 0; i < 7; i++) m.box(3.4, 0.24, 0.55, { p: [0, 0.02 - i * 0.24, i * 0.5], c: '#8e6a55', c2: '#b28a70', t: 'plaster', uv: 1 }); for (const s of [-1, 1]) m.box(0.4, 0.7, 2.6, { p: [s * 1.9, -0.1, 0.8], c: '#94705a', c2: '#c09a80', t: 'plaster' }); }); // stepped pond landing
export const jetty = () => model((m) => { for (let i = 0; i < 14; i++) m.box(0.42, 0.06, 1.7, { p: [i * 0.45, 0.12, 0], c: i % 3 ? WOOD : '#8c6242', t: 'wood', ao: 0 }); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) m.pole([i * 1.45, -2.4, s * 0.8], [i * 1.45, 0.55, s * 0.8], 0.07, { t: 'ringbark', c: '#8f7a45' }); });
export const bambooBridge = (len = 9) => model((m) => { // সাঁকো
  const n = 5; for (let i = 0; i <= n; i++) { const x = -len / 2 + (i * len) / n; m.pole([x, -2, -0.5], [x, 1.7, 0.42], 0.055, { t: 'ringbark', c: '#a08748' }); m.pole([x, -2, 0.5], [x, 1.15, -0.4], 0.055, { t: 'ringbark', c: '#a08748' }); }
  for (const z of [-0.12, 0, 0.12]) m.pole([-len / 2 - 0.5, 0.42, z], [len / 2 + 0.5, 0.42, z], 0.06, { t: 'ringbark', c: BAMBOO }); m.pole([-len / 2 - 0.3, 1.32, 0.3], [len / 2 + 0.3, 1.32, 0.3], 0.04, { t: 'ringbark', c: BAMBOO });
});
export const fence = (len = 2) => model((m) => { const n = Math.round(len / 0.2), k = rng(5); for (let i = 0; i <= n; i++) m.pole([(i * len) / n, -0.05, 0], [(i * len) / n + k.range(-0.03, 0.03), k.range(0.78, 0.98), 0], 0.022, { t: 'ringbark', c: i % 4 ? BAMBOO : '#94803f', seg: 5 }); for (const y of [0.3, 0.68]) m.pole([0, y, 0.03], [len, y, 0.03], 0.026, { t: 'ringbark', c: '#a89050', seg: 5 }); });
export const banyanSeat = () => model((m) => { m.cyl(3.2, 3.05, 0.55, { p: [0, 0.15, 0], c: '#8e6a55', c2: '#b8917a', t: 'plaster', uv: 0.8, seg: 28 }); m.cyl(3.15, 3.15, 0.08, { p: [0, 0.45, 0], c: '#c7a088', t: 'plaster', seg: 28 }); });

/** Raju's room: the set for the opening of Mission 1. Open on the camera side. */
export const rajuRoom = () => model((m) => {
  m.soft(5.4, 0.24, 4.6, { p: [0, -0.12, 0], c: '#a5774f', c2: '#c89d70', t: 'mud', b: 0.05 }); m.box(5.4, 2.7, 0.16, { p: [0, 1.35, -2.3], c: '#b98c62', c2: '#d8b186', t: 'mud', uv: 0.5 }); m.box(0.16, 2.7, 4.6, { p: [2.7, 1.35, 0], c: '#b98c62', c2: '#d0a87c', t: 'mud', uv: 0.5 }); m.box(0.16, 2.7, 4.6, { p: [-2.7, 1.35, 0], c: '#b98c62', c2: '#d0a87c', t: 'mud', uv: 0.5 }); for (let i = -2; i <= 2; i++) m.pole([i * 1.2, 2.72, -2.3], [i * 1.2, 2.72, 2.3], 0.05, { t: 'ringbark', c: BAMBOO });
  windowBars(m, -0.9, 1.6, -2.2, 0.95, 0.95, GREEN, true); door(m, 1.5, 0, -2.2);
  m.use(cot(), [-1.4, 0, -1.1]); m.use(trunkBox(), [1.9, 0, 0.6], [0, -Math.PI / 2, 0]); m.use(lantern(), [1.9, 0.5, 0.6]);
  m.box(1.3, 0.05, 0.3, { p: [0.4, 1.7, -2.05], c: WOOD, t: 'wood' }); for (let i = 0; i < 7; i++) m.box(0.06, 0.26, 0.19, { p: [0.0 + i * 0.075, 1.86, -2.05], c: ['#c8351f', '#2f6b4f', '#e0a11b', '#35508a'][i % 4] });
  m.pole([-2.6, 2.1, -1.95], [-2.0, 2.1, -2.2], 0.012, { c: '#cbb98a' }); m.add(new THREE.PlaneGeometry(0.45, 0.7), { p: [-2.3, 1.75, -2.06], r: [0, 0.4, 0], t: 'gamcha', uv: 1.6, ao: 0 });
});
export const cot = () => model((m) => { m.box(2, 0.1, 1.25, { p: [0, 0.45, 0], c: WOOD, t: 'wood' }); for (const x of [-0.92, 0.92]) for (const z of [-0.55, 0.55]) m.pole([x, 0, z], [x, x < 0 ? 0.95 : 0.7, z], 0.05, { t: 'wood', c: '#6d4a30' }); m.soft(1.9, 0.12, 1.15, { p: [0, 0.55, 0], c: '#c8b38a', t: 'check', b: 0.05, uv: 1.4 }); m.soft(0.42, 0.14, 0.7, { p: [-0.7, 0.66, 0], c: '#e9ddc0', t: 'cloth', b: 0.06 }); });
/** কাঁথা: a stitched quilt, folded over sleeping legs. */
export const quilt = () => model((m) => { const g = new THREE.BoxGeometry(1.15, 0.05, 1.2, 14, 1, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) + 0.15 * Math.exp(-(z * z) / 0.05) + 0.012 * Math.sin(x * 19) * Math.sin(z * 15) - 0.1 * Math.max(0, Math.abs(z) - 0.5) * 4); } g.computeVertexNormals(); m.add(g, { t: 'sari', c: '#b5482f', uv: 1.1, ao: 0 }); });
export const trunkBox = () => model((m) => { m.box(0.9, 0.42, 0.5, { p: [0, 0.23, 0], c: '#3d6a7a', c2: '#5b8c9b' }); m.box(0.94, 0.07, 0.54, { p: [0, 0.46, 0], c: '#35596a' }); for (const x of [-0.3, 0.3]) m.box(0.05, 0.5, 0.55, { p: [x, 0.25, 0], c: '#c9b26a' }); m.box(0.08, 0.1, 0.03, { p: [0, 0.38, 0.27], c: '#c9a13a' }); });
export const lantern = () => model((m) => { // হারিকেন
  m.cyl(0.1, 0.09, 0.07, { p: [0, 0.035, 0], c: '#7a2a20', seg: 14 }); m.lathe([[0.05, 0.07], [0.075, 0.13], [0.07, 0.21], [0.045, 0.25]], { c: '#e8dfc2' }); m.extra(new THREE.SphereGeometry(0.045, 8, 6), GLOW, [0, 0.15, 0], undefined, [1, 1.5, 1]); m.cyl(0.05, 0.03, 0.06, { p: [0, 0.29, 0], c: '#7a2a20', seg: 12 });
  for (const s of [-1, 1]) m.tube([[s * 0.085, 0.05, 0, 0.007, 0.007], [s * 0.095, 0.17, 0, 0.007, 0.007], [s * 0.05, 0.29, 0, 0.007, 0.007]], { c: '#8c4a35', seg: 5 }); m.tube([[-0.07, 0.29, 0, 0.004, 0.004], [-0.05, 0.4, 0, 0.004, 0.004], [0.05, 0.4, 0, 0.004, 0.004], [0.07, 0.29, 0, 0.004, 0.004]], { c: '#666', seg: 4 });
});
