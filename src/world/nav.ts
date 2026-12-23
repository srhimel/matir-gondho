// Collision shapes and path finding. Pure data, no Three.js, so it runs in tests too.
import { clamp } from '../core/util.ts';
import { BOUNDS } from './map.ts';

export interface Circle { x: number; z: number; r: number }
export interface Box { x: number; z: number; hw: number; hd: number; rot: number }
const CELL = 4;

export class Colliders {
  circles: Circle[] = []; boxes: Box[] = [];
  private grid = new Map<number, (Circle | Box)[]>();
  private key(i: number, j: number) { return (i + 500) * 1000 + j + 500; }
  private index(o: Circle | Box, R: number) { for (let i = Math.floor((o.x - R) / CELL); i <= Math.floor((o.x + R) / CELL); i++) for (let j = Math.floor((o.z - R) / CELL); j <= Math.floor((o.z + R) / CELL); j++) { const k = this.key(i, j); (this.grid.get(k) ?? this.grid.set(k, []).get(k)!).push(o); } }
  circle(x: number, z: number, r: number) { const o = { x, z, r }; this.circles.push(o); this.index(o, r + 1); return o; }
  box(x: number, z: number, w: number, d: number, rot = 0) { const o = { x, z, hw: w / 2, hd: d / 2, rot }; this.boxes.push(o); this.index(o, Math.hypot(w, d) / 2 + 1); return o; }
  remove(o: Circle | Box) { for (const l of this.grid.values()) { const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); } }
  /** Push a disc out of anything solid. */
  resolve(p: { x: number; z: number }, r: number) {
    let hit = false;
    for (let pass = 0; pass < 2; pass++) for (const o of this.grid.get(this.key(Math.floor(p.x / CELL), Math.floor(p.z / CELL))) ?? []) {
      if ('r' in o) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + r; if (d < m) { hit = true; const k = d > 1e-4 ? m / d : 1; p.x = o.x + (d > 1e-4 ? dx * k : m); p.z = o.z + dz * k; } }
      else {
        const c = Math.cos(o.rot), s = Math.sin(o.rot), dx = p.x - o.x, dz = p.z - o.z, lx = dx * c - dz * s, lz = dx * s + dz * c, qx = clamp(lx, -o.hw, o.hw), qz = clamp(lz, -o.hd, o.hd); let ex = lx - qx, ez = lz - qz; const d = Math.hypot(ex, ez); if (d >= r) continue; hit = true;
        let nx = lx, nz = lz; if (d > 1e-4) { nx = qx + (ex / d) * r; nz = qz + (ez / d) * r; } else { const px = o.hw - Math.abs(lx), pz = o.hd - Math.abs(lz); if (px < pz) nx = Math.sign(lx || 1) * (o.hw + r); else nz = Math.sign(lz || 1) * (o.hd + r); }
        p.x = o.x + nx * c + nz * s; p.z = o.z - nx * s + nz * c; void ex; void ez;
      }
    }
    return hit;
  }
  blocked(x: number, z: number, r: number) { const p = { x, z }; this.resolve(p, r); return Math.hypot(p.x - x, p.z - z) > 0.05; }
}

const W = BOUNDS.x1 - BOUNDS.x0, H = BOUNDS.z1 - BOUNDS.z0;
/** One-metre grid A*. `cost` lets walkers prefer roads. */
export class Nav {
  cost: Float32Array;
  constructor(cost: (x: number, z: number) => number) { this.cost = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) this.cost[j * W + i] = cost(BOUNDS.x0 + i + 0.5, BOUNDS.z0 + j + 0.5); }
  private cell(x: number, z: number) { return [clamp(Math.floor(x - BOUNDS.x0), 0, W - 1), clamp(Math.floor(z - BOUNDS.z0), 0, H - 1)]; }
  walkable(x: number, z: number) { const [i, j] = this.cell(x, z); return this.cost[j * W + i] < 90; }
  private nearest(i: number, j: number) { if (this.cost[j * W + i] < 90) return j * W + i; for (let r = 1; r < 14; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < W && y < H && this.cost[y * W + x] < 90) return y * W + x; } return -1; }
  path(x0: number, z0: number, x1: number, z1: number): [number, number][] {
    const [a, b] = this.cell(x0, z0), [c, d] = this.cell(x1, z1), S = this.nearest(a, b), G = this.nearest(c, d); if (S < 0 || G < 0) return [];
    const g = new Float32Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H), hk: number[] = [], hv: number[] = [], gx = G % W, gy = (G / W) | 0;
    const push = (v: number, k: number) => { let i = hk.length; hk.push(k); hv.push(v); while (i) { const p = (i - 1) >> 1; if (hk[p] <= hk[i]) break; [hk[p], hk[i]] = [hk[i], hk[p]]; [hv[p], hv[i]] = [hv[i], hv[p]]; i = p; } };
    const pop = () => { const v = hv[0], k = hk.pop()!, w = hv.pop()!; if (hk.length) { hk[0] = k; hv[0] = w; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < hk.length && hk[l] < hk[m]) m = l; if (r < hk.length && hk[r] < hk[m]) m = r; if (m === i) break; [hk[m], hk[i]] = [hk[i], hk[m]]; [hv[m], hv[i]] = [hv[i], hv[m]]; i = m; } } return v; };
    g[S] = 0; push(S, 0);
    while (hk.length) {
      const v = pop(); if (done[v]) continue; done[v] = 1; if (v === G) break; const x = v % W, y = (v / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const n = Y * W + X; if (this.cost[n] >= 90 || done[n]) continue; if (dx && dy && (this.cost[y * W + X] >= 90 || this.cost[Y * W + x] >= 90)) continue; const q = g[v] + this.cost[n] * (dx && dy ? 1.414 : 1); if (q < g[n]) { g[n] = q; from[n] = v; push(n, q + Math.hypot(X - gx, Y - gy) * 0.7); } }
    }
    if (from[G] < 0 && G !== S) return [];
    const out: [number, number][] = []; for (let v = G; v >= 0; v = from[v]) out.push([BOUNDS.x0 + (v % W) + 0.5, BOUNDS.z0 + ((v / W) | 0) + 0.5]); out.reverse();
    // drop points in straight runs
    const s = out.filter((p, i) => i === 0 || i === out.length - 1 || i % 2 === 0); if (this.walkable(x1, z1)) s[s.length - 1] = [x1, z1]; return s;
  }
}
