// Cows, goats, poultry, birds and fish.
import * as THREE from 'three';
import { noise, smooth, TAU } from '../core/util.ts';
import { Model, Rig, model, tube, type Ring, type V3 } from './kit.ts';
import { Puppet } from './characters.ts';

const sin = Math.sin, PI = Math.PI, UP: V3 = [0, 1, 0];
interface Quad { h: number; len: number; girth: number; c: string; patch?: string; amount?: number; belly?: string; hump?: number; horn?: number; hornC?: string; dewlap?: number; ear?: number; tail: 'tuft' | 'up' | 'curl'; muzzle: string; hoof: string; beard?: boolean; udder?: boolean; neck?: number; bell?: boolean; snout?: number; headS?: number }

const QUAD_POSES: ConstructorParameters<typeof Puppet>[1] = {
  idle: (t, p, s) => { const b = sin(t * 1.3); s('neck', 0.05 + b * 0.02, sin(t * 0.31) * 0.2); s('head', b * 0.03, sin(t * 0.43) * 0.18); s('tail', 0.1, 0, sin(t * 2.1) * 0.35 * (sin(t * 0.5) > 0 ? 1 : 0.15)); s('tail2', 0, 0, sin(t * 2.1 - 0.7) * 0.4 * (sin(t * 0.5) > 0 ? 1 : 0.15)); s('earL', 0, 0, sin(t * 7) > 0.96 ? 0.5 : 0); s('earR', 0, 0, sin(t * 6.1) > 0.96 ? -0.5 : 0); p.liftGoal = b * 0.004; },
  walk: (t, p, s) => { const f = t * 5.4 * Math.max(0.5, p.speed), leg = (n: string, o: number) => { const a = sin(f + o); s('leg' + n, -a * 0.42); s('shin' + n, (n[0] === 'F' ? 1 : -1) * Math.max(0, sin(f + o - 1.8)) * 0.75); }; leg('FL', 0); leg('FR', PI); leg('BL', PI * 1.5); leg('BR', PI * 0.5); s('neck', 0.1 + sin(f * 2) * 0.05); s('head', -sin(f * 2) * 0.04); s('tail', 0.1, 0, sin(f) * 0.22); s('tail2', 0, 0, sin(f - 0.6) * 0.3); s('body', 0, 0, sin(f) * 0.018); p.liftGoal = Math.abs(sin(f)) * 0.012; },
  run: (t, p, s) => { const f = t * 10, a = sin(f); for (const n of ['FL', 'FR']) { s('leg' + n, -a * 0.75); s('shin' + n, Math.max(0, sin(f - 1.6)) * 1.1); } for (const n of ['BL', 'BR']) { s('leg' + n, a * 0.75); s('shin' + n, -Math.max(0, sin(f + 1.6)) * 1.1); } s('neck', 0.15); s('body', a * 0.09); s('tail', -0.9); p.liftGoal = Math.abs(sin(f)) * 0.07; },
  graze: (t, _p, s) => { s('neck', 1.12 + sin(t * 0.7) * 0.04, sin(t * 0.4) * 0.22); s('head', 0.25 + sin(t * 5) * 0.05); s('legFL', -0.14); s('legFR', 0.1); s('tail', 0.1, 0, sin(t * 2.2) * 0.4); s('tail2', 0, 0, sin(t * 2.2 - 0.7) * 0.4); s('earL', 0, 0, sin(t * 3) * 0.15); },
  refuse: (t, p, s) => { s('body', -0.06); s('neck', -0.22 + sin(t * 8) * 0.03, sin(t * 2.4) * 0.35); s('head', -0.2, 0, sin(t * 2.4) * 0.1); for (const n of ['FL', 'FR']) s('leg' + n, -0.35); for (const n of ['BL', 'BR']) s('leg' + n, -0.18); s('tail', 0.1, 0, sin(t * 6) * 0.6); p.liftGoal = -0.03; },
  lie: (t, p, s) => { for (const n of ['FL', 'FR']) { s('leg' + n, -1.25); s('shin' + n, 2.3); } for (const n of ['BL', 'BR']) { s('leg' + n, -1.1); s('shin' + n, 1.6); } s('neck', 0.05 + sin(t) * 0.03, 0.3); s('head', 0.1 + sin(t * 4) * 0.03); p.liftGoal = -p.height * 0.42; },
};
function quadruped(o: Quad): Puppet {
  const { h, len, girth: g } = o, rig = new Rig(), top = h, by = h - g * 0.98, L = len / 2, ny = o.neck ?? 1, leg = by, R = g * 0.27, sn = o.snout ?? 1;
  rig.bone('body', [0, by, 0]); rig.bone('neck', [0, by + g * 0.42, L * 0.72], 'body'); const hy = by + g * 0.42 + g * 0.62 * ny, hz = L * 0.72 + g * 0.95 * ny; rig.bone('head', [0, hy, hz], 'neck');
  for (const [n, s] of [['L', 1], ['R', -1]] as const) rig.bone('ear' + n, [s * g * 0.26, hy + g * 0.2, hz], 'head');
  rig.bone('tail', [0, by + g * 0.62, -L * 0.98], 'body'); rig.bone('tail2', [0, by - g * 0.05, -L * 1.06], 'tail');
  for (const [f, z] of [['F', L * 0.62], ['B', -L * 0.7]] as const) for (const [n, s] of [['L', 1], ['R', -1]] as const) { rig.bone('leg' + f + n, [s * g * 0.34, by + g * 0.1, z], 'body'); rig.bone('shin' + f + n, [s * g * 0.34, leg * 0.46, z], 'leg' + f + n); }
  const base = new THREE.Color(o.c), pc = new THREE.Color(o.patch ?? o.c), bl = new THREE.Color(o.belly ?? o.c), mz = new THREE.Color(o.muzzle);
  const paint = (x: number, y: number, z: number, c: THREE.Color) => { c.copy(base); if (o.patch) c.lerp(pc, smooth(1 - (o.amount ?? 0.5) - 0.02, 1 - (o.amount ?? 0.5) + 0.02, noise(x * 2.6 / g * 0.7 + 20 + h * 9, (y + z * 1.4) * 2.4 / g * 0.7 + 30))); if (o.belly) c.lerp(bl, smooth(by + g * 0.05, by - g * 0.4, y) * 0.8); };
  const body: Ring[] = [[0, by + g * 0.12, -L * 1.02, g * 0.12, g * 0.2], [0, by + g * 0.12, -L * 0.9, g * 0.38, g * 0.44], [0, by + g * 0.08, -L * 0.6, g * 0.5, g * 0.54], [0, by - g * 0.02, -L * 0.1, g * 0.56, g * 0.58], [0, by + g * 0.02, L * 0.4, g * 0.5, g * 0.56], [0, by + g * 0.1, L * 0.7, g * 0.42, g * 0.5], [0, by + g * 0.16, L * 0.92, g * 0.26, g * 0.34]];
  rig.add(tube(body, 16, UP), 'body', { paint, ao: 0.2, uv: 2 });
  rig.add(tube([[0, by + g * 0.16, L * 0.62, g * 0.32, g * 0.44], [0, by + g * 0.42, L * 0.86, g * 0.25, g * 0.34], [0, hy - g * 0.12, hz - g * 0.2, g * 0.19, g * 0.25], [0, hy + g * 0.04, hz, g * 0.18, g * 0.2]], 12, UP), [rig.joint('body', 'neck', g * 0.3, [0, 0.5, 0.86]), rig.joint('neck', 'head', g * 0.12)], { paint, ao: 0.05, uv: 2 });
  // head tapers down and forward to the muzzle
  const G = g * (o.headS ?? 1);
  rig.add(tube([[0, hy + G * 0.1, hz - G * 0.2, G * 0.13, G * 0.13], [0, hy + G * 0.09, hz - G * 0.06, G * 0.235, G * 0.225], [0, hy - G * 0.02, hz + G * 0.2 * sn, G * 0.2, G * 0.2], [0, hy - G * 0.17, hz + G * 0.46 * sn, G * 0.145, G * 0.145], [0, hy - G * 0.24, hz + G * 0.6 * sn, G * 0.16, G * 0.135], [0, hy - G * 0.27, hz + G * 0.68 * sn, G * 0.1, G * 0.08]], 12, UP), 'head', { uv: 3, ao: 0.05, paint: (x, y, z, c) => { paint(x, y, z, c); c.lerp(mz, smooth(hz + G * 0.44 * sn, hz + G * 0.55 * sn, z)); } });
  for (const s of [-1, 1]) {
    const n = s > 0 ? 'L' : 'R'; rig.add(new THREE.SphereGeometry(G * 0.055, 10, 8), 'head', { p: [s * G * 0.19, hy + G * 0.07, hz + G * 0.14], c: '#160d0a', ao: 0 }); rig.add(new THREE.SphereGeometry(G * 0.016, 6, 5), 'head', { p: [s * G * 0.232, hy + G * 0.095, hz + G * 0.165], c: '#fff', ao: 0 }); rig.add(new THREE.SphereGeometry(G * 0.028, 6, 5), 'head', { p: [s * G * 0.07, hy - G * 0.22, hz + G * 0.71 * sn], c: '#2b1a14', ao: 0 });
    const e = (o.ear ?? 1) * G; rig.add(tube(o.tail === 'curl' ? [[s * G * 0.13, hy + G * 0.2, hz - G * 0.04, e * 0.09, e * 0.05], [s * G * 0.17, hy + G * 0.38, hz - G * 0.02, e * 0.05, e * 0.03], [s * G * 0.18, hy + G * 0.5, hz, 0.003, 0.003]] : [[s * G * 0.19, hy + G * 0.17, hz - G * 0.08, e * 0.05, e * 0.05], [s * G * 0.36, hy + G * 0.17, hz - G * 0.08, e * 0.11, e * 0.045], [s * (G * 0.2 + e * 0.4), hy + G * 0.07, hz - G * 0.05, 0.004, 0.004]], 8, [0, 0, 1]), 'ear' + n, { c: o.c, c2: o.c, ao: 0 });
    if (o.horn) rig.add(tube([[s * G * 0.12, hy + G * 0.27, hz - G * 0.07, G * 0.055, G * 0.055], [s * G * (0.18 + 0.1 * o.horn), hy + G * (0.3 + 0.17 * o.horn), hz - G * 0.05, G * 0.042, G * 0.042], [s * G * (0.18 + 0.05 * o.horn), hy + G * (0.32 + 0.4 * o.horn), hz + G * 0.03, 0.004, 0.004]], 8), 'head', { c: '#d8c9a8', c2: o.hornC ?? '#3a2e26', ao: 0 });
    for (const [f, z] of [['F', L * 0.62], ['B', -L * 0.7]] as const) { const x = s * g * 0.34, b = f === 'B' ? 1.25 : 1; rig.add(tube([[x * 0.62, by + g * 0.36, z, R * 0.2, R * 0.3], [x * 0.8, by + g * 0.16, z, R * 0.8 * b, R * 1.2 * b], [x * 0.96, by - g * 0.12, z, R * 0.86 * b, R * 1.12 * b], [x, by - g * 0.36, z, R * 0.62 * b, R * 0.78 * b], [x, leg * 0.5, z + (f === 'B' ? -g * 0.06 : 0), R * 0.4, R * 0.42], [x, leg * 0.42, z + (f === 'B' ? -g * 0.06 : 0), R * 0.38, R * 0.42], [x, leg * 0.16, z, R * 0.28, R * 0.28], [x, leg * 0.1, z, R * 0.36, R * 0.38]], 9), [rig.joint('body', `leg${f}${n}`, g * 0.14, [0, -1, 0]), rig.joint(`leg${f}${n}`, `shin${f}${n}`, leg * 0.07)], { paint, ao: 0.15, uv: 3 }); rig.add(new THREE.CylinderGeometry(R * 0.36, R * 0.44, leg * 0.13, 9), `shin${f}${n}`, { p: [x, leg * 0.06, z + R * 0.06], c: o.hoof, ao: 0 }); }
  }
  if (o.hump) rig.add(new THREE.SphereGeometry(g * 0.3 * o.hump, 12, 9), 'body', { p: [0, by + g * 0.56, L * 0.6], s: [0.72, 0.8, 1.05], r: [-0.25, 0, 0], paint, ao: 0 });
  if (o.dewlap) rig.add(tube([[0, hy - g * 0.28, hz - g * 0.02, 0.012, g * 0.05], [0, by + g * 0.1, L * 1.05, 0.02, g * 0.17 * o.dewlap], [0, by - g * 0.32, L * 0.86, 0.022, g * 0.16 * o.dewlap], [0, by - g * 0.5, L * 0.45, 0.01, g * 0.04]], 7, [1, 0, 0]), 'neck', { paint, ao: 0 });
  if (o.udder) { rig.add(new THREE.SphereGeometry(g * 0.2, 10, 8), 'body', { p: [0, by - g * 0.5, -L * 0.5], s: [1, 0.7, 1.1], c: '#dba08a', ao: 0 }); for (const x of [-1, 1]) for (const z of [-1, 1]) rig.add(new THREE.CylinderGeometry(g * 0.025, g * 0.02, g * 0.1, 6), 'body', { p: [x * g * 0.07, by - g * 0.66, -L * 0.5 + z * g * 0.08], c: '#cf8d78', ao: 0 }); }
  const tw = [rig.joint('body', 'tail', g * 0.08, [0, -0.3, -1]), rig.joint('tail', 'tail2', g * 0.2)];
  if (o.tail === 'tuft') { rig.add(tube([[0, by + g * 0.6, -L * 0.95, g * 0.07, g * 0.07], [0, by + g * 0.35, -L * 1.07, g * 0.045, g * 0.045], [0, by - g * 0.2, -L * 1.08, g * 0.03, g * 0.03], [0, by - g * 0.55, -L * 1.06, g * 0.025, g * 0.025]], 7, [1, 0, 0]), tw, { c: o.c, ao: 0 }); rig.add(tube([[0, by - g * 0.5, -L * 1.06, g * 0.03, g * 0.03], [0, by - g * 0.72, -L * 1.06, g * 0.075, g * 0.075], [0, by - g * 1.0, -L * 1.05, 0.004, 0.004]], 7, [1, 0, 0]), 'tail2', { c: '#2b1d16', ao: 0 }); }
  else if (o.tail === 'up') rig.add(tube([[0, by + g * 0.45, -L * 0.97, g * 0.11, g * 0.08], [0, by + g * 0.75, -L * 1.1, g * 0.09, g * 0.05], [0, by + g * 0.85, -L * 1.02, 0.004, 0.004]], 7, [1, 0, 0]), 'tail', { c: o.c, ao: 0 });
  else rig.add(tube([[0, by + g * 0.42, -L * 0.95, g * 0.1, g * 0.1], [0, by + g * 0.85, -L * 1.2, g * 0.09, g * 0.09], [0, by + g * 1.2, -L * 1.02, g * 0.06, g * 0.06], [0, by + g * 1.12, -L * 0.82, 0.005, 0.005]], 7, [1, 0, 0]), 'tail', { c: o.c, c2: o.belly ?? o.c, ao: 0 });
  if (o.beard) rig.add(new THREE.ConeGeometry(g * 0.07, g * 0.28, 6), 'head', { p: [0, hy - g * 0.44, hz + g * 0.45], r: [PI, 0, 0], c: '#1b1512', ao: 0 });
  if (o.bell) { rig.add(new THREE.TorusGeometry(g * 0.27, g * 0.022, 6, 18), 'neck', { p: [0, (by + g * 0.42 + hy) / 2 - g * 0.02, (L * 0.8 + hz) / 2], r: [-0.75, 0, 0], s: [1, 1.2, 1], c: '#b5402b', ao: 0 }); rig.add(new THREE.CylinderGeometry(g * 0.035, g * 0.07, g * 0.12, 9), 'neck', { p: [0, by + g * 0.16, L * 0.99 + g * 0.27], c: '#d9a62a', ao: 0 }); }
  void top; return new Puppet(rig, QUAD_POSES, h);
}
export const cowRed = () => quadruped({ h: 1.22, len: 1.55, girth: 0.52, c: '#9a4f2a', belly: '#c98a5e', hump: 0.75, horn: 0.8, neck: 0.72, headS: 1.2, dewlap: 1, tail: 'tuft', muzzle: '#4a2e22', hoof: '#2b211c', udder: true, bell: true }); // লালি
export const cowWhite = () => quadruped({ h: 1.26, len: 1.6, girth: 0.54, c: '#ece4d4', patch: '#6b4a38', amount: 0.42, hump: 0.7, horn: 0.6, neck: 0.72, headS: 1.2, dewlap: 1, tail: 'tuft', muzzle: '#d8a08c', hoof: '#3a2e26', udder: true, bell: true }); // ধলি
export const calf = () => quadruped({ h: 0.8, len: 0.92, girth: 0.33, c: '#b0673c', belly: '#dcae84', ear: 1.3, tail: 'tuft', muzzle: '#5a382a', hoof: '#2b211c', neck: 0.75, headS: 1.35 });
export const ox = (dark = false) => quadruped({ h: 1.4, len: 1.75, girth: 0.6, c: dark ? '#4a3a32' : '#cfc3b0', belly: dark ? '#6b5648' : '#eee6d6', hump: 1.35, horn: 1.4, neck: 0.68, headS: 1.14, dewlap: 1.4, tail: 'tuft', muzzle: '#3a2a24', hoof: '#2b211c' });
export const goat = (c = '#211a18', patch?: string) => quadruped({ h: 0.66, len: 0.72, girth: 0.25, c, patch, amount: 0.4, horn: 0.9, ear: 1.5, tail: 'up', muzzle: '#4a3a34', hoof: '#5a4a40', beard: true, neck: 1.0, headS: 1.2 });
export const dog = () => quadruped({ h: 0.58, len: 0.66, girth: 0.2, c: '#b8793f', belly: '#ecd2a8', ear: 1.2, tail: 'curl', muzzle: '#2b1d16', hoof: '#d8b888', neck: 0.8, headS: 1.35, snout: 0.85 });

// ------------------------------------------------------------------ poultry
const FOWL_POSES: ConstructorParameters<typeof Puppet>[1] = {
  idle: (t, _p, s) => { const j = Math.floor(t * 1.4); s('head', 0, sin(j * 12.9) * 0.7); s('neck', sin(j * 7.7) * 0.12); s('body', sin(t * 2) * 0.02); },
  walk: (t, p, s) => { const f = t * 11 * p.speed; s('legL', -sin(f) * 0.6); s('legR', sin(f) * 0.6); s('neck', -0.12 + sin(f * 2) * 0.16); s('body', sin(f * 2) * 0.03, 0, sin(f) * 0.05); },
  peck: (t, _p, s) => { const q = (t * 1.5) % 1, d = q < 0.6 ? Math.abs(sin(q * 15)) : 0; s('body', 0.35); s('neck', 0.9 + d * 0.5); s('head', 0.3); },
  flap: (t, p, s) => { const a = sin(t * 26); s('wingL', 0, 0, 0.9 + a * 0.7); s('wingR', 0, 0, -0.9 - a * 0.7); s('legL', -sin(t * 18) * 0.8); s('legR', sin(t * 18) * 0.8); s('neck', -0.2); p.liftGoal = 0.05 + a * 0.02; },
  swim: (t, p, s) => { s('body', sin(t * 1.7) * 0.03, 0, sin(t * 2.3) * 0.03); s('head', 0, sin(t * 0.8) * 0.4); p.liftGoal = -p.height * 0.33 + sin(t * 1.9) * 0.008; },
};
interface Fowl { s: number; c: string; c2: string; neck: string; tail: 'plume' | 'fan' | 'duck' | 'none'; comb?: number; beak: 'point' | 'bill'; leg: string; long?: number }
function fowl(o: Fowl): Puppet {
  const s = o.s, rig = new Rig(), by = 0.24 * s, n = o.long ?? 1; rig.bone('body', [0, by, 0]); rig.bone('neck', [0, by + 0.07 * s, 0.12 * s], 'body'); const hy = by + (0.07 + 0.17 * n) * s, hz = 0.18 * s; rig.bone('head', [0, hy, hz], 'neck');
  for (const [q, x] of [['L', 1], ['R', -1]] as const) { rig.bone('wing' + q, [x * 0.09 * s, by + 0.06 * s, 0.05 * s], 'body'); rig.bone('leg' + q, [x * 0.05 * s, by - 0.06 * s, 0], 'body'); }
  const C = new THREE.Color(o.c), D = new THREE.Color(o.c2);
  rig.add(tube([[0, by + 0.07 * s, -0.2 * s, 0.03 * s, 0.03 * s], [0, by + 0.03 * s, -0.12 * s, 0.085 * s, 0.08 * s], [0, by, 0, 0.115 * s, 0.115 * s], [0, by + 0.02 * s, 0.1 * s, 0.09 * s, 0.095 * s], [0, by + 0.05 * s, 0.17 * s, 0.03 * s, 0.03 * s]], 12, UP), 'body', { c: o.c2, c2: o.c, uv: 9, ao: 0.1 });
  rig.add(tube([[0, by + 0.03 * s, 0.09 * s, 0.075 * s, 0.075 * s], [0, (by + hy) / 2 + 0.02 * s, 0.15 * s, 0.042 * s, 0.045 * s], [0, hy, hz, 0.036 * s, 0.038 * s]], 10, UP), [rig.joint('body', 'neck', 0.05 * s, [0, 0.8, 0.6]), rig.joint('neck', 'head', 0.03 * s)], { c: o.c, c2: o.neck, ao: 0 });
  rig.add(new THREE.SphereGeometry(0.05 * s, 12, 9), 'head', { p: [0, hy + 0.02 * s, hz + 0.01 * s], c: o.neck, ao: 0 }); for (const x of [-1, 1]) rig.add(new THREE.SphereGeometry(0.0095 * s, 6, 5), 'head', { p: [x * 0.043 * s, hy + 0.032 * s, hz + 0.028 * s], c: '#120b08', ao: 0 });
  if (o.beak === 'point') rig.add(new THREE.ConeGeometry(0.018 * s, 0.05 * s, 6), 'head', { p: [0, hy + 0.012 * s, hz + 0.072 * s], r: [PI / 2, 0, 0], c: '#e0a02a', ao: 0 }); else rig.add(new THREE.SphereGeometry(0.03 * s, 9, 6), 'head', { p: [0, hy + 0.004 * s, hz + 0.075 * s], s: [0.95, 0.38, 1.4], c: '#e8952a', ao: 0 });
  if (o.comb) { for (let i = 0; i < 4; i++) rig.add(new THREE.SphereGeometry(0.02 * s * o.comb, 7, 5), 'head', { p: [0, hy + (0.068 + 0.008 * o.comb) * s, hz + (0.035 - i * 0.022) * s], s: [0.45, 1.2, 0.9], c: '#d5231f', ao: 0 }); rig.add(new THREE.SphereGeometry(0.017 * s * o.comb, 7, 5), 'head', { p: [0, hy - 0.03 * s, hz + 0.05 * s], s: [0.6, 1.3, 0.6], c: '#d5231f', ao: 0 }); }
  for (const x of [-1, 1]) { const q = x > 0 ? 'L' : 'R'; rig.add(new THREE.SphereGeometry(0.095 * s, 10, 8), 'wing' + q, { p: [x * 0.108 * s, by + 0.025 * s, -0.02 * s], s: [0.24, 0.66, 1.18], r: [0.18, 0, 0], c: D, c2: C, ao: 0 }); rig.add(tube([[x * 0.05 * s, by - 0.06 * s, 0, 0.022 * s, 0.022 * s], [x * 0.05 * s, by * 0.45, 0.01 * s, 0.009 * s, 0.009 * s], [x * 0.05 * s, 0.01 * s, 0, 0.008 * s, 0.008 * s]], 6), 'leg' + q, { c: o.leg, ao: 0 }); for (const a of [-0.5, 0, 0.5]) rig.add(tube([[x * 0.05 * s, 0.008 * s, 0, 0.008 * s, 0.008 * s], [x * 0.05 * s + sin(a) * 0.05 * s, 0.006 * s, Math.cos(a) * 0.055 * s, 0.005 * s, 0.005 * s]], 5), 'leg' + q, { c: o.leg, ao: 0 }); }
  if (o.tail === 'plume') for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.13; rig.add(tube([[0, by + 0.07 * s, -0.16 * s, 0.018 * s, 0.01 * s], [a * 0.1 * s, by + (0.26 + (i % 3) * 0.03) * s, -0.27 * s, 0.026 * s, 0.008 * s], [a * 0.3 * s, by + (0.24 - (i % 3) * 0.05) * s, -0.4 * s, 0.018 * s, 0.006 * s], [a * 0.36 * s, by + (0.08 - (i % 3) * 0.05) * s, -0.45 * s, 0.003, 0.003]], 6, [1, 0, 0]), 'body', { c: i % 2 ? '#14342c' : '#1d5a48', c2: '#2f7f68', ao: 0 }); }
  if (o.tail === 'fan') for (let i = -2; i <= 2; i++) rig.add(tube([[0, by + 0.06 * s, -0.16 * s, 0.02 * s, 0.01 * s], [i * 0.022 * s, by + 0.15 * s, -0.25 * s, 0.03 * s, 0.008 * s], [i * 0.03 * s, by + 0.2 * s, -0.29 * s, 0.004, 0.004]], 6, [1, 0, 0]), 'body', { c: o.c2, ao: 0 });
  if (o.tail === 'duck') rig.add(tube([[0, by + 0.05 * s, -0.15 * s, 0.05 * s, 0.035 * s], [0, by + 0.09 * s, -0.24 * s, 0.035 * s, 0.012 * s], [0, by + 0.13 * s, -0.28 * s, 0.004, 0.004]], 7, UP), 'body', { c: o.c2, ao: 0 });
  return new Puppet(rig, FOWL_POSES, 0.45 * s);
}
export const hen = (v = 0) => fowl({ s: 0.8, ...[{ c: '#a8542a', c2: '#6b3018', neck: '#c9793a' }, { c: '#efe6d6', c2: '#cfc2ac', neck: '#f7f1e4' }, { c: '#4a3a32', c2: '#241a16', neck: '#7a5a3a' }][v % 3], tail: 'fan', comb: 0.8, beak: 'point', leg: '#d9a23a' });
export const rooster = () => fowl({ s: 0.98, c: '#b5401f', c2: '#3a1a14', neck: '#e8962a', tail: 'plume', comb: 1.6, beak: 'point', leg: '#d9a23a', long: 1.15 });
export const chick = () => fowl({ s: 0.36, c: '#f2cf5a', c2: '#d9a93a', neck: '#f7dc78', tail: 'none', beak: 'point', leg: '#e0a04a', long: 0.55 });
export const duck = (v = 0) => fowl({ s: 0.95, ...[{ c: '#f3efe4', c2: '#dcd4c2', neck: '#fbf8f0' }, { c: '#8a6a48', c2: '#4f3a28', neck: '#1f5a44' }][v % 2], tail: 'duck', beak: 'bill', leg: '#e8852a', long: 1.05 });

// ------------------------------------------------------------------ wild birds
const BIRD_POSES: ConstructorParameters<typeof Puppet>[1] = {
  idle: (t, _p, s) => { const j = Math.floor(t * 0.7); s('neck', sin(j * 9.1) * 0.15); s('head', 0, sin(j * 5.3) * 0.6); s('wingL', 0, 1.42, -0.35); s('wingR', 0, -1.42, 0.35); },
  walk: (t, p, s) => { BIRD_POSES.idle(t, p, s); const f = t * 5; s('legL', -sin(f) * 0.5); s('legR', sin(f) * 0.5); s('neck', sin(f * 2) * 0.12); },
  peck: (t, p, s) => { BIRD_POSES.idle(t, p, s); s('neck', 0.9 + Math.max(0, sin(t * 2)) * 0.9); },
  fly: (t, p, s) => { const a = sin(t * (p.height > 0.5 ? 7 : 15)); s('wingL', 0, 0, a * 0.75 + 0.1); s('wingR', 0, 0, -a * 0.75 - 0.1); s('legL', 1.35); s('legR', 1.35); s('neck', -0.35); p.liftGoal = -a * 0.05; },
};
function bird(o: { s: number; c: string; c2: string; head: string; beak: string; leg: string; tall?: number; neck?: number; span?: number }): Puppet {
  const s = o.s, rig = new Rig(), by = 0.12 * s + (o.tall ?? 0.12) * s, nk = o.neck ?? 0.08; rig.bone('body', [0, by, 0]); rig.bone('neck', [0, by + 0.03 * s, 0.08 * s], 'body'); const hy = by + (0.05 + nk) * s, hz = (0.11 + nk * 0.25) * s; rig.bone('head', [0, hy, hz], 'neck'); const W = (o.span ?? 0.27) * s;
  for (const [q, x] of [['L', 1], ['R', -1]] as const) { rig.bone('wing' + q, [x * 0.04 * s, by + 0.04 * s, 0.03 * s], 'body'); rig.bone('leg' + q, [x * 0.025 * s, by - 0.04 * s, 0], 'body'); rig.add(tube([[x * 0.04 * s, by + 0.04 * s, 0.02 * s, 0.075 * s, 0.014 * s], [x * W * 0.55, by + 0.05 * s, 0, 0.065 * s, 0.009 * s], [x * W, by + 0.04 * s, -0.05 * s, 0.014 * s, 0.004 * s]], 8, UP), 'wing' + q, { c: o.c, c2: o.c2, ao: 0 }); rig.add(tube([[x * 0.025 * s, by - 0.03 * s, 0, 0.007 * s, 0.007 * s], [x * 0.025 * s, 0, 0.005, 0.005 * s, 0.005 * s]], 5), 'leg' + q, { c: o.leg, ao: 0 }); }
  rig.add(tube([[0, by + 0.0, -0.2 * s, 0.03 * s, 0.006 * s], [0, by, -0.1 * s, 0.035 * s, 0.03 * s], [0, by, 0, 0.056 * s, 0.056 * s], [0, by + 0.03 * s, 0.09 * s, 0.03 * s, 0.034 * s]], 10, UP), 'body', { c: o.c2, c2: o.c, ao: 0 }); rig.add(tube([[0, by + 0.02 * s, 0.07 * s, 0.03 * s, 0.03 * s], [0, (by + hy) / 2, 0.1 * s, 0.018 * s, 0.02 * s], [0, hy, hz, 0.018 * s, 0.018 * s]], 8, UP), [rig.joint('body', 'neck', 0.03 * s, [0, 0.8, 0.6])], { c: o.c, c2: o.head, ao: 0 }); rig.add(new THREE.SphereGeometry(0.031 * s, 10, 8), 'head', { p: [0, hy + 0.008 * s, hz + 0.008 * s], s: [0.85, 0.9, 1.1], c: o.head, ao: 0 }); rig.add(new THREE.ConeGeometry(0.01 * s, (o.neck ? 0.11 : 0.045) * s, 6), 'head', { p: [0, hy + 0.004 * s, hz + (o.neck ? 0.09 : 0.055) * s], r: [PI / 2, 0, 0], c: o.beak, ao: 0 });
  return new Puppet(rig, BIRD_POSES, by + 0.2 * s + nk * s);
}
export const egret = () => bird({ s: 1.35, c: '#f7f5ec', c2: '#e4e0d2', head: '#fbf9f2', beak: '#e0a02a', leg: '#2b2622', tall: 0.24, neck: 0.22, span: 0.42 }); // বক
export const myna = () => bird({ s: 1, c: '#5a3a28', c2: '#3a2418', head: '#1c1512', beak: '#e8b02a', leg: '#e8b02a', tall: 0.06 }); // শালিক
export const crow = () => bird({ s: 1.35, c: '#23222a', c2: '#131217', head: '#1a191f', beak: '#121114', leg: '#1c1a1c', tall: 0.06 });
export const kingfisher = () => bird({ s: 0.85, c: '#1f7fb0', c2: '#145a80', head: '#7a3a20', beak: '#d5312a', leg: '#d5312a', tall: 0.03 }); // মাছরাঙা

// ------------------------------------------------------------------ fish
export type FishId = 'rui' | 'katla' | 'tilapia' | 'punti' | 'shing' | 'magur';
export const FISH: Record<FishId, { bn: string; en: string; len: number; deep: number; c: string; c2: string; fin: string; head: number; whisker?: boolean }> = {
  rui: { bn: 'রুই', en: 'Rui', len: 0.62, deep: 0.26, c: '#b06a4a', c2: '#d8c3a8', fin: '#c85a3a', head: 1 },
  katla: { bn: 'কাতলা', en: 'Katla', len: 0.62, deep: 0.36, c: '#6f7a7c', c2: '#d8dcd6', fin: '#4f5a60', head: 1.35 },
  tilapia: { bn: 'তেলাপিয়া', en: 'Tilapia', len: 0.36, deep: 0.42, c: '#66705a', c2: '#c4c8a8', fin: '#8a5a4a', head: 1 },
  punti: { bn: 'পুঁটি', en: 'Punti', len: 0.17, deep: 0.38, c: '#a8b4a8', c2: '#f3f3ea', fin: '#e0a04a', head: 1 },
  shing: { bn: 'শিং', en: 'Shing', len: 0.34, deep: 0.17, c: '#6a2f2a', c2: '#9a5a4a', fin: '#5a2420', head: 0.9, whisker: true },
  magur: { bn: 'মাগুর', en: 'Magur', len: 0.4, deep: 0.2, c: '#4a463a', c2: '#8a8468', fin: '#3a362c', head: 1.1, whisker: true },
};
export const fish = (id: FishId): Model => model((m) => { // swims toward +x, centred on the origin
  const f = FISH[id], L = f.len, D = L * f.deep, W = f.whisker ? 0.8 : 0.5, C = new THREE.Color(f.c), C2 = new THREE.Color(f.c2);
  const prof: [number, number][] = [[-0.5, 0.12], [-0.4, 0.2], [-0.2, 0.62], [0, 0.95], [0.18, 1], [0.32, 0.82 * f.head], [0.44, 0.5 * f.head], [0.5, 0.12]];
  m.tube(prof.map(([t, r]) => [t * L, 0, 0, Math.min(1, r) * D * W * 0.5 + 0.002, Math.min(1.1, r) * D * 0.5 + 0.002] as Ring), { ref: UP, seg: 14, ao: 0, uv: 14, paint: (x, y, z, c) => { c.copy(C2).lerp(C, smooth(-D * 0.25, D * 0.3, y)); if (!f.whisker) c.multiplyScalar(0.9 + 0.14 * (Math.sin((x / L) * 70) * Math.sin((y / L) * 90 + (z > 0 ? 0 : 1)) > 0 ? 1 : 0)); if (x > L * 0.3) c.lerp(C, 0.35); if (id === 'punti' && Math.hypot(x + L * 0.28, y) < L * 0.045) c.set('#1c1a18'); } });
  const fin = (pts: [number, number][], z = 0, rx = 0) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * L, y * L))); m.add(new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false }), { p: [0, 0, z - 0.002], r: [rx, 0, 0], c: f.fin, c2: new THREE.Color(f.fin).offsetHSL(0, 0, 0.12), ao: 0 }); }, d = f.deep / 2;
  fin([[-0.46, 0.02], [-0.66, d * 0.95], [-0.58, 0], [-0.66, -d * 0.95], [-0.46, -0.02]]); fin(f.whisker ? [[0.18, d * 0.85], [-0.42, d * 0.3], [-0.42, d * 0.8], [0.12, d * 1.4]] : [[0.12, d * 0.85], [-0.14, d * 0.7], [-0.1, d * 1.35], [0.06, d * 1.7]]); fin([[-0.1, -d * 0.75], [-0.26, -d * 0.45], [-0.27, -d * 1.05]]);
  for (const s of [-1, 1]) { fin([[0.24, -d * 0.35], [0.1, -d * 0.9], [0.2, -d * 0.85]], s * D * W * 0.42, s * 0.5); m.ball(L * 0.024, { p: [L * 0.39, D * 0.12, s * D * W * 0.32], c: '#f6f0d8', seg: 8, ao: 0 }); m.ball(L * 0.014, { p: [L * 0.395, D * 0.12, s * (D * W * 0.32 + L * 0.013)], c: '#120e0c', seg: 6, ao: 0 }); if (f.whisker) for (const a of [0.3, 0.75]) m.tube([[L * 0.48, -D * 0.05, s * D * 0.12, 0.004, 0.004], [L * 0.56, -D * 0.2 * a * 2, s * D * 0.5 * a * 2, 0.003, 0.003], [L * 0.52, -D * 0.6 * a, s * D * 1.2 * a, 0.001, 0.001]], { c: f.c, seg: 4, ao: 0 }); }
});
void TAU;
