// Shared materials. A handful of them cover the whole village, which keeps draw calls low.
import * as THREE from 'three';
import { tex, type TexName } from './textures.ts';

/** Uniforms every material reads: one place to change wind, rain and light mood. */
export const U = {
  time: { value: 0 },
  wind: { value: 0.35 },
  wet: { value: 0 },
  rain: { value: 0 },
  rim: { value: new THREE.Color(0.25, 0.2, 0.12) },
  sky: { value: new THREE.Color(0.6, 0.75, 0.9) },
  horizon: { value: new THREE.Color(0.9, 0.85, 0.7) },
  sun: { value: new THREE.Color(1, 0.9, 0.7) },
  sunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3) },
  /** Player in view space (x, y, depth) and cut-out radius in metres; 0 turns it off. */
  hero: { value: new THREE.Vector4(0, 0, 1, 0) },
  season: { value: 0 },
};

const LEAFY = new Set(['leaves', 'roundleaves', 'bambooleaf', 'blossom', 'frond', 'bananaleaf', 'fan', 'grass', 'paddy']);
export const isLeafy = (t: TexName) => LEAFY.has(t);

const SWAY = /* glsl */ `
  #include <begin_vertex>
  #ifdef BLADES // grass cards turn to face the camera, leaning back a little
    transformed = position.x * vec3( viewMatrix[0][0], 0.0, viewMatrix[2][0] ) + position.y * normalize( vec3( -viewMatrix[0][2] * 0.35, 1.0, -viewMatrix[2][2] * 0.35 ) );
  #endif
  {
    vec4 wp = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      wp = instanceMatrix * wp;
    #endif
    wp = modelMatrix * wp;
    float g = 0.6 + 0.4 * sin(uTime * 0.7 + wp.x * 0.06 + wp.z * 0.04);
    float a = sin(uTime * 1.9 + wp.x * 0.42 + wp.z * 0.31) + 0.45 * sin(uTime * 4.7 + wp.x * 1.7 + wp.y * 1.3);
    float b = cos(uTime * 1.5 + wp.z * 0.5) * 0.55;
    transformed.xz += sway * uWind * g * vec2(a + uWind * 0.9, b);
  }`;

/** Anything between the camera and the player dissolves in a dithered circle, so roofs and trees never hide Raju. */
const CUT = /* glsl */ `
  if ( uHero.w > 0.0 && vViewPosition.z < uHero.z - 1.1 ) {
    float r = length( -vViewPosition.xy / vViewPosition.z - uHero.xy / uHero.z ) * uHero.z;
    vec2 q = mod( gl_FragCoord.xy, 4.0 );
    float b = fract( 52.9829189 * fract( dot( floor( q ), vec2( 0.06711056, 0.00583715 ) ) * 16.0 ) );
    if ( b > smoothstep( uHero.w * 0.45, uHero.w, r ) + 0.02 ) discard;
  }`;

export function enhance<T extends THREE.Material>(m: T, o: { leafy?: boolean; rim?: boolean; cut?: boolean } = {}): T {
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time; s.uniforms.uWind = U.wind; s.uniforms.uWet = U.wet; s.uniforms.uRim = U.rim; s.uniforms.uHero = U.hero;
    if (o.leafy) {
      s.vertexShader = 'attribute float sway;\nuniform float uTime, uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', SWAY);
      s.fragmentShader = s.fragmentShader
        // Leaves are lit as one soft crown, so both faces keep the crown's normal.
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;')
        .replace('#include <map_fragment>', 'vec4 tx = texture2D( map, vMapUv ); tx.rgb /= max( tx.a, 0.08 ); diffuseColor *= vec4( min( tx.rgb, vec3( 1.0 ) ), tx.a );');
    }
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `uniform float uWet;\nuniform vec3 uRim;\nuniform vec4 uHero;\nvoid main() {${o.cut ? CUT : ''}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 1.0 - uWet * 0.22;')
      .replace('#include <opaque_fragment>', `
        { float rimF = pow( 1.0 - clamp( dot( normalize( vViewPosition ), normal ), 0.0, 1.0 ), 3.0 );
          outgoingLight += uRim * rimF * diffuseColor.rgb * ${o.rim ? '3.2' : o.leafy ? '1.6' : '0.9'}; }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `mg-${o.leafy ? 'l' : ''}${o.rim ? 'r' : ''}${o.cut ? 'c' : ''}`;
  return m;
}

const cache = new Map<string, THREE.MeshLambertMaterial>();
/** World material: texture × vertex colour. */
export function mat(t: TexName, kind: 'world' | 'actor' = 'world') {
  const key = t + kind;
  let m = cache.get(key);
  if (!m) {
    const leafy = isLeafy(t);
    m = enhance(new THREE.MeshLambertMaterial({
      map: tex(t), vertexColors: true, side: leafy || t === 'cloth' || t === 'gamcha' || t === 'sari' || t === 'check' ? THREE.DoubleSide : THREE.FrontSide,
      alphaTest: leafy ? 0.34 : 0,
    }), { leafy, rim: kind === 'actor', cut: kind === 'world' });
    m.name = key;
    cache.set(key, m);
  }
  return m;
}

/** Instanced grass: one card per tuft, always facing the viewer. */
export const bladeMaterial = (() => { let m: THREE.MeshLambertMaterial | null = null; return () => { if (!m) { m = enhance(new THREE.MeshLambertMaterial({ map: tex('grass'), vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.34 }), { leafy: true, cut: true }); m.defines = { BLADES: '' }; const k = m.customProgramCacheKey; m.customProgramCacheKey = () => k() + 'b'; } return m; }; })();

/** One-off picture material: signs, alpona, screens. */
export const picture = (map: THREE.Texture, o: THREE.MeshLambertMaterialParameters = {}) =>
  enhance(new THREE.MeshLambertMaterial({ map, transparent: false, ...o }));

/** Lamps, windows and hearths: they brighten when `glow` rises in the evening. */
export const GLOW = new THREE.MeshBasicMaterial({ color: 0xffb45a });
export const FIRE = new THREE.MeshBasicMaterial({ color: 0xff7a22 });
export const GLASS = new THREE.MeshLambertMaterial({ color: 0xd8eef0, transparent: true, opacity: 0.4 });
