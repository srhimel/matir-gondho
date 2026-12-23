// Trees, crops and plants of a Bangladeshi village.
import * as THREE from 'three';
import { rng, TAU } from '../core/util.ts';
import { Model, blade, crown, model, type Ring } from './kit.ts';

type Blob = [number, number, number, number];
const BARK = '#7a5c43';

function trunk(m: Model, h: number, r: number, lean: number, seed: number, o: { c?: string; flare?: number; top?: number } = {}) {
  const k = rng(seed), rings: Ring[] = [], n = 7, a = k() * TAU;
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = Math.sin(t * 2.6) * lean, q = r * (1 - t * (1 - (o.top ?? 0.5))) * (1 + (o.flare ?? 0.9) * Math.pow(1 - t, 5));
    rings.push([Math.cos(a) * w, t * h - 0.25, Math.sin(a) * w, q, q]);
  }
  m.tube(rings, { t: 'bark', c: '#5b432f', c2: o.c ?? BARK, uv: 1.2, seg: 9, ao: 0.25 });
  const e = rings[n]; return [e[0], e[1], e[2]] as const;
}
function branches(m: Model, base: readonly [number, number, number], to: Blob[], r: number) {
  for (const [x, y, z] of to) m.tube([[base[0], base[1] - 0.5, base[2], r, r], [(base[0] + x) / 2, (base[1] + y) / 2 - 0.1, (base[2] + z) / 2, r * 0.65, r * 0.65], [x, y - 0.1, z, r * 0.3, r * 0.3]], { t: 'bark', c: '#6a4e38', uv: 1.2, seg: 6, ao: 0 });
}

export function mangoTree(seed = 1, fruit = true) {
  const k = rng(seed), m = new Model(), h = k.range(2.1, 2.7), top = trunk(m, h, 0.27, 0.25, seed);
  const blobs: Blob[] = [[top[0], h + 1.5, top[2], 1.55]];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + k() * 0.6, d = k.range(1.3, 1.9); blobs.push([Math.cos(a) * d, h + k.range(0.4, 1.3), Math.sin(a) * d, k.range(1, 1.35)]); }
  branches(m, top, blobs.slice(1), 0.13);
  m.add(crown(blobs, 27, 0.5, k), { t: 'leaves', c: '#2f5a26', c2: '#7fa63f', uv: 0, ao: 0.3 });
  if (fruit) for (let i = 0; i < 20; i++) { const b = blobs[1 + (i % 6)], a = k() * TAU, q = k.range(0.35, 0.8), y = b[1] - b[3] * Math.sqrt(1 - q * q) * 0.86; const p = [b[0] + Math.cos(a) * b[3] * q, y - 0.12, b[2] + Math.sin(a) * b[3] * q] as const; m.ball(0.085, { p, s: [0.85, 1.25, 0.85], c: '#6f9a34', c2: '#d9b13a', seg: 7 }); }
  return m;
}
export function jackfruitTree(seed = 2) {
  const k = rng(seed), m = new Model(), top = trunk(m, 2.6, 0.24, 0.1, seed, { c: '#83684d' });
  const blobs: Blob[] = [[0, 4.9, 0, 1.2], [0.7, 3.9, 0.3, 1.25], [-0.7, 3.8, -0.2, 1.25], [0.1, 3.7, 0.8, 1.15], [0, 3.8, -0.8, 1.15]];
  branches(m, top, blobs.slice(1), 0.1);
  m.add(crown(blobs, 30, 0.42, k), { t: 'roundleaves', c: '#25501f', c2: '#5f8f35', uv: 0, ao: 0.3 });
  for (const [a, y] of [[0.4, 1.5], [2.2, 1.9], [4.4, 1.3], [5.4, 2.1]]) m.ball(0.2, { p: [Math.cos(a) * 0.34, y, Math.sin(a) * 0.34], s: [0.85, 1.35, 0.85], c: '#8a8a2e', c2: '#b5a83f', t: 'bark', uv: 4 });
  return m;
}
export function banyanTree(seed = 3) {
  const k = rng(seed), m = new Model(), top = trunk(m, 3.2, 0.95, 0.2, seed, { flare: 1.1, top: 0.75, c: '#8b745c' });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; m.tube([[Math.cos(a) * 0.6, 1.3, Math.sin(a) * 0.6, 0.2, 0.2], [Math.cos(a) * 1.05, 0.3, Math.sin(a) * 1.05, 0.2, 0.24], [Math.cos(a) * 1.9, -0.15, Math.sin(a) * 1.9, 0.07, 0.07]], { t: 'bark', c: '#6d5742', uv: 1 }); }
  const blobs: Blob[] = [[0, 6.6, 0, 2.5]];
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + k() * 0.3, d = k.range(2.9, 4); blobs.push([Math.cos(a) * d, k.range(4.3, 5.7), Math.sin(a) * d, k.range(1.6, 2.1)]); }
  branches(m, [top[0], top[1], top[2]], blobs.slice(1), 0.32);
  m.add(crown(blobs, 17, 0.62, k, 0.09), { t: 'roundleaves', c: '#274e24', c2: '#7d9f42', uv: 0, ao: 0.35 });
  for (let i = 0; i < 26; i++) { // hanging roots (ঝুরি)
    const a = k() * TAU, d = k.range(1.7, 4.4), x = Math.cos(a) * d, z = Math.sin(a) * d, grounded = i % 6 === 0, y0 = 4.4;
    m.tube([[x, y0, z, 0.05, 0.05], [x + k.range(-0.1, 0.1), y0 / 2, z, grounded ? 0.07 : 0.025, grounded ? 0.07 : 0.025], [x + k.range(-0.15, 0.15), grounded ? -0.2 : k.range(1.7, 2.7), z, grounded ? 0.12 : 0.008, grounded ? 0.12 : 0.008]], { t: 'bark', c: '#9a8468', seg: 5, ao: 0 });
  }
  return m;
}
export function flameTree(seed = 4) { // কৃষ্ণচূড়া
  const k = rng(seed), m = new Model(), top = trunk(m, 2.7, 0.25, 0.35, seed, { c: '#93806a' });
  const blobs: Blob[] = [[top[0], 4.5, top[2], 1.35]];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, d = k.range(1.6, 2.3); blobs.push([Math.cos(a) * d, k.range(3.7, 4.4), Math.sin(a) * d, k.range(0.95, 1.25)]); }
  branches(m, top, blobs.slice(1), 0.12);
  m.add(crown(blobs, 14, 0.44, k), { t: 'leaves', c: '#4a7a32', c2: '#7fae46', uv: 0, ao: 0.25 });
  m.add(crown(blobs.map(([x, y, z, r]) => [x, y + 0.18, z, r] as Blob), 17, 0.36, k), { t: 'blossom', c: '#b8240f', c2: '#ff5a22', uv: 0, ao: 0.2 });
  return m;
}
export function shimulTree(seed = 5) { // the silk-cotton the village is named after
  const k = rng(seed), m = new Model(), top = trunk(m, 5, 0.42, 0.15, seed, { c: '#a59684', flare: 1.3 });
  const blobs: Blob[] = [[top[0], 7.8, top[2], 1.4]];
  for (let l = 0; l < 3; l++) for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + l, d = 2.5 - l * 0.7; blobs.push([Math.cos(a) * d, 4.4 + l * 1.4, Math.sin(a) * d, 0.95]); }
  for (let l = 0; l < 3; l++) branches(m, [0, 3.7 + l * 1.3, 0], blobs.slice(1 + l * 5, 6 + l * 5), 0.11);
  m.add(crown(blobs, 21, 0.45, k), { t: 'leaves', c: '#3f6b2e', c2: '#8fb04c', uv: 0, ao: 0.25 });
  return m;
}
export function coconutPalm(seed = 6) {
  const k = rng(seed), m = new Model(), h = k.range(5.6, 7.4), a = k() * TAU, l = k.range(0.5, 1.3), rings: Ring[] = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8, w = t * t * l, r = 0.15 * (1 - t * 0.35) + 0.13 * Math.pow(1 - t, 6); rings.push([Math.cos(a) * w, t * h - 0.2, Math.sin(a) * w, r, r]); }
  m.tube(rings, { t: 'ringbark', c: '#7d6a55', c2: '#a3927a', uv: 0.9, seg: 8, ao: 0.2 });
  const [x, y, z] = rings[8];
  for (let i = 0; i < 17; i++) { const up = i / 17; m.add(blade(k.range(2.5, 3.1), 1.15, k.range(1.5, 2.0), 1.15 - up * 1.15, 7, 0.22), { t: 'frond', c: up > 0.75 ? '#8a8a3a' : '#3d6e2b', c2: '#86ab45', uv: 0, p: [x, y, z], r: [0, i * 2.4, 0], ao: 0 }); }
  for (let i = 0; i < 8; i++) { const q = (i / 8) * TAU; m.ball(0.14, { p: [x + Math.cos(q) * 0.24, y - 0.22 - (i % 2) * 0.14, z + Math.sin(q) * 0.24], s: [1, 1.15, 1], c: i % 3 ? '#6f8f34' : '#b5893c', seg: 8 }); }
  return m;
}
export function palmyra(seed = 7) { // তালগাছ
  const k = rng(seed), m = new Model(), h = k.range(6.4, 8);
  m.tube([0, 1, 2, 3, 4, 5].map((i) => [Math.sin(i) * 0.05, (i / 5) * h - 0.2, 0, 0.25 - i * 0.012 + (i ? 0 : 0.13), 0.25 - i * 0.012 + (i ? 0 : 0.13)] as Ring), { t: 'ringbark', c: '#4f4338', c2: '#74634f', uv: 1, seg: 9, ao: 0.2 });
  const card = new THREE.PlaneGeometry(1.7, 1.7);
  for (let i = 0; i < 24; i++) { const a = i * 2.4, e = 1.35 - (i / 24) * 1.9, d = 1.15, x = Math.cos(a) * Math.cos(e) * d, y = Math.sin(e) * d, z = Math.sin(a) * Math.cos(e) * d; m.pole([0, h - 0.2, 0], [x * 0.9, h + y * 0.9, z * 0.9], 0.03, { c: '#7d8a3e', ao: 0 }); m.add(card, { t: 'fan', uv: 0, p: [x * 1.25, h + y * 1.25, z * 1.25], r: [k.range(-0.5, 0.5), -a + Math.PI / 2, -Math.PI / 2 + e + Math.PI / 2 * 0], c: i > 18 ? '#8a7a3e' : '#3f6b34', c2: '#7f9c4b', ao: 0, sway: 0.12 }); }
  for (let i = 0; i < 6; i++) m.ball(0.16, { p: [Math.cos(i) * 0.32, h - 0.35, Math.sin(i) * 0.32], c: '#3a2a26', c2: '#5b4334', seg: 8 });
  return m;
}
export function bananaPlant(seed = 8, bunch = true) {
  const k = rng(seed), m = new Model();
  for (let s = 0; s < 3; s++) {
    const a = s * 2.2 + k(), d = s ? 0.55 : 0, x = Math.cos(a) * d, z = Math.sin(a) * d, h = s ? k.range(0.9, 1.5) : 2;
    m.tube([[x, -0.1, z, 0.17, 0.17], [x, h * 0.5, z, 0.13, 0.13], [x + 0.03, h, z, 0.08, 0.08]], { c: '#8a9a55', c2: '#a9b765', t: 'wood', seg: 8 });
    for (let i = 0; i < 7; i++) m.add(blade(k.range(1.5, 2) * (s ? 0.75 : 1), 0.52, k.range(1.6, 2.1), 1.3 - i * 0.09, 7, 0.2), { t: 'bananaleaf', c: i > 5 ? '#a59a48' : '#4f8a35', c2: '#9cc552', uv: 0, p: [x, h - 0.05, z], r: [0, i * 2.4 + s, 0], ao: 0 });
  }
  if (bunch) { m.tube([[0, 2, 0, 0.03, 0.03], [0.32, 2.05, 0.1, 0.03, 0.03], [0.44, 1.5, 0.14, 0.025, 0.025]], { c: '#8a9a55' }); for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) { const q = (i / 7) * TAU; m.tube([[0.43 + Math.cos(q) * 0.05, 1.9 - r * 0.12, 0.14 + Math.sin(q) * 0.05, 0.02, 0.02], [0.43 + Math.cos(q) * 0.14, 1.92 - r * 0.12, 0.14 + Math.sin(q) * 0.14, 0.026, 0.026], [0.43 + Math.cos(q) * 0.16, 2.02 - r * 0.12, 0.14 + Math.sin(q) * 0.16, 0.008, 0.008]], { c: '#9db23f', seg: 5, ao: 0 }); } m.ball(0.09, { p: [0.44, 1.38, 0.14], s: [0.8, 1.5, 0.8], c: '#6e2437', seg: 8 }); }
  return m;
}
export function bambooClump(seed = 9, n = 22) {
  const k = rng(seed), m = new Model(), blobs: Blob[] = [];
  for (let i = 0; i < n; i++) {
    const a = k() * TAU, d = Math.sqrt(k()) * 1.2, x = Math.cos(a) * d, z = Math.sin(a) * d, h = k.range(4.8, 7.4), l = k.range(0.8, 2.2), q = (j: number) => [x + Math.cos(a) * l * j * j, h * j - 0.1, z + Math.sin(a) * l * j * j] as const;
    m.tube([0, 0.25, 0.5, 0.75, 1].map((j) => [...q(j), 0.055 * (1 - j * 0.6), 0.055 * (1 - j * 0.6)] as Ring), { t: 'ringbark', c: k() < 0.25 ? '#b3a055' : '#6f8f3e', c2: '#9db155', uv: 1.6, seg: 5 });
    for (const j of [0.62, 0.82, 1]) { const p = q(j); blobs.push([p[0], p[1], p[2], k.range(0.5, 0.75)]); }
  }
  m.add(crown(blobs, 26, 0.42, k, 0.22), { t: 'bambooleaf', c: '#5d8433', c2: '#a8c257', uv: 0, ao: 0.2 });
  return m;
}
export function bush(seed = 10, flower?: string) {
  const k = rng(seed), blobs: Blob[] = [[0, 0.42, 0, 0.52], [0.45, 0.3, 0.12, 0.36], [-0.42, 0.32, -0.1, 0.4], [0.05, 0.28, 0.42, 0.34]];
  return model((m) => { m.add(crown(blobs, 230, 0.19, k, 0.05), { t: 'roundleaves', c: '#2f5a27', c2: '#83aa45', uv: 0, ao: 0.3 }); if (flower) m.add(crown(blobs.map(([x, y, z, r]) => [x, y + 0.06, z, r] as Blob), 55, 0.1, k, 0.05), { t: 'blossom', c: flower, uv: 0, ao: 0 }); });
}
/** Two crossed cards: grass, paddy, reeds. Used instanced. */
export function tuft(t: 'grass' | 'paddy', w: number, h: number, c = '#ffffff', c2 = c, cards = t === 'grass' ? [0.3, 1.87] : [0, 1.05, 2.1]) {
  const m = new Model(), g = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), nn = g.attributes.normal;
  for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0);
  for (const r of cards) m.add(g, { t, uv: 0, r: [0, r, 0], sway: 0.16, ao: t === 'grass' ? 0.1 : 0.35, c, c2 });
  return m;
}
export const waterLily = (seed = 11) => model((m) => { // শাপলা
  const k = rng(seed);
  for (let i = 0; i < 6; i++) { const a = k() * TAU, d = k.range(0.15, 0.8), r = k.range(0.18, 0.3); m.add(new THREE.CircleGeometry(r, 12, 0.3, TAU - 0.6), { p: [Math.cos(a) * d, 0.012 + i * 0.002, Math.sin(a) * d], r: [-Math.PI / 2, 0, a], c: i % 2 ? '#4c7d3a' : '#6a9444', ao: 0 }); }
  for (const [x, z] of [[0, 0], [0.42, -0.3]]) for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 7; i++) m.ball(0.075, { p: [x + Math.cos((i / 7) * TAU + ring) * (0.07 - ring * 0.03), 0.09 + ring * 0.03, z + Math.sin((i / 7) * TAU + ring) * (0.07 - ring * 0.03)], s: [0.42, 1.3, 0.42], r: [Math.sin((i / 7) * TAU + ring) * (0.7 - ring * 0.4), 0, -Math.cos((i / 7) * TAU + ring) * (0.7 - ring * 0.4)], c: '#f6d7e3', c2: '#fff8f6', seg: 6, ao: 0 });
  for (const [x, z] of [[0, 0], [0.42, -0.3]]) m.ball(0.03, { p: [x, 0.12, z], c: '#f2b82e', seg: 6 });
});
export const waterHyacinth = (seed = 12) => model((m) => { // কচুরিপানা
  const k = rng(seed), blobs: Blob[] = []; for (let i = 0; i < 7; i++) blobs.push([k.range(-0.8, 0.8), 0.1, k.range(-0.8, 0.8), 0.3]);
  m.add(crown(blobs, 330, 0.12, k, 0.02), { t: 'roundleaves', c: '#3f7a30', c2: '#83b84a', uv: 0 });
  for (let i = 0; i < 5; i++) { const x = k.range(-0.7, 0.7), z = k.range(-0.7, 0.7); for (let j = 0; j < 5; j++) m.ball(0.05, { p: [x + k.range(-0.04, 0.04), 0.4 + j * 0.05, z + k.range(-0.04, 0.04)], c: '#a98fd6', c2: '#cbb8ee', seg: 5 }); }
});
export const reeds = (seed = 13) => model((m) => { const k = rng(seed); for (let i = 0; i < 9; i++) m.use(tuft('grass', 0.7, k.range(0.9, 1.5), '#5c7a38', '#b3b866'), [k.range(-0.8, 0.8), -0.1, k.range(-0.4, 0.4)], [0, k() * 3, 0]); });
export const marigold = (seed = 14) => model((m) => { const k = rng(seed); m.add(crown([[0, 0.22, 0, 0.28]], 620, 0.1, k, 0.03), { t: 'leaves', c: '#3d6e2b', c2: '#7ba343', uv: 0 }); for (let i = 0; i < 11; i++) { const a = k() * TAU, d = k.range(0, 0.24); m.ball(0.05, { p: [Math.cos(a) * d, 0.5 - d * 0.55, Math.sin(a) * d], s: [1, 0.7, 1], c: '#d9710f', c2: '#ffb52b', seg: 7 }); } });
export const vegetableRow = (kind: 'brinjal' | 'chili' | 'gourd' | 'leaf' = 'leaf', seed = 15) => model((m) => {
  const k = rng(seed), C = { brinjal: ['#4a6b3a', '#7d9c55'], chili: ['#3a6a28', '#74a03d'], gourd: ['#4d7d33', '#93b84e'], leaf: ['#4f8a30', '#a6cc55'] }[kind];
  for (let i = -2; i <= 2; i++) {
    m.soft(0.7, 0.16, 0.6, { p: [i * 0.72, 0.03, 0], c: '#6a4a34', t: 'mud', ao: 0 });
    m.add(crown([[i * 0.72, 0.28, 0, 0.27]], 560, 0.13, k, 0.03), { t: 'roundleaves', c: C[0], c2: C[1], uv: 0 });
    for (let j = 0; j < 3 && kind !== 'leaf'; j++) { const a = k() * TAU, p = [i * 0.72 + Math.cos(a) * 0.24, 0.24, Math.sin(a) * 0.24] as const; m.ball(0.05, { p, s: kind === 'gourd' ? [1.3, 2, 1.3] : kind === 'chili' ? [0.35, 1.2, 0.35] : [0.9, 1.7, 0.9], c: { brinjal: '#4a1f55', chili: '#d1281a', gourd: '#a9c66d' }[kind], seg: 7 }); }
  }
});
export const gourdTrellis = () => model((m) => { // লাউয়ের মাচা
  const k = rng(16); for (const x of [-1.3, 1.3]) for (const z of [-0.8, 0.8]) m.pole([x, 0, z], [x, 1.55, z], 0.045, { t: 'ringbark', c: '#a8904f' });
  for (let i = -3; i <= 3; i++) { m.pole([i * 0.45, 1.55, -1], [i * 0.45, 1.55, 1], 0.022, { c: '#b59c5a' }); }
  const blobs: Blob[] = []; for (let i = 0; i < 9; i++) blobs.push([k.range(-1.3, 1.3), 1.66, k.range(-0.8, 0.8), 0.42]); m.add(crown(blobs, 130, 0.21, k, 0.05), { t: 'roundleaves', c: '#4d8033', c2: '#9dc152', uv: 0 });
  for (let i = 0; i < 6; i++) m.lathe([[0, -0.3], [0.09, -0.26], [0.1, -0.14], [0.05, -0.02], [0.02, 0.08]], { p: [k.range(-1, 1), 1.4, k.range(-0.7, 0.8)], c: '#a5c474', c2: '#cfe0a4', seg: 8 });
});
