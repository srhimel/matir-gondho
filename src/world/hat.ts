// Where everyone sits in the হাট. Pure data: the village places the goods, the bazar module seats the people.
export type StallKind = 'hen' | 'rice' | 'jilapi' | 'churi' | 'paan' | 'fruit' | 'sweet' | 'tin';
export type MatKind = 'greens' | 'gourds' | 'eggs' | 'shutki' | 'bamboo' | 'mangoes' | 'pots' | 'barber';
export interface Spot<K> { kind: K; x: number; z: number; rot: number }
/** The market's second yard, south of the main road. */
export const HAT_YARD = { x: 48.4, z: 28, rx: 14.6, rz: 11.4 };
/** Stalls with a roof. The front looks along (sin rot, cos rot). */
export const STALLS: Spot<StallKind>[] = [
  { kind: 'rice', x: 42.4, z: 25, rot: 0.06 }, { kind: 'hen', x: 38, z: 25.4, rot: 0.16 }, { kind: 'jilapi', x: 52.9, z: 25.8, rot: -0.05 }, { kind: 'churi', x: 56.9, z: 25.9, rot: -0.12 },
  { kind: 'paan', x: 38.6, z: 32.6, rot: 0.2 }, { kind: 'fruit', x: 42.6, z: 33.2, rot: 0.04 }, { kind: 'sweet', x: 51.8, z: 33.2, rot: -0.04 }, { kind: 'tin', x: 55.7, z: 32.8, rot: -0.16 },
];
/** Goods laid out on the ground, the seller cross-legged behind them. */
export const MATS: Spot<MatKind>[] = [
  { kind: 'greens', x: 41.8, z: 14.6, rot: 0.3 }, { kind: 'eggs', x: 55.8, z: 12.6, rot: -0.2 }, { kind: 'shutki', x: 59.4, z: 13.8, rot: -0.5 }, { kind: 'bamboo', x: 62.8, z: 16.2, rot: -0.9 },
  { kind: 'mangoes', x: 44.6, z: 21.9, rot: 0.1 }, { kind: 'pots', x: 53.6, z: 22.2, rot: -0.1 }, { kind: 'gourds', x: 36.2, z: 29.2, rot: 1.2 }, { kind: 'barber', x: 62, z: 29.4, rot: -0.9 },
];
export const SONGS: [number, number] = [41.6, 28.7]; // the medicine seller's pitch
export const local = (s: { x: number; z: number; rot: number }, a: number, b: number): [number, number] => [s.x + a * Math.cos(s.rot) + b * Math.sin(s.rot), s.z - a * Math.sin(s.rot) + b * Math.cos(s.rot)];
