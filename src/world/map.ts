// The village of Shimultoli as pure data: one connected world, no level loads.
// x runs west to east, z runs north (-) to south (+), one unit is one metre.
import { HAT_YARD } from './hat.ts';
import { LAKE, OUTER_ROADS, OUTER_YARDS } from './land.ts';
import { clamp, curve, distPolyline, fbm, noise, smooth, lerp } from '../core/util.ts';

export type P2 = readonly [number, number];
export interface Text { bn: string; en: string }

export const BOUNDS = { x0: -150, x1: 92, z0: -70, z1: 128 } as const;
export const WATER_Y = -0.6;
/** Deeper than this under the surface and you are no longer wading. */
export const WADE = 0.28;

// ---------------------------------------------------------------- water
export const POND = { x: -6, z: 36, rx: 17, rz: 10.5 } as const;
export const riverX = (z: number) => 86 + Math.sin(z * 0.045) * 4 + Math.sin(z * 0.11 + 1) * 1.5;
export const RIVER_HALF = 12;
export const CANAL = curve([[84, 56], [70, 62], [52, 66.5], [30, 65], [12, 63], [-2, 58], [-6, 46]]);
export const CANAL_HALF = 2.9;

/** Signed distance to the nearest shoreline: negative is in the water. */
export function shore(x: number, z: number) {
  const wob = (noise(x * 0.35, z * 0.35) - 0.5) * 1.3;
  const pond = (Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz) - 1) * POND.rz + wob;
  const river = Math.abs(x - riverX(z)) - RIVER_HALF + wob;
  const canal = z > 40 && x > -14 ? distPolyline(x, z, CANAL) - CANAL_HALF + wob * 0.6 : 99;
  const lake = (Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) - 1) * LAKE.rz + wob;
  return Math.min(pond, river, canal, lake);
}
function depthAt(x: number, z: number) {
  return Math.abs(x - riverX(z)) < RIVER_HALF + 5 ? 3.2 : 2.3;
}

// ---------------------------------------------------------------- roads
interface Road { w: number; pts: [number, number][]; box: number[] }
const LAID = (
  [
    [1.3, [[-35, 21], [-28, 16.5], [-22, 16], [-19.5, 5], [-18, -10], [-16, -20]]],
    [1.6, [[-92, -9], [-74, -12], [-60, -15], [-42, -19.5], [-16, -20.5], [2, -22], [20, -23], [38, -25], [52, -28]]],
    [1.1, [[-55, 19], [-63, 12], [-64, 0], [-60, -15]]],
    [1.7, [[-22, 16], [-10, 17], [3, 14.5], [10, 8], [18, 5], [27, 4], [38, 8.5], [50, 15.5], [62, 20], [73, 22]]],
    [1.3, [[18, 5], [22, -4], [21, -14], [20, -23]]],
    [1.0, [[-35, 21], [-42, 28], [-55, 37], [-66, 42]]],
    [1.1, [[3, 14.5], [13, 22], [15.5, 34], [20, 44], [37, 48]]],
    [1.3, [[50, 15.5], [50, 2], [47, -13], [51, -28]]],
    [1.2, [[51, 17], [47, 33], [39, 47]]],
    [0.8, [[37, 50], [30, 57], [25, 61.5], [23, 70]]],
    ...OUTER_ROADS,
  ] as [number, P2[]][]
).map(([w, pts]): Road => {
  const c = curve(pts), xs = c.map((p) => p[0]), zs = c.map((p) => p[1]);
  return { w, pts: c, box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] };
});

export const ROADS = LAID;
/** The roads there were before the village grew. */
export const OLD_ROADS = LAID.slice(0, 10);

/** Signed distance to the nearest road edge, capped at 5 m. */
export const roadDist = (x: number, z: number, list = ROADS) => {
  let best = 5;
  for (const r of list) if (x > r.box[0] - 7 && x < r.box[1] + 7 && z > r.box[2] - 7 && z < r.box[3] + 7) best = Math.min(best, distPolyline(x, z, r.pts) - r.w);
  return best;
};

// ---------------------------------------------------------------- courtyards and open ground
export interface Ellipse { x: number; z: number; rx: number; rz: number }
/** Swept-mud courtyards (উঠান). */
export const YARDS: Ellipse[] = [
  { x: -35, z: 15, rx: 12, rz: 8.5 },
  { x: -55, z: 17.5, rx: 6.5, rz: 4 },
  { x: -31, z: -2.5, rx: 7, rz: 4 },
  { x: -6, z: 8.5, rx: 7, rz: 4.5 },
  { x: 28, z: 42, rx: 7, rz: 4.5 },
  { x: 34, z: -8, rx: 7, rz: 4.5 },
  { x: 14, z: -3, rx: 7.5, rz: 6 },
  { x: 29, z: 1.5, rx: 5, rz: 2.5 },
  { x: 51, z: 15, rx: 15, rz: 10 },
  { x: 55, z: -40, rx: 15, rz: 6 },
  { x: 40, z: 55, rx: 12, rz: 5.5 },
  HAT_YARD,
  ...OUTER_YARDS,
];
/** The yards the older plants were sown around. */
export const OLD_YARDS = YARDS.slice(0, 11);
export const ellipse = (e: Ellipse, x: number, z: number) => Math.hypot((x - e.x) / e.rx, (z - e.z) / e.rz);
export const yardAt = (x: number, z: number, list = YARDS) => {
  let m = 0;
  for (const e of list) m = Math.max(m, 1 - smooth(0.78, 1.12, ellipse(e, x, z)));
  return m;
};
export const PASTURE: Ellipse = { x: 12, z: -47, rx: 24, rz: 16 };

// ---------------------------------------------------------------- paddy fields (ধানক্ষেত)
export const FIELD = { x0: -80, x1: -12, z0: -62, z1: -24, cols: 5, rows: 3 } as const;
export type Crop = 'gold' | 'green' | 'seedling' | 'plough';
export const CROPS: Crop[][] = [
  ['gold', 'gold', 'green', 'green', 'gold'],
  ['green', 'seedling', 'green', 'gold', 'green'],
  ['seedling', 'green', 'gold', 'plough', 'seedling'],
];
export interface Plot { col: number; row: number; crop: Crop; edge: number; x0: number; x1: number; z0: number; z1: number }
export function plotAt(x: number, z: number): Plot | null {
  if (x < FIELD.x0 || x > FIELD.x1 || z < FIELD.z0 || z > FIELD.z1) return null;
  const pw = (FIELD.x1 - FIELD.x0) / FIELD.cols, pd = (FIELD.z1 - FIELD.z0) / FIELD.rows;
  const col = clamp(Math.floor((x - FIELD.x0) / pw), 0, FIELD.cols - 1);
  const row = clamp(Math.floor((z - FIELD.z0) / pd), 0, FIELD.rows - 1);
  const x0 = FIELD.x0 + col * pw, z0 = FIELD.z0 + row * pd;
  const edge = Math.min(x - x0, x0 + pw - x, z - z0, z0 + pd - z);
  return { col, row, crop: CROPS[row][col], edge, x0, x1: x0 + pw, z0, z1: z0 + pd };
}
/** The plot father ploughs in Mission 2. */
export const PLOUGH_PLOT = plotAt(-32, -30)!;

/** Rahim chacha's vegetable garden, beside the cow route. */
export const GARDEN = { x0: -50, x1: -39, z0: -13, z1: -5.5 } as const;
export const inGarden = (x: number, z: number, m = 0) =>
  x > GARDEN.x0 - m && x < GARDEN.x1 + m && z > GARDEN.z0 - m && z < GARDEN.z1 + m;

// ---------------------------------------------------------------- height
export function height(x: number, z: number) {
  let h = (fbm(x * 0.045 + 50, z * 0.045 + 50) - 0.5) * 0.9;
  h *= 1 - yardAt(x, z) * 0.9;
  const inP = 1 - smooth(0.8, 1.15, ellipse(PASTURE, x, z));
  h *= 1 - inP * 0.85;
  const rd = roadDist(x, z);
  h = lerp(h, 0.05, (1 - smooth(-0.6, 1.8, rd)) * 0.75);
  const fx = Math.min(x - FIELD.x0, FIELD.x1 - x), fz = Math.min(z - FIELD.z0, FIELD.z1 - z);
  const f = smooth(-2.5, 0, Math.min(fx, fz));
  if (f > 0) {
    const p = plotAt(x, z);
    const bed = p ? lerp(0.16, -0.12, smooth(0.25, 0.75, p.edge)) : 0.16;
    h = lerp(h, bed, f);
  }
  const s = shore(x, z);
  if (s < 3.2) h = lerp(h, -depthAt(x, z), smooth(3.2, -4, s));
  return h;
}
export const waterDepth = (x: number, z: number) => WATER_Y - height(x, z);
export const isDeep = (x: number, z: number) => waterDepth(x, z) > WADE;

// ---------------------------------------------------------------- named places
export type AreaId =
  | 'home' | 'cowshed' | 'paddy' | 'pond' | 'banyan' | 'school' | 'market' | 'ghat' | 'orchard' | 'pasture' | 'tea' | 'fair' | 'lake' | 'potters' | 'south';
export interface Area { id: AreaId; name: Text; note: Text; x: number; z: number; r: number; spawn: P2 }
const A = (id: AreaId, bn: string, en: string, nbn: string, nen: string, x: number, z: number, r: number, spawn: P2): Area =>
  ({ id, name: { bn, en }, note: { bn: nbn, en: nen }, x, z, r, spawn });
export const AREAS: Area[] = [
  A('home', 'নিজের বাড়ি', 'Home', 'ঘুম, খাওয়া আর ঘরের কাজ', 'Sleep, meals and chores', -35, 14, 12, [-34, 15]),
  A('cowshed', 'গোয়ালঘর', 'Cowshed', 'লালি আর ধলির ঘর', 'Where Lali and Dholi live', -56, 15, 7, [-54, 19]),
  A('paddy', 'ধানক্ষেত', 'Paddy fields', 'বাবার হাল চাষের জমি', "Father's land", -44, -42, 26, [-24, -22]),
  A('pasture', 'সবুজ মাঠ', 'Green field', 'গরু চরে, বিকেলে ফুটবল', 'Cows by morning, football by afternoon', 12, -46, 19, [10, -32]),
  A('banyan', 'বটতলা', 'Banyan tree', 'বন্ধুদের আড্ডা', 'Where the friends meet', 14, -4, 9, [14, 4]),
  A('pond', 'বড় পুকুর', 'Big pond', 'মাছ ধরা আর সাঁতার', 'Fishing and swimming', -6, 33, 17, [-6, 22]),
  A('tea', 'চায়ের দোকান', 'Tea stall', 'খবর, ক্রিকেট আর ক্যারাম', 'News, cricket and carrom', 29, 0, 6, [29, 3]),
  A('market', 'হাট-বাজার', 'Village market', 'শনি আর মঙ্গলবারে হাট', 'Market day is Saturday and Tuesday', 51, 14, 14, [50, 16]),
  A('school', 'গ্রামের স্কুল', 'Village school', 'গ্রীষ্মের ছুটি চলছে', 'Closed for summer vacation', 55, -42, 15, [54, -35]),
  A('ghat', 'নদীর ঘাট', 'River ghat', 'নৌকা আর নদীর হাওয়া', 'Boats and river wind', 72, 22, 9, [68, 21.5]),
  A('orchard', 'আমবাগান', 'Mango orchard', 'ঝড়ের দিনে আম কুড়ানো', 'Mangoes fall when it storms', -66, 45, 14, [-60, 40]),
  A('fair', 'মেলার মাঠ', 'Fairground', 'পৌষ মেলা বসবে এখানে', 'The winter fair is held here', 40, 54, 12, [38, 50]),
  A('lake', 'পদ্ম দিঘি', 'Lotus lake', 'ফোটা পদ্ম আর কলার ভেলা', 'Lotus in bloom, and a banana raft', -119, 20, 17, [-114, 4]),
  A('potters', 'কুমারপাড়া', "Potters' lane", 'মাটি, চাকা আর ভাটার ধোঁয়া', 'Clay, wheels and kiln smoke', -10, 104, 17, [-13, 101]),
  A('south', 'দক্ষিণপাড়া', 'South hamlet', 'মসজিদ, তাঁতঘর আর মাঝিদের ঘর', 'The mosque, the weaver and the boatmen', 47, 89, 16, [44, 86.6]),
];
export const area = (id: AreaId) => AREAS.find((a) => a.id === id)!;
export function areaAt(x: number, z: number): Area | null {
  let best: Area | null = null, bd = 1;
  for (const a of AREAS) {
    const d = Math.hypot(x - a.x, z - a.z) / a.r;
    if (d < bd) { bd = d; best = a; }
  }
  return best;
}
