// cine_cam.js: cinematic drone camera rig for teaser renders (cinema mode only, display: camera moves are illustrative choices, not data).
// Deterministic: driven only by the dt the page hands to api.steps, so a fixed-step render (?fixed=1, window.__frame) is frame-exact.
// Scene coords: x = window metres east, z = SIZE_Y - y (metres north), height = (metres - Z0) * uV. Plan heights are scene units (already exaggerated).
export async function init(api) {
  const { THREE, camera, controls, U, sample, SIZE_X, SIZE_Y, Z0 } = api, V = () => U.uV.value, D2R = Math.PI / 180;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  const inWin = (x, y) => [cl(x, 1, SIZE_X - 1), cl(y, 1, SIZE_Y - 1)];
  // ---- terrain / water / roof queries (window metres in, scene height out)
  const gY = (x, y) => (sample(api.ground, x, y) - Z0) * V();
  const wY = (x, y) => { const d = api.depthAt(x, y); return d > 0 ? (sample(api.level, x, y) + api.delta - Z0) * V() : -1e9; };
  const surf = (x, y) => Math.max(gY(x, y), wY(x, y));
  let BK = null, BKsrc = null;                                                     // 50 m buckets of building tops (rebuilt if blds is replaced)
  const buckets = () => { const B = api.blds; if (BK && BKsrc === B) return BK; BK = new Map(); BKsrc = B;
    for (const b of B) { let r = 4; if (b.pts) for (const q of b.pts) r = Math.max(r, Math.hypot(q.x - b.cx, q.y - b.cy));
      const top = ((b.base ?? sample(api.ground, b.cx, b.cy)) - Z0 + b.h) * V(), e = { x: b.cx, y: b.cy, r, top };
      for (let i = Math.floor((b.cx - r) / 50); i <= Math.floor((b.cx + r) / 50); i++) for (let j = Math.floor((b.cy - r) / 50); j <= Math.floor((b.cy + r) / 50); j++) { const k = i * 8192 + j; if (!BK.has(k)) BK.set(k, []); BK.get(k).push(e); } }
    return BK; };
  const roofTop = (x, y, rad) => { const M = buckets(); let t = -1e9;
    for (let i = Math.floor((x - rad) / 50); i <= Math.floor((x + rad) / 50); i++) for (let j = Math.floor((y - rad) / 50); j <= Math.floor((y + rad) / 50); j++)
      for (const e of M.get(i * 8192 + j) || []) if (e.top > t && Math.hypot(e.x - x, e.y - y) < e.r + rad) t = e.top;
    return t; };
  let TB = null, TBsrc = null;                                                     // tree tops read back from the tree instances (50 m buckets)
  const treeTop = (x, y, rad) => { const G = api.scene.children.find(g => g.isGroup && g.userData && "nPalm" in g.userData);
    if (!G || !G.visible) return -1e9; if (TBsrc !== G) { TB = new Map(); TBsrc = G; const m = new THREE.Matrix4(), bx = new THREE.Box3();
      for (const im of G.children) { if (!im.isInstancedMesh) continue; im.geometry.boundingBox || im.geometry.computeBoundingBox();
        for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m); bx.copy(im.geometry.boundingBox).applyMatrix4(m); const ex = bx.max.x, wx = bx.min.x, cx = (ex + wx) / 2, cy = SIZE_Y - (bx.max.z + bx.min.z) / 2;
          const e = { x: cx, y: cy, r: Math.max(ex - wx, bx.max.z - bx.min.z) / 2, top: bx.max.y }, k = Math.floor(cx / 50) * 8192 + Math.floor(cy / 50); if (!TB.has(k)) TB.set(k, []); TB.get(k).push(e); } } }
    let t = -1e9; for (let i = Math.floor((x - rad - 10) / 50); i <= Math.floor((x + rad + 10) / 50); i++) for (let j = Math.floor((y - rad - 10) / 50); j <= Math.floor((y + rad + 10) / 50); j++)
      for (const e of TB.get(i * 8192 + j) || []) if (e.top > t && Math.hypot(e.x - x, e.y - y) < e.r + rad) t = e.top;
    return t; };
  const floorAt = (x, y, rad = 14) => { let f = Math.max(surf(x, y) + 3, roofTop(x, y, rad) + 4 * V(), treeTop(x, y, rad) + 3 * V());
    for (const [dx, dy] of [[rad, 0], [-rad, 0], [0, rad], [0, -rad]]) f = Math.max(f, surf(x + dx, y + dy) + 3); return f; };
  const sc = (x, y, h) => [x, h, SIZE_Y - y];                                       // window (x,y) + scene height -> scene array
  window.__cineGround = (x, y) => gY(x, y); window.__cineW = (x, y) => surf(x, y); window.__cineFloor = (x, y, r) => floorAt(x, y, r);
  // ---- easing + deterministic low-frequency noise
  const EASE = { linear: t => t, in: t => 1 - Math.cos(t * Math.PI / 2), out: t => Math.sin(t * Math.PI / 2), inout: t => (1 - Math.cos(t * Math.PI)) / 2 };
  const noise = (t, s) => { let v = 0; for (const [f, a, p] of [[.13, .5, 1.3], [.29, .3, 4.1], [.53, .14, 2.2], [.91, .06, 5.7]]) v += a * Math.sin(2 * Math.PI * f * t + p * (s + 1) * 1.7); return v; };
  // ---- shot state
  let S = null; const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _fs = new THREE.Vector3(); let rollS = 0;
  const fov0 = camera.fov, near0 = camera.near;
  function build(spec) {
    if (spec.plan) spec = { ...window.__shotPlan(...spec.plan), ...spec, plan: undefined };
    const s = { spec, dur: Math.max(.05, spec.dur || 5), t: 0, ease: EASE[spec.ease || "inout"] || EASE.inout };
    if (spec.orbit) { const { c, r, h, a0 = 0, a1 = 90 } = spec.orbit, n = Math.max(4, Math.ceil(Math.abs(a1 - a0) / 15));   // orbit -> arc keys (Catmull-Rom on a dense arc is a circle)
      spec.keys = Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * D2R; return { p: [c[0] + r * Math.cos(a), c[1] + h, c[2] + r * Math.sin(a)], t: c }; }); }
    if (spec.follow) { const F = spec.follow; s.fget = typeof F.get === "string" ? new Function("return (" + F.get + ")")() : F.get; s.lag = F.lag ?? .5;
      s.offs = F.offsets ? new THREE.CatmullRomCurve3(F.offsets.map(v3), false, "centripetal") : null; s.fp = null; s.lift = 0; }
    const K = spec.keys || []; if (K.length) {
      const P = K.map(k => v3(k.p)), T = K.map(k => v3(k.t || K[K.length - 1].t || [0, 0, 0]));
      if (P.length === 1) { P.push(P[0].clone().add(new THREE.Vector3(0, .01, 0))); T.push(T[0].clone()); }
      s.pc = new THREE.CatmullRomCurve3(P, false, "centripetal"); s.tc = new THREE.CatmullRomCurve3(T, false, "centripetal"); s.pc.arcLengthDivisions = 600;
      s.len = s.pc.getLength(); s.fovs = K.map(k => k.fov ?? null); s.n = P.length;
      // clearance guard: sample the path, find where it dips under roofs/trees/water/terrain, lift that stretch with a smooth (dilated + blurred) bump
      const N = 400, need = new Float32Array(N + 1); for (let i = 0; i <= N; i++) { const p = pathP(s, i / N, _a); need[i] = Math.max(0, floorAt(p.x, SIZE_Y - p.z) - p.y); }
      let L = Float32Array.from(need, (_, i) => { let m = 0; for (let j = Math.max(0, i - 12); j <= Math.min(N, i + 12); j++) m = Math.max(m, need[j]); return m; });
      for (let pass = 0; pass < 3; pass++) L = Float32Array.from(L, (_, i) => { let a = 0, c = 0; for (let j = Math.max(0, i - 10); j <= Math.min(N, i + 10); j++) { a += L[j]; c++; } return a / c; });
      for (let i = 0; i <= N; i++) L[i] = Math.max(L[i], need[i]); s.lift = L; s.maxLift = Math.max(...L);
    }
    const p0 = poseRaw(s, 0); s.W0 = 2 * p0.p.distanceTo(p0.t) * Math.tan((p0.fov ?? spec.fovFrom ?? fov0) * D2R / 2);   // dolly zoom: keep the target's frame width
    return s;
  }
  function pathP(s, u, out) { const t = s.pc.getUtoTmapping(u); return out.copy(s.pc.getPoint(t)); }
  function poseRaw(s, tau) {                                                      // tau = shot time (s) -> {p, t, fov} before guard/roll/shake
    const e = s.ease(cl(tau / s.dur, 0, 1)), sp = s.spec, o = { p: new THREE.Vector3(), t: new THREE.Vector3(), fov: null, e };
    if (s.pc) { const ct = s.pc.getUtoTmapping(e); o.p.copy(s.pc.getPoint(ct)); o.t.copy(s.tc.getPoint(ct));
      if (s.lift && typeof s.lift !== "number") { const f = e * 400, i = Math.min(399, Math.floor(f)); o.p.y += s.lift[i] + (s.lift[i + 1] - s.lift[i]) * (f - i); }
      const kf = ct * (s.n - 1), i = Math.min(s.n - 2, Math.floor(kf)), a = s.fovs[i], b = s.fovs[i + 1]; if (a != null || b != null) o.fov = (a ?? b) + ((b ?? a) - (a ?? b)) * (kf - i); }
    if (sp.fovFrom != null || sp.fovTo != null) o.fov = (sp.fovFrom ?? fov0) + ((sp.fovTo ?? sp.fovFrom ?? fov0) - (sp.fovFrom ?? fov0)) * e;
    return o; }
  function apply(s, dt) {
    const sp = s.spec, o = poseRaw(s, s.t);
    if (s.fget) { const g = s.fget(); if (g) { const gp = v3(g); if (!s.fp) s.fp = gp.clone(); else s.fp.lerp(gp, 1 - Math.exp(-dt / Math.max(1e-3, s.lag))); }
      if (s.fp) { o.t.copy(s.fp); if (s.offs) { o.p.copy(s.fp).add(s.offs.getPointAt(o.e)); const f = floorAt(o.p.x, SIZE_Y - o.p.z) - o.p.y;   // dynamic guard: rise fast, settle slowly
          s.lift = typeof s.lift === "number" ? (f > s.lift ? f + (s.lift - f) * Math.exp(-dt / .15) : s.lift + (Math.max(0, f) - s.lift) * (1 - Math.exp(-dt / 1.2))) : 0; o.p.y += s.lift; } } }
    let fov = o.fov ?? fov0;
    if (sp.dollyZoom) fov = cl(2 * Math.atan(s.W0 / (2 * Math.max(1, o.p.distanceTo(o.t)))) / D2R, 6, 100);
    // bank into turns from the real motion: lateral accel -> atan(a/g), clamped to roll deg
    let roll = 0; if (sp.roll && s.pc) { const h = .12, A = poseRaw(s, s.t - h).p, B = poseRaw(s, s.t + h).p, C = poseRaw(s, s.t).p, vel = _a.subVectors(B, A).divideScalar(2 * h), acc = _b.copy(A).add(B).addScaledVector(C, -2).divideScalar(h * h);
      const sp2 = Math.hypot(vel.x, vel.z); if (sp2 > .5) { const lat = (vel.z * acc.x - vel.x * acc.z) / sp2; roll = cl(Math.atan(lat / 9.8), -sp.roll * D2R, sp.roll * D2R); } }
    rollS = s.t === 0 ? roll : rollS + (roll - rollS) * (1 - Math.exp(-dt / 1.0));   // heavy smoothing: a flat floodplain shows every tilt
    const k = sp.shake || 0, tt = s.t + (sp.seed || 0) * 13.7;
    camera.position.copy(o.p); if (k) camera.position.add(_fs.set(noise(tt, 7), noise(tt, 8) * .6, noise(tt, 9)).multiplyScalar(.35 * k));
    camera.up.set(0, 1, 0); camera.lookAt(o.t); camera.rotateZ(rollS + (k ? noise(tt, 3) * .2 * k * D2R : 0));
    if (k) { camera.rotateY(noise(tt, 1) * .45 * k * D2R); camera.rotateX(noise(tt, 2) * .35 * k * D2R); }
    const alt = o.p.y - surf(o.p.x, SIZE_Y - o.p.z), nr = cl(alt * .08, .3, near0);  // low passes: pull the near plane in
    if (camera.fov !== fov || camera.near !== nr) { camera.fov = fov; camera.near = nr; camera.updateProjectionMatrix(); }
    controls.target.copy(o.t);                                                      // fog + detail zone follow what the shot looks at
  }
  api.steps.push(dt => { if (!S) return; S.t = Math.min(S.dur, S.t + dt); apply(S, dt); if (S.t >= S.dur - 1e-6) { const r = S.res; S.done = true; S = S.spec.hold === false ? (window.__cineCamOn = false, null) : { ...S, res: null, done: true }; r?.(); } });
  window.__shot = spec => new Promise(res => { if (S?.res) S.res(); window.__cineCamOn = true; S = build(spec); S.res = res; rollS = 0; apply(S, 0); api.lodNow?.(); });   // detail zone jumps to the shot now, not mid-shot
  window.__shotT = () => S ? (S.done ? 1 : S.t / S.dur) : 1;
  window.__shotInfo = () => S && { t: S.t, dur: S.dur, len: S.len, maxLift: S.maxLift, keys: S.spec.keys?.length };
  window.__shotPose = t => { if (!S) return null; const o = poseRaw(S, t); return { p: o.p.toArray(), t: o.t.toArray(), floor: floorAt(o.p.x, SIZE_Y - o.p.z) }; };
  window.__cineCamRelease = () => { S = null; window.__cineCamOn = false; camera.fov = fov0; camera.near = near0; camera.updateProjectionMatrix(); };
  // ---- shot planner: classic drone moves around a district point (x, y window metres). Returns a spec {keys, ease, roll, shake, ...}; pass extra keys to __shot.
  const sunH = () => { const s = window.__sunDir; return s ? Math.atan2(-s.z, s.x) : 0; };   // sun heading in window frame (x east, y north)
  const wetFrac = (x0, y0, hd, L, n = 24) => { let w = 0; for (let i = 0; i <= n; i++) { const [x, y] = inWin(x0 + Math.cos(hd) * L * (i / n - .5), y0 + Math.sin(hd) * L * (i / n - .5)); if (api.depthAt(x, y) > .15) w++; } return w / (n + 1); };
  const pickDir = (x, y, opts, score) => { if (opts.dir != null) return opts.dir * D2R; const pref = { front: 0, back: Math.PI, side: Math.PI / 2, any: null }[opts.sun ?? "front"] ?? null, sh = sunH();
    let best = 0, bs = -1e9; for (let i = 0; i < 36; i++) { const h = i * 10 * D2R, sunS = pref == null ? 0 : .35 * Math.cos(Math.abs(Math.atan2(Math.sin(h - sh), Math.cos(h - sh))) - pref); const v = score(h) + sunS; if (v > bs) { bs = v; best = h; } } return best; };
  const nearRoad = (x, y, L) => {                                                  // wettest road stretch near (x,y): polyline of ~L m, smoothed
    let best = null, bs = -1; for (const r of api.roadPaths || []) { const p = r.p; for (let i = 0; i < p.length; i += 2) { const d = Math.hypot(p[i] - x, p[i + 1] - y); if (d > 300) continue;
      const pts = [[p[i], p[i + 1]]]; let acc = 0; for (let j = i + 2; j < p.length && acc < L; j += 2) { acc += Math.hypot(p[j] - p[j - 2], p[j + 1] - p[j - 1]); pts.push([p[j], p[j + 1]]); }
      if (acc < L * .6) continue; let w = 0; for (const q of pts) if (api.depthAt(q[0], q[1]) > .2) w++; const s = w / pts.length - d / 1500; if (s > bs) { bs = s; best = pts; } } }
    if (!best) return null; const out = [best[0]]; let acc = 0, prev = best[0];                  // resample every 25 m then smooth
    for (let j = 1; j < best.length; j++) { const [a, b] = [prev, best[j]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (acc + d >= 25) { const f = (25 - acc) / d; prev = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; out.push(prev); acc = 0; j--; } else { acc += d; prev = b; } }
    for (let pass = 0; pass < 4; pass++) for (let i = 1; i < out.length - 1; i++) out[i] = [(out[i - 1][0] + 2 * out[i][0] + out[i + 1][0]) / 4, (out[i - 1][1] + 2 * out[i][1] + out[i + 1][1]) / 4];
    return out; };
  const PLAN = {
    reveal(x, y, o) { const d = o.dist ?? 300, h1 = o.h ?? 170, T = surf(x, y), sh = sunH();   // start low just behind a foreground house, crane up and over to the flooded village
      let best = null, bs = -1e9; for (const b of api.blds) { const dd = Math.hypot(b.cx - x, b.cy - y); if (dd < d * .6 || dd > d * 1.4 || b.h < 3) continue;
        const hd = Math.atan2(y - b.cy, x - b.cx), pref = o.dir != null ? Math.cos(hd - o.dir * D2R) * 3 : { front: Math.cos(hd - sh), back: -Math.cos(hd - sh), side: -Math.abs(Math.cos(hd - sh)), any: 0 }[o.sun ?? "front"] * .5;
        const s = wetFrac((x + b.cx) / 2, (y + b.cy) / 2, hd, dd * .8, 12) + pref + Math.min(b.h, 8) / 30 - Math.abs(dd - d) / d * .5; if (s > bs) { bs = s; best = b; } }
      const bx = best ? best.cx : x - d, by = best ? best.cy : y, hd = Math.atan2(y - by, x - bx), cx = Math.cos(hd), cy = Math.sin(hd), D = Math.hypot(x - bx, y - by);
      const br = best ? Math.max(...best.pts.map(q => Math.hypot(q.x - bx, q.y - by))) : 0, roof = best ? ((best.base ?? sample(api.ground, bx, by)) - Z0 + best.h) * V() : surf(bx, by);
      const at = f => inWin(bx + cx * D * f, by + cy * D * f), [ax, ay] = inWin(bx - cx * (br + 22), by - cy * (br + 22)), lo = Math.max(roof + (o.h0 ?? 6), surf(ax, ay) + 3);
      return { ease: "inout", roll: 4, shake: .25, keys: [{ p: sc(ax, ay, lo), t: sc(...at(.5), lo - 6) }, { p: sc(bx + cx * 10, by + cy * 10, roof + 34), t: sc(...at(.75), T + 6) },
        { p: sc(...at(.3), T + h1 * .65), t: sc(x, y, T) }, { p: sc(...at(.48), T + h1), t: sc(x + cx * 40, y + cy * 40, T) }] }; },
    flyover(x, y, o) { const L = o.len ?? 700, alt = o.alt ?? 22, look = o.look ?? 110; let P = o.road ? nearRoad(x, y, L) : null;   // fast low pass along a flooded road (road: true) or steered down the open water
      if (!P) { const hd = pickDir(x, y, o, h => wetFrac(x, y, h, L)), half = (h0, n) => { const out = []; let px = x, py = y, h = h0;
          for (let i = 0; i < n; i++) { let bh = h, bv = -1e9; for (let k = -3; k <= 3; k++) { const c = h + k * 6 * D2R; let v = -Math.abs(k) * .05;   // steer toward deeper, wider water ahead
              for (const [f, l] of [[60, 0], [60, 30], [60, -30], [110, 0]]) { const qx = px + Math.cos(c) * f - Math.sin(c) * l, qy = py + Math.sin(c) * f + Math.cos(c) * l; v += Math.min(2, Math.max(-.5, api.depthAt(qx, qy))); }
              if (v > bv) { bv = v; bh = c; } } h = bh; [px, py] = inWin(px + Math.cos(h) * 25, py + Math.sin(h) * 25); out.push([px, py]); } return out; };
        const n = Math.round(L / 50); P = [...half(hd + Math.PI, n).reverse(), [x, y], ...half(hd, n)];
        for (let pass = 0; pass < 6; pass++) for (let i = 1; i < P.length - 1; i++) P[i] = [(P[i - 1][0] + 2 * P[i][0] + P[i + 1][0]) / 4, (P[i - 1][1] + 2 * P[i][1] + P[i + 1][1]) / 4]; }
      { const hd = Math.atan2(P.at(-1)[1] - P[0][1], P.at(-1)[0] - P[0][0]); if (o.dir == null && (o.sun ?? "front") === "front" && Math.cos(hd - sunH()) < 0) P.reverse(); if (o.reverse) P.reverse(); }
      const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      const atS = s => { const e = P.length - 1; if (s >= cum[e]) { const a = P[e - 1], b = P[e], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = (s - cum[e]) / l; return [b[0] + (b[0] - a[0]) * k, b[1] + (b[1] - a[1]) * k]; }
        let i = 1; while (cum[i] < s) i++; const f = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f]; };
      const n = o.keys ?? 9, K = []; for (let i = 0; i < n; i++) { const s = cum.at(-1) * i / (n - 1), q = atS(s), [ex, ey] = inWin(...atS(s + look));
        K.push({ p: sc(q[0], q[1], Math.max(surf(q[0], q[1]) + alt, floorAt(q[0], q[1], 18))), t: sc(ex, ey, surf(ex, ey) - alt * .6) }); }   // look down: horizon near the top third, water + people fill the frame
      return { ease: o.ease ?? "linear", roll: 3, shake: .35, keys: K }; },
    orbit(x, y, o) { const h = o.h ?? 120, r = o.r ?? h * 1.6, a0 = o.a0 ?? (-sunH() / D2R + 180), T = surf(x, y);   // slow orbit, starts sun-behind-target
      return { ease: "inout", roll: 2, shake: .15, orbit: { c: sc(x, y, T), r, h: Math.max(h, floorAt(x, y, r) - T + 10), a0, a1: a0 + (o.sweep ?? 90) } }; },
    topdown(x, y, o) { const h0 = o.h0 ?? 160, h1 = o.h1 ?? 650, rot = o.rot ?? 60, n = 6, T = surf(x, y), a0 = o.a0 ?? 0;   // god's eye: rise straight up, slow rotation (tiny offset sets the heading)
      return { ease: "inout", shake: .1, keys: Array.from({ length: n + 1 }, (_, i) => { const f = i / n, h = T + h0 + (h1 - h0) * f, a = (a0 + rot * f) * D2R, off = h * .04; return { p: sc(x - Math.sin(a) * off, y - Math.cos(a) * off, h), t: sc(x, y, T) }; }) }; },
    pullback(x, y, o) { const d0 = o.d0 ?? 30, d1 = o.d1 ?? 520, h0 = o.h0 ?? 10, h1 = o.h1 ?? 260, T = surf(x, y);   // close on a detail, pull back + rise to wide
      const hd = pickDir(x, y, { sun: "side", ...o }, h => (api.depthAt(x + Math.cos(h) * 150, y + Math.sin(h) * 150) > .2 ? .5 : 0)), cx = Math.cos(hd), cy = Math.sin(hd);   // sun raking from the side, existing water beyond the target (the front comes toward us)
      return { ease: o.ease ?? "out", roll: 0, shake: .2, keys: [0, .25, .55, 1].map(f => { const d = d0 + (d1 - d0) * f, [px, py] = inWin(x - cx * d, y - cy * d); return { p: sc(px, py, Math.max(T + h0 + (h1 - h0) * f * f, floorAt(px, py, 10))), t: sc(x + cx * 30 * f, y + cy * 30 * f, T + 1) }; }) }; },
    track(x, y, o) { let get = o.get; const dist = o.dist ?? 55, h = o.h ?? 22, a0 = o.a0 ?? (-sunH() / D2R + 150), a1 = o.a1 ?? a0 + 40;   // follow a moving thing (default: nearest rescue boat)
      if (!get && window.__lifeBoats && typeof o.kind !== 'number') { const B = window.__lifeBoats(), want = o.kind ?? 'rescue'; let bi = -1, bd = 1e18;   // default: nearest life-layer rescue boat (cine_life.js)
        B.forEach((f, i) => { if (f[0] === want) { const d = Math.hypot(f[1] - x, f[2] - y); if (d < bd) { bd = d; bi = i; } } });
        if (bi >= 0) get = () => { const f = window.__lifeBoats()[bi]; return f ? sc(f[1], f[2], surf(f[1], f[2]) + 1) : sc(x, y, surf(x, y)); }; }
      if (!get && window.__flo) { const F = window.__flo(); let bi = -1, bd = 1e18; F.forEach((f, i) => { if ((o.kind ?? 0) === f[0]) { const d = Math.hypot(f[1] - x, f[2] - y); if (d < bd) { bd = d; bi = i; } } });
        if (bi >= 0) get = () => { const f = window.__flo()[bi]; return sc(f[1], f[2], surf(f[1], f[2]) + 1); }; }
      if (!get) get = () => sc(x, y, surf(x, y));
      return { ease: "linear", roll: 3, shake: .3, follow: { get, lag: o.lag ?? .4, offsets: [0, .5, 1].map(f => { const a = (a0 + (a1 - a0) * f) * D2R; return [Math.cos(a) * dist, h, Math.sin(a) * dist]; }) } }; } };
  window.__shotPlan = (kind, x, y, opts = {}) => { const f = PLAN[kind]; if (!f) throw new Error("unknown shot kind " + kind); return f(x, y, opts); };
}
