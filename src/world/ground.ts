// Terrain mesh, its painted shader, and fast height look-ups for everything that walks.
import * as THREE from 'three';
import { clamp, lerp, smooth, rng } from '../core/util.ts';
import { U, bladeMaterial } from '../assets/materials.ts';
import { noiseTexture, tex } from '../assets/textures.ts';
import { BOUNDS, CROPS, FIELD, GARDEN, PASTURE, WADE, WATER_Y, PLOUGH_PLOT, YARDS, ellipse, height, inGarden, plotAt, roadDist, shore, yardAt } from './map.ts';
import { inJute } from './land.ts';
import { tuft } from '../assets/nature.ts';

const X0 = -200, X1 = 140, Z0 = -120, Z1 = 172, STEP = 1;
const NX = (X1 - X0) / STEP + 1, NZ = (Z1 - Z0) / STEP + 1;

export interface Shade { x: number; z: number; r: number; a: number }

export class Ground {
  h = new Float32Array(NX * NZ);
  /** How ploughed each spot of father's plot is, 0..255. */
  private till = new Uint8Array(64 * 64 * 4).fill(255); private tillT = (() => { const t = new THREE.DataTexture(this.till, 64, 64); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
  furrow(x: number, z: number, r = 0.62) { const p = PLOUGH_PLOT, W = p.x1 - p.x0, D = p.z1 - p.z0; for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const d = Math.hypot(p.x0 + ((i + 0.5) / 64) * W - x, (p.z0 + ((j + 0.5) / 64) * D - z) * 0.8); if (d < r) this.till[(j * 64 + i) * 4] = 255; } this.tillT.needsUpdate = true; }
  tillAll(v: 0 | 255) { this.till.fill(v); this.tillT.needsUpdate = true; }
  mesh: THREE.Mesh;
  grass = new THREE.Group();
  constructor(shades: Shade[]) {
    const pos = new Float32Array(NX * NZ * 3), mask = new Float32Array(NX * NZ * 4), idx: number[] = [];
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const x = X0 + i * STEP, z = Z0 + j * STEP, k = j * NX + i, y = height(x, z);
      this.h[k] = y; pos.set([x, y, z], k * 3);
      mask.set([roadDist(x, z), yardAt(x, z), clamp(shore(x, z), -6, 6), 0], k * 4);
    }
    for (const s of shades) { // painted contact shade under trees and walls
      const R = s.r * 1.25, i0 = Math.max(0, Math.floor(s.x - R - X0)), i1 = Math.min(NX - 1, Math.ceil(s.x + R - X0)), j0 = Math.max(0, Math.floor(s.z - R - Z0)), j1 = Math.min(NZ - 1, Math.ceil(s.z + R - Z0));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(X0 + i - s.x, Z0 + j - s.z) / R; if (d < 1) { const q = (j * NX + i) * 4 + 3; mask[q] = Math.max(mask[q], s.a * (1 - smooth(0.2, 1, d))); } }
    }
    for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i, b = a + NX; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aMask', new THREE.BufferAttribute(mask, 4)); g.setIndex(idx); g.computeVertexNormals();
    this.mesh = new THREE.Mesh(g, this.material()); this.mesh.receiveShadow = true;
  }
  /** Bilinear height at a point, matching the mesh. */
  y(x: number, z: number) {
    const fx = clamp((x - X0) / STEP, 0, NX - 1.001), fz = clamp((z - Z0) / STEP, 0, NZ - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * NX + i, h = this.h;
    return lerp(lerp(h[k], h[k + 1], u), lerp(h[k + NX], h[k + NX + 1], u), v);
  }
  deep(x: number, z: number) { return WATER_Y - this.y(x, z) > WADE; }

  private material() {
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tGrass: { value: tex('g_grass') }, tDirt: { value: tex('g_dirt') }, tYard: { value: tex('g_yard') }, tSoil: { value: tex('g_soil') }, tNoise: { value: noiseTexture() }, uWet: U.wet, uSky: U.horizon, uSeason: U.season, uTime: U.time, uRain: U.rain, tTill: { value: this.tillT } });
      const F = (n: number) => n.toFixed(3), rows = CROPS.map((r) => r.map((c) => ({ gold: 1, green: 2, seedling: 3, plough: 4 })[c]));
      s.vertexShader = 'attribute vec4 aMask; varying vec4 vMask; varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMask = aMask; vW = position;');
      s.fragmentShader = `varying vec4 vMask; varying vec3 vW; uniform sampler2D tGrass, tDirt, tYard, tSoil, tNoise, tTill; uniform float uWet, uSeason, uTime, uRain; uniform vec3 uSky; float gSheen = 0.0;
        float crop( vec2 c ) { int i = int( c.x ) + int( c.y ) * ${FIELD.cols}; ${rows.flat().map((v, i) => `if ( i == ${i} ) return ${F(v)};`).join(' ')} return 0.0; }\n` + s.fragmentShader.replace('#include <map_fragment>', /* glsl */ `
        {
          vec2 p = vW.xz;
          vec3 n1 = texture2D( tNoise, p * 0.021 ).rgb, n2 = texture2D( tNoise, p * 0.093 ).rgb;
          float edge = ( n2.g - 0.5 ) * 1.1 + ( n1.b - 0.5 ) * 0.8;
          vec3 gr = mix( texture2D( tGrass, p * 0.26 ).rgb, texture2D( tGrass, p.yx * 0.11 + 0.3 ).rgb, 0.4 );
          vec3 lush = vec3( 0.88, 0.99, 0.84 ), dry = vec3( 1.24, 1.08, 0.86 );
          float dryness = clamp( n1.r * 1.5 - 0.38 + ( uSeason > 1.5 ? 0.3 : 0.0 ) - ( uSeason > 0.5 && uSeason < 1.5 ? 0.45 : 0.0 ) - smoothstep( 5.0, 0.5, vMask.z ) * 0.5, 0.0, 1.0 );
          vec3 col = gr * mix( lush, dry, dryness );
          vec3 dirt = texture2D( tDirt, p * 0.24 ).rgb;
          vec3 yard = texture2D( tYard, p * 0.2 ).rgb * mix( 0.84, 0.97, n1.r );
          vec3 soil = texture2D( tSoil, p * 0.3 ).rgb;
          float road = smoothstep( 0.55, -0.45, vMask.x + edge );
          float tracks = smoothstep( 0.5, 0.05, abs( abs( vMask.x + 1.0 ) - 0.28 + edge * 0.12 ) );
          col = mix( col, dirt * ( 1.0 - tracks * 0.10 ), road );
          col = mix( col, yard, smoothstep( 0.36, 0.62, vMask.y + edge * 0.26 ) );
          float bank = smoothstep( 1.7, 0.1, vMask.z + edge * 0.8 );
          col = mix( col, mix( vec3( 0.66, 0.54, 0.38 ), vec3( 0.36, 0.30, 0.20 ), smoothstep( 0.4, -1.6, vMask.z ) ) * ( 0.8 + n2.r * 0.35 ), bank );
          vec2 f = ( p - vec2( ${F(FIELD.x0)}, ${F(FIELD.z0)} ) ) / vec2( ${F((FIELD.x1 - FIELD.x0) / FIELD.cols)}, ${F((FIELD.z1 - FIELD.z0) / FIELD.rows)} );
          if ( f.x > 0.0 && f.y > 0.0 && f.x < ${F(FIELD.cols)} && f.y < ${F(FIELD.rows)} ) {
            vec2 q = fract( f ) * vec2( ${F((FIELD.x1 - FIELD.x0) / FIELD.cols)}, ${F((FIELD.z1 - FIELD.z0) / FIELD.rows)} ), e2 = min( q, vec2( ${F((FIELD.x1 - FIELD.x0) / FIELD.cols)}, ${F((FIELD.z1 - FIELD.z0) / FIELD.rows)} ) - q );
            float inside = smoothstep( 0.42, 0.72, min( e2.x, e2.y ) + edge * 0.16 ), k = crop( floor( f ) );
            vec3 bed = soil * ( k < 1.5 ? vec3( 1.25, 1.12, 0.8 ) : k < 2.5 ? vec3( 0.72, 0.84, 0.6 ) : vec3( 0.86 ) );
            if ( k > 3.5 ) { float pm = smoothstep( 0.3, 0.65, texture2D( tTill, fract( f ) ).r + edge * 0.12 ); bed = mix( mix( soil * 1.5, gr * 0.92, 0.3 + n1.r * 0.45 ), bed * ( 0.86 + 0.24 * sin( vW.z * 11.0 + n2.r * 2.0 ) ), pm ); }
            col = mix( col, bed, inside );
          }
          if ( p.x > ${F(GARDEN.x0)} && p.x < ${F(GARDEN.x1)} && p.y > ${F(GARDEN.z0)} && p.y < ${F(GARDEN.z1)} ) col = mix( col, soil * 1.2, 0.75 );
          col *= 1.0 - vMask.w * 0.5;
          float bare = max( road, smoothstep( 0.36, 0.62, vMask.y ) );
          float pud = smoothstep( 0.60, 0.68, texture2D( tNoise, p * 0.034 + 0.37 ).r * 0.86 + n2.g * 0.14 + bare * 0.02 ) * bare * smoothstep( 0.35, 0.9, uWet );
          col *= 1.0 - uWet * ( 0.2 + 0.2 * bare );
          gSheen = pud; col = mix( col, col * 0.42, pud );
          diffuseColor.rgb *= pow( col, vec3( 1.0 ) );
        }`).replace('#include <opaque_fragment>', `{ float fr = pow( 1.0 - clamp( dot( normalize( vViewPosition ), normal ), 0.0, 1.0 ), 2.0 ); vec2 rq = vW.xz * 2.4, rc = floor( rq ), rf = fract( rq ) - 0.5; float rh = fract( sin( dot( rc, vec2( 12.9898, 78.233 ) ) ) * 43758.5 ), ra = fract( uTime * 1.6 + rh ), rp = uRain * smoothstep( 0.07, 0.0, abs( length( rf ) - ra * 0.42 ) ) * ( 1.0 - ra ); outgoingLight += uSky * ( gSheen * ( 0.12 + 0.42 * fr + rp * 0.35 ) + uWet * 0.02 ); }
        #include <opaque_fragment>`);
    };
    return m;
  }

  /** Scatter grass and paddy as instanced tufts, in cells so off-screen ones are skipped. */
  plant(blocked: (x: number, z: number) => boolean, density: number) {
    this.grass.clear();
    const r = rng(77), CELL = 28, M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), p = new THREE.Vector3(), s = new THREE.Vector3();
    type Kind = { model: ReturnType<typeof tuft>; list: Map<string, { m: THREE.Matrix4; c: THREE.Color }[]> };
    const K: Record<string, Kind> = { grass: { model: tuft('grass', 0.6, 0.27, undefined, undefined, [0]), list: new Map() }, tall: { model: tuft('grass', 0.7, 0.85, undefined, undefined, [0]), list: new Map() }, paddy: { model: tuft('paddy', 0.62, 0.78), list: new Map() }, seedling: { model: tuft('grass', 0.3, 0.36, undefined, undefined, [0]), list: new Map() } };
    const put = (k: string, x: number, z: number, sc: number, col: string, j = 0.1) => {
      const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`, l = K[k].list.get(key) ?? K[k].list.set(key, []).get(key)!;
      M.compose(p.set(x, this.y(x, z) - 0.02, z), q.setFromAxisAngle(up, k === 'paddy' ? r() * 6.3 : 0), s.set(k !== 'paddy' && r() < 0.5 ? -sc : sc, sc * r.range(0.8, 1.2), sc)); l.push({ m: M.clone(), c: c.set(col).offsetHSL((r() - 0.5) * j * 0.3, (r() - 0.5) * j, (r() - 0.5) * j).clone() });
    };
    const area = (BOUNDS.x1 - BOUNDS.x0 + 40) * (BOUNDS.z1 - BOUNDS.z0 + 30);
    for (let i = 0; i < area * 3.4 * density; i++) {
      const x = r.range(BOUNDS.x0 - 20, BOUNDS.x1 + 20), z = r.range(BOUNDS.z0 - 15, BOUNDS.z1 + 15);
      if (plotAt(x, z) || inGarden(x, z, 0.4) || inJute(x, z)) continue; const sh = shore(x, z); if (sh < 0.7) continue;
      const rd = roadDist(x, z); if (rd < 0.35 || yardAt(x, z) > 0.42 || blocked(x, z)) continue;
      const pas = ellipse(PASTURE, x, z) < 0.95; put(sh < 1.7 && r() < 0.5 ? 'tall' : 'grass', x, z, pas ? r.range(0.5, 0.75) : r.range(0.7, 1.45), r() < 0.16 ? '#cfc885' : '#a3bb62');
    }
    const sp = 0.42 / Math.sqrt(density);
    for (let x = FIELD.x0 + 0.5; x < FIELD.x1; x += sp) for (let z = FIELD.z0 + 0.5; z < FIELD.z1; z += sp) {
      const pl = plotAt(x, z)!; if (pl.edge < 0.62 || pl.crop === 'plough') continue; const X = x + r.range(-0.08, 0.08), Z = z + r.range(-0.08, 0.08);
      if (pl.crop === 'seedling') { if (r() < 0.8) put('seedling', X, Z, r.range(0.9, 1.3), '#a4cf4c'); } else put('paddy', X, Z, r.range(0.85, 1.1), pl.crop === 'gold' ? '#e3b94c' : '#7fb23f', 0.07);
    }
    for (const [k, { model, list }] of Object.entries(K)) {
      const src = model.build().children[0] as THREE.Mesh; for (const l of list.values()) { const im = new THREE.InstancedMesh(src.geometry, k === 'paddy' ? src.material : bladeMaterial(), l.length); l.forEach((o, i) => { im.setMatrixAt(i, o.m); im.setColorAt(i, o.c); }); im.receiveShadow = true; im.castShadow = false; im.computeBoundingSphere(); this.grass.add(im); }
    }
  }
}
void YARDS;
