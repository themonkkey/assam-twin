// cine_life.js: flood life layer for the cinema cut (loaded only with &cine, via window.__cineAPI). Nothing here exists without &cine.
// DISPLAY (illustrative) agents, NOT data: stranded families, rescue boats, stalled vehicles, waders and livestock are placed from the
// model's water depth (level + delta), roofs and roads; counts and looks are an art choice. Deterministic: moved by dt / api.time only.
import * as THREE from 'three';
import { Kit, SKIN, HAIR, TYRE, CHROME, GLASS, LAMP } from './kit.js?v=6';
import { MODELS, agentMaterial } from './agents.js';

const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
const CLOTH = [0xc4161c, 0xf2b705, 0x1f8a4c, 0xefeae0, 0xb0186a, 0x2f7fc1, 0xe8641b, 0x7a1020, 0xf4d35e, 0x2a9d8f, 0xffffff, 0xd1495b];
const COW = [0xf1ece2, 0x8a5a3b, 0x2b2522, 0xc9b79c, 0x6e4a33, 0xe6dccb], GOAT = [0x2b2522, 0xf0ebe2, 0x7a5236, 0x3d3530];
const ORANGE = [1.0, 0.33, 0.04], JACKET = [1.0, 0.42, 0.05], WOOD = [0.34, 0.22, 0.13], WOODL = [0.48, 0.33, 0.2], DARK = [0.08, 0.08, 0.09];
const W1 = [1, 1, 1];

// ---------------------------------------------------------------- models (x forward, y up, feet at y = 0; tint 1 = instance colour)
const _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
function limb(k, r, len, S, dir, col, tint = 0, part = 0) {   // capsule from point S along dir
  _d.set(...dir).normalize(); const g = new THREE.CapsuleGeometry(r, len, 3, 8); g.translate(0, len / 2, 0);
  g.applyQuaternion(_q.setFromUnitVectors(_up, _d)); g.translate(...S); return k.add(g, col, tint, part); }
function mergeInto(k, geo, m4) {   // copy a built Kit geometry into another kit with a transform
  const g = geo.clone(); g.applyMatrix4(m4); const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array,
    T = g.attributes.aTint.array, Q = g.attributes.aPart.array, E = g.attributes.aEmit.array, M = g.attributes.aMat.array, b = k.P.length / 3;
  for (let i = 0; i < P.length / 3; i++) { k.P.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); k.N.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); k.C.push(C[i * 3], C[i * 3 + 1], C[i * 3 + 2]); k.T.push(T[i]); k.Q.push(Q[i]); k.E.push(E[i]); k.M.push(M[i]); }
  for (const i of g.index.array) k.I.push(i + b); return k; }
const M4 = (x, y, z, yaw = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(_up, yaw), new THREE.Vector3(s, s, s));
// person: o = { h height, fem, child, pose: down | wave | wave2 | sit | bundle | carry | pole | point | helm | crew, jacket, helmet, gamcha, bundle colour }
function person(o) {
  const k = new Kit(), H = o.h || 1.62, s = H / 1.7, sk = SKIN[o.sk ?? 1], fem = !!o.fem, sit = o.pose === 'sit' || o.pose === 'crew' || o.pose === 'helm';
  const hip = sit ? 0.48 * s : 0.88 * s, sh = hip + 0.54 * s, top = o.jacket ? JACKET : W1, tt = o.jacket ? 0 : 1, lr = 0.064 * s;
  if (sit) { for (const z of [0.09, -0.09]) { limb(k, lr, 0.4 * s, [0, hip, z * s], [1, 0.05, 0], fem ? W1 : [0.2, 0.22, 0.3], fem ? 1 : 0); limb(k, lr * 0.9, 0.36 * s, [0.42 * s, hip, z * s], [0.1, -1, 0], sk); } }
  else if (fem) { k.lathe([[0, 0], [0.2 * s, 0], [0.21 * s, 0.1 * s], [0.18 * s, 0.5 * s], [0.16 * s, 0.86 * s], [0, 0.9 * s]], 0, 0.02, 0, W1, 1, 0, 0.85);
    k.lathe([[0.205 * s, 0], [0.215 * s, 0.08 * s], [0, 0.08 * s]], 0, 0.02, 0, [0.75, 0.55, 0.1], 0, 0, 0.86); }   // sari / mekhela with a gold hem
  else { for (const z of [0.09, -0.09]) { limb(k, lr, hip - 0.13, [0, 0.07, z * s], [0, 1, 0], o.child ? sk : o.dhoti ? [0.94, 0.92, 0.86] : [0.2, 0.22, 0.3]); }
    if (o.child) k.cap(0.085 * s, 0.12 * s, 0, hip - 0.1 * s, 0, [0.15, 0.2, 0.4]); }
  // torso
  const P = fem ? [[0, 0], [0.165, 0.01], [0.17, 0.09], [0.13, 0.2], [0.16, 0.34], [0.165, 0.47], [0.15, 0.56], [0.06, 0.61], [0, 0.62]]
    : [[0, 0], [0.155, 0.01], [0.158, 0.09], [0.148, 0.19], [0.18, 0.36], [0.195, 0.5], [0.17, 0.57], [0.06, 0.62], [0, 0.63]];
  k.add(new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r * s * (o.child ? 0.85 : 1) * (o.jacket ? 1.25 : 1), y * s)), 12).scale(0.65, 1, 1).translate(0, hip, 0), top, tt);
  if (fem && !o.jacket) limb(k, 0.055 * s, 0.42 * s, [0.05, hip + 0.1 * s, -0.15 * s], [0.1, 1, 0.55], W1, 1);   // pallu across the chest
  // arms: part 5 = right arm waving, 6 = left arm waving (rotated about the shoulder in the shader)
  const ar = 0.05 * s, al = 0.55 * s, R = [0, sh - 0.03, -0.21 * s], L = [0, sh - 0.03, 0.21 * s], AC = o.jacket ? JACKET : fem ? sk : W1, AT = o.jacket || fem ? 0 : 1;
  const arm = (S, d, part = 0) => { limb(k, ar, al, S, d, AC, AT, part); const e = new THREE.Vector3(...d).normalize().multiplyScalar(al + 0.05); k.sph(0.05 * s, S[0] + e.x, S[1] + e.y, S[2] + e.z, sk, 0, part); };
  const pz = o.pose;
  if (pz === 'wave') { arm(R, [0.05, 1, -0.32], 5); arm(L, [0.02, -1, 0.12]); }
  else if (pz === 'wave2') { arm(R, [0.05, 1, -0.32], 5); arm(L, [0.05, 1, 0.32], 6); }
  else if (pz === 'bundle' || pz === 'carry') { arm(R, [0.1, 1, 0.2]); arm(L, [0.1, 1, -0.2]); }
  else if (pz === 'pole') { arm(R, [0.6, 0.5, 0.15]); arm(L, [0.5, 0.9, -0.05]); limb(k, 0.025, 6.2, [0.55, sh + 0.75, 0.1], [-0.55, -1, 0.05], [0.55, 0.42, 0.25]); }
  else if (pz === 'point') { arm(R, [1, 0.25, -0.1]); arm(L, [0.2, -1, 0.15]); }
  else if (pz === 'helm') { arm(R, [-0.7, -0.6, -0.1]); arm(L, [0.5, -0.8, 0.2]); }
  else if (pz === 'crew' || pz === 'sit') { arm(R, [0.6, -0.8, 0.05]); arm(L, [0.6, -0.8, -0.05]); }
  else { arm(R, [0.03, -1, -0.12]); arm(L, [0.03, -1, 0.12]); }
  // head, hair, headgear
  const hr = (o.child ? 0.135 : 0.115) * Math.max(s, 0.8) + 0.008, hy = sh + 0.24 * s;
  k.cap(0.045 * s, 0.06 * s, 0, sh + 0.08 * s, 0, sk).sph(hr, 0, hy, 0, sk, 0, 0, 1.12);
  k.add(new THREE.SphereGeometry(hr * 1.08, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.6).scale(1, 1.13, 1).rotateZ(0.42).translate(-0.014, hy + 0.012, 0), HAIR);
  if (fem) k.sph(hr * 0.5, -hr * 1.05, hy - 0.01, 0, HAIR);
  if (o.helmet) k.add(new THREE.SphereGeometry(hr * 1.25, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.5).translate(0, hy + 0.02, 0), o.helmet);
  if (o.gamcha) { k.add(new THREE.TorusGeometry(hr * 1.02, 0.03, 4, 12).rotateX(Math.PI / 2).translate(0, hy + 0.05, 0), [0.95, 0.93, 0.88]);
    k.add(new THREE.TorusGeometry(hr * 1.03, 0.012, 4, 12).rotateX(Math.PI / 2).translate(0, hy + 0.09, 0), [0.75, 0.08, 0.08]); }
  if (pz === 'bundle') k.rbox(0.55, 0.32, 0.5, 0.12, 0.02, hy + hr + 0.17, 0, o.bundle || [0.85, 0.2, 0.15]);
  if (pz === 'carry') mergeInto(k, person({ h: 1.05, child: true, pose: 'sit', sk: 2 }), M4(-0.05, sh - 0.42, 0));   // child on the shoulders
  return k.build();
}
function boatRescue(nCrew) {   // orange inflatable (NDRF / SDRF style), outboard, crew in life jackets
  const k = new Kit(), Lh = 4.6, tr = 0.27, wz = 0.78;
  for (const z of [wz, -wz]) k.cap(tr, Lh - 1.1, -0.25, tr, z, ORANGE, 0, 0, Math.PI / 2);
  k.add(new THREE.TorusGeometry(wz, tr, 8, 16, Math.PI).rotateX(Math.PI / 2).rotateY(-Math.PI / 2).translate(Lh / 2 - 1.05, tr + 0.04, 0).scale(1.2, 1, 1), ORANGE);   // bow
  k.box(0.12, tr * 2, wz * 2, -Lh / 2 + 0.5, tr, 0, [0.85, 0.28, 0.04]);                         // transom
  for (const z of [wz, -wz]) k.box(Lh - 1.2, 0.045, 0.06, -0.2, tr * 1.75, z, [0.15, 0.15, 0.16]);       // grab line
  k.box(Lh - 0.9, 0.08, wz * 2 - 0.1, 0, 0.05, 0, [0.22, 0.22, 0.24]);                            // floor
  k.rbox(0.42, 0.55, 0.34, 0.08, -Lh / 2 + 0.25, 0.68, 0, DARK).box(0.09, 0.6, 0.09, -Lh / 2 + 0.25, 0.25, 0, DARK).box(0.5, 0.05, 0.08, -Lh / 2 + 0.6, 0.72, 0, CHROME);   // outboard + tiller
  const seats = [[-Lh / 2 + 0.95, -0.42, 'helm', [0.95, 0.95, 0.95]], [0.2, wz, 'crew', ORANGE], [0.2, -wz, 'crew', [0.95, 0.95, 0.95]], [-0.8, wz, 'crew', ORANGE], [-0.8, -wz, 'crew', ORANGE], [1.25, 0.1, 'point', [0.95, 0.95, 0.95]]].slice(0, nCrew);
  seats.forEach(([x, z, pose, hel], i) => { const pt = pose === 'point', g = person({ pose: pt ? 'point' : pose, jacket: true, helmet: hel, sk: i % 3, h: 1.66 });
    mergeInto(k, g, M4(x, pt ? 0.08 : z ? tr * 1.6 - 0.48 : 0.0, z * 0.92, pt ? 0 : z > 0 ? -0.35 : z < 0 ? 0.35 : 0)); });
  return k.build();
}
function boatCountry() {   // wooden country boat (nauka), poled by a standing boatman, family + bundles aboard
  const k = new Kit(), sh = new THREE.Shape(), L = 6.8, Wb = 0.62;
  sh.moveTo(-L / 2, 0); sh.quadraticCurveTo(-L / 4, Wb, 0, Wb); sh.quadraticCurveTo(L / 4, Wb, L / 2, 0); sh.quadraticCurveTo(L / 4, -Wb, 0, -Wb); sh.quadraticCurveTo(-L / 4, -Wb, -L / 2, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.42, bevelEnabled: false, curveSegments: 8 }); g.rotateX(-Math.PI / 2); g.scale(1, 1, -1); k.add(g.toNonIndexed(), WOOD);
  const gi = new THREE.ShapeGeometry(sh, 8); gi.rotateX(-Math.PI / 2); gi.scale(0.92, 1, 0.82); gi.translate(0, 0.43, 0); k.add(gi.toNonIndexed(), [0.16, 0.1, 0.06]);   // dark inside
  for (const sx of [1, -1]) k.box(0.5, 0.12, 0.12, sx * (L / 2 - 0.2), 0.5, 0, WOODL);           // raised stems
  for (const x of [-1.2, 0.3, 1.5]) k.box(0.18, 0.05, Wb * 1.6, x, 0.36, 0, WOODL);               // thwarts
  mergeInto(k, person({ pose: 'pole', gamcha: true, dhoti: true, h: 1.66, sk: 1 }), M4(-L / 2 + 0.9, 0.36, 0));
  mergeInto(k, person({ pose: 'sit', fem: true, h: 1.55, sk: 0 }), M4(0.3, 0.2, 0.05, 0.3));
  mergeInto(k, person({ pose: 'sit', child: true, h: 1.1, sk: 2 }), M4(1.0, 0.2, -0.1, -0.5));
  k.rbox(0.6, 0.4, 0.5, 0.12, -0.6, 0.6, 0.05, [0.75, 0.2, 0.12]).rbox(0.5, 0.32, 0.45, 0.1, 1.7, 0.56, 0, [0.95, 0.75, 0.15]).box(0.55, 0.35, 0.4, -1.5, 0.55, 0, [0.25, 0.42, 0.6]);
  return k.build();
}
function tractor() {   // red tractor, big rear wheels
  const k = new Kit(), R = [0.72, 0.08, 0.06];
  k.rbox(1.6, 0.7, 0.75, 0.1, 0.55, 1.05, 0, R).rbox(0.9, 0.35, 1.15, 0.06, -0.55, 1.45, 0, R).box(0.08, 0.8, 0.08, 1.05, 1.75, 0.25, DARK);
  k.rbox(0.35, 0.4, 0.45, 0.06, -0.6, 1.7, 0, DARK).cap(0.03, 0.5, -0.1, 1.7, 0, DARK, 0, 0, 0.6);
  for (const z of [0.78, -0.78]) { k.wheel(0.72, 0.38, -0.65, 0.72, z); k.wheel(0.4, 0.22, 1.1, 0.4, z * 0.8); }
  k.box(0.05, 0.12, 0.25, 1.36, 1.05, 0.25, LAMP).box(0.05, 0.12, 0.25, 1.36, 1.05, -0.25, LAMP);
  return k.build();
}
function cow(goat) {   // zebu cow / goat, head lowered to graze
  const k = new Kit(), s = goat ? 0.55 : 1, LEG = [[0.52, 0.17], [0.52, -0.17], [-0.5, 0.17], [-0.5, -0.17]];
  k.rbox(1.5 * s, 0.74 * s, 0.6 * s, 0.24 * s, 0, 1.0 * s, 0, W1, 1);
  if (!goat) k.sph(0.2, 0.42, 1.36, 0, W1, 1, 0, 0.8).sph(0.16, 0.62, 0.62, 0, W1, 1, 0, 1.4);   // hump, dewlap
  for (const [x, z] of LEG) { limb(k, 0.065 * s, 0.56 * s, [x * s, 0.06, z * s], [0, 1, 0], W1, 1); k.box(0.11 * s, 0.08 * s, 0.11 * s, x * s, 0.04, z * s, DARK); }
  limb(k, 0.15 * s, 0.32 * s, [0.66 * s, 1.1 * s, 0], [0.75, -0.65, 0], W1, 1);                 // neck, lowered
  k.rbox(0.46 * s, 0.27 * s, 0.27 * s, 0.09 * s, 1.08 * s, 0.68 * s, 0, W1, 1).rbox(0.15 * s, 0.17 * s, 0.2 * s, 0.05 * s, 1.3 * s, 0.6 * s, 0, [0.22, 0.18, 0.17]);
  for (const z of [1, -1]) { k.box(0.06 * s, 0.08 * s, 0.2 * s, 0.92 * s, 0.84 * s, z * 0.2 * s, W1, 1); limb(k, 0.028 * s, 0.17 * s, [0.98 * s, 0.86 * s, z * 0.08 * s], [-0.4, 1, z * 0.6], goat ? [0.3, 0.27, 0.22] : [0.85, 0.82, 0.75]); }
  limb(k, 0.03 * s, 0.6 * s, [-0.74 * s, 1.2 * s, 0], [-0.2, -1, 0], W1, 1);                     // tail
  return k.build();
}
function belongings() {   // tin trunk, cloth bundles, a pot: what a family pulls up onto the roof
  const k = new Kit();
  k.rbox(0.75, 0.38, 0.45, 0.03, 0, 0.19, 0, [0.15, 0.32, 0.55]).box(0.77, 0.04, 0.47, 0, 0.3, 0, [0.6, 0.6, 0.62]);
  k.rbox(0.55, 0.38, 0.5, 0.15, 0.75, 0.19, 0.35, W1, 1).rbox(0.45, 0.32, 0.4, 0.12, 0.15, 0.55, 0.05, [0.9, 0.7, 0.15]);
  k.lathe([[0, 0], [0.16, 0.02], [0.2, 0.14], [0.12, 0.28], [0.1, 0.3], [0, 0.3]], -0.6, 0, -0.3, [0.72, 0.55, 0.3]);
  return k.build();
}

// ---------------------------------------------------------------- materials
// murk: whatever is under the drawn water surface (per-instance aWl, scene y) fades to silty water colour, so legs and wheels read as submerged
function murk(s) {
  s.vertexShader = 'attribute float aWl; varying float vWy; varying float vWl;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWl = aWl; vWy = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y;');
  s.fragmentShader = 'varying float vWy; varying float vWl;\n' + s.fragmentShader.replace('#include <fog_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.06, .058, .042), smoothstep(vWl + .02, vWl - .14, vWy) * .9);\n#include <fog_fragment>'); }
function lifeMat(U, piv = [0, 1.37, -0.2]) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
  m.customProgramCacheKey = () => 'cine-life';
  m.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.uniforms.uPiv = { value: new THREE.Vector3(...piv) };
    murk(s); s.vertexShader = 'attribute float aTint; attribute float aPart; attribute float aPh; uniform float uTime; uniform vec3 uPiv;\n' + s.vertexShader
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position);
        if (aPart > 4.5 && aPh >= 0.0) { float sg = aPart > 5.5 ? -1.0 : 1.0; vec3 pv = vec3(uPiv.x, uPiv.y, uPiv.z * sg); float a = sin(uTime * 7.0 + aPh) * .5 * sg;
          vec3 p = transformed - pv; float c = cos(a), sn = sin(a); transformed = pv + vec3(p.x, c * p.y - sn * p.z, sn * p.y + c * p.z); }`)
      .replace('#include <color_vertex>', `vColor = vec3(1.0);
        #ifdef USE_COLOR
        vColor *= color;
        #endif
        #ifdef USE_INSTANCING_COLOR
        vColor *= mix(vec3(1.0), instanceColor, aTint);
        #endif`); };
  return m;
}
const RING_V = 'attribute float aA; varying float vA; varying vec2 vQ; void main(){ vA = aA; vQ = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }';
const RING_F = 'uniform vec3 uCol; varying float vA; varying vec2 vQ; void main(){ float r = length(vQ), rr = .15 + .8 * vA; float a = (smoothstep(.16, .0, abs(r - rr)) * .6 + smoothstep(.1, .0, abs(r - rr * .6)) * .2) * (1.0 - vA) * .38; if (a < .01) discard; gl_FragColor = vec4(uCol, a); }';   // faint, soft: water, not a UI marker
const WAKE_V = 'attribute float aA; uniform float uTime; varying float vA; varying vec2 vQ; void main(){ vA = aA; vQ = vec2(1.0 - uv.x, uv.y * 2.0 - 1.0); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }';
const WAKE_F = `uniform vec3 uCol; uniform float uTime; varying float vA; varying vec2 vQ;
void main(){ float x = vQ.x, y = vQ.y, arm = abs(abs(y) - x * .78), w = .06 + x * .2;   // Kelvin V (plane is L x .9L, y in -1..1): arms open at ~19.5 deg, widen + fade behind the boat
  float v = smoothstep(w, 0.0, arm) * pow(1.0 - x, 1.4) * step(abs(y), x * .78 + w), foam = smoothstep(.1 + x * .2, 0.0, abs(y)) * pow(1.0 - x, 2.2);
  float br = .9 + .1 * sin(x * 30.0 - uTime * 6.0 + abs(y) * 10.0);
  float a = clamp((v * .8 + foam) * br * vA * (1.0 - x), 0.0, 1.0) * .5; if (a < .01) discard; gl_FragColor = vec4(uCol, a); }`;

// ---------------------------------------------------------------- the layer
export async function init(api) {
  const { scene, sample, roofAt, RES, GR, GC, SIZE_X, SIZE_Y, Z0, U, camera } = api;
  // while the cine 4D tween runs, things are SELECTED on the wetter of start / end water (SEL), but SHOWN on the water drawn this frame,
  // so roof families, boats and waders appear as the water reaches them instead of popping when the selection is redone
  let SEL = null, twC = null, twM = null; const LV = () => SEL || api.level;
  const selSrc = () => { const w = api.T4?.tw; if (!w) return api.level; if (w !== twC) { twC = w; twM = new Float32Array(w.A.length); for (let i = 0; i < twM.length; i++) twM[i] = Math.max(w.A[i], w.B[i]); } return twM; };
  const V = () => U.uV.value, lvl = (x, y) => sample(LV(), x, y) + api.delta;
  const dep = (x, y) => { const l = sample(LV(), x, y); return l < -900 ? -1 : l + api.delta - sample(api.ground, x, y); };
  const wsY = (x, y) => (lvl(x, y) - Z0) * V() + 0.15;                                  // water surface, as the water mesh draws it
  const gY = (x, y) => (sample(api.ground, x, y) - Z0) * V();
  const permAt = (x, y) => api.perm[cl(Math.floor(y / RES), 0, GR - 1) * GC + cl(Math.floor(x / RES), 0, GC - 1)];
  const flood = (x, y, a, b = 99) => { const d = dep(x, y); return d >= a && d <= b && !permAt(x, y); };
  // the water mesh puts dry vertices .5 below the ground, so a dry point next to wet cells can still look wet: test the drawn surface
  const visWet = (x, y) => { const fx = cl(x / RES - .5, 0, GC - 1.001), fy = cl(y / RES - .5, 0, GR - 1.001), c = Math.floor(fx), r = Math.floor(fy), tx = fx - c, ty = fy - r, Vv = V();
    const h = (rr, cc) => { const i = rr * GC + cc, g = api.ground[i], l = LV()[i] + api.delta; return (l > -900 && l - g > 0 ? l - Z0 + .15 / Vv : g - Z0 - .5 / Vv) - (g - Z0); };
    return (h(r, c) * (1 - tx) + h(r, c + 1) * tx) * (1 - ty) + (h(r + 1, c) * (1 - tx) + h(r + 1, c + 1) * tx) * ty > -.08; };
  const root = new THREE.Group(); root.name = 'cineLife'; scene.add(root);
  const col = new THREE.Color(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), pp = new THREE.Vector3(), ss = new THREE.Vector3(), eu = new THREE.Euler();
  // pools: an InstancedMesh refilled every frame (count = live instances)
  const POOLS = [];
  function pool(geo, mat, cap, name) {
    geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(new Float32Array(cap).fill(-1), 1)); geo.setAttribute('aWl', new THREE.InstancedBufferAttribute(new Float32Array(cap).fill(-1e5), 1));
    if (!geo.attributes.aTint) geo.setAttribute('aTint', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count), 1));
    if (!geo.attributes.aPart) geo.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count), 1));
    const m = new THREE.InstancedMesh(geo, mat, cap); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.count = 0; m.name = name;
    for (let i = 0; i < cap; i++) m.setColorAt(i, col.set(1, 1, 1)); root.add(m);
    const P = { m, n: 0, cap, ph: geo.attributes.aPh, wl: geo.attributes.aWl, name, add(x, y, z, yaw, c, ph = -1, sc = 1, tilt = 0, roll = 0, wl = -1e5) {
      if (P.n >= cap) return; eu.set(roll, yaw, tilt, 'YXZ'); qq.setFromEuler(eu); m4.compose(pp.set(x, y, z), qq, ss.set(sc, sc, sc)); m.setMatrixAt(P.n, m4);
      if (c != null) m.setColorAt(P.n, col.setHex(c)); P.ph.array[P.n] = ph; P.wl.array[P.n] = wl; P.n++; } };
    POOLS.push(P); return P;
  }
  const mat = lifeMat(U), vMat = agentMaterial(U, false), ob = vMat.onBeforeCompile;
  vMat.onBeforeCompile = (s, r) => { ob(s, r); murk(s); }; vMat.customProgramCacheKey = () => 'cine-life-veh';
  const P = {
    waveF: pool(person({ pose: 'wave', fem: true, h: 1.56, sk: 0 }), lifeMat(U, [0, (0.88 + 0.54) * 1.56 / 1.7 - 0.03, -0.21 * 1.56 / 1.7]), 160, 'roof woman waving'),
    waveM: pool(person({ pose: 'wave2', gamcha: true, h: 1.66, sk: 1 }), lifeMat(U, [0, (0.88 + 0.54) * 1.66 / 1.7 - 0.03, -0.21 * 1.66 / 1.7]), 160, 'roof man waving'),
    sit: pool(person({ pose: 'sit', fem: true, h: 1.55, sk: 2 }), mat, 200, 'roof sitting'),
    kid: pool(person({ pose: 'down', child: true, h: 1.12, sk: 0 }), mat, 160, 'roof child'),
    stand: pool(person({ pose: 'down', h: 1.64, sk: 1, dhoti: true }), mat, 160, 'roof man'),
    stuff: pool(belongings(), mat, 80, 'roof belongings'),
    rb4: pool(boatRescue(4), mat, 12, 'rescue boat 4'), rb6: pool(boatRescue(6), mat, 12, 'rescue boat 6'),
    cb: pool(boatCountry(), mat, 12, 'country boat'),
    wB: pool(person({ pose: 'bundle', fem: true, h: 1.56, sk: 1 }), mat, 150, 'wader bundle'),
    wK: pool(person({ pose: 'carry', h: 1.66, sk: 0, gamcha: true }), mat, 150, 'wader child on shoulders'),
    wW: pool(person({ pose: 'down', h: 1.64, sk: 2, dhoti: true }), mat, 150, 'wader'),
    cow: pool(cow(false), mat, 80, 'cow'), goat: pool(cow(true), mat, 40, 'goat'),
    trac: pool(tractor(), mat, 40, 'tractor'),
  };
  const VEH = ['alto', 'wagonr', 'swift', 'bolero', 'auto', 'toto', 'ace', 'pickup'].map(id => MODELS.find(m => m.id === id)).filter(Boolean);
  const VP = Object.fromEntries(VEH.map(md => [md.id, pool(md.build(), vMat, 40, md.id)]));
  // hazard lamps (bloom) + soft halos, ripples, wakes
  const lamp = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 200);
  lamp.frustumCulled = false; lamp.count = 0; for (let i = 0; i < 200; i++) lamp.setColorAt(i, col.set(0, 0, 0)); root.add(lamp);
  const halo = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,190,90,1)'); g.addColorStop(.25, 'rgba(255,140,30,.55)'); g.addColorStop(1, 'rgba(255,120,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(cv); const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, color: new THREE.Color(1.6, 1.3, 1.1) }), 200);
    m.frustumCulled = false; m.count = 0; m.renderOrder = 9; root.add(m); return m; })();
  const ringCol = { value: new THREE.Color(.55, .48, .38) }, foamCol = { value: new THREE.Color(.62, .55, .45) }, rg = new THREE.PlaneGeometry(1, 1); rg.rotateX(-Math.PI / 2);
  const ringA = new THREE.InstancedBufferAttribute(new Float32Array(500), 1); rg.setAttribute('aA', ringA);
  const ring = new THREE.InstancedMesh(rg, new THREE.ShaderMaterial({ uniforms: { uCol: ringCol }, vertexShader: RING_V, fragmentShader: RING_F, transparent: true, depthWrite: false }), 500);
  ring.frustumCulled = false; ring.count = 0; ring.renderOrder = 3; root.add(ring);
  const wg = new THREE.PlaneGeometry(1, 1); wg.rotateX(-Math.PI / 2); wg.translate(-0.5, 0, 0);
  const wakeA = new THREE.InstancedBufferAttribute(new Float32Array(40), 1); wg.setAttribute('aA', wakeA);
  const wake = new THREE.InstancedMesh(wg, new THREE.ShaderMaterial({ uniforms: { uCol: foamCol, uTime: U.uTime }, vertexShader: WAKE_V, fragmentShader: WAKE_F, transparent: true, depthWrite: false }), 40);
  wake.frustumCulled = false; wake.count = 0; wake.renderOrder = 3; root.add(wake);
  let nRing = 0, nWake = 0, nLamp = 0;
  const addRing = (x, y, z, R, a, j = 0) => { if (nRing >= 500) return; R *= .8 + .4 * hash(j * 3.3 + 1); m4.compose(pp.set(x, y, z), qq.identity(), ss.set(R * 2, 1, R * 2)); ring.setMatrixAt(nRing, m4); ringA.array[nRing++] = a; };
  const addWake = (x, y, z, yaw, L, a) => { if (nWake >= 40 || a < .03) return; qq.setFromAxisAngle(_up, yaw); m4.compose(pp.set(x, y, z), qq, ss.set(L, 1, L * 0.9)); wake.setMatrixAt(nWake, m4); wakeA.array[nWake++] = a; };
  const addLamp = (x, y, z, on) => { if (nLamp >= 200) return; m4.compose(pp.set(x, y, z), qq.identity(), ss.set(1, 1, 1)); lamp.setMatrixAt(nLamp, m4);
    const nt = U.uNight.value; lamp.setColorAt(nLamp, on ? col.setRGB(6, 2.2, 0.25).multiplyScalar(.35 + .65 * nt) : col.setRGB(0.25, 0.08, 0.01)); qq.copy(camera.quaternion); m4.compose(pp, qq, ss.setScalar(on ? (.3 + .7 * nt) * .95 : 0.001)); halo.setMatrixAt(nLamp, m4); nLamp++; };   // by day a blink, not a glow

  // ---------------------------------------------------------------- roads (densified every 4 m; big windows carry D.roads, small ones roadPaths)
  let RD = null, RDkey = '';
  function roads() {
    const src = api.roadPaths?.length ? api.roadPaths : (api.D?.roads || []), key = src.length + ':' + (src === api.roadPaths ? 'p' : 'd');
    if (RD && key === RDkey) return RD; RDkey = key; RD = [];
    src.forEach((r, ri) => { if (r.b) return; const f = Array.isArray(r.p[0]) ? r.p.flat() : r.p, pts = []; let s = 0;
      for (let i = 0; i + 3 < f.length; i += 2) { const x0 = f[i], y0 = f[i + 1], x1 = f[i + 2], y1 = f[i + 3], L = Math.hypot(x1 - x0, y1 - y0); if (L < .01) continue;
        const hx = (x1 - x0) / L, hy = (y1 - y0) / L; for (let t = pts.length ? (4 - (s % 4)) % 4 : 0; t < L; t += 4) pts.push({ x: x0 + hx * t, y: y0 + hy * t, hx, hy, s: s + t }); s += L; }
      if (pts.length > 2) RD.push({ ri, w: r.w || 4, c: r.c, pts }); });
    return RD;
  }
  // yard lanes: where OSM has no roads (most flooded villages), straight open strips leading out from house walls stand in for
  // village paths and yards (DISPLAY): 4 m steps, no walls crossed. Built per focus, independent of the water.
  let LN = null, LNkey = '';
  function lanes() {
    const k = `${F.x},${F.y},${F.R}`; if (LN && k === LNkey) return LN; LNkey = k; LN = [];
    const R2 = F.R * F.R, bl = api.blds.map((b, i) => [hash(i * 3.17 + 9), i, b]).filter(([, , b]) => b.pts && (b.cx - F.x) ** 2 + (b.cy - F.y) ** 2 <= R2).sort((a, b) => a[0] - b[0]).slice(0, 320);
    for (const [h, i, b] of bl) { const rp = plan(b); if (!rp) continue;
      for (let a = 0; a < 4; a++) { const ux = a < 2 ? rp.ux : rp.vx, uy = a < 2 ? rp.uy : rp.vy, sg = a % 2 ? -1 : 1, hx = ux * sg, hy = uy * sg, half = (a < 2 ? rp.du : rp.dv) / 2 + 2.5, pts = [];
        const ox = b.cx + (a < 2 ? rp.vx : rp.ux) * (h - .5) * 3, oy = b.cy + (a < 2 ? rp.vy : rp.uy) * (h - .5) * 3;
        for (let s = half; s < half + 80; s += 4) { const x = ox + hx * s, y = oy + hy * s; if (roofAt(x, y) || roofAt(x - hy * 1.5, y + hx * 1.5) || roofAt(x + hy * 1.5, y - hx * 1.5)) break; pts.push({ x, y, hx, hy, s: s - half }); }
        if (pts.length > 3) LN.push({ ri: 100000 + i * 4 + a, w: 3, c: 'lane', pts, lane: true }); } }
    return LN;
  }
  // runs: consecutive road / lane points passing test, inside the focus circle
  function runs(test, minLen) {
    const out = [];
    for (const r of [...roads(), ...lanes()]) { let cur = [];
      const flush = () => { if (cur.length * 4 >= minLen) out.push({ r, pts: cur, L: (cur.length - 1) * 4 }); cur = []; };
      for (const q of r.pts) { if (Math.hypot(q.x - F.x, q.y - F.y) <= F.R && test(q)) cur.push(q); else flush(); } flush(); }
    return out;
  }
  const at = (run, s) => { const n = run.pts.length, f = cl(s / 4, 0, n - 1.001), i = Math.floor(f), t = f - i, a = run.pts[i], b = run.pts[Math.min(n - 1, i + 1)];
    return [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.hx, a.hy]; };
  // ---------------------------------------------------------------- roofs: gable / flat roof height (same rule as the building builder)
  function plan(b) {
    if (b.rp) return b.rp; const Pp = b.pts; if (!Pp || Pp.length < 4) return null; let best = 0, ux = 1, uy = 0;
    for (let i = 0; i < Pp.length; i++) { const a = Pp[i], c = Pp[(i + 1) % Pp.length], L = Math.hypot(c.x - a.x, c.y - a.y); if (L > best) { best = L; ux = (c.x - a.x) / L; uy = (c.y - a.y) / L; } }
    const bd = (ax, ay, bx, by) => { let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const p of Pp) { const u = p.x * ax + p.y * ay, v = p.x * bx + p.y * by; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } return [u0, u1, v0, v1]; };
    let vx = -uy, vy = ux, [u0, u1, v0, v1] = bd(ux, uy, vx, vy); if (v1 - v0 > u1 - u0) { [ux, uy, vx, vy] = [vx, vy, -vy, vx]; [u0, u1, v0, v1] = bd(ux, uy, vx, vy); }
    let area = 0; for (let i = 0; i < Pp.length; i++) { const p = Pp[i], q = Pp[(i + 1) % Pp.length]; area += p.x * q.y - q.x * p.y; } area = Math.abs(area) / 2;
    return { ux, uy, vx, vy, u0, u1, v0, v1, du: u1 - u0, dv: v1 - v0, area, rect: area / ((u1 - u0) * (v1 - v0)) };
  }
  const gableOf = (b, rp) => rp && b.h >= 2.8 && b.h <= 7.5 && rp.area <= 260 && rp.rect >= .72 && rp.dv >= 3 && rp.dv <= 14;
  function roofH(b, x, y) { const rp = plan(b); if (!gableOf(b, rp)) return b.h;
    const rise = Math.min(rp.dv / 2 * Math.tan(22 * Math.PI / 180), b.h * .38, 2.4), v = x * rp.vx + y * rp.vy, vm = (rp.v0 + rp.v1) / 2;
    return b.h - rise * Math.min(1, Math.abs(v - vm) / (rp.dv / 2)); }

  // ---------------------------------------------------------------- selection (rebuilt when the water, roads or focus change)
  const F = { x: SIZE_X / 2, y: SIZE_Y / 2, R: 600, auto: true };
  const CAP = { roof: 60, boat: 12, country: 8, veh: 40, wader: 150, stock: 40, evac: 8 };
  const born = new Map(), evT = new Map();   // when a rescue target first appeared (sim time): boats set out from there
  let S = { roofs: [], boats: [], veh: [], wad: [], stock: [], evac: [] }, key = '', cnt = {};
  function autoFocus() {   // densest 300 m block of houses in >= 1 m of water
    const H = new Map(); let best = null, bn = 0;
    for (const b of api.blds) if (b.depth >= 1 && b.depth < b.h - .3) { const k = Math.floor(b.cx / 300) * 65536 + Math.floor(b.cy / 300), v = (H.get(k) || 0) + 1; H.set(k, v); if (v > bn) { bn = v; best = b; } }
    if (best) { F.x = best.cx; F.y = best.cy; }
  }
  function rebuild() {
    if (F.auto) autoFocus();
    const t = api.time, R2 = F.R * F.R, inF = (x, y) => (x - F.x) ** 2 + (y - F.y) ** 2 <= R2;
    // stranded families on roofs: house in >= 1 m of water, roof still above it
    const cand = [];
    api.blds.forEach((b, i) => { if (!inF(b.cx, b.cy) || !b.pts) return; const d = lvl(b.cx, b.cy) - b.base; if (d >= 1 && d < b.h - .35 && !permAt(b.cx, b.cy)) cand.push([hash(i * 7.31 + 1), i, b]); });
    cand.sort((a, b) => a[0] - b[0]);
    const roofs = cand.slice(0, CAP.roof).map(([h, i, b]) => {
      const rp = plan(b), gab = gableOf(b, rp), figs = [], n = 2 + Math.floor(hash(i * 3.7) * 4);
      for (let j = 0; j < n + 1; j++) {
        let x, y; const k = hash(i * 11.3 + j * 5.1), k2 = hash(i * 2.9 + j * 13.7);
        if (gab) { const u = rp.u0 + 0.9 + (rp.du - 1.8) * ((j + .5) / (n + 1) + (k - .5) * .12), v = (rp.v0 + rp.v1) / 2 + (j === n ? (k2 > .5 ? 1 : -1) * Math.min(1.1, rp.dv * .22) : 0);
          x = u * rp.ux + v * rp.vx; y = u * rp.uy + v * rp.vy; }
        else { x = b.cx + (k - .5) * Math.min(5, (rp ? rp.du : 4) * .6); y = b.cy + (k2 - .5) * Math.min(5, (rp ? rp.dv : 4) * .6); }
        if (roofAt(x, y) !== b) { x = b.cx + (k - .5) * 1.2; y = b.cy + (k2 - .5) * 1.2; }
        const kind = j === n ? 'stuff' : gab ? (j === 0 ? 'waveM' : ['sit', 'waveF', 'kid', 'sit'][Math.floor(k2 * 4)]) : (j === 0 ? 'waveM' : ['waveF', 'kid', 'stand', 'sit', 'waveF'][Math.floor(k2 * 5)]);
        figs.push({ kind, x, y, yaw: hash(i + j * 1.3) * 6.28, c: CLOTH[Math.floor(hash(i * 5.3 + j * 3.1) * CLOTH.length)], ph: (kind === 'waveF' || kind === 'waveM') ? hash(i + j) * 6.28 : -1 });
      }
      return { b, i, figs, gab };
    });
    // rescue boats: straight run of open water (>= .7 m, no walls) to a point beside each stranded roof; first come, first served
    const boats = [];
    for (const rf of roofs) { if (boats.length >= CAP.boat) break; const b = rf.b, rp = plan(b), half = rp ? Math.hypot(rp.du, rp.dv) / 2 : 5; let best = null;
      for (let a = 0; a < 16; a++) { const th = a / 16 * 6.283 + hash(rf.i) * .3, cx = Math.cos(th), cy = Math.sin(th); let s0 = -1, s = half + 1.5, L = 0;
        for (; s < half + 1.5 + 22; s += 1) { const x = b.cx + cx * s, y = b.cy + cy * s; if (!roofAt(x, y) && flood(x, y, .7)) { s0 = s + 2.2; break; } }
        if (s0 < 0) continue;
        for (s = s0; s < s0 + 90; s += 3) { const x = b.cx + cx * s, y = b.cy + cy * s; if (roofAt(x, y) || roofAt(x + cy * 2, y - cx * 2) || roofAt(x - cy * 2, y + cx * 2) || !flood(x, y, .7)) break; L = s - s0; }
        const sc_ = L * (.6 + .8 * hash(rf.i * 3.1 + a)); if (L > 25 && (!best || sc_ > best.sc)) best = { L, sc: sc_, s0, cx, cy }; }   // random-weighted: boats come from different bearings, not in a column
      if (!best) continue;
      const x1 = b.cx + best.cx * best.s0, y1 = b.cy + best.cy * best.s0;
      boats.push({ type: 'rescue', rf, six: hash(rf.i * 9.1) > .5, x0: x1 + best.cx * best.L, y0: y1 + best.cy * best.L, x1, y1, L: best.L, v: 4.2 + hash(rf.i) * 1.4,
        off: hash(rf.i * 4.4) * best.L / 5 * .7, yaw: 0, ph: hash(rf.i * 2.2) * 6.28 });
    }
    // patrol rescue boats + country boats along deep flooded roads (>= .9 m), back and forth
    const deep = runs(q => flood(q.x, q.y, .9), 40).sort((a, b) => b.L - a.L);
    for (let k = 0; k < deep.length && boats.length < CAP.boat + CAP.country; k++) {
      const run = deep[k], nr = boats.filter(b => b.type !== 'country').length, nc = boats.filter(b => b.type === 'country').length;
      const type = (k % 2 === 0 && nr < CAP.boat) ? 'patrol' : nc < CAP.country ? 'country' : nr < CAP.boat ? 'patrol' : null; if (!type) continue;
      boats.push({ type, run, v: type === 'country' ? 1.1 : 3.6, off: hash(run.r.ri * 1.7) * 6.28, side: (hash(run.r.ri) - .5) * run.r.w * .3, yaw: null, ph: hash(run.r.ri * 3.3) * 6.28, six: hash(run.r.ri * 5.5) > .5 });
    }
    // stalled vehicles on flooded roads (.45 - 1.5 m), at least 14 m apart
    const veh = [], taken = [];
    const vc = runs(q => flood(q.x, q.y, .45, 1.5), 4).flatMap(run => run.pts.filter(q => !run.r.lane || q.s < 12).map(q => [hash(run.r.ri * 3.1 + q.s * .37), q, run.r]));   // real roads, or parked in the house yard (never mid-field)
    vc.sort((a, b) => a[0] - b[0]);
    for (const [h, q, r] of vc) { if (veh.length >= CAP.veh) break; if (taken.some(([x, y]) => (x - q.x) ** 2 + (y - q.y) ** 2 < 196)) continue; taken.push([q.x, q.y]);
      const kk = hash(h * 91.7), id = kk < .14 ? 'trac' : kk < .32 ? 'auto' : kk < .4 ? 'toto' : kk < .48 ? 'ace' : kk < .53 ? 'pickup' : kk < .63 ? 'bolero' : kk < .76 ? 'swift' : kk < .88 ? 'wagonr' : 'alto';
      const md = VEH.find(m => m.id === id), side = (hash(h * 7) > .5 ? 1 : -1) * Math.max(0, r.w / 2 - 1.2) * .7, dir = Math.atan2(q.hy, q.hx) + (hash(h * 5) > .5 ? Math.PI : 0) + (hash(h * 3) - .5) * .6;
      veh.push({ id, md, x: q.x - q.hy * side, y: q.y + q.hx * side, yaw: dir, c: md ? md.cols[Math.floor(hash(h * 13) * md.cols.length)] : 0xffffff, ph: h * 6.28, haz: id !== 'trac' && id !== 'toto' && hash(h * 17) < .75 });
    }
    // waders: people walking the road edge in knee- to chest-deep water (.25 - .95 m), in small files, lanes only near the homestead (40 m)
    const wad = []; const wr = runs(q => flood(q.x, q.y, .25, .95), 14).map(run => run.r.lane ? { ...run, pts: run.pts.filter(q => q.s < 40) } : run).map(run => ({ ...run, L: (run.pts.length - 1) * 4 })).filter(run => run.pts.length >= 4).sort((a, b) => hash(a.r.ri * 1.3 + a.pts[0].s) - hash(b.r.ri * 1.3 + b.pts[0].s));
    for (let k = 0; wad.length < CAP.wader && k < wr.length * 3; k++) { const run = wr[k % wr.length], h = hash(k * 4.7 + run.r.ri), n = 1 + Math.floor(h * 4), side = (hash(k * 2.1) > .5 ? 1 : -1) * Math.max(.6, run.r.w / 2 - .5);
      const v = .45 + hash(k * 6.6) * .3, off = hash(k * 8.8) * 2 * run.L;
      for (let j = 0; j < n && wad.length < CAP.wader; j++) { const kk = hash(k * 3.3 + j * 1.9);
        wad.push({ run, v, off: off - j * 1.7, side: side + (hash(k + j) - .5) * .5, kind: kk < .4 ? 'wB' : kk < .62 ? 'wK' : 'wW', c: CLOTH[Math.floor(hash(k * 9 + j) * CLOTH.length)], ph: kk * 6.28, yaw: 0 }); } }
    // livestock: dry road crests / embankments with flood water within 25 m
    const stock = [], sc = [];
    for (const r of [...roads(), ...lanes()]) for (const q of r.pts) { if ((r.lane ? q.s > 9 : q.s % 24 > 3.9) || Math.hypot(q.x - F.x, q.y - F.y) > F.R || dep(q.x, q.y) > .02) continue;
      let wx = null; if (visWet(q.x, q.y)) continue; for (let a = 0; a < 8 && !wx; a++) for (const d of [15, 30, 45]) { const x = q.x + Math.cos(a * .785) * d, y = q.y + Math.sin(a * .785) * d; if (flood(x, y, .3)) { wx = [x, y]; break; } }
      if (wx) sc.push([hash(r.ri * 1.9 + q.s * .13), q, r, wx]); }
    sc.sort((a, b) => a[0] - b[0]);
    for (const [h, q, r, wx] of sc) { if (stock.length >= CAP.stock) break; if (stock.some(o => (o.x - q.x) ** 2 + (o.y - q.y) ** 2 < 900)) continue; const n = 2 + Math.floor(hash(h * 3) * 4);
      for (let j = 0; j < n && stock.length < CAP.stock; j++) { const g = hash(h * 7 + j) < .4, a = hash(h * 11 + j) * 6.28, d = 1 + j * 1.6, x = q.x + Math.cos(a) * d * .5 + q.hx * (j - n / 2) * 2.2, y = q.y + Math.sin(a) * d * .5 + q.hy * (j - n / 2) * 2.2;
        if (dep(x, y) > .02 || visWet(x, y) || visWet(x + 1.5, y) || visWet(x - 1.5, y) || visWet(x, y + 1.5) || visWet(x, y - 1.5) || roofAt(x, y)) continue; stock.push({ x, y, wx, goat: g, c: (g ? GOAT : COW)[Math.floor(hash(h * 5 + j) * (g ? GOAT : COW).length)], yaw: Math.atan2(q.hy, q.hx) + (hash(h + j * 2) - .5) * 2.4, ph: hash(h * 13 + j) * 6.28, road: r.lane ? 0 : r.w }); } }
    // leaving home (DISPLAY): while the village is still dry (water at the START of the cine tween), short files of people with bundles
    // and their cattle walk out along dry roads near the focus, away from its centre; each file's clock persists until __lifeReset
    const evac = [], L0 = api.T4?.tw ? api.T4.tw.A : api.level, d0 = (x, y) => { const l = sample(L0, x, y); return l < -900 ? -1 : l + api.delta - sample(api.ground, x, y); };
    const er = runs(q => d0(q.x, q.y) < -.05 && Math.hypot(q.x - F.x, q.y - F.y) < Math.min(F.R, 280), 40).sort((a, b) => (a.r.lane ? 1 : 0) - (b.r.lane ? 1 : 0) || hash(a.r.ri * 2.3 + a.pts[0].s) - hash(b.r.ri * 2.3 + b.pts[0].s));
    for (let k = 0; k < er.length && evac.length < CAP.evac; k++) { const run = er[k], a = run.pts[0], b = run.pts.at(-1), h = hash(k * 5.1 + run.r.ri), id = run.r.ri + ':' + a.s;
      if (evac.some(e => Math.hypot(e.run.pts[0].x - a.x, e.run.pts[0].y - a.y) < 40)) continue;
      evac.push({ run, id, dir: Math.hypot(b.x - F.x, b.y - F.y) >= Math.hypot(a.x - F.x, a.y - F.y) ? 1 : -1, v: .85 + h * .3, off: 6 + h * Math.min(30, run.L * .3), np: 2 + Math.floor(h * 3), nc: 1 + Math.floor(hash(h * 9) * 3), h }); }
    S = { roofs, boats, veh, wad, stock, evac };
  }
  const lvSum = () => { const L = selSrc(), n = L.length, st = Math.max(1, Math.floor(n / 211)); let h = 0; for (let i = 0; i < n; i += st) h = (h * 31 + (L[i] * 20 | 0)) | 0; return h; };   // level arrays change in place (4D days load async)
  const waterKey = () => `${api.T4?.cur}|${lvSum()}|${api.delta}|${RDkey}|${(api.roadPaths || []).length}|${F.x},${F.y},${F.R}`;

  // ---------------------------------------------------------------- per frame
  let dirty = true, lastRb = -1e9;
  function step(dt, t) {
    // reselect when the water, roads or focus change; while the water tweens (cine 4D), at most every .5 s of sim time
    roads(); const k = waterKey(); if (dirty || (k !== key && t - lastRb >= .5)) { dirty = false; SEL = selSrc(); rebuild(); SEL = null; key = waterKey(); lastRb = t; }
    for (const p of POOLS) p.n = 0; nRing = nWake = nLamp = 0; const Vv = V(), cx = camera.position.x, cz = camera.position.z;
    cnt = { roofGroups: 0, roofPeople: 0, rescueBoats: 0, patrolBoats: 0, countryBoats: 0, vehicles: 0, hazardLamps: 0, waders: 0, livestock: 0, ripples: 0 };
    // roofs
    for (const rf of S.roofs) { const b = rf.b, d = lvl(b.cx, b.cy) - b.base; if (d < 1 || d > b.h - .3) continue; cnt.roofGroups++; if (!born.has(rf.i)) born.set(rf.i, t);   // rescue clock starts when the family is first seen stranded
      for (const f of rf.figs) { const rh = roofH(b, f.x, f.y); if (lvl(f.x, f.y) - b.base > rh - .15) continue;
        const y = (b.base - Z0 + rh) * Vv + (f.kind === 'sit' ? -0.12 : 0.02), z = SIZE_Y - f.y;
        let yaw = f.yaw; if (f.ph >= 0) yaw = Math.atan2(-(cz - z), cx - f.x);   // wavers turn to the drone
        P[f.kind].add(f.x, y, z, yaw, f.c, f.ph); if (f.kind !== 'stuff') cnt.roofPeople++; } }
    // boats
    for (const bt of S.boats) {
      let x, y, hx, hy, sp;
      if (bt.type === 'rescue') { const b0 = born.get(bt.rf.i); if (b0 == null) { bt.vis = 0; continue; } const u = Math.max(0, (t - b0 + bt.off) * bt.v), E = 14, rem = bt.L - u, s = rem > E ? u : bt.L - E * Math.exp((rem - E) / E) ;
        sp = rem > E ? bt.v : bt.v * Math.exp((rem - E) / E); const dx = bt.x1 - bt.x0, dy = bt.y1 - bt.y0; hx = dx / bt.L; hy = dy / bt.L; x = bt.x0 + hx * s; y = bt.y0 + hy * s; }
      else { const run = bt.run, ph = (t * bt.v / Math.max(run.L, 1)) * Math.PI + bt.off, s = run.L * (.5 - .5 * Math.cos(ph)), q = at(run, s), dir = Math.sin(ph) >= 0 ? 1 : -1;
        sp = Math.abs(Math.sin(ph)) * bt.v * Math.PI / 2; hx = q[2] * dir; hy = q[3] * dir; x = q[0] - q[3] * bt.side; y = q[1] + q[2] * bt.side; }
      const d = dep(x, y); bt.lx = x; bt.ly = y; bt.vis = 0; if (d < .45 || permAt(x, y)) continue; bt.vis = 1;
      const tgt = Math.atan2(hy, hx); if (bt.yaw == null) bt.yaw = tgt; let dd = tgt - bt.yaw; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); bt.yaw += dd * Math.min(1, dt * 1.8);
      const w = wsY(x, y), z = SIZE_Y - y, bob = Math.sin(t * 1.6 + bt.ph) * .05 + Math.sin(t * 2.7 + bt.ph * 2) * .025, pitch = (sp / 5) * .06 + Math.sin(t * 1.3 + bt.ph) * .02;
      const pl = bt.type === 'country' ? P.cb : bt.six ? P.rb6 : P.rb4; pl.add(x, w - (bt.type === 'country' ? .22 : .12) + bob, z, bt.yaw, null, -1, 1, pitch, Math.sin(t * 1.1 + bt.ph) * .03, w - .1);
      cnt[bt.type === 'rescue' ? 'rescueBoats' : bt.type === 'patrol' ? 'patrolBoats' : 'countryBoats']++;
      const sx = x - Math.cos(bt.yaw) * (bt.type === 'country' ? 3.2 : 2.4), sy = y - Math.sin(bt.yaw) * (bt.type === 'country' ? 3.2 : 2.4);
      addWake(sx, w + .02, SIZE_Y - sy, bt.yaw, bt.type === 'country' ? 6 : 5 + sp * 1.8, bt.type === 'country' ? .45 * sp : Math.min(.75, sp / 4.5));
      if (sp <= .5) for (let r = 0; r < 2; r++) { const a = ((t / 2.6 + bt.ph + r * .5) % 1); addRing(x, w + .06, z, 2.4, a, bt.ph + r); }   // a moving boat makes a wake, not rings
    }
    // stalled vehicles: rest on the road bed at the real depth, bob a little, hazards blink
    for (const v of S.veh) { const d = dep(v.x, v.y), mx = v.id === 'trac' ? 1.7 : v.id === 'auto' || v.id === 'toto' ? 1.25 : 1.45; if (d < .35 || d > mx || permAt(v.x, v.y)) continue;
      const w = wsY(v.x, v.y), y = w - .15 - d + Math.sin(t * .9 + v.ph) * .025 + Math.min(.25, d * .15), z = SIZE_Y - v.y, tilt = Math.sin(t * .7 + v.ph) * .012 + .02, roll = Math.sin(t * .8 + v.ph * 2) * .015;
      const pl = v.id === 'trac' ? P.trac : VP[v.id]; if (!pl) continue; pl.add(v.x, y, z, v.yaw, v.id === 'trac' ? 0xffffff : v.c, -1, 1, tilt, roll, w - .1); cnt.vehicles++;
      addRing(v.x, w + .06, z, 1.6, (t / 3.4 + v.ph) % 1, v.ph); cnt.ripples++;
      if (v.haz && v.md) { const on = ((t * 1.5 + v.ph) % 1) < .5, c = Math.cos(v.yaw), s = Math.sin(v.yaw), L = v.md.L / 2 - .06, Wd = v.md.W / 2 - .12, hy = y + v.md.H * .45;
        for (const [a, b] of [[L, Wd], [L, -Wd], [-L, Wd], [-L, -Wd]]) { const lx = v.x + c * a - s * b, ly = v.y + s * a + c * b; if (hy > w - .3) { addLamp(lx, hy, SIZE_Y - ly, on); cnt.hazardLamps++; } } } }
    // waders
    for (const p of S.wad) { const run = p.run, ph = (t * p.v + p.off) / Math.max(run.L, 1), tri = ph % 2, s = run.L * (tri < 1 ? tri : 2 - tri), q = at(run, s), dir = tri < 1 ? 1 : -1;
      const x = q[0] - q[3] * p.side, y = q[1] + q[2] * p.side, d = dep(x, y); if (d < .25 || d > 1.0 || permAt(x, y)) continue;
      const w = wsY(x, y), z = SIZE_Y - y, yaw = Math.atan2(q[3] * dir, q[2] * dir), sway = Math.sin(t * 2.4 * p.v / .6 + p.ph);
      P[p.kind].add(x, w - .15 - d + Math.abs(sway) * .04, z, yaw + sway * .08, p.c, -1, 1, .06, sway * .05, w - .1); cnt.waders++;
      addRing(x, w + .06, z, 1.2, (t / 1.5 + p.ph) % 1, p.ph); cnt.ripples++; }
    // livestock: stay on dry crests while the water next to them is up
    for (const a of S.stock) { if (dep(a.x, a.y) > .05 || visWet(a.x, a.y) || !flood(a.wx[0], a.wx[1], .2)) continue;
      (a.goat ? P.goat : P.cow).add(a.x, gY(a.x, a.y) + (a.road ? .33 : 0), SIZE_Y - a.y, a.yaw + Math.sin(t * .15 + a.ph) * .15, a.c); cnt.livestock++; }
    // leaving home: people first, cattle behind, 2.2 m apart; hidden once the drawn water there is past knee deep
    for (const e of S.evac) { if (!evT.has(e.id)) evT.set(e.id, t); const run = e.run, T0 = t - evT.get(e.id), n = e.np + e.nc;
      for (let i = 0; i < n; i++) { let s = e.off + e.v * T0 - i * 2.4; if (s < 0 || s > run.L) continue; if (e.dir < 0) s = run.L - s;
        const q = at(run, s), cow_ = i >= e.np, sd = (hash(e.h * 7 + i) - .5) * 1.2 + .6, x = q[0] - q[3] * sd, y = q[1] + q[2] * sd, d = dep(x, y); if (d > .45 || roofAt(x, y)) continue;
        const sway = Math.sin(t * 4.2 * e.v + i * 1.7), yaw = Math.atan2(q[3] * e.dir, q[2] * e.dir), gz = d > 0 ? wsY(x, y) - .15 - d : gY(x, y) + (run.r.lane ? 0 : .3), z = SIZE_Y - y;
        if (cow_) { P.cow.add(x, gz + Math.abs(sway) * .03, z, yaw + sway * .05, COW[Math.floor(hash(e.h * 5 + i) * COW.length)], -1, 1, 0, 0, d > 0 ? wsY(x, y) - .1 : -1e5); cnt.livestock++; }
        else { P[i === 0 ? 'wB' : i % 2 ? 'wK' : 'wW'].add(x, gz + Math.abs(sway) * .04, z, yaw + sway * .08, CLOTH[Math.floor(hash(e.h * 9 + i) * CLOTH.length)], -1, 1, .05, sway * .05, d > 0 ? wsY(x, y) - .1 : -1e5); cnt.evacuees = (cnt.evacuees || 0) + 1; } } }
    cnt.ripples = nRing;
    for (const p of POOLS) { p.m.count = p.n; p.m.instanceMatrix.needsUpdate = true; if (p.m.instanceColor) p.m.instanceColor.needsUpdate = true; p.ph.needsUpdate = p.wl.needsUpdate = true; }
    ring.count = nRing; ring.instanceMatrix.needsUpdate = true; ringA.needsUpdate = true;
    wake.count = nWake; wake.instanceMatrix.needsUpdate = true; wakeA.needsUpdate = true;
    lamp.count = halo.count = nLamp; lamp.instanceMatrix.needsUpdate = halo.instanceMatrix.needsUpdate = true; if (lamp.instanceColor) lamp.instanceColor.needsUpdate = true;
    ringCol.value.set(.55, .48, .38).multiplyScalar(1 - .6 * U.uNight.value); foamCol.value.set(.62, .55, .45).multiplyScalar(1 - .6 * U.uNight.value);
  }
  api.steps.push(step);
  window.__life = () => ({ ...cnt, focus: { ...F }, selected: { roofs: S.roofs.length, boats: S.boats.length, vehicles: S.veh.length, waders: S.wad.length, livestock: S.stock.length } });
  window.__lifeFocus = (x, y, R = 400, caps) => { if (x == null) { F.auto = true; } else Object.assign(F, { x, y, R, auto: false }); if (caps) Object.assign(CAP, caps); dirty = true; return F; };
  window.__lifeReset = () => { born.clear(); evT.clear(); dirty = true; };   // rescue boats set out again from the current time
  window.__lifeWhere = kind => kind === 'roof' ? S.roofs.map(r => [r.b.cx, r.b.cy, r.figs.length]) : kind === 'boat' ? S.boats.map(b => b.type === 'rescue' ? [b.x1, b.y1, b.type, b.x0, b.y0] : [b.run.pts[0].x, b.run.pts[0].y, b.type])
    : kind === 'veh' ? S.veh.map(v => [v.x, v.y, v.id]) : kind === 'wader' ? S.wad.map(w => [w.run.pts[0].x, w.run.pts[0].y, w.kind]) : S.stock.map(a => [a.x, a.y, a.goat ? 'goat' : 'cow']);
  window.__lifeBoats = () => S.boats.map(b => [b.type, b.lx ?? b.x0 ?? b.run.pts[0].x, b.ly ?? b.y0 ?? b.run.pts[0].y, b.vis | 0]);   // live boat positions (camera 'track')
  window.__lifeRebuildMs = () => { const t0 = performance.now(); rebuild(); return performance.now() - t0; };
  window.__lifeShow = on => { root.visible = on !== false; };
}
