// Safe spots (MODEL). Where can people go, and how long does it take to walk there?
// Inputs are the page's 30 m grids (row 0 = south): FABDEM ground, the season's worst radar-seen water level (peak), the water on the chosen
// day (now), permanent water, the MoHFW 2025 population grid and an OSM road mask.
//  1. worst water: every cell gets the level of its nearest worst-case water (chamfer distance, no limit), freeboard F = ground - that level
//  2. safe ground: F >= margin (default 1 m above the worst water seen), slope <= 4 deg (somewhere people can stand and camp), >= 60 m from
//     the worst water edge, patches of >= 3 cells (2,700 m2); capacity = half the patch area / 3.5 m2 per person (Sphere minimum covered space)
//  3. walk time: multi-source Dijkstra from all safe cells over the 8-neighbour grid on the chosen day's water. Speed = Tobler hiking function
//     on the FABDEM slope (6 km/h * exp(-3.5 |s + .05|)), x1.25 on mapped roads; water: x0.5 above 10 cm, x0.25 above 30 cm, blocked above 50 cm
//     (people should not walk in moving water deeper than about knee height) and in permanent water
//  2b. shelters (schools, colleges, community / prayer halls, govt offices from Overture places): see the block below; safe ones join step 3
//  4. people: each populated cell walks to the patch or shelter its fastest route reaches; cells with no dry route are "cut off" (boat / airlift)
// Everything is an estimate from 30 m data: embankments, culverts and small bridges narrower than a cell are not seen.
export function chamfer(GR, GC, seed, val) {          // nearest-seed distance (cells) and the seed's value, 2-pass 8-neighbour chamfer
  const n = GR * GC, dist = new Float32Array(n).fill(1e9), src = new Float32Array(n).fill(-999);
  for (let j = 0; j < n; j++) if (seed[j]) { dist[j] = 0; src[j] = val[j]; }
  const rl = (j, o, c) => { if (dist[o] + c < dist[j]) { dist[j] = dist[o] + c; src[j] = src[o]; } };
  for (let r = 0; r < GR; r++) for (let c = 0; c < GC; c++) { const j = r * GC + c; if (c) rl(j, j - 1, 1); if (r) { rl(j, j - GC, 1); if (c) rl(j, j - GC - 1, 1.414); if (c < GC - 1) rl(j, j - GC + 1, 1.414); } }
  for (let r = GR - 1; r >= 0; r--) for (let c = GC - 1; c >= 0; c--) { const j = r * GC + c; if (c < GC - 1) rl(j, j + 1, 1); if (r < GR - 1) { rl(j, j + GC, 1); if (c < GC - 1) rl(j, j + GC + 1, 1.414); if (c) rl(j, j + GC - 1, 1.414); } }
  return { dist, src };
}

export function computeSafe(o) {
  const { GR, GC, RES, ground, peak, now, perm, pop, road, cut0 = null, margin = 1, slopeMax = 4, bankBuf = 60, minCells = 3, sh = [], inD = null } = o, n = GR * GC;
  const t0 = performance.now();
  // 1. freeboard above the nearest worst-case water
  const wet = new Uint8Array(n); for (let j = 0; j < n; j++) wet[j] = peak[j] > -900 && (perm[j] || peak[j] > ground[j] + .05) ? 1 : 0;
  const { dist: dW, src: wl } = chamfer(GR, GC, wet, peak);
  const F = new Float32Array(n); for (let j = 0; j < n; j++) F[j] = wet[j] ? peak[j] - ground[j] > 0 ? ground[j] - peak[j] : 0 : wl[j] > -900 ? ground[j] - wl[j] : 99;
  // 2. slope (deg, central differences) and the safe mask
  const slope = new Float32Array(n), tS = Math.tan(slopeMax * Math.PI / 180);
  for (let r = 0; r < GR; r++) for (let c = 0; c < GC; c++) { const j = r * GC + c;
    const gx = (ground[r * GC + Math.min(GC - 1, c + 1)] - ground[r * GC + Math.max(0, c - 1)]) / ((Math.min(GC - 1, c + 1) - Math.max(0, c - 1)) * RES || 1);
    const gy = (ground[Math.min(GR - 1, r + 1) * GC + c] - ground[Math.max(0, r - 1) * GC + c]) / ((Math.min(GR - 1, r + 1) - Math.max(0, r - 1)) * RES || 1);
    slope[j] = Math.hypot(gx, gy); }
  const okC = new Uint8Array(n); for (let j = 0; j < n; j++) okC[j] = !wet[j] && F[j] >= margin && slope[j] <= tS && dW[j] * RES >= bankBuf ? 1 : 0;
  // patches: 8-connected components of safe cells
  const pid = new Int32Array(n).fill(-1), patches = [], q = new Int32Array(n);
  for (let s = 0; s < n; s++) { if (!okC[s] || pid[s] >= 0) continue; let h = 0, t = 0; q[t++] = s; pid[s] = patches.length; const cells = [];
    while (h < t) { const j = q[h++]; cells.push(j); const r = (j / GC) | 0, c = j % GC;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if ((dr || dc) && rr >= 0 && cc >= 0 && rr < GR && cc < GC) { const k = rr * GC + cc; if (okC[k] && pid[k] < 0) { pid[k] = patches.length; q[t++] = k; } } } }
    patches.push({ cells }); }
  const keep = patches.map(p => p.cells.length >= minCells), P = [], remap = new Int32Array(patches.length).fill(-1);
  patches.forEach((p, i) => { if (!keep[i]) { for (const j of p.cells) { pid[j] = -1; okC[j] = 0; } return; }
    remap[i] = P.length; let best = p.cells[0], fs = []; for (const j of p.cells) { fs.push(F[j]); if (F[j] > F[best]) best = j; } fs.sort((a, b) => a - b);
    const area = p.cells.length * RES * RES; P.push({ id: P.length, n: p.cells.length, area, cap: Math.floor(area * .5 / 3.5), fb: fs[fs.length >> 1], fbMax: F[best],
      x: (best % GC + .5) * RES, y: (((best / GC) | 0) + .5) * RES, cell: best, demand: 0, cells: p.cells }); });
  for (let j = 0; j < n; j++) if (pid[j] >= 0) pid[j] = remap[pid[j]];
  // 3. walk time (minutes) to the nearest safe patch, through the water of the chosen day
  const T = new Float32Array(n).fill(Infinity), via = new Int32Array(n).fill(-1), par = new Int32Array(n).fill(-1);
  const wade = new Float32Array(n); for (let j = 0; j < n; j++) { const d = now[j] > -900 ? now[j] - ground[j] : 0;   // roads cross rivers and ponds (bridges, causeways, embankments: not visible at 30 m)
    wade[j] = perm[j] && now[j] > -900 && d <= .05 ? (road && road[j] ? 1 : 0) : d > .5 ? 0 : d > .3 ? .25 : d > .1 ? .5 : 1; }
  // 2b. shelters (schools, colleges, halls, offices): SAFE only if the site ground is >= margin above the worst water (a dry site people can
  //     walk in and out of, and supplies can reach), AND on the chosen day it can be reached on foot. An upper floor in flood water does
  //     NOT count: people there are trapped. Room = floors x footprint x 0.7 (rooms, not walls / stairs) / 3.5 m2 per person
  const SH = [];
  for (const s of sh) { const c = Math.floor(s.x / RES), r = Math.floor(s.y / RES); if (c < 0 || r < 0 || c >= GC || r >= GR) continue; const j = r * GC + c;
    const fl = Math.max(1, Math.floor((s.h || 0) / 3)), area = s.area || 200, wd = Math.max(0, -F[j]), dNow = now[j] > -900 ? Math.max(0, now[j] - ground[j]) : 0;
    let mode = "", use = 0, why = "";
    if (perm[j] && wd > 0) why = "sits in river / permanent water";
    else if (F[j] >= margin) { mode = "dry"; use = fl; }
    else why = F[j] >= 0 ? `ground only ${F[j].toFixed(1)} m above the worst water (needs ${margin} m)` : `in the worst water (${wd.toFixed(1)} m deep): people would be trapped`;
    const reach = !why && wade[j] > 0, cap = mode ? Math.floor(use * area * .7 / 3.5) : 0;
    SH.push({ ...s, cell: j, fl, wd, dNow, mode, why: why || (!reach ? `water ${dNow.toFixed(1)} m around it today: boat access only` : ""), ok: !!mode, reach, cap, fb: F[j] }); }
  const H = new Float64Array(n * 2 + 8), HI = new Int32Array(n * 2 + 8); let hn = 0;        // binary heap (time, cell), lazy deletion
  const push = (k, j) => { let i = hn++; while (i) { const p = (i - 1) >> 1; if (H[p] <= k) break; H[i] = H[p]; HI[i] = HI[p]; i = p; } H[i] = k; HI[i] = j; };
  const pop_ = () => { const k = H[0], j = HI[0], lk = H[--hn], lj = HI[hn]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && H[c + 1] < H[c]) c++; if (H[c] >= lk) break; H[i] = H[c]; HI[i] = HI[c]; i = c; } H[i] = lk; HI[i] = lj; return [k, j]; };
  for (const p of P) for (const j of p.cells) { T[j] = 0; via[j] = p.id; push(0, j); }
  for (const h of SH) if (h.ok && h.reach) { h.id = P.length; P.push({ id: h.id, kind: "shelter", sh: h, n: 0, area: 0, cap: h.cap, fb: h.fb, fbMax: h.fb, x: h.x, y: h.y, cell: h.cell, demand: 0, cells: [] }); T[h.cell] = 0; via[h.cell] = h.id; push(0, h.cell); }
  const D8 = [[0, 1, 1], [0, -1, 1], [1, 0, 1], [-1, 0, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  while (hn) { const [k, a] = pop_(); if (k > T[a]) continue; const r = (a / GC) | 0, c = a % GC;
    for (const [dr, dc, L] of D8) { const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= GR || cc >= GC) continue; const b = rr * GC + cc; if (!wade[b]) continue;
      const len = L * RES, s = (ground[a] - ground[b]) / len, v = 6 * Math.exp(-3.5 * Math.abs(s + .05)) * (road && road[b] ? 1.25 : 1) * Math.min(wade[a] || 1, wade[b]);   // km/h, walking from b toward a
      const nk = k + len / (v * 1000 / 60); if (nk < T[b]) { T[b] = nk; via[b] = via[a]; par[b] = a; push(nk, b); } } }
  // 4. people: who goes where, who is cut off (pop is north-first like the package; row r here = GR-1-r there)
  const popL = new Float32Array(n); if (pop) { const land = new Uint8Array(n), id = new Float32Array(n); for (let j = 0; j < n; j++) { land[j] = perm[j] ? 0 : 1; id[j] = j; }
    const { src } = chamfer(GR, GC, land, id);   // nearest land cell for every cell
    for (let j = 0; j < n; j++) { const r = (j / GC) | 0, c = j % GC, pp = pop[(GR - 1 - r) * GC + c]; if (pp > 0) popL[perm[j] && src[j] >= 0 ? src[j] : j] += pp; } }
  const st = { pop: 0, in15: 0, in30: 0, in60: 0, over60: 0, cut: 0, cutDeep: 0, island: 0, cutFlood: 0, patches: P.length, cap: 0, shCap: 0, shDemand: 0, ms: 0 }, cutCells = [];
  for (let j = 0; j < n; j++) { const pp = popL[j]; if (!(pp > 0)) continue; if (inD && !inD[j]) { if (T[j] < Infinity) P[via[j]].demand += pp; continue; } st.pop += pp;   // outside the district: still uses the spots, not counted
    const t = T[j]; if (t === Infinity) { const isl = cut0 ? cut0[j] : 0; st.cut += pp; if (isl) st.island += pp; else st.cutFlood += pp; if (!wade[j]) st.cutDeep += pp; cutCells.push([j, pp, isl]); continue; }   // island = no walking route even with only the rivers (char / chapori)
    P[via[j]].demand += pp; if (t <= 15) st.in15 += pp; else if (t <= 30) st.in30 += pp; else if (t <= 60) st.in60 += pp; else st.over60 += pp; }
  for (const p of P) { st.cap += p.cap; if (p.kind === "shelter") { p.sh.demand = p.demand; st.shCap += p.cap; st.shDemand += p.demand; } }
  const SD = inD ? SH.filter(h => inD[h.cell]) : SH; st.shCap = 0; st.shDemand = 0; for (const h of SD) if (h.ok && h.reach) { st.shCap += h.cap; st.shDemand += h.demand || 0; }
  st.patches = P.filter(p => p.kind !== "shelter").length; st.sh = SD.length; st.shOk = SD.filter(h => h.ok).length; st.shReach = SD.filter(h => h.ok && h.reach).length;
  st.ms = Math.round(performance.now() - t0);
  return { P, T, via, par, pid, F, slope, wade, cutCells, st, popL, SH };
}

export function routes(S, GR, GC, RES, pop, { max = 40, minPop = 6, space = 450 } = {}) {   // a few representative walking routes: biggest populated cells, spaced apart
  const cand = []; for (let j = 0; j < GR * GC; j++) { const pp = S.popL[j]; if (pp >= minPop && S.T[j] > 1.5 && S.T[j] < Infinity) cand.push([j, pp]); }
  cand.sort((a, b) => b[1] - a[1]); const out = [];
  for (const [j, pp] of cand) { const x = (j % GC + .5) * RES, y = (((j / GC) | 0) + .5) * RES; if (out.some(o => Math.hypot(o.x - x, o.y - y) < space)) continue;
    const path = []; let k = j, g = 0; while (k >= 0 && g++ < 5000) { path.push(k); if (S.T[k] === 0) break; k = S.par[k]; }
    out.push({ x, y, pop: pp, t: S.T[j], to: S.via[j], path }); if (out.length >= max) break; }
  return out;
}

export function cutClusters(S, GR, GC, RES, { space = 600, max = 25 } = {}) {   // cut-off people grouped into boat-pickup points
  const c = S.cutCells.slice().sort((a, b) => b[1] - a[1]), out = [];
  for (const [j, pp, isl] of c) { const x = (j % GC + .5) * RES, y = (((j / GC) | 0) + .5) * RES, o = out.find(o => o.isl === isl && Math.hypot(o.x - x, o.y - y) < space);
    if (o) o.pop += pp; else if (out.length < max * 4) out.push({ x, y, pop: pp, isl }); }
  return out.sort((a, b) => b.pop - a.pop).slice(0, max);
}
