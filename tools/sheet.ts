// Developer contact sheet: /tools/sheet.html?cat=people&pose=walk
import * as THREE from 'three';
import '@fontsource/hind-siliguri/bengali-600.css'; import '@fontsource/galada/bengali-400.css'; import '@fontsource/tiro-bangla/bengali-400.css';
import { ASSETS } from '../src/assets/registry.ts';
const q = new URLSearchParams(location.search), cat = q.get('cat'), pose = q.get('pose'), ids = q.get('ids')?.split(','), yaw = +(q.get('yaw') ?? 0.5), S = +(q.get('s') ?? 240), cols = Math.floor(innerWidth / S);
await Promise.all(['60px Galada', '600 60px "Hind Siliguri"', '60px "Tiro Bangla"'].map((f) => document.fonts.load(f, 'মাটির')));
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1;
const ps = q.get('poses')?.split(','); const list = ps ? ps.map((x) => ({ ...ASSETS.find((a) => a.id === q.get('who'))!, pose: x })) : ASSETS.filter((a) => (ids ? ids.includes(a.id) : a.cat === cat)).map((a) => ({ ...a, pose })), rows = Math.ceil(list.length / cols); r.setSize(cols * S, rows * S); document.body.append(r.domElement); r.setScissorTest(true);
let tris = 0;
list.forEach((a, i) => {
  const sc = new THREE.Scene(); sc.background = new THREE.Color('#d9c9a0'); const b = a.make(); if (b.puppet) { if (a.pose && b.poses!.includes(a.pose)) b.puppet.play(a.pose); b.puppet.t = +(q.get('t') ?? 1.35); b.puppet.update(0, true); } sc.add(b.root); b.root.updateMatrixWorld(true);
  const bx = new THREE.Box3().setFromObject(b.root), c = bx.getCenter(new THREE.Vector3()), R = Math.max(bx.getSize(new THREE.Vector3()).length() / 2, 0.05);
  const sun = new THREE.DirectionalLight('#ffe2b0', 3.2); sun.position.set(c.x + R * 1.6, c.y + R * 2.4, c.z + R * 1.8); sun.target.position.copy(c); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -R * 1.3, right: R * 1.3, top: R * 1.3, bottom: -R * 1.3, near: 0.01, far: R * 8 }); sun.shadow.normalBias = R * 0.012; sun.shadow.bias = -0.0006; sc.add(sun, sun.target, new THREE.HemisphereLight('#cfe2f0', '#8a6a48', 1.5));
  const g = new THREE.Mesh(new THREE.CircleGeometry(R * 1.6, 40), new THREE.MeshLambertMaterial({ color: '#b8a878' })); g.rotation.x = -Math.PI / 2; g.position.y = q.has('g0') ? 0 : Math.min(0, bx.min.y) - 0.002; g.receiveShadow = true; sc.add(g);
  const cam = new THREE.PerspectiveCamera(26, 1, R * 0.05, R * 30), d = R * 4.5; cam.position.set(c.x + Math.sin(yaw) * d * 0.94, c.y + d * +(q.get('el') ?? 0.32), c.z + Math.cos(yaw) * d * 0.94); cam.lookAt(c);
  const x = (i % cols) * S, y = (rows - 1 - Math.floor(i / cols)) * S; r.setViewport(x, y, S, S); r.setScissor(x, y, S, S); r.render(sc, cam); tris += r.info.render.triangles;
});
(window as any).DONE = `${list.length} assets, ${tris} tris`;
