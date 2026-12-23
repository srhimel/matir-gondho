// A sagging rope between two moving points.
import * as THREE from 'three';
const N = 12, K = 5, R = 0.017;
export class Rope {
  mesh: THREE.Mesh; private pos: THREE.BufferAttribute; private p = Array.from({ length: N + 1 }, () => new THREE.Vector3()); private t = new THREE.Vector3(); private s = new THREE.Vector3(); private u = new THREE.Vector3(); private up = new THREE.Vector3(0, 1, 0); length: number;
  constructor(length: number) {
    this.length = length; const g = new THREE.BufferGeometry(), idx: number[] = []; this.pos = new THREE.BufferAttribute(new Float32Array((N + 1) * (K + 1) * 3), 3); g.setAttribute('position', this.pos); for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const a = i * (K + 1) + k, b = a + K + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#c9a868', side: THREE.DoubleSide })); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  /** Ends a and b; `floor` keeps slack off the ground. */
  set(a: THREE.Vector3, b: THREE.Vector3, floor: number) {
    this.mesh.visible = true; const d = a.distanceTo(b), sag = Math.sqrt(Math.max(0, this.length * this.length - d * d)) * 0.42;
    for (let i = 0; i <= N; i++) { const t = i / N; this.p[i].lerpVectors(a, b, t); this.p[i].y = Math.max(this.p[i].y - 4 * t * (1 - t) * sag, Math.min(a.y, b.y, floor + 0.03)); }
    for (let i = 0; i <= N; i++) { this.t.copy(this.p[Math.min(N, i + 1)]).sub(this.p[Math.max(0, i - 1)]).normalize(); this.s.crossVectors(this.t, this.up); if (this.s.lengthSq() < 1e-4) this.s.set(1, 0, 0); this.s.normalize(); this.u.crossVectors(this.s, this.t); for (let k = 0; k <= K; k++) { const q = (k / K) * 6.2832, c = Math.cos(q) * R, z = Math.sin(q) * R, P = this.p[i]; this.pos.setXYZ(i * (K + 1) + k, P.x + this.s.x * c + this.u.x * z, P.y + this.s.y * c + this.u.y * z, P.z + this.s.z * c + this.u.z * z); } }
    this.pos.needsUpdate = true; this.mesh.geometry.computeVertexNormals();
  }
  hide() { this.mesh.visible = false; }
}
