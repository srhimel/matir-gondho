// Pond, river, canal and flooded paddies share one water surface shader.
import * as THREE from 'three';
import { U } from '../assets/materials.ts';
import { noiseTexture } from '../assets/textures.ts';
import type { Ground } from './ground.ts';
import { CROPS, FIELD, WATER_Y, riverX } from './map.ts';

let shared: THREE.ShaderMaterial | null = null;
/** Rainwater lying on the ground: a strip along a path, sampled a little above the terrain. */
export function flood(path: readonly (readonly [number, number])[], half: number | ((i: number) => number), y: (x: number, z: number) => number, depth = 0.3, flow = 0) {
  const pos: number[] = [], dep: number[] = [], idx: number[] = [], n = path.length; for (let i = 0; i < n; i++) { const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, h = typeof half === 'number' ? half : half(i); for (let k = -2; k <= 2; k++) { const X = path[i][0] + (nx * h * k) / 2, Z = path[i][1] + (nz * h * k) / 2; pos.push(X, y(X, Z), Z); dep.push(depth * (1 - (Math.abs(k) / 2) ** 2) + 0.01, flow); } if (i) for (let k = 0; k < 4; k++) { const q = (i - 1) * 5 + k; idx.push(q, q + 1, q + 5, q + 1, q + 6, q + 5); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 2)); geo.setIndex(idx); const m = shared!.clone(); m.uniforms = shared!.uniforms; m.side = THREE.DoubleSide; const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 2; return mesh;
}

export function makeWater(g: Ground) {
  const pos: number[] = [], dep: number[] = [], idx: number[] = [];
  const quad = (x: number, z: number, w: number, d: number, y: number, depth: (x: number, z: number) => number, flow: number) => { const b = pos.length / 3; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const X = x + i * w, Z = z + j * d; pos.push(X, y, Z); dep.push(depth(X, Z), flow); } idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); };
  const D = (x: number, z: number) => WATER_Y - g.y(x, z);
  for (let x = -138; x < 139; x += 2) for (let z = -118; z < 171; z += 2) if (Math.max(D(x, z), D(x + 2, z), D(x, z + 2), D(x + 2, z + 2), D(x + 1, z + 1)) > -0.05) quad(x, z, 2, 2, WATER_Y, D, Math.abs(x - riverX(z)) < 18 ? 1 : 0);
  const pw = (FIELD.x1 - FIELD.x0) / FIELD.cols, pd = (FIELD.z1 - FIELD.z0) / FIELD.rows;
  CROPS.forEach((r, j) => r.forEach((c, i) => { if (c === 'seedling') quad(FIELD.x0 + i * pw + 0.4, FIELD.z0 + j * pd + 0.4, pw - 0.8, pd - 0.8, -0.07, () => 0.16, 0); }));
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 2)); geo.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), tNoise: { value: noiseTexture() }, uTime: U.time, uSky: U.sky, uHor: U.horizon, uSun: U.sun, uDir: U.sunDir, uRain: U.rain, uWind: U.wind },
    vertexShader: /* glsl */ `attribute vec2 aDepth; varying vec2 vD; varying vec3 vW;
      #include <fog_pars_vertex>
      void main() { vD = aDepth; vW = position; vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `varying vec2 vD; varying vec3 vW; uniform sampler2D tNoise; uniform float uTime, uRain, uWind; uniform vec3 uSky, uHor, uSun, uDir;
      #include <fog_pars_fragment>
      float ring( vec2 p, float t ) { vec2 c = floor( p ), f = fract( p ) - 0.5; float h = fract( sin( dot( c, vec2( 12.9, 78.2 ) ) ) * 43758.5 ), a = fract( t + h ); vec2 o = vec2( fract( h * 7.3 ), fract( h * 3.7 ) ) * 0.4 - 0.2; float d = length( f - o ); return smoothstep( 0.05, 0.0, abs( d - a * 0.42 ) ) * ( 1.0 - a ); }
      void main() {
        float fl = vD.y, dep = vD.x; vec2 p = vW.xz;
        vec2 a = texture2D( tNoise, p * 0.045 + vec2( uTime * 0.006, uTime * ( 0.008 + fl * 0.022 ) ) ).rg, b = texture2D( tNoise, p * 0.11 - vec2( uTime * 0.012, uTime * ( 0.006 - fl * 0.03 ) ) ).gb;
        vec2 rip = ( a + b - 1.0 ) * ( 0.16 + uWind * 0.22 );
        float rg = 0.0; if ( uRain > 0.02 ) { rg = ( ring( p * 1.6, uTime * 1.3 ) + ring( p * 2.3 + 4.7, uTime * 1.7 ) + ring( p * 3.1 + 9.1, uTime * 1.5 ) ) * uRain; }
        vec3 n = normalize( vec3( rip.x, 1.0, rip.y ) ), v = normalize( cameraPosition - vW );
        float fr = 0.05 + 0.95 * pow( 1.0 - max( dot( n, v ), 0.0 ), 3.4 );
        float L = 0.25 + 0.75 * clamp( dot( uSun, vec3( 0.34 ) ), 0.0, 1.0 );
        vec3 deep = mix( vec3( 0.045, 0.16, 0.115 ), vec3( 0.17, 0.19, 0.12 ), fl ), shal = mix( vec3( 0.22, 0.30, 0.15 ), vec3( 0.40, 0.34, 0.20 ), fl );
        vec3 body = mix( shal, deep, smoothstep( 0.0, 1.5, dep ) ) * L;
        float bankRef = mix( 0.42, 1.0, smoothstep( 0.1, 1.7, dep + rip.x * 1.8 ) );
        vec3 refl = mix( uHor, uSky, clamp( reflect( -v, n ).y, 0.0, 1.0 ) ) * bankRef;
        vec3 c = mix( body, refl, clamp( fr + 0.05, 0.0, 0.86 ) );
        c += uSun * pow( max( dot( reflect( -v, n ), uDir ), 0.0 ), 190.0 ) * 1.5;
        float sp = smoothstep( 0.71, 0.77, a.x * 0.5 + b.y * 0.5 ) * 0.22; c += refl * sp;
        float foam = smoothstep( 0.16, 0.02, abs( dep - 0.09 - ( a.y - 0.5 ) * 0.16 - 0.03 * sin( uTime * 1.1 + p.x + p.y ) ) ) * 0.24; c = mix( c, uHor, foam );
        c += uHor * rg * 0.35;
        gl_FragColor = vec4( c, smoothstep( -0.03, 0.2, dep ) * mix( 0.72, 0.96, smoothstep( 0.0, 1.1, dep ) ) );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  shared = m; const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 2; return mesh;
}
