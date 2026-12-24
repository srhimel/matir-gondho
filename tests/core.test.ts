import test from 'node:test';
import assert from 'node:assert/strict';
import { MissionRunner, type Mission } from '../src/systems/missions.ts';
import { AREAS, BOUNDS, GARDEN, PLOUGH_PLOT, POND, ROADS, isDeep, plotAt, roadDist, shore, yardAt } from '../src/world/map.ts';
import { Colliders, Nav } from '../src/world/nav.ts';
import { bnNum } from '../src/core/util.ts';

type Ctx = { n: number; log: string[] };
const tick = () => new Promise((r) => setTimeout(r, 0));
const sample = (): Mission<Ctx>[] => [
  { id: 'a', no: 1, chapter: 1, title: { bn: '', en: '' }, brief: { bn: '', en: '' }, area: 'home', setup: (c) => { c.log.push('setup'); }, cleanup: (c) => { c.log.push('cleanup'); }, steps: [
    { text: { bn: '', en: '' }, enter: (c) => { c.log.push('in1'); }, exit: async (c) => { await tick(); c.log.push('out1'); }, tick: (c) => { c.n++; }, done: (c) => c.n >= 3 },
    { text: { bn: '', en: '' }, enter: (c) => { c.log.push('in2'); }, done: (c) => c.n >= 10, tick: (c) => { c.n += 5; } } ] },
  { id: 'b', no: 2, chapter: 1, title: { bn: '', en: '' }, brief: { bn: '', en: '' }, area: 'home', needs: ['a'], steps: [{ text: { bn: '', en: '' }, done: () => false }] },
  { id: 'c', no: 3, chapter: 1, title: { bn: '', en: '' }, brief: { bn: '', en: '' }, area: 'home' },
];

test('missions run in order, once, and always clean up', async () => {
  const c: Ctx = { n: 0, log: [] }, r = new MissionRunner(sample(), c), seen: string[] = []; r.onChange = (e) => seen.push(e);
  assert.deepEqual(r.list.map((m) => r.state(m)), ['open', 'locked', 'planned']);
  assert.equal(await r.start('c'), false); assert.equal(await r.start('a'), true); assert.equal(await r.start('b'), false);
  for (let i = 0; i < 20 && r.active; i++) { r.update(0.1); r.update(0.1); await tick(); await tick(); }
  assert.deepEqual(c.log, ['setup', 'in1', 'out1', 'in2', 'cleanup']); assert.deepEqual(seen, ['start', 'step', 'done']);
  assert.equal(r.state(r.list[0]), 'done'); assert.equal(r.state(r.list[1]), 'open'); await r.start('b'); r.stop(); assert.equal(r.active, null);
});

test('every named place has a dry, open spot to stand on', () => {
  for (const a of AREAS) { const [x, z] = a.spawn; assert.ok(!isDeep(x, z), `${a.id} spawn is under water`); assert.ok(x > BOUNDS.x0 && x < BOUNDS.x1 && z > BOUNDS.z0 && z < BOUNDS.z1, a.id); }
});
test('roads stay out of water and out of the vegetable garden', () => {
  for (const r of ROADS.slice(0, 9)) for (const [x, z] of r.pts) { assert.ok(shore(x, z) > -0.6, `road in water at ${x.toFixed(1)}, ${z.toFixed(1)}`); assert.ok(!(x > GARDEN.x0 && x < GARDEN.x1 && z > GARDEN.z0 && z < GARDEN.z1), 'road crosses the garden'); }
});
test('landmarks are where the missions expect them', () => {
  assert.ok(isDeep(POND.x, POND.z)); assert.ok(isDeep(86, 0)); assert.equal(PLOUGH_PLOT.crop, 'plough'); assert.equal(plotAt(0, 0), null); assert.ok(yardAt(-35, 15) > 0.9); assert.ok(roadDist(-16, -20) < 0);
});
test('walkers route around solid things and slide along them', () => {
  const s = new Colliders(); s.box(0, 0, 20, 2); const n = new Nav((x, z) => (s.blocked(x, z, 0.4) ? 99 : 1)), p = n.path(0, -6, 0, 6); assert.ok(p.length > 4); assert.deepEqual(p[p.length - 1], [0, 6]); for (const [x, z] of p) assert.ok(!s.blocked(x, z, 0.3), `path hits the wall at ${x}, ${z}`);
  const q = { x: 0.5, z: 0.9 }; s.resolve(q, 0.3); assert.ok(Math.abs(q.z - 1.3) < 1e-6 && q.x === 0.5);
});
test('Bangla numerals', () => assert.equal(bnNum(1996), '১৯৯৬'));

test('all 27 missions are listed in order, and playable ones are well formed', async () => {
  const { MISSIONS, CHAPTERS } = await import('../src/content/missions.ts'); assert.deepEqual(MISSIONS.map((m) => m.no), [...Array(27)].map((_, i) => i + 1)); assert.equal(new Set(MISSIONS.map((m) => m.id)).size, 27);
  for (const m of MISSIONS) { assert.ok(CHAPTERS.some((c) => c.no === m.chapter)); assert.ok(AREAS.some((a) => a.id === m.area), m.id); if (m.steps) { assert.ok(m.cleanup, `${m.id} must clean up`); for (const s of m.steps) assert.equal(typeof s.done, 'function'); } }
  for (const m of MISSIONS) assert.ok(m.steps?.length, `Mission ${m.no} is playable`);
});
test('the cow road passes the garden gap but never enters it', () => { const cowRoad = ROADS[1].pts; assert.ok(cowRoad.some(([x, z]) => Math.hypot(x - GARDEN.x0 - 4.9, z - GARDEN.z0) < 8)); });
test('twelve secrets, each with a hint and a note in both languages', async () => { const { SECRETS } = await import('../src/content/secrets.ts'); assert.equal(SECRETS.length, 12); assert.equal(new Set(SECRETS.map((s) => s.id)).size, 12); for (const s of SECRETS) for (const t of [s.title, s.hint, s.note]) assert.ok(t.bn && t.en, s.id); });
