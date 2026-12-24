// Builds Shimultoli: places every static thing, merges it into a few big meshes, and records what is solid.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from '../core/util.ts';
import { matrix, model, type Model } from '../assets/kit.ts';
import { mat } from '../assets/materials.ts';
import type { TexName } from '../assets/textures.ts';
import * as N from '../assets/nature.ts';
import * as B from '../assets/buildings.ts';
import * as P from '../assets/props.ts';
import { makeCart, makeNagordola, makeTubeWell, type Built } from '../assets/registry.ts';
import { HAT_YARD, MATS, STALLS } from './hat.ts';
import * as Z from '../assets/bazar.ts';
import * as Q from '../assets/para.ts';
import { CLIMB, JUTE, LAKE, LEAN, LOG, OLD_BOUNDS, OPEN, PLAYFIELD, STOVE, SWING, inJute } from './land.ts';
import { BOUNDS, GARDEN, OLD_ROADS, OLD_YARDS, PASTURE, ROADS, WADE, WATER_Y, YARDS, ellipse, inGarden, plotAt, riverX, roadDist, shore, yardAt } from './map.ts';
import { Ground, type Shade } from './ground.ts';
import { makeWater } from './water.ts';
import { Colliders, Nav } from './nav.ts';

const CELL = 38;
/** Raju's room is a small set far outside the village. */
export const ROOM = { x: 0, z: 400 } as const;
/** Merges placed models by texture and map cell: thousands of parts, a few dozen draw calls. */
class Batch {
  private cells = new Map<string, { t: TexName; gs: THREE.BufferGeometry[] }>(); extras: THREE.Mesh[] = [];
  put(m: Model, mx: THREE.Matrix4) {
    const x = mx.elements[12], z = mx.elements[14];
    for (const [t, gs] of m.parts) { const k = `${t}|${Math.floor(x / CELL)}|${Math.floor(z / CELL)}`, c = this.cells.get(k) ?? this.cells.set(k, { t, gs: [] }).get(k)!; for (const g of gs) c.gs.push(g.clone().applyMatrix4(mx)); }
    for (const e of m.extras) { const h = new THREE.Mesh(e.g, e.m); h.applyMatrix4(mx.clone().multiply(e.mx)); h.receiveShadow = true; this.extras.push(h); }
  }
  flush() { const g = new THREE.Group(); for (const { t, gs } of this.cells.values()) { const m = new THREE.Mesh(mergeGeometries(gs), mat(t)); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; g.add(m); for (const q of gs) q.dispose(); } for (const e of this.extras) { e.matrixAutoUpdate = false; g.add(e); } this.cells.clear(); return g; }
}
interface Put { /** Absolute height instead of ground-relative. */ abs?: number; rot?: number; s?: number; y?: number; col?: number | [number, number] | [number, number, number, number]; shade?: number; sink?: number }

export class Village {
  group = new THREE.Group(); solid = new Colliders(); ground!: Ground; nav!: Nav;
  tubeWell!: ReturnType<typeof makeTubeWell>; tick: ((dt: number) => void)[] = [];
  /** Objects that only appear in some chapters. */
  fair = new THREE.Group(); gate!: THREE.Object3D; boats: THREE.Object3D[] = [];
  mangoes: [number, number][] = []; lamps: [number, number, number][] = []; smokes: [number, number, number][] = [];
  private items: { m: Model; x: number; z: number; o: Put }[] = []; private shades: Shade[] = []; private keep: { x: number; z: number; r: number }[] = [];

  private add(m: Model, x: number, z: number, o: Put = {}) {
    this.items.push({ m, x, z, o }); const rot = o.rot ?? 0, s = o.s ?? 1;
    if (typeof o.col === 'number') this.solid.circle(x, z, o.col * s); else if (o.col) { const [w, d, ox = 0, oz = 0] = o.col, c = Math.cos(rot), q = Math.sin(rot); this.solid.box(x + ox * c + oz * q, z - ox * q + oz * c, w, d, rot); }
    if (o.shade) this.shades.push({ x, z, r: o.shade, a: 0.62 }); this.keep.push({ x, z, r: typeof o.col === 'number' ? o.col + 0.6 : o.col ? Math.max(o.col[0], o.col[1]) * 0.6 : 0.5 }); return this;
  }
  private free(x: number, z: number, r: number) { return !this.keep.some((k) => Math.hypot(k.x - x, k.z - z) < k.r + r); }

  async build(progress: (p: number, what: string) => Promise<void>) {
    const r = rng(1996), a = this.add.bind(this);
    await progress(0.05, 'গ্রাম সাজানো হচ্ছে');
    // ---- Raju's home
    a(B.mudHouse({ alpona: true }), -38, 7, { col: [8.2, 6, 0, 0.5], shade: 6 }); a(B.kitchen(), -25.6, 8, { col: [3.8, 0.4, 0, -1.35], shade: 3 }); this.solid.box(-23.85, 7.9, 0.3, 2.8); this.solid.circle(-26.4, 7.35, 0.6); this.solid.circle(-27.3, 9.25, 0.15); this.solid.circle(-23.9, 9.25, 0.15);
    this.lamps.push([-38, 2.2, 11.4], [-26, 1.3, 9]); this.smokes.push([-25.6, 2.9, 7.6]);
    a(B.mudHouse({ w: 5, d: 3.4, roof: 'thatch', wall: '#b88a5c', band: '#6d4a36', seed: 3 }), -48.4, 12.2, { rot: Math.PI / 2 * 0.98, col: [5.4, 4.8, 0, 0.5], shade: 4 }); a(B.haystack(), -51.6, 4.2, { col: 1.7, shade: 2.5 }); a(B.coop(), -44.6, 20.2, { rot: 0.5, col: 0.75, shade: 1.2 }); a(P.laundry(), -31, 21.6, { rot: 0.35 }); this.solid.circle(-32.6, 22.2, 0.1); this.solid.circle(-29.4, 21, 0.1);
    a(P.stool(), -27, 10.4, { rot: 0.4 }); a(P.mat(), -36.2, 14.2, { rot: 0.2 }); a(P.basket(), -29.6, 9.9); a(B.waterPot(), -33.3, 10.7, { y: 0.4 }); a(B.waterPot('#8e4228'), -33.8, 10.9, { y: 0.4, s: 0.8 }); a(N.marigold(1), -42.8, 12.4); a(N.marigold(2), -42.2, 13.1); a(N.marigold(3), -33.1, 13); a(N.bush(4, '#e2402a'), -43.8, 14.8, { col: 0.4 }); a(N.gourdTrellis(), -29.6, 4.2, { col: [2.8, 1.8], shade: 2 });
    // cowshed
    a(B.cowshed(), -56, 12, { col: [6.2, 0.4, 0, -1.8], shade: 4 }); for (const s of [-1, 1]) this.solid.box(-56 + s * 3, 11.9, 0.25, 3.6); for (const s of [-1, 1]) this.solid.box(-56 + s * 2, 13.7, 2, 0.25); this.solid.box(-56, 10.65, 4.6, 0.7); a(P.basket(), -51.8, 14.8); a(P.stake(), -58, 18.5); a(P.stake(), -53.4, 18.8); a(P.spade(), -52.6, 13.3, { rot: 1 });
    // Rahim chacha
    a(B.mudHouse({ w: 5.6, d: 3.6, wall: '#c2936a', band: '#5d6a48', door: '#7a3a2a', seed: 5 }), -31, -7.2, { col: [6.2, 5.2, 0, 0.5], shade: 5 }); this.lamps.push([-31, 2.1, -3.4]);
    const G = GARDEN; (['brinjal', 'chili', 'leaf', 'leaf'] as const).forEach((k, i) => a(N.vegetableRow(k, 20 + i), G.x0 + 3, G.z0 + 1.2 + i * 1.6)); (['leaf', 'gourd', 'chili'] as const).forEach((k, i) => a(N.vegetableRow(k, 30 + i), G.x0 + 7.8, G.z0 + 1.2 + i * 1.6)); a(N.gourdTrellis(), G.x1 - 2.2, G.z1 - 1.2);
    const fence = (x0: number, z0: number, x1: number, z1: number) => { const L = Math.hypot(x1 - x0, z1 - z0); a(B.fence(L), x0, z0, { rot: -Math.atan2(z1 - z0, x1 - x0) }); this.solid.box((x0 + x1) / 2, (z0 + z1) / 2, L, 0.16, -Math.atan2(z1 - z0, x1 - x0)); };
    fence(G.x0, G.z0, G.x0 + 3.6, G.z0); fence(G.x0 + 6.2, G.z0, G.x1, G.z0); fence(G.x0, G.z0, G.x0, G.z1); fence(G.x1, G.z0, G.x1, G.z1); fence(G.x0, G.z1, G.x1, G.z1);
    // friends' houses
    a(B.mudHouse({ w: 6.4, d: 3.8, wall: '#cfa67a', band: '#4d6a78', door: '#2f6486', seed: 6 }), -6, 3, { col: [7, 5.4, 0, 0.5], shade: 5 }); a(B.mudHouse({ w: 5.6, d: 3.6, roof: 'thatch', wall: '#b88a5c', band: '#7a3f30', seed: 7 }), 28.5, 36, { col: [6.2, 5.2, 0, 0.5], shade: 5 }); a(B.mudHouse({ w: 6, d: 3.8, wall: '#d2a878', band: '#8a4f36', door: '#8a5a2a', seed: 8 }), 34, -14, { col: [6.6, 5.4, 0, 0.5], shade: 5 }); this.lamps.push([-6, 2.1, 6.8], [28.5, 2.1, 39.8], [34, 2.1, -10]); this.smokes.push([31.4, 3.2, 35], [-9.4, 3.4, 2]);
    a(B.haystack(), 23, 38.8, { s: 0.75, col: 1.7, shade: 2 }); a(P.fishTrap(), 25.2, 40.6); a(P.fishTrap(), 24.5, 41.1); a(B.haystack(), 39.6, -13, { s: 0.7, col: 1.7, shade: 2 }); a(P.laundry(), -1, 10.6, { rot: -0.4 });
    // banyan
    a(B.banyanSeat(), 14, -4, { col: 3.15, shade: 7 }); a(N.banyanTree(), 14, -4, { y: 0.4, s: 1.12 });
    await progress(0.15, 'হাট বসছে');
    // tea stall and market
    a(B.teaStall(), 29, -2.6, { col: [3.6, 2.4, 0, -0.5], shade: 3.4 }); a(B.bench(), 27.4, 1.1, { rot: 0.1, col: [1.7, 0.4] }); a(B.bench(), 30.9, 1.3, { rot: -0.15, col: [1.7, 0.4] }); a(P.carromBoard(false), 34, 0.6, { col: 0.55 }); a(P.radio(), 30.2, -2.5, { y: 1.02 }); a(P.jarGlass(), 29.9, -2.35, { y: 1.02 }); this.lamps.push([29, 2, -0.6]);
    const stall = (k: Parameters<typeof B.marketStall>[0], x: number, z: number, rot = 0) => { a(B.marketStall(k, x | 0), x, z, { rot, col: [3.1, 1.6], shade: 2.2 }); }; stall('grocery', 41, 7.5, 0.1); stall('vegetable', 45.6, 7, 0); stall('spice', 54.8, 7, 0); stall('cloth', 59.4, 7.8, -0.15); stall('fish', 63.6, 11, -0.7); stall('pottery', 60.6, 24.8, 2.6); this.lamps.push([45.6, 1.9, 8], [54.8, 1.9, 8]);
    a(P.mat(), 44, 20.4, { rot: 0.1 }); for (let i = 0; i < 5; i++) a(P.planks(), 37.5, 11 + i * 0.05, { y: i * 0.16, rot: 0.3 });
    a(P.bicycle(), 38.7, 5.4, { rot: 1.2 }); 
    // school
    a(B.school(), 56, -50, { col: [22, 8, 0, 0.8], shade: 12 }); a(B.flagpole(), 48.5, -40.5, { col: 0.6 }); a(B.bench(2), 60.5, -42.8, { col: [2, 0.4] });
    // pasture
    a(P.goal(), PASTURE.x - 13, PASTURE.z, { rot: Math.PI / 2 }); a(P.goal(), PASTURE.x + 13, PASTURE.z, { rot: Math.PI / 2 }); for (const s of [-1, 1]) for (const g of [-13, 13]) this.solid.circle(PASTURE.x + g, PASTURE.z + s * 1.7, 0.1); for (const [x, z] of [[-3, -36], [1, -34.6], [5, -35.4]]) a(P.stake(), x, z);
    // water's edge
    a(B.ghat(), -6, 24.6, { y: 0.1 }); for (const s of [-1, 1]) this.solid.box(-6 + s * 1.9, 25.4, 0.45, 2.6); a(B.jetty(), 75.4, 22, { abs: 0.05 }); a(B.bambooBridge(8.6), 24.4, 64.8, { rot: Math.PI / 2, abs: 0.02 });
    a(P.fishTrap(), 73.4, 24.4); a(P.basket('fish'), 74.4, 20.2); a(B.bench(), 70.6, 19.6, { rot: 1.2, col: [1.7, 0.4] });

    await progress(0.25, 'গাছ লাগানো হচ্ছে');
    // ---- trees: a few models, many placements
    const T = { mango: [1, 2, 3].map((s) => N.mangoTree(s)), jack: [N.jackfruitTree(1), N.jackfruitTree(2)], flame: [N.flameTree(1), N.flameTree(2)], shimul: [N.shimulTree()], coco: [1, 2, 3].map((s) => N.coconutPalm(s)), tal: [N.palmyra(1), N.palmyra(2)], banana: [N.bananaPlant(1), N.bananaPlant(2, false)], bamboo: [N.bambooClump(1), N.bambooClump(2, 16)], bush: [N.bush(1), N.bush(2), N.bush(3, '#f2e6d0'), N.bush(5, '#e2402a')] };
    const R: Record<keyof typeof T, [number, number]> = { mango: [0.36, 2.6], jack: [0.34, 1.9], flame: [0.34, 2.4], shimul: [0.6, 2.8], coco: [0.24, 1.3], tal: [0.3, 1.2], banana: [0.55, 1.4], bamboo: [1.3, 2], bush: [0.5, 0.8] };
    let roads = OLD_ROADS; const tree = (k: keyof typeof T, x: number, z: number, s = 1, force = false) => { if (!force && (!this.free(x, z, R[k][0] + 0.7) || roadDist(x, z, roads) < R[k][0] + 0.5 || shore(x, z) < 0.9)) return false; a(r.pick(T[k]), x, z, { rot: r() * 6.28, s: s * r.range(0.9, 1.12), col: R[k][0], shade: R[k][1] }); return true; };
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = -77 + i * 6.6 + r.range(-1, 1), z = 35 + j * 6 + r.range(-1, 1); if (tree('mango', x, z, 1.1)) this.mangoes.push([x, z]); }
    ([['shimul', 3, 24, 1.15], ['shimul', -84, -14, 1.2], ['flame', 45, -33, 1.1], ['flame', 67, -36, 1], ['flame', 9, 11.6, 1], ['flame', 38, 13.5, 0.95], ['flame', -16, -14.6, 1], ['flame', 64, 27, 1], ['mango', -24, 24.6, 1], ['jack', -43.6, 25.4, 1], ['jack', -20.6, -1.8, 0.95], ['mango', -13, 11, 0.95], ['jack', 40, -17.6, 1], ['mango', 20.6, 31, 1],
      ['coco', -27.6, 25.4, 1], ['coco', -20.4, 27.4, 1], ['coco', 9.6, 28, 1], ['coco', 12.6, 40, 1], ['coco', -26, 36, 1], ['coco', -23.4, 45.6, 1], ['coco', 9, 46.6, 1], ['coco', -45, 2, 1], ['coco', 66.6, 16.6, 1], ['coco', 69.4, 28.6, 1], ['coco', 67, 6, 1], ['coco', 68.6, -8, 1.05], ['coco', 40.6, 40, 1], ['coco', 3, 0, 1],
      ['tal', -82.5, -30, 1], ['tal', -83, -46, 1.05], ['tal', -9.4, -30, 1], ['tal', -9.6, -52, 1], ['tal', -46.2, -21.6, 0.95], ['tal', 70, -20, 1], ['tal', 34, -31, 1], ['tal', -70, 22, 1],
      ['banana', -46.8, 17.6, 1], ['banana', -22.6, 11.6, 1], ['banana', -41.6, 1.4, 1], ['banana', -36.4, -10.2, 1], ['banana', -25.4, -9.8, 1], ['banana', -11.6, 4, 1], ['banana', 0.4, 4.4, 1], ['banana', 33.4, 37.8, 1], ['banana', 24, 34, 1], ['banana', 39, -9, 1], ['banana', 28.6, -12.6, 1], ['banana', -60.6, 9, 1], ['banana', 26.4, -5.8, 1],
      ['bamboo', -76, 8, 1], ['bamboo', -80, 13, 1], ['bamboo', -73, 14.6, 1], ['bamboo', 28, -20, 1], ['bamboo', 32, -21, 0.9], ['bamboo', -18, 54, 1], ['bamboo', -24, 57, 1], ['bamboo', -13, 58.4, 1], ['bamboo', 44, -8, 0.9], ['bamboo', -45.6, 31, 1], ['bamboo', 59, 36, 1], ['bamboo', 63, 39, 1], ['bamboo', 7, -13, 0.9]] as [keyof typeof T, number, number, number][]).forEach((t) => tree(...t));
    // wild growth
    const wild = this.items.length, OLD = OLD_YARDS;
    for (let i = 0; i < 620; i++) { const x = r.range(-90, 72), z = r.range(-68, 68); if (plotAt(x, z) || inGarden(x, z, 1) || yardAt(x, z, OLD) > 0.1 || ellipse(PASTURE, x, z) < 1.02 || (x > 26 && x < 54 && z > 45 && z < 62) || (x > -65 && x < -47 && z > 14 && z < 29)) continue; const q = r(); if (i < 420) { if (this.free(x, z, 0.6)) tree('bush', x, z, r.range(0.7, 1.15)); } else if (this.free(x, z, 3.4) && roadDist(x, z, roads) > 1.6) tree(q < 0.3 ? 'mango' : q < 0.5 ? 'jack' : q < 0.66 ? 'coco' : q < 0.76 ? 'banana' : q < 0.86 ? 'bamboo' : q < 0.93 ? 'tal' : 'shimul', x, z); }
    // keep the schoolyard's view clear (done afterwards, so the rest of the village grows as before)
    const clear = (from: number, bad: (x: number, z: number) => boolean) => { this.items = this.items.filter((q, i) => { if (i < from || !bad(q.x, q.z)) return true; const c = this.solid.circles.find((k) => k.x === q.x && k.z === q.z); if (c) this.solid.remove(c); this.shades = this.shades.filter((k) => k.x !== q.x || k.z !== q.z); this.keep = this.keep.filter((k) => k.x !== q.x || k.z !== q.z); return false; }); };
    clear(wild, (x, z) => (x > 43 && x < 71 && z > -42 && z < -26.5) || ellipse(HAT_YARD, x, z) < 1.12 || (x > 34 && x < 66 && z > 0 && z < 24));
    // the হাট spreads south of the road: more stalls, and sellers on the ground
    for (const s of STALLS) { a(Z.hatStall(s.kind), s.x, s.z, { rot: s.rot, col: s.kind === 'paan' ? [2.5, 1.7, 0, 0.1] : [3.1, 1.9, 0, 0.1], shade: 2.2 }); } for (const s of STALLS.slice(0, 4)) this.lamps.push([s.x, 1.9, s.z + 1]);
    for (const s of MATS) { a(Z.hatMat(s.kind), s.x, s.z, { rot: s.rot, col: s.kind === 'barber' ? [0.6, 0.5, 0.8, 0] : [2.1, 1.1, 0, 0.2], shade: 1.4 }); }
    a(Z.cycleVan(), 36.8, 21.6, { rot: 0.9, col: [1.5, 2.6] }); for (let i = 0; i < 4; i++) a(P.basket(i % 2 ? 'empty' : 'fish'), 65.2 + (i % 2) * 0.5, 13 + i * 0.35);
    const string = (x0: number, z0: number, x1: number, z1: number, y = 3) => { const L = Math.hypot(x1 - x0, z1 - z0); for (const [x, z] of [[x0, z0], [x1, z1]]) a(model((m) => m.pole([0, 0, 0], [0, y + 0.1, 0], 0.045, { t: 'ringbark', c: '#c2a45f' })), x, z, { col: 0.1 }); a(Z.bunting(L), x0, z0, { rot: -Math.atan2(z1 - z0, x1 - x0), y }); };
    string(47.6, 7.4, 52.6, 7.4, 3.1); string(44.6, 23.4, 51.2, 24, 3.1); string(45, 34.8, 49.6, 34.6, 3.1);
    // the green wall beyond the old village: neighbours' groves fading into haze
    const wall = this.items.length;
    for (let i = 0; i < 340; i++) { const side = r(), x = side < 0.42 ? r.range(-136, 70) : side < 0.72 ? r.range(-136, OLD_BOUNDS.x0 - 1) : side < 0.85 ? r.range(-130, 70) : r.range(102, 134), z = side < 0.42 ? r.range(-116, OLD_BOUNDS.z0 - 1.5) : side < 0.72 ? r.range(-116, 108) : side < 0.85 ? r.range(OLD_BOUNDS.z1 + 1.5, 100) : r.range(-110, 100); if (shore(x, z) < 1 || !this.free(x, z, 1.7) || roadDist(x, z, OLD_ROADS) < 1.4) continue; const q = r(); tree(q < 0.36 ? 'mango' : q < 0.52 ? 'jack' : q < 0.68 ? 'coco' : q < 0.78 ? 'tal' : q < 0.93 ? 'bamboo' : 'shimul', x, z, r.range(0.95, 1.35)); }
    clear(wild, (x, z) => OPEN.some(([a0, b0, q]) => Math.hypot(x - a0, z - b0) < q)); roads = ROADS; this.outer(a, clear, wall); 

    await progress(0.45, 'মাটি আর ঘাস');
    this.ground = new Ground(this.shades); this.group.add(this.ground.mesh, this.ground.grass);
    const water = makeWater(this.ground); this.group.add(water);
    const b = new Batch(); for (const { m, x, z, o } of this.items) b.put(m, matrix([x, o.abs ?? this.ground.y(x, z) + (o.y ?? 0), z], [0, o.rot ?? 0, 0], o.s ?? 1));
    // floating plants, away from the bathing steps
    const lily = [N.waterLily(1), N.waterLily(2)], hy = [N.waterHyacinth(1), N.waterHyacinth(2)], rd = [N.reeds(1), N.reeds(2)];
    for (let i = 0; i < 900; i++) { const x = r.range(-26, 92), z = r.range(-68, 69), s = shore(x, z), nearGhat = Math.hypot(x + 6, z - 26) < 6 || Math.hypot(x - 77, z - 22) < 8; if (nearGhat) continue; if (s < -0.8 && s > -3.6) { const river = Math.abs(x - riverX(z)) < 15; if (r() < (river ? 0.1 : 0.34)) b.put(r.pick(river || r() < 0.35 ? hy : lily), matrix([x, WATER_Y + 0.01, z], [0, r() * 6, 0], r.range(0.8, 1.25))); } else if (s > -0.5 && s < 0.35 && r() < 0.34 && roadDist(x, z) > 0.8) b.put(r.pick(rd), matrix([x, this.ground.y(x, z), z], [0, r() * 6, 0], r.range(0.8, 1.2))); }
    this.group.add(b.flush()); this.forest(T); 

    await progress(0.7, 'নৌকা, নলকূপ, গরুর গাড়ি');
    const live = (o: Built, x: number, z: number, rot = 0, y = 0) => { o.root.position.set(x, this.ground.y(x, z) + y, z); o.root.rotation.y = rot; this.group.add(o.root); if (o.tick) this.tick.push(o.tick); return o; };
    this.tubeWell = makeTubeWell(); live({ root: this.tubeWell.root }, -27.4, 20, -0.35); this.solid.circle(-27.4, 20, 0.3);
    const cart = makeCart(); live({ root: cart.root }, 37.4, 16.6, 2.2); this.solid.box(37.1, 17, 1.8, 3, 2.2);
    this.gate = B.cowshedGate().build(); live({ root: this.gate }, -56.98, 13.85, 0, 0.05); this.tick.push((dt) => { this.gate.rotation.y += (this.gateGoal - this.gate.rotation.y) * (1 - Math.exp(-3.2 * dt)); }); this.setGate(false, true);
    const room = (this.room = B.rajuRoom().build()); room.position.set(ROOM.x, 0, ROOM.z); const lamp = new THREE.PointLight(0xffe2c0, 5.5, 9, 1.2); lamp.position.set(-0.6, 2.2, 0.6); room.add(lamp); room.visible = false; this.group.add(room);
    const bo = P.boat(), bh = P.boat().use(P.boatHood()); for (const [m, x, z, rot] of [[bo, 80.2, 24.4, 1.25], [bh, 81.6, 18.6, 1.75], [bo, -14.6, 31.8, 0.7]] as const) { const o = m.build(); o.position.set(x, WATER_Y + 0.02, z); o.rotation.y = rot; this.group.add(o); this.boats.push(o); }
    let bt = 0; this.tick.push((dt) => { bt += dt; this.boats.forEach((o, i) => { o.position.y = WATER_Y + 0.02 + Math.sin(bt * 1.1 + i * 2) * 0.03; o.rotation.z = Math.sin(bt * 0.9 + i) * 0.025; o.rotation.x = Math.sin(bt * 0.7 + i * 3) * 0.012; }); });
    // the fair, folded away until Chapter 7
    const wheel = makeNagordola(), F = this.fair; this.wheel = wheel; const put = (m: Model, x: number, z: number, rot = 0) => { const o = m.build(); o.position.set(x, this.ground.y(x, z), z); o.rotation.y = rot; F.add(o); }; wheel.root.position.set(46.5, this.ground.y(46.5, 53), 53); F.add(wheel.root); this.tick.push((dt) => F.visible && wheel.tick!(dt)); put(B.fairGate(), 38, 47.6); put(B.marketStall('toy', 3), 33.6, 52); put(B.marketStall('sweet', 4), 37.8, 52); put(B.balloonBoard(false), 30.4, 57, 0.5); put(B.ringToss(), 35, 58); put(P.balloonBunch(), 41.4, 51); put(P.iceCreamCart(), 41.6, 57.4, 1); const BG = new THREE.SphereGeometry(0.105, 10, 8).scale(1, 1.15, 1), bg = new THREE.Group(); bg.position.set(30.4, this.ground.y(30.4, 57), 57); bg.rotation.y = 0.5; for (let i = 0; i < 28; i++) { const b = new THREE.Mesh(BG, new THREE.MeshLambertMaterial({ color: ['#e23a2e', '#f2b632', '#3fa35a', '#d85a9a', '#f3f0e6'][i % 5] })); b.position.set(-0.9 + (i % 7) * 0.3, 0.85 + Math.floor(i / 7) * 0.33, 0.12); b.castShadow = true; bg.add(b); this.balloons.push(b); } F.add(bg);
    // strings of little lamps between bamboo poles
    const pole = new THREE.CylinderGeometry(0.035, 0.045, 3.6, 6), bamboo = new THREE.MeshLambertMaterial({ color: '#c2ab62' }), bulb = new THREE.SphereGeometry(0.055, 8, 6), glow = new THREE.MeshBasicMaterial({ color: '#ffd27a' }), P2: [number, number][] = [[31, 49.4], [36, 50], [40.6, 50.2], [44.6, 49.8], [44, 56], [39.4, 59.6], [33, 60.4], [28.6, 56.6], [31, 49.4]]; for (let i = 0; i < P2.length; i++) { const [x, z] = P2[i], y = this.ground.y(x, z); if (i) { const [a, c] = P2[i - 1], ya = this.ground.y(a, c), pts: THREE.Vector3[] = []; for (let k = 0; k <= 9; k++) { const t = k / 9, X = a + (x - a) * t, Z = c + (z - c) * t, Y = ya + (y - ya) * t + 3.5 - 4 * t * (1 - t) * 0.55; pts.push(new THREE.Vector3(X, Y, Z)); if (k && k < 9) { const b = new THREE.Mesh(bulb, glow); b.position.set(X, Y - 0.06, Z); F.add(b); } } F.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#3a2a1c' }))); } if (i < P2.length - 1) { const m = new THREE.Mesh(pole, bamboo); m.position.set(x, y + 1.8, z); m.castShadow = true; F.add(m); } }
    F.visible = false; this.group.add(F);

    await progress(0.85, 'পথঘাট চেনা হচ্ছে');
    this.nav = new Nav((x, z) => (this.deep(x, z) || this.y(x, z) < WATER_Y || this.solid.blocked(x, z, 0.42) ? 99 : roadDist(x, z) < 0.2 ? 0.7 : yardAt(x, z) > 0.5 ? 0.9 : plotAt(x, z) ? 2.6 : inGarden(x, z, 0.5) ? 8 : 1.35));
  }
  /** The land the village grew into: western houses and the lotus lake, the southern hamlet, and small additions near home. */
  private outer(a: (m: Model, x: number, z: number, o?: Put) => unknown, clear: (from: number, bad: (x: number, z: number) => boolean) => void, wall: number) {
    const wide = (x: number, z: number) => x < OLD_BOUNDS.x0 - 0.5 || z > OLD_BOUNDS.z1 + 0.5; clear(wall, (x, z) => wide(x, z) && this.taken(x, z, 2.2));
    // near home
    a(Q.yardStove(), ...STOVE, { rot: 0.1, col: [0.9, 0.7] }); this.smokes.push([STOVE[0], 0.9, STOVE[1]]); a(P.mat(), STOVE[0] - 1.25, STOVE[1] + 0.1, { rot: 0.1, s: 0.55 }); a(Q.woodPile(), -46.2, 7.2, { rot: 1.4, col: [1.6, 1.1] }); a(Q.swingFrame(), SWING.x, SWING.z); for (const s of [-1, 1]) this.solid.box(SWING.x + s * 1.1, SWING.z, 0.2, 2); a(Q.hopCourt(), -33.4, 25.4, { rot: 0.35 }); a(Q.grindStone(), -41.4, 11.9, { rot: 0.5 });
    if (!this.solid.blocked(CLIMB[0], CLIMB[1], 0.6)) a(N.mangoTree(2), ...CLIMB, { rot: 1, s: 1.05, col: 0.36, shade: 2.6 }); a(Q.leaningPalm(), LEAN.x, LEAN.z, { rot: LEAN.yaw, col: 0.3 });
    a(Q.fallenLog(), LOG.x, LOG.z, { rot: LOG.yaw, col: [1.9, 0.4] });
    a(Q.dhekiBase(), -10.8, 8.4, { rot: Math.PI / 2, col: [0.6, 1.6] }); a(Q.paddyMat(), 35.6, -6.9, { rot: 0.1 }); a(Q.paddyMat(2.6, 1.8), -4.2, 11, { rot: -0.1 });
    // the west: four homes, a cattle shed, the lake's bathing steps
    a(B.mudHouse({ w: 6.2, d: 3.8, wall: '#c99a6a', band: '#4f6d5a', door: '#6a3a2a', seed: 11 }), -112, -13.4, { col: [6.8, 5.4, 0, 0.5], shade: 5 }); a(B.mudHouse({ w: 5.4, d: 3.6, roof: 'thatch', wall: '#b88a5c', band: '#7a4a3a', seed: 12 }), -121, -14, { col: [6, 5.2, 0, 0.5], shade: 5 }); a(B.mudHouse({ w: 6, d: 3.8, wall: '#d2a878', band: '#5a5f7a', door: '#2f6486', seed: 13 }), -130, -12.6, { rot: 0.12, col: [6.6, 5.4, 0, 0.5], shade: 5 }); this.lamps.push([-112, 2.1, -9.4], [-121, 2.1, -10], [-130, 2.1, -8.6]); this.smokes.push([-116.4, 2.6, -12.6], [-133.6, 2.8, -11]);
    a(B.haystack(), -105.4, -12.2, { s: 0.85, col: 1.5, shade: 2 }); a(B.haystack(), -136.4, -8.6, { s: 0.8, col: 1.45, shade: 2 }); a(Q.paddyMat(3.6, 2.4), -117, -6.4, { rot: 0.06 }); a(B.coop(), -125.6, -8.4, { rot: 0.3, col: 0.75 }); a(P.laundry(), -108.4, -5.6, { rot: 0.2 }); a(N.gourdTrellis(), -126, -16.4, { col: [2.8, 1.8] }); a(N.marigold(1), -109, -9.2); a(N.marigold(2), -118.4, -9.8); a(B.tubeWell(), -104.4, -8.2, { rot: 0.6, col: 0.3 });
    a(B.ghat(), LAKE.x + 4, 15.4, { y: 0.1 }); for (const s of [-1, 1]) this.solid.box(LAKE.x + 4 + s * 1.9, 16.2, 0.45, 2.6); a(B.bench(), -119.6, 13.4, { rot: 0.2, col: [1.7, 0.4] }); a(Q.washing(), -117, 14.6, { rot: 0.4 });
    // the south: potters
    a(B.mudHouse({ w: 6, d: 3.8, wall: '#b9805a', band: '#7a3f30', door: '#5a3a24', seed: 14 }), -21.6, 99.6, { col: [6.6, 5.4, 0, 0.5], shade: 5 }); a(B.mudHouse({ w: 5.6, d: 3.6, roof: 'thatch', wall: '#c2936a', band: '#8a4f36', seed: 15 }), -6.4, 99.8, { rot: -0.08, col: [6.2, 5.2, 0, 0.5], shade: 5 }); this.lamps.push([-21.6, 2.1, 103.6], [-6.4, 2.1, 103.8]); a(Q.kiln(), -24.6, 108.6, { rot: 0.5, col: 1.6, shade: 2 }); this.smokes.push([-24.6, 1.9, 108.6], [-24.4, 2.4, 108.4]);
    a(Q.potRack(14, 1), -8.2, 108.6, { rot: 0.1, col: [3, 1.5, 0, 0.5] }); a(Q.potRack(10, 2), -17.6, 110, { rot: -0.2, col: [3, 1.1, 0, 0.25] }); a(Q.potRack(6, 3), -2.6, 106.4, { rot: 0.7, col: [3, 0.6] }); a(B.waterPot(), -14.4, 105.4, { s: 0.8 }); for (let i = 0; i < 3; i++) a(P.basket('empty'), -15.4 + i * 0.5, 103.8);
    // the weaver's
    a(B.mudHouse({ w: 6, d: 3.8, wall: '#cfa67a', band: '#6a3f5a', door: '#35508a', seed: 16 }), 15, 98.8, { col: [6.6, 5.4, 0, 0.5], shade: 5 }); this.lamps.push([15, 2.1, 102.8]); a(Q.loom(), 9.2, 105.6, { rot: 0.25, col: [2, 1.8, 0, -0.3], shade: 2.4 }); a(P.laundry(), 19.4, 106.6, { rot: -0.3 }); a(Q.dhekiBase(), 14.6, 107, { rot: -1.2, col: [0.6, 1.6] });
    // mosque and the boatmen's homes
    a(Q.mosque(), 46, 78.6, { col: [8.4, 6], shade: 6 }); this.lamps.push([46, 2.3, 82]); a(B.bench(), 39.6, 85, { rot: 0.7, col: [1.7, 0.4] }); a(N.marigold(3), 41.4, 82.2); a(N.marigold(1), 50.6, 82.2); a(B.waterPot(), 50.9, 83.6, { s: 0.9 });
    a(B.mudHouse({ w: 6, d: 3.8, roof: 'thatch', wall: '#b88a5c', band: '#2f5f7a', door: '#2f6486', seed: 17 }), 61.6, 101.8, { col: [6.6, 5.4, 0, 0.5], shade: 5 }); this.lamps.push([61.6, 2.1, 105.8]); a(P.boat(), 68.6, 106.4, { rot: 1.2, y: 0.12, col: [3.2, 1.2] }); for (let i = 0; i < 3; i++) a(P.fishTrap(), 57.4 + i * 0.6, 106 + (i % 2) * 0.5); a(P.laundry(), 56, 108.8, { rot: 0.1 });
  }
  /** Roads, yards, water, crops and buildings where no tree may stand. */
  private taken(x: number, z: number, m: number) { return OPEN.some(([a, b, q]) => Math.hypot(x - a, z - b) < q + m * 0.5) || roadDist(x, z) < m * 0.8 || yardAt(x, z) > 0.05 || shore(x, z) < m * 0.7 || inJute(x, z, 1.5) || ellipse(PLAYFIELD, x, z) < 1.06 || Math.hypot(x - 46, z - 78) < 8 || (Math.abs(x - 24) < 3 && z < 76); }
  private forest(T: Record<string, Model[]>) {
    const r = rng(2024), sets = new Map<string, { m: Model; at: THREE.Matrix4[] }>(), put = (m: Model, id: string, x: number, z: number, s: number, y = 0) => { const k = `${id}|${Math.floor(x / 44)}|${Math.floor(z / 44)}`; (sets.get(k) ?? sets.set(k, { m, at: [] }).get(k)!).at.push(matrix([x, y ? y : this.ground.y(x, z), z], [0, r() * 6.28, 0], s)); }, R: Record<string, number> = { mango: 0.36, jack: 0.34, shimul: 0.6, coco: 0.24, tal: 0.3, banana: 0.55, bamboo: 1.3, bush: 0.5, flame: 0.34 };
    const plant = (x: number, z: number, k: string, s: number, solid = true) => { const i = Math.floor(r() * T[k].length); put(T[k][i], k + i, x, z, s * r.range(0.9, 1.12)); this.keep.push({ x, z, r: R[k] + 0.6 }); if (solid) this.solid.circle(x, z, R[k] * s); };
    // groves and bushes inside the new land
    for (let i = 0; i < 620; i++) { const west = i % 2, x = west ? r.range(-149, -92) : r.range(-149, 72), z = west ? r.range(-69, 70) : r.range(71, 127), q = r(); if (this.taken(x, z, 1.6)) continue; if (i < 400) { if (this.free(x, z, 0.7)) plant(x, z, 'bush', r.range(0.7, 1.15)); } else if (this.free(x, z, 3.2)) plant(x, z, q < 0.28 ? 'mango' : q < 0.46 ? 'jack' : q < 0.64 ? 'coco' : q < 0.74 ? 'banana' : q < 0.84 ? 'bamboo' : q < 0.9 ? 'tal' : q < 0.95 ? 'flame' : 'shimul', 1); }
    // and the haze of trees beyond it
    for (let i = 0; i < 330; i++) { const side = r(), x = side < 0.34 ? r.range(-192, BOUNDS.x0 - 2) : side < 0.52 ? r.range(-192, -137) : side < 0.86 ? r.range(-190, 70) : r.range(102, 134), z = side < 0.34 ? r.range(-116, 166) : side < 0.52 ? r.range(-116, BOUNDS.z0 - 2) : side < 0.86 ? r.range(BOUNDS.z1 + 2, 166) : r.range(100, 166), q = r(); if (shore(x, z) < 1 || !this.free(x, z, 1.8) || roadDist(x, z) < 1.4) continue; plant(x, z, q < 0.36 ? 'mango' : q < 0.52 ? 'jack' : q < 0.68 ? 'coco' : q < 0.78 ? 'tal' : q < 0.93 ? 'bamboo' : 'shimul', r.range(0.95, 1.35), false); }
    // jute, and lotus on the lake
    const J = [1, 2, 3].map((s) => Q.jute(s)), O = [1, 2, 3].map((s) => Q.lotus(s)); for (const j of JUTE) for (let x = j.x0; x < j.x1; x += 0.82) for (let z = j.z0; z < j.z1; z += 0.82) { const X = x + r.range(-0.25, 0.25), Z = z + r.range(-0.25, 0.25); if (roadDist(X, Z) < 0.5 || shore(X, Z) < 1.4) continue; const i = Math.floor(r() * 3); put(J[i], 'jute' + i, X, Z, r.range(0.85, 1.12)); }
    for (let i = 0; i < 260; i++) { const a = r() * 6.28, d = Math.sqrt(r()), x = LAKE.x + Math.cos(a) * d * LAKE.rx, z = LAKE.z + Math.sin(a) * d * LAKE.rz, s = shore(x, z); if (s > -0.9 || Math.hypot(x + 116, z - 17) < 5.4 || (d < 0.42 && r() < 0.75)) continue; put(O[i % 3], 'lotus' + (i % 3), x, z, r.range(0.85, 1.25), WATER_Y + 0.01); }
    for (const { m, at } of sets.values()) for (const [t, gs] of m.parts) { const im = new THREE.InstancedMesh(gs.length > 1 ? mergeGeometries(gs) : gs[0], mat(t), at.length); at.forEach((q, i) => im.setMatrixAt(i, q)); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); this.group.add(im); }
  }
  wheel!: ReturnType<typeof makeNagordola>; balloons: THREE.Mesh[] = [];
  private fairBoxes: ReturnType<Colliders['box']>[] = [];
  /** Set up the winter fair, or fold it away. */
  openFair(on: boolean) { this.fair.visible = on; for (const b of this.fairBoxes) this.solid.remove(b); this.fairBoxes = on ? [this.solid.box(33.6, 52, 3, 1.6), this.solid.box(37.8, 52, 3, 1.6), this.solid.box(30.4, 57, 2.3, 0.3, 0.5), this.solid.box(35, 57.5, 2.5, 1.5), this.solid.box(46.5, 53, 3.8, 1.9), this.solid.box(35.6, 47.6, 0.4, 0.8), this.solid.box(40.4, 47.6, 0.4, 0.8), this.solid.box(41.6, 57.4, 0.9, 1.4, 1)] : []; for (const b of this.balloons) b.visible = true; }
  room!: THREE.Object3D; private gateGoal = 0; private gateBox: ReturnType<Colliders['box']> | null = null;
  setGate(open: boolean, snap = false) { this.gateGoal = open ? -1.75 : 0; if (snap) this.gate.rotation.y = this.gateGoal; if (open && this.gateBox) { this.solid.remove(this.gateBox); this.gateBox = null; } else if (!open && !this.gateBox) this.gateBox = this.solid.box(-56, 13.9, 2, 0.2); }
  /** Decks and steps you can stand on above the terrain. */
  private decks = [
    { x0: 75, x1: 81.8, z0: 21.1, z1: 22.9, y: () => 0.2 },
    { x0: 23.9, x1: 24.9, z0: 60, z1: 69.6, y: () => 0.5 },
    { x0: -117.7, x1: -114.3, z0: 15.1, z1: 18.8, y: (_x: number, z: number) => 0.12 - Math.floor(Math.max(0, (z - 15.15) / 0.5)) * 0.24 },
    { x0: -7.7, x1: -4.3, z0: 24.3, z1: 28, y: (_x: number, z: number) => 0.12 - Math.floor(Math.max(0, (z - 24.35) / 0.5)) * 0.24 },
  ];
  private deck(x: number, z: number) { return this.decks.find((d) => x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1); }
  y(x: number, z: number) { if (z > 300) return 0; const g = this.ground.y(x, z), d = this.deck(x, z); return d ? Math.max(g, d.y(x, z)) : g; }
  deep(x: number, z: number) { return z < 300 && WATER_Y - this.y(x, z) > WADE; }
  plant(density: number) { this.ground.plant((x, z) => this.keep.some((k) => Math.abs(k.x - x) < k.r * 0.7 && Math.abs(k.z - z) < k.r * 0.7), density); }
}
void YARDS;
