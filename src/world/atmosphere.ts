// The mood machine: sun, sky, fog, weather and the small floating things that make air visible.
import * as THREE from 'three';
import { clamp, damp, lerp, rng, smooth } from '../core/util.ts';
import { GLOW, FIRE, U } from '../assets/materials.ts';
import { noiseTexture } from '../assets/textures.ts';

export type WeatherId = 'clear' | 'hot' | 'cloudy' | 'rain' | 'storm' | 'fog';
interface W { cloud: number; rain: number; wind: number; fog: number; dim: number; warm: number }
export const WEATHER: Record<WeatherId, W & { bn: string; en: string }> = {
  clear: { bn: 'ঝকঝকে দিন', en: 'Clear', cloud: 0.25, rain: 0, wind: 0.3, fog: 0, dim: 0, warm: 0 },
  hot: { bn: 'ভ্যাপসা গরম', en: 'Summer heat', cloud: 0.08, rain: 0, wind: 0.14, fog: 0.22, dim: 0, warm: 1 },
  cloudy: { bn: 'মেঘলা', en: 'Cloudy', cloud: 0.8, rain: 0, wind: 0.5, fog: 0.12, dim: 0.42, warm: 0 },
  rain: { bn: 'ঝুম বৃষ্টি', en: 'Monsoon rain', cloud: 1, rain: 0.8, wind: 0.6, fog: 0.36, dim: 0.78, warm: 0 },
  storm: { bn: 'কালবৈশাখী', en: 'Storm', cloud: 1, rain: 1, wind: 1.7, fog: 0.42, dim: 0.97, warm: 0 },
  fog: { bn: 'কুয়াশা', en: 'Winter fog', cloud: 0.55, rain: 0, wind: 0.1, fog: 1, dim: 0.28, warm: 0 },
};

//            hour  sun        I     zenith     horizon    hemiSky    hemiGnd    I     fog   glow
const KEYS: [number, string, number, string, string, string, string, number, number, number][] = [
  [0, '#8fa8e0', 1.15, '#0b1430', '#1d2a4a', '#5a72b0', '#2c3550', 1.75, 0.010, 1],
  [4.6, '#8a9cd8', 1.0, '#141f42', '#3b4468', '#6072ac', '#343a52', 1.7, 0.013, 1],
  [5.4, '#ff9d6a', 0.9, '#4a5f94', '#f0a98a', '#8c93b8', '#5b4a4a', 1.25, 0.017, 0.8],
  [6.4, '#ffc182', 2.7, '#7fa6cc', '#fbd3a2', '#b8c4d2', '#8d7a5c', 1.75, 0.014, 0.25],
  [8.5, '#ffe2b4', 3.7, '#6fa9d8', '#dfe6d8', '#c3d8e8', '#a5966a', 1.85, 0.0085, 0],
  [12, '#fff1d6', 3.45, '#5a9cd6', '#d3e4e6', '#cfe2f0', '#ab9c70', 1.7, 0.0075, 0],
  [15.2, '#ffe5b6', 3.6, '#669fd0', '#e6e2c8', '#cbd9e4', '#a8956a', 1.85, 0.008, 0],
  [16.8, '#ffca86', 4.3, '#7a9cc0', '#f7d3a0', '#c8ccd4', '#a5885a', 1.75, 0.010, 0.05],
  [17.9, '#ff9a52', 2.8, '#6d78a8', '#ff9d5c', '#a998a8', '#8a6a52', 1.6, 0.013, 0.5],
  [18.7, '#d8708a', 0.8, '#3a4278', '#c0687a', '#8a84b2', '#554a5a', 1.6, 0.013, 1],
  [19.6, '#8fa8e0', 1.15, '#101a3a', '#27335a', '#5f78b6', '#2f3856', 1.75, 0.011, 1],
  [24, '#8fa8e0', 1.15, '#0b1430', '#1d2a4a', '#5a72b0', '#2c3550', 1.75, 0.010, 1],
];

export class Atmosphere {
  sun = new THREE.DirectionalLight(0xffffff, 3); hemi = new THREE.HemisphereLight(0xffffff, 0x888866, 1.4); fog = new THREE.FogExp2(0xffffff, 0.008);
  group = new THREE.Group();
  now: W = { ...WEATHER.clear }; target: WeatherId = 'clear';
  glow = 0; flash = 0; private nextFlash = 6; onThunder?: () => void;
  private lamps: THREE.PointLight[] = [];
  private sky: THREE.Mesh; private rain: THREE.LineSegments; private splash: THREE.Points; private mist: THREE.InstancedMesh; private motes: THREE.Points; private smoke: THREE.InstancedMesh;
  private skyU = { zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, dir: U.sunDir, time: U.time, cloud: { value: 0.3 }, star: { value: 0 }, tNoise: { value: null as THREE.Texture | null }, dim: { value: 0 } };
  private center = { value: new THREE.Vector3() }; private mistU = { value: 0 }; private moteU = { value: 0 }; private flyU = { value: 0 }; private pr = { value: 1 };

  shadowSize: number;
  constructor(shadowSize = 2048, lamps: [number, number, number][] = [], smokes: [number, number, number][] = []) {
    this.shadowSize = shadowSize; const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(shadowSize, shadowSize); const E = 27; Object.assign(s.shadow.camera, { left: -E, right: E, top: E, bottom: -E, near: 1, far: 130 }); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.045; s.shadow.radius = 3;
    this.group.add(s, s.target, this.hemi);
    for (const p of lamps) { const l = new THREE.PointLight(0xffa04a, 0, 11, 1.7); l.position.set(...p); this.lamps.push(l); this.group.add(l); }
    this.skyU.tNoise.value = noiseTexture();
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU, vertexShader: 'varying vec3 vP; void main() { vP = normalize( position ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: /* glsl */ `varying vec3 vP; uniform vec3 zen, hor, sunC, dir; uniform float time, cloud, star, dim; uniform sampler2D tNoise;
        void main() { vec3 d = normalize( vP ); float h = max( d.y, 0.0 ); vec3 c = mix( hor, zen, pow( smoothstep( 0.0, 0.62, h ), 0.62 ) );
          float s = max( dot( d, dir ), 0.0 ); c += sunC * ( pow( s, 7.0 ) * 0.2 + pow( s, 60.0 ) * 0.35 + smoothstep( 0.9988, 0.9994, s ) * 2.0 ) * ( 1.0 - dim );
          vec2 u = d.xz / ( h + 0.16 ) * 0.075; float n = texture2D( tNoise, u + time * 0.0006 ).r * 0.62 + texture2D( tNoise, u * 2.7 - time * 0.0009 ).g * 0.38, k = smoothstep( 0.72 - cloud * 0.5, 0.92 - cloud * 0.28, n ) * smoothstep( 0.0, 0.13, h );
          vec3 cc = mix( mix( hor, vec3( 1.0 ), 0.5 ) * ( 0.62 + 0.4 * ( 1.0 - star ) ), zen * 0.55 + hor * 0.18, smoothstep( 0.6, 1.0, n ) * 0.35 + dim * 0.7 ); c = mix( c, cc * mix( 1.0, 0.3, star ), k * 0.92 );
          vec2 g = floor( d.xz / ( h + 0.35 ) * 150.0 ); float r = fract( sin( dot( g, vec2( 12.98, 78.23 ) ) ) * 43758.5 ); c += step( 0.9965, r ) * star * ( 1.0 - k ) * ( 0.5 + 0.5 * sin( time * 2.0 + r * 900.0 ) ) * smoothstep( 0.05, 0.3, h );
          gl_FragColor = vec4( c, 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.group.add(this.sky);
    // rain: streaks that wrap around the camera target
    const r = rng(5), N = 2600, rp = new Float32Array(N * 6), re = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const x = r() * 44, y = r() * 24, z = r() * 44; rp.set([x, y, z, x, y, z], i * 6); re.set([0, 1], i * 2); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('e', new THREE.BufferAttribute(re, 1));
    this.rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.time, c: this.center, a: U.rain, w: U.wind, col: U.horizon }, vertexShader: 'attribute float e; uniform float t, w; uniform vec3 c; varying float vA; void main() { vec3 p = position; float sp = 21.0 + fract( position.x * 7.0 ) * 6.0; p.y = mod( p.y - t * sp, 24.0 ); p.x = mod( p.x - c.x - p.y * w * 0.22, 44.0 ) - 22.0 + c.x; p.z = mod( p.z - c.z, 44.0 ) - 22.0 + c.z; p.y += c.y - 3.0; p += vec3( w * 0.16, 0.85, 0.0 ) * e; vA = e; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }', fragmentShader: 'uniform float a; uniform vec3 col; varying float vA; void main() { gl_FragColor = vec4( col * 0.55 + 0.4, a * ( 0.2 + 0.42 * ( 1.0 - vA ) ) ); }' })); this.rain.frustumCulled = false; this.rain.renderOrder = 5; this.group.add(this.rain);
    const pts = (n: number, box: [number, number, number], vs: string, fs: string, un: Record<string, THREE.IUniform>, add = false) => { const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([r() * box[0], r() * box[1], r() * box[2]], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { t: U.time, c: this.center, pr: this.pr, ...un }, vertexShader: vs, fragmentShader: fs })); o.frustumCulled = false; o.renderOrder = 4; this.group.add(o); return o; };
    this.splash = pts(420, [30, 1, 30], 'uniform float t, a, pr; uniform vec3 c; varying float k; void main() { float h = fract( position.y * 37.0 ), q = t * 2.6 + h * 9.0; k = fract( q ); float s = floor( q ); vec3 p = position; p.x = mod( p.x + s * 7.31 - c.x, 30.0 ) - 15.0 + c.x; p.z = mod( p.z + s * 4.77 - c.z, 30.0 ) - 15.0 + c.z; p.y = c.y + 0.05; vec4 m = viewMatrix * vec4( p, 1.0 ); gl_Position = projectionMatrix * m; gl_PointSize = pr * ( 40.0 + 130.0 * k ) / -m.z * step( 0.02, a ); }', 'uniform float a; varying float k; void main() { vec2 d = ( gl_PointCoord - 0.5 ) * vec2( 1.0, 2.0 ); float r = length( d ); gl_FragColor = vec4( vec3( 0.92, 0.96, 1.0 ), smoothstep( 0.1, 0.0, abs( r - 0.38 ) ) * ( 1.0 - k ) * a * 0.5 ); }', { a: U.rain });
    this.motes = pts(150, [36, 5, 36], 'uniform float t, a, f, pr; uniform vec3 c; varying float b; void main() { vec3 p = position; float h = fract( p.x * 13.7 ); p.x += sin( t * 0.35 + h * 30.0 ) * 1.3 + t * 0.25 * ( 1.0 - f ); p.z += cos( t * 0.28 + h * 50.0 ) * 1.3; p.y = p.y * mix( 1.0, 0.5, f ) + 0.35 + sin( t * 0.6 + h * 20.0 ) * 0.3; p.x = mod( p.x - c.x, 36.0 ) - 18.0 + c.x; p.z = mod( p.z - c.z, 36.0 ) - 18.0 + c.z; p.y += c.y; b = mix( a * 0.55, a * smoothstep( 0.1, 0.9, sin( t * ( 1.2 + h ) + h * 60.0 ) ) * step( h, 0.55 ), f ); vec4 m = viewMatrix * vec4( p, 1.0 ); gl_Position = projectionMatrix * m; gl_PointSize = pr * mix( 34.0, 92.0, f ) / -m.z; }', 'uniform float f; varying float b; void main() { float d = length( gl_PointCoord - 0.5 ) * 2.0; float k = pow( max( 0.0, 1.0 - d ), 2.0 ); gl_FragColor = vec4( mix( vec3( 1.0, 0.86, 0.55 ), vec3( 0.72, 1.0, 0.32 ), f ) * ( 1.0 + f ), k * b ); }', { a: this.moteU, f: this.flyU }, true);
    // soft cards: ground mist and kitchen smoke
    const soft = (n: number, un: Record<string, THREE.IUniform>, vs: string, fs: string) => { const g = new THREE.PlaneGeometry(1, 1), im = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.time, hor: U.horizon, tN: { value: noiseTexture() }, ...un }, vertexShader: vs, fragmentShader: fs }), n); im.frustumCulled = false; im.renderOrder = 3; this.group.add(im); return im; };
    const M = new THREE.Matrix4();
    this.mist = soft(34, { a: this.mistU }, 'uniform float t; varying vec2 u; varying float s; varying float dd; void main() { u = uv; vec4 o = instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ); s = o.x; o.x += sin( t * 0.03 + o.z ) * 5.0; vec4 m = viewMatrix * o; dd = -m.z; m.xy += position.xy * vec2( 26.0, 5.5 ); gl_Position = projectionMatrix * m; }', 'uniform float t, a; uniform vec3 hor; uniform sampler2D tN; varying vec2 u; varying float s; varying float dd; void main() { float n = texture2D( tN, u * vec2( 0.6, 0.25 ) + s * 0.13 + t * 0.004 ).r; vec2 q = ( u - 0.5 ) * 2.0; float k = smoothstep( 1.0, 0.1, length( q * vec2( 1.0, 0.95 ) ) ) * smoothstep( 0.3, 0.75, n ) * smoothstep( 4.0, 14.0, dd ); gl_FragColor = vec4( mix( hor, vec3( 1.0 ), 0.35 ), k * a ); }');
    for (let i = 0; i < 34; i++) this.mist.setMatrixAt(i, M.makeTranslation(r.range(-90, 75), 1.3, r.range(-66, 66)));
    this.smoke = soft(Math.max(1, smokes.length * 12), { w: U.wind }, 'uniform float t, w; varying vec2 u; varying float k; void main() { u = uv; vec4 o = instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ); float h = instanceMatrix[0][0]; o = instanceMatrix[3]; k = fract( t * 0.075 + h ); o.y += k * 5.2; o.x += k * k * ( 1.2 + w * 4.0 ) + sin( t * 0.6 + h * 20.0 ) * 0.22 * k; vec4 m = viewMatrix * o; float a = h * 30.0 + t * 0.2, z = 0.5 + k * 2.4; m.xy += mat2( cos( a ), sin( a ), -sin( a ), cos( a ) ) * position.xy * z; gl_Position = projectionMatrix * m; }', 'uniform vec3 hor; uniform sampler2D tN; varying vec2 u; varying float k; void main() { float n = texture2D( tN, u * 0.35 + k ).g; float d = length( u - 0.5 ) * 2.0; gl_FragColor = vec4( mix( hor, vec3( 0.86, 0.86, 0.88 ), 0.6 ), smoothstep( 1.0, 0.0, d + n * 0.5 - 0.1 ) * 0.42 * smoothstep( 0.0, 0.12, k ) * ( 1.0 - k ) ); }');
    smokes.forEach((p, j) => { for (let i = 0; i < 12; i++) { const m = new THREE.Matrix4(); m.elements[0] = (i + 0.5) / 12; m.elements[12] = p[0]; m.elements[13] = p[1]; m.elements[14] = p[2]; this.smoke.setMatrixAt(j * 12 + i, m); } }); this.smoke.visible = smokes.length > 0;
  }
  set(w: WeatherId, snap = false) { this.target = w; if (snap) { Object.assign(this.now, WEATHER[w]); U.wet.value = this.now.rain > 0.1 ? 1 : 0; } }
  setQuality(shadow: number, pr: number) { this.pr.value = pr; if (shadow !== this.shadowSize) { this.shadowSize = shadow; this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; if (shadow) this.sun.shadow.mapSize.set(shadow, shadow); } this.sun.castShadow = shadow > 0; }

  private c1 = new THREE.Color(); private c2 = new THREE.Color(); private grey = new THREE.Color();
  update(dt: number, hour: number, focus: THREE.Vector3, camera: THREE.Camera) {
    U.time.value += dt; const W = WEATHER[this.target], n = this.now; for (const k of ['cloud', 'rain', 'wind', 'fog', 'dim', 'warm'] as const) n[k] = damp(n[k], W[k], 0.5, dt);
    U.wind.value = n.wind * (1 + 0.3 * Math.sin(U.time.value * 0.31)); U.rain.value = n.rain; U.wet.value = clamp(U.wet.value + (n.rain > 0.15 ? dt * 0.09 : -dt * 0.018));
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= hour) i++; const a = KEYS[i], b = KEYS[i + 1], t = clamp((hour - a[0]) / (b[0] - a[0])), mix = (k: number, out: THREE.Color) => out.set(a[k] as string).lerp(this.c2.set(b[k] as string), t), num = (k: number) => lerp(a[k] as number, b[k] as number, t);
    const day = smooth(5, 6.6, hour) * (1 - smooth(17.8, 19, hour)), dim = n.dim;
    // lightning
    this.flash = Math.max(0, this.flash - dt * 3.2); if (this.target === 'storm' && (this.nextFlash -= dt) < 0) { this.flash = 1; this.nextFlash = 5 + Math.random() * 9; this.onThunder?.(); }
    mix(4, U.horizon.value); mix(3, U.sky.value); const L = lerp(0.12, lerp(0.62, 0.36, clamp((dim - 0.5) * 2)), day); this.grey.setRGB(L * 0.92, L, L * 1.06); U.horizon.value.lerp(this.grey, dim * 0.85); U.sky.value.lerp(this.c1.copy(this.grey).multiplyScalar(0.72), dim * 0.92); if (n.warm > 0) { U.horizon.value.lerp(this.c1.set('#f0dcae'), n.warm * 0.4 * day); }
    if (n.fog > 0.5) U.horizon.value.lerp(this.c1.setRGB(0.8, 0.83, 0.84).multiplyScalar(lerp(0.3, 1, day)), (n.fog - 0.5) * 0.9);
    mix(1, this.sun.color); this.sun.intensity = num(2) * (1 - dim * 0.9) * (1 - n.fog * 0.35) + this.flash * 5; if (this.flash > 0) this.sun.color.lerp(this.c1.set('#cfdcff'), this.flash);
    mix(5, this.hemi.color).lerp(this.grey, dim * 0.6); mix(6, this.hemi.groundColor); this.hemi.intensity = num(7) * (1 - dim * 0.16 + n.fog * 0.12) + this.flash * 1.5;
    this.fog.color.copy(U.horizon.value); this.fog.density = num(8) * 0.72 + n.fog * 0.019;
    // sun path east (+x) to west, leaning south so facades catch the light; a high moon by night
    const ang = clamp((hour - 5.6) / 12.8) * Math.PI, el = Math.max(0.24, Math.sin(ang)), night = hour < 5.2 || hour > 18.9; this.c1.set(0); const D = U.sunDir.value; night ? D.set(-0.45, 0.8, 0.42) : D.set(Math.cos(ang) * 0.9, el, 0.5); D.normalize();
    U.sun.value.copy(this.sun.color).multiplyScalar(clamp(this.sun.intensity / 3.2)); U.rim.value.copy(this.sun.color).multiplyScalar(0.2 * (1 - dim) * clamp(this.sun.intensity / 2)); 
    const snap = 54 / (this.shadowSize || 1024) * 4, fx = Math.round(focus.x / snap) * snap, fz = Math.round(focus.z / snap) * snap; this.sun.target.position.set(fx, 0, fz - 3); this.sun.position.set(fx, 0, fz - 3).addScaledVector(D, 62);
    this.glow = num(9) * (1 - 0) + dim * 0.35 * (1 - num(9)); const G = this.glow; GLOW.color.set('#2a2019').lerp(this.c1.set('#ffb95e'), clamp(G * 1.15)); FIRE.color.set('#ff7a22'); const fl = 0.86 + 0.14 * Math.sin(U.time.value * 11) * Math.sin(U.time.value * 7.3); for (const l of this.lamps) { l.intensity = G * 13 * fl; l.visible = G > 0.03; }
    this.skyU.zen.value.copy(U.sky.value); this.skyU.hor.value.copy(U.horizon.value); this.skyU.sunC.value.copy(this.sun.color).multiplyScalar(night ? 0.3 : 1); this.skyU.cloud.value = n.cloud; this.skyU.star.value = (1 - smooth(4.6, 5.6, hour) + smooth(18.8, 19.8, hour)) * (1 - n.cloud * 0.9); this.skyU.dim.value = dim; this.sky.position.copy(camera.position);
    this.center.value.copy(focus); this.rain.visible = this.splash.visible = n.rain > 0.02;
    this.mistU.value = Math.max(smooth(4.4, 5.6, hour) * (1 - smooth(7, 8.8, hour)) * 0.5, n.fog * 0.42, smooth(17.6, 19, hour) * 0.14) * (1 - n.rain * 0.7); this.mist.visible = this.mistU.value > 0.01;
    const fly = smooth(18.4, 19.4, hour) + (1 - smooth(4.4, 5.2, hour)); this.flyU.value = fly > 0.5 ? 1 : 0; this.moteU.value = fly > 0.5 ? (1 - n.rain) * Math.abs(fly - 0.5) * 2 : smooth(15, 16.6, hour) * (1 - smooth(17.8, 18.3, hour)) * (1 - dim) * 0.9 + (1 - smooth(7.5, 9, hour)) * 0.5 * (1 - dim);
  }
}
