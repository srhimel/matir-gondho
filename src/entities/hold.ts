// What a villager can have in the hands, and how it sits there.
import * as THREE from 'three';
import type { Puppet } from '../assets/characters.ts';
import type { Model } from '../assets/kit.ts';
import * as P from '../assets/props.ts';
import * as Q from '../assets/para.ts';
import { kettle } from '../assets/buildings.ts';
import { headLoad, scales } from '../assets/bazar.ts';

type V = [number, number, number];
interface Grip { make: () => Model; bone: string; p: V; r: V; s?: number }
const G = (make: () => Model, bone: string, p: V, r: V = [0, 0, 0], s = 1): Grip => ({ make, bone, p, r, s });
export const HOLD: Record<string, Grip> = {
  broom: G(Q.broom, 'handR', [0, -0.05, 0.02], [-0.25, 0, 0]), kula: G(Q.kula, 'handR', [0.2, -0.05, 0.08], [1.28, 0, 0]), can: G(Q.waterCan, 'handR', [0, -0.05, 0], [0.92, -Math.PI / 2, 0]), hammer: G(Q.hammer, 'handR', [0, -0.05, 0.02], [1.7, 0, 0]),
  axe: G(Q.axe, 'handR', [0.04, -0.05, 0.02], [2.5, 0, 0]), spade: G(P.spade, 'handR', [0, -0.05, 0.05], [2.9, 0, 0], 0.9), book: G(Q.paperBook, 'spine', [0, 0.1, 0.33], [0.75, 0, 0]), kantha: G(Q.kantha, 'hips', [0, 0, 0.3], [0.12, 0, 0]), net: G(Q.netHeap, 'hips', [0, 0, 0.32], [0.1, 0, 0]),
  bowl: G(Q.bowl, 'handL', [-0.02, -0.06, 0.07], [1.55, 0, 0]), khunti: G(Q.khunti, 'handR', [0, -0.05, 0.02], [0.5, 0, 0]), tea: G(Q.teaGlass, 'handR', [0, -0.08, 0.03], [0.75, 0, 0]), kettle: G(kettle, 'handR', [0, -0.34, 0.02], [1.6, 1.57, 0]), mango: G(() => P.mango(), 'handR', [0, -0.12, 0.05]), doll: G(Q.doll, 'handR', [0.08, -0.04, 0.1], [0.9, 0, 0]),
  umbrella: G(P.umbrella, 'handR', [0, -0.05, 0.02], [1.82, 0, 0], 0.95), scales: G(scales, 'handR', [0, -0.05, 0.02], [1.75, 0, 0]), sheaf: G(Q.paddySheaf, 'handL', [0, -0.08, 0.04], [1.2, 0, 0]), seedling: G(Q.seedlings, 'handL', [0, -0.06, 0.04], [1.5, 0, 0]), sickle: G(P.sickle, 'handR', [0, -0.05, 0.02], [1.6, 0, 0]),
  tyrestick: G(Q.stick, 'handR', [0, -0.05, 0.02], [1.3, 0, 0]), bag: G(P.shoppingBag, 'handL', [0.02, -0.52, 0.03], [0, 0, 0], 0.85), pole: G(P.bargePole, 'handR', [0, -1.6, 0.05], [0, 0, 0]),
};
/** Put it in their hands; the caller removes it. */
export function give(p: Puppet, id: string) { const g = HOLD[id]; if (!g) return null; const o = p.hold(g.make().build(), g.bone, g.p, g.r); if (g.s !== 1) o.scale.setScalar(g.s!); return o; }
/** A basket or a field hat, set on top of the head. */
export function wear(p: Puppet, what: 'mathal' | number, head = 0.155) { const o = (what === 'mathal' ? Q.mathal() : headLoad(what)).build(); if (what !== 'mathal') o.scale.setScalar(0.92); p.bones.head.add(o); o.position.y = head * (what === 'mathal' ? 1.62 : 1.95); return o as THREE.Object3D; }
