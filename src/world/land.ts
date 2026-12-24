// The outer village: the lotus lake and western houses, and the hamlet south of the canal. Pure data.
export const LAKE = { x: -120, z: 26, rx: 15, rz: 10 } as const;
/** Village edges before it grew; the older plants are still sown by these. */
export const OLD_BOUNDS = { x0: -92, x1: 92, z0: -70, z1: 70 } as const;
export const OUTER_ROADS: [number, [number, number][]][] = [
  [1.5, [[-91, -9], [-106, -5], [-120, 2.4], [-134, 3], [-150, -2]]],
  [1.1, [[-106, -5], [-101, 10], [-101, 26], [-103, 40], [-96, 54], [-82, 65], [-64, 72]]],
  [1.2, [[23, 70], [20, 80], [6, 91], [-14, 94], [-36, 92], [-52, 84], [-64, 72]]],
  [1.1, [[20, 80], [36, 88], [52, 93], [66, 97]]],
  [0.9, [[-66, 42], [-67, 58], [-64, 72]]],
  [0.9, [[-116, 1.4], [-116, 14.4]]],
];
export const OUTER_YARDS = [
  { x: -119, z: -7, rx: 16, rz: 5.4 }, { x: -14, z: 106, rx: 14, rz: 6.6 }, { x: 14, z: 105, rx: 9, rz: 5.6 }, { x: 46, z: 86, rx: 10, rz: 4.6 }, { x: 62, z: 107, rx: 8.6, rz: 4.8 },
];
/** পাটক্ষেত: jute, taller than Raju. */
export const JUTE = [{ x0: -98, x1: -84, z0: 13, z1: 30 }, { x0: -34, x1: -5, z0: 114, z1: 126 }, { x0: 28, x1: 52, z0: 109, z1: 124 }];
export const inJute = (x: number, z: number, m = 0) => JUTE.some((j) => x > j.x0 - m && x < j.x1 + m && z > j.z0 - m && z < j.z1 + m);
/** Open grass where the southern children play. */
export const PLAYFIELD = { x: -43, z: 103, rx: 13, rz: 8.5 };
/** Raju's yard: Dadi's stove and Minu's swing. */
export const STOVE: [number, number] = [-31.2, 8.4];
export const SWING = { x: -31.2, z: 28.4, yaw: 0 };
/** The mango tree children climb. */
export const CLIMB: [number, number] = [-10.6, -9.6];
/** The palm that leans over the pond, root first, and which way it leans. */
export const LEAN = { x: 13.2, z: 38.6, yaw: Math.PI };
/** Where the children play blind man's buff; they move to whichever is nearest. */
export const SITES: [number, number][] = [[-4, -12.4], [-43, 103], [-97, -17.6]];
/** The fallen log on the canal bend where the newlyweds sit, looking at the water. */
export const LOG = { x: -4.4, z: 63.1, yaw: Math.PI };
/** Bushes are kept out of these: [x, z, radius]. */
export const OPEN: [number, number, number][] = [...SITES.map(([x, z]): [number, number, number] => [x, z, 4.4]), [CLIMB[0], CLIMB[1], 2.8], [SWING.x, SWING.z, 2.8], [LEAN.x - 1, LEAN.z, 3], [LEAN.x - 4, LEAN.z + 5, 3.4], [-34, 25.4, 2.6], [-101.8, -11, 3], [CLIMB[0] + 1, CLIMB[1] + 5, 3]];
