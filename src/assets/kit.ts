// The modelling kit: a tiny "Blender in code".
//   Model  – collects coloured parts and merges them per texture.
//   Rig    – the same, with bones and soft joints, for people and animals.
//   tube() – lofts elliptical rings along a path: limbs, bodies, trunks, boats.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, smooth, TAU } from '../core/util.ts';
import { isLeafy, mat } from './materials.ts';
import type { TexName } from './textures.ts';

export type V3 = readonly [number, number, number];
export interface PartOpts {
  c?: THREE.ColorRepresentation;
  /** Colour at the top; `c` is then the colour at the bottom. */
  c2?: THREE.ColorRepresentation;
  t?: TexName;
  p?: V3; r?: V3; s?: number | V3;
  /** Texture repeats per metre for box projection; 0 keeps the geometry's own UVs. */
  uv?: number;
  /** Darkening toward the bottom of the part: painted ambient occlusion. */
  ao?: number;
  /** Wind response at the top of the part (leaf textures only). */
  sway?: number;
  /** Per-vertex colour override. */
  paint?: (x: number, y: number, z: number, out: THREE.Color) => void;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _c1 = new THREE.Color(), _c2 = new THREE.Color();

export function matrix(p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: number | V3 = 1) {
  _e.set(r[0], r[1], r[2]); _q.setFromEuler(_e);
  typeof s === 'number' ? _s.set(s, s, s) : _s.set(s[0], s[1], s[2]);
  return new THREE.Matrix4().compose(_v.set(p[0], p[1], p[2]), _q, _s);
}

/** Bring any geometry to the kit's common layout. */
export function prepare(src: THREE.BufferGeometry, o: PartOpts) {
  const g = src.clone();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'sway', 'skinIndex', 'skinWeight'].includes(k)) g.deleteAttribute(k);
  g.morphAttributes = {};
  const n = g.attributes.position.count;
  if (!g.index) g.setIndex([...Array(n).keys()]);
  if (!g.attributes.normal) g.computeVertexNormals();
  _m.copy(matrix(o.p, o.r, o.s));
  if (o.p || o.r || o.s !== undefined) g.applyMatrix4(_m);
  if (_m.determinant() < 0) { const ix = g.index!.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
  const pos = g.attributes.position, nor = g.attributes.normal;
  let y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < n; i++) { const y = pos.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const h = Math.max(1e-4, y1 - y0);
  const col = new Float32Array(n * 3);
  _c1.set(o.c ?? 0xffffff); _c2.set(o.c2 ?? o.c ?? 0xffffff);
  const ao = o.ao ?? 0.12;
  for (let i = 0; i < n; i++) {
    const t = (pos.getY(i) - y0) / h;
    _c.copy(_c1).lerp(_c2, t);
    o.paint?.(pos.getX(i), pos.getY(i), pos.getZ(i), _c);
    const k = 1 - ao * (1 - smooth(0, 0.7, t));
    col[i * 3] = _c.r * k; col[i * 3 + 1] = _c.g * k; col[i * 3 + 2] = _c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const k = o.uv ?? 1;
  if (k > 0 || !g.attributes.uv) {
    const uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i)), az = Math.abs(nor.getZ(i));
      const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
      const [u, v] = ay > ax && ay > az ? [x, z] : ax > az ? [z, y] : [x, y];
      uv[i * 2] = u * (k || 1); uv[i * 2 + 1] = v * (k || 1);
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  if (isLeafy(o.t ?? 'plain')) {
    if (!g.attributes.sway || o.sway !== undefined) {
      const sw = new Float32Array(n);
      for (let i = 0; i < n; i++) sw[i] = (o.sway ?? 0.1) * ((pos.getY(i) - y0) / h);
      g.setAttribute('sway', new THREE.BufferAttribute(sw, 1));
    }
  } else g.deleteAttribute('sway');
  return g;
}

export class Model {
  parts = new Map<TexName, THREE.BufferGeometry[]>();
  /** Meshes with their own material: signs, glass, flames. */
  extras: { g: THREE.BufferGeometry; m: THREE.Material; mx: THREE.Matrix4; shadow: boolean }[] = [];

  add(g: THREE.BufferGeometry, o: PartOpts = {}) {
    const t = o.t ?? 'plain';
    const list = this.parts.get(t) ?? this.parts.set(t, []).get(t)!;
    list.push(prepare(g, o));
    return this;
  }
  box(w: number, h: number, d: number, o: PartOpts = {}) { return this.add(new THREE.BoxGeometry(w, h, d), o); }
  /** Box with softened edges, for anything shaped by hand. */
  soft(w: number, h: number, d: number, o: PartOpts & { b?: number } = {}) { return this.add(softBox(w, h, d, o.b ?? Math.min(w, h, d) * 0.22), o); }
  cyl(r0: number, r1: number, h: number, o: PartOpts & { seg?: number } = {}) { return this.add(new THREE.CylinderGeometry(r1, r0, h, o.seg ?? 10), o); }
  ball(r: number, o: PartOpts & { seg?: number } = {}) { const s = o.seg ?? 12; return this.add(new THREE.SphereGeometry(r, s, Math.ceil(s * 0.7)), o); }
  lathe(pts: [number, number][], o: PartOpts & { seg?: number } = {}) { return this.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), o.seg ?? 14), o); }
  tube(pts: Ring[], o: PartOpts & { seg?: number; ref?: V3 } = {}) { return this.add(tube(pts, o.seg ?? 8, o.ref), o); }
  /** Straight pole between two points. */
  pole(a: V3, b: V3, r: number, o: PartOpts & { seg?: number; r2?: number } = {}) { return this.add(tube([[...a, r, r], [...b, o.r2 ?? r, o.r2 ?? r]], o.seg ?? 6), o); }
  extra(g: THREE.BufferGeometry, m: THREE.Material, p?: V3, r?: V3, s?: number | V3, shadow = false) { this.extras.push({ g, m, mx: matrix(p, r, s), shadow }); return this; }
  /** Stamp another model into this one. */
  use(o: Model, p?: V3, r?: V3, s?: number | V3) {
    const mx = matrix(p, r, s);
    for (const [t, gs] of o.parts) { const l = this.parts.get(t) ?? this.parts.set(t, []).get(t)!; for (const g of gs) l.push(g.clone().applyMatrix4(mx)); }
    for (const e of o.extras) this.extras.push({ ...e, mx: mx.clone().multiply(e.mx) });
    return this;
  }
  build(kind: 'world' | 'actor' = 'world') {
    const grp = new THREE.Group();
    for (const [t, gs] of this.parts) {
      const m = new THREE.Mesh(gs.length > 1 ? mergeGeometries(gs) : gs[0], mat(t, kind));
      m.castShadow = m.receiveShadow = true; grp.add(m);
    }
    for (const e of this.extras) { const m = new THREE.Mesh(e.g, e.m); m.applyMatrix4(e.mx); m.castShadow = e.shadow; m.receiveShadow = true; grp.add(m); }
    return grp;
  }
}
export const model = (fn: (m: Model) => void) => { const m = new Model(); fn(m); return m; };

/** Centre x,y,z then the two radii. */
export type Ring = readonly [number, number, number, number, number];
export function tube(rings: readonly Ring[], seg = 8, ref: V3 = [0, 0, 1]) {
  const n = rings.length, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const P = rings.map((r) => new THREE.Vector3(r[0], r[1], r[2])), R = new THREE.Vector3(...ref);
  const side = new THREE.Vector3(), up = new THREE.Vector3(), tan = new THREE.Vector3();
  let len = 0;
  for (let i = 0; i < n; i++) {
    tan.copy(P[Math.min(n - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize();
    side.crossVectors(R, tan); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); up.crossVectors(tan, side);
    if (i) len += P[i].distanceTo(P[i - 1]);
    for (let k = 0; k <= seg; k++) {
      const a = (k / seg) * TAU, c = Math.cos(a) * rings[i][3], s = Math.sin(a) * rings[i][4];
      pos.push(P[i].x + side.x * c + up.x * s, P[i].y + side.y * c + up.y * s, P[i].z + side.z * c + up.z * s);
      uv.push(k / seg, len);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  for (const end of [0, n - 1]) {
    if (Math.max(rings[end][3], rings[end][4]) < 0.002) continue;
    const c = pos.length / 3; pos.push(P[end].x, P[end].y, P[end].z); uv.push(0.5, 0.5);
    for (let k = 0; k <= seg; k++) { const a = (end ? (n - 1) * (seg + 1) : 0) + k; pos.push(pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]); uv.push(0.5, 0.5); }
    for (let k = 0; k < seg; k++) end ? idx.push(c, c + 1 + k, c + 2 + k) : idx.push(c, c + 2 + k, c + 1 + k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.attributes.normal; // close the seam
  for (let i = 0; i < n; i++) { const a = i * (seg + 1), b = a + seg; _v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, _v.x, _v.y, _v.z); N.setXYZ(b, _v.x, _v.y, _v.z); }
  return g;
}

/** A box whose corners are rounded and whose shading is smooth. */
export function softBox(w: number, h: number, d: number, b: number) {
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, nn = g.attributes.normal;
  const hx = w / 2, hy = h / 2, hz = d / 2;
  const sn = (v: number, H: number) => (Math.abs(Math.abs(v) - H) < 1e-4 ? v : Math.sign(v) * (H - b));
  for (let i = 0; i < p.count; i++) {
    const x = sn(p.getX(i), hx), y = sn(p.getY(i), hy), z = sn(p.getZ(i), hz);
    const cx = clamp(x, -hx + b, hx - b), cy = clamp(y, -hy + b, hy - b), cz = clamp(z, -hz + b, hz - b);
    _v.set(x - cx, y - cy, z - cz); if (_v.lengthSq() < 1e-8) _v.set(nn.getX(i), nn.getY(i), nn.getZ(i)); _v.normalize();
    p.setXYZ(i, cx + _v.x * b, cy + _v.y * b, cz + _v.z * b); nn.setXYZ(i, _v.x, _v.y, _v.z);
  }
  return g;
}

/** A bent strip of leaf: coconut fronds, banana leaves. */
export function blade(len: number, w: number, droop: number, rise: number, seg = 6, fold = 0.12) {
  const pos: number[] = [], uv: number[] = [], sw: number[] = [], idx: number[] = [];
  let x = 0, y = 0;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, a = rise - droop * t * t;
    if (i) { x += (Math.cos(a) * len) / seg; y += (Math.sin(a) * len) / seg; }
    for (const s of [-1, 0, 1]) { pos.push(x, y - Math.abs(s) * fold * w, s * w * 0.5); uv.push(0.5 + s * 0.5, t); sw.push(t * t * 0.55); }
  }
  for (let i = 0; i < seg; i++) for (const k of [0, 1]) { const a = i * 3 + k; idx.push(a, a + 1, a + 3, a + 3, a + 1, a + 4); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('sway', new THREE.Float32BufferAttribute(sw, 1)); g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (N.getY(i) < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
  return g;
}

/** A crown of leaf cards lit like one soft ball. */
export function crown(blobs: readonly (readonly [number, number, number, number])[], per: number, size: number, r: () => number, sway = 0.12) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], sw: number[] = [], idx: number[] = [];
  const cx = blobs.reduce((a, b) => a + b[0], 0) / blobs.length, cy = Math.min(...blobs.map((b) => b[1] - b[3])), cz = blobs.reduce((a, b) => a + b[2], 0) / blobs.length;
  const n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3(), cN = new THREE.Vector3();
  for (const [bx, by, bz, R] of blobs) {
    const count = Math.ceil(per * R * R);
    for (let i = 0; i < count; i++) {
      const u = r() * 2 - 1, th = r() * TAU, q = Math.sqrt(1 - u * u);
      n.set(q * Math.cos(th), u, q * Math.sin(th)); if (n.y < -0.55) continue;
      o.set(bx, by, bz).addScaledVector(n, R * (0.72 + r() * 0.28));
      cN.copy(o).sub(_v.set(cx, cy, cz)).normalize().multiplyScalar(0.55).addScaledVector(n, 0.6); cN.y += 0.18; cN.normalize();
      _v.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.1).add(n).normalize();
      a.set(0, 1, 0).cross(_v); if (a.lengthSq() < 0.01) a.set(1, 0, 0); a.normalize(); b.crossVectors(_v, a);
      const sz = size * (0.75 + r() * 0.5), rot = r() * TAU, ca = Math.cos(rot) * sz, sa = Math.sin(rot) * sz, base = pos.length / 3;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const k = x * ca - y * sa, l = x * sa + y * ca;
        pos.push(o.x + a.x * k + b.x * l, o.y + a.y * k + b.y * l, o.z + a.z * k + b.z * l); nor.push(cN.x, cN.y, cN.z); uv.push((x + 1) / 2, (y + 1) / 2); sw.push(sway * (0.6 + r() * 0.7));
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('sway', new THREE.Float32BufferAttribute(sw, 1)); g.setIndex(idx);
  return g;
}

// ------------------------------------------------------------------ rigs
export interface Joint { from: number; to: number; at: V3; dir: V3; w: number }
export type Weights = number | Joint[] | ((x: number, y: number, z: number) => [number, number][]);

/** A model with bones. Parts are modelled in the bind pose and bend softly at the joints. */
export class Rig {
  bones: THREE.Bone[] = [];
  names: string[] = [];
  bind: THREE.Vector3[] = [];
  parts = new Map<TexName, THREE.BufferGeometry[]>();
  bone(name: string, at: V3, parent?: string) {
    const b = new THREE.Bone(); b.name = name;
    const p = new THREE.Vector3(...at), pi = parent ? this.names.indexOf(parent) : -1;
    this.bones.push(b); this.names.push(name); this.bind.push(p);
    b.position.copy(p); if (pi >= 0) { b.position.sub(this.bind[pi]); this.bones[pi].add(b); }
    return this.bones.length - 1;
  }
  id(n: string) { const i = this.names.indexOf(n); if (i < 0) throw new Error(`no bone ${n}`); return i; }
  at(n: string) { return this.bind[this.id(n)]; }
  /** A soft joint between two bones, for limbs. */
  joint(from: string, to: string, w: number, dir?: V3): Joint {
    const b = this.at(to), a = this.at(from), d = dir ? new THREE.Vector3(...dir) : b.clone().sub(a).normalize();
    return { from: this.id(from), to: this.id(to), at: [b.x, b.y, b.z], dir: [d.x, d.y, d.z], w };
  }
  add(g: THREE.BufferGeometry, bone: string | Weights, o: PartOpts = {}) {
    const q = prepare(g, o), n = q.attributes.position.count, P = q.attributes.position;
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    const W = typeof bone === 'string' ? this.id(bone) : bone;
    for (let i = 0; i < n; i++) {
      let ws: [number, number][];
      if (typeof W === 'number') ws = [[W, 1]];
      else if (typeof W === 'function') ws = W(P.getX(i), P.getY(i), P.getZ(i));
      else {
        ws = []; let rest = 1;
        W.forEach((j, k) => {
          const d = (P.getX(i) - j.at[0]) * j.dir[0] + (P.getY(i) - j.at[1]) * j.dir[1] + (P.getZ(i) - j.at[2]) * j.dir[2], t = smooth(-j.w, j.w, d);
          ws.push([j.from, rest * (1 - t)]); rest *= t; if (k === W.length - 1) ws.push([j.to, rest]);
        });
      }
      ws.slice(0, 4).forEach(([b, w], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = w; });
    }
    q.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); q.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    const t = o.t ?? 'plain', l = this.parts.get(t) ?? this.parts.set(t, []).get(t)!; l.push(q);
    return this;
  }
  build() {
    const grp = new THREE.Group(), root = this.bones[0]; grp.add(root); grp.updateMatrixWorld(true);
    const sk = new THREE.Skeleton(this.bones), sphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 3);
    for (const [t, gs] of this.parts) {
      const g = gs.length > 1 ? mergeGeometries(gs) : gs[0], m = new THREE.SkinnedMesh(g, mat(t, 'actor'));
      m.bind(sk, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.boundingSphere = sphere.clone(); grp.add(m);
    }
    return grp;
  }
}
