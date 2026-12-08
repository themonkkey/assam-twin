// "How a safe spot is chosen": the explainer in the same clay style as "How this map is made" (steps + live cross-section + kind cards).
// Used in the map's About panel (index.html) and on the all-Assam page (safe.html). Drawing is illustrative; the rules are the ones in js/safe.js.
export const SAFE_EXPLAIN_CSS = `
.sx-lab { padding: 16px; } .sx-ctl { display: flex; align-items: center; gap: 18px; margin-top: 12px; flex-wrap: wrap; } .sx-ctl label { display: flex; gap: 10px; align-items: center; color: var(--ink); }
.sx-ctl input[type=range] { -webkit-appearance: none; appearance: none; width: 200px; height: 2px; border-radius: 0; background: rgba(237,234,228,.26); }
.sx-ctl input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 10px; height: 18px; border-radius: 0; background: var(--ink); cursor: grab; }
.sx-ctl input[type=range]::-moz-range-thumb { width: 10px; height: 18px; border: 0; border-radius: 0; background: var(--ink); }
.sx-ctl b { color: var(--sand); font-variant-numeric: tabular-nums; } .sx-ctl .dim { opacity: .35; pointer-events: none; }
#sxSvg { width: 100%; height: auto; display: block; border: 1px solid rgba(237,234,228,.12); }
.sx-rules { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 14px; } .sx-rules div { padding: 12px 14px; border: 1px solid rgba(237,234,228,.12); line-height: 1.55; color: rgba(237,234,228,.76); font-size: 12.5px; }
.sx-rules b:first-child { display: block; font: 400 9px/1.6 "Syncopate", system-ui, sans-serif; letter-spacing: .22em; text-transform: uppercase; color: rgba(237,234,228,.46); margin-bottom: 6px; }
@media (max-width: 640px) { .sx-rules { grid-template-columns: 1fr; } }`;

const STEPS = ["Worst water of the season", "1 m clear above it", "Room to stand", "Schools and halls", "Walk there today"];
const TXT = [
  "Every radar pass of the season (Sentinel-1) gives a flood outline; with FABDEM ground it gives a water level (see the depth lab). For each 30 m cell we keep the <b>highest level seen all season</b>, the <b>worst water</b> (dashed line). <span class='pill p-data'>MEASURED</span> radar + ground <span class='pill p-model'>MODEL</span> level",
  "Freeboard = ground &minus; worst water. Safe ground needs freeboard &ge; the <b>margin</b> (slider: 0.5, 1 or 2 m in the map, 1 m by default), so it stays dry even if the next flood is higher than any seen. <span class='pill p-model'>MODEL</span> <span class='pill p-assume'>ASSUMED</span> margin",
  "High is not enough: people must stand, cook and sleep there. Slope &le; 4&deg; (an embankment top is too steep and narrow), &ge; 60 m back from the worst water edge (banks cut and slump), and a patch of &ge; 2,700 m&sup2; (3 cells). Room = half the area &divide; 3.5 m&sup2; a person (Sphere minimum). <span class='pill p-model'>MODEL</span> <span class='pill p-assume'>ASSUMED</span> 4&deg; &middot; 60 m &middot; half the area",
  "Schools, colleges, community and prayer halls (namghars) and offices are where relief camps open. Each one is matched to its building footprint (height, area). It counts only if <b>its ground is the margin above the worst water</b>: a dry site people can walk in and out of, and food, water and medicine can reach. A tall school standing in the flood does <b>not</b> count: people on its upper floor are <b>trapped</b>. Room = floors &times; footprint &times; 0.7 &divide; 3.5 m&sup2;. <span class='pill p-data'>MEASURED</span> place + footprint <span class='pill p-assume'>ASSUMED</span> 3 m floors",
  "On the chosen day, everyone walks to the safe spot they reach fastest: Tobler hiking speed on the slope, faster on roads, half speed in 10-30 cm of water, quarter speed to 50 cm, <b>blocked above 50 cm</b> and in the river. No dry route = <b>cut off, boat needed</b>. <span class='pill p-model'>MODEL</span> <span class='pill p-assume'>ASSUMED</span> 50 cm wading limit"];

const PX = 12, BASE = 236, W = 760, MPX = 5;                 // 12 px = 1 m height; 1 px = 5 m along the ground (not to scale)
const G = [[0, 6.8], [60, 6.6], [96, 6.1], [140, 3.1], [200, 2.2], [262, 2.3], [300, 2.4], [350, 1.9], [372, 0.6], [418, 0.6], [440, 2.2], [470, 2.6], [512, 3.0],
  [522, 5.9], [532, 5.9], [542, 3.2], [590, 4.6], [620, 6.2], [690, 6.4], [760, 6.6]];
const gh = x => { for (let i = 0; i < G.length - 1; i++) if (x <= G[i + 1][0]) { const [a, p] = G[i], [b, q] = G[i + 1]; return p + (q - p) * (x - a) / (b - a); } return G.at(-1)[1]; };
const Y = h => BASE - h * PX, HW = 4.2, RIV = [372, 418];
const SITES = [{ x: 300, fl: 2, w: 34, name: "High school (2 floors)" }, { x: 470, fl: 1, w: 30, name: "LP school (1 floor)" }, { x: 650, fl: 1, w: 30, name: "School on high ground" }];
const VIL = 248;

export function safeExplainHTML(card) {
  const cards = [
    card("data", "&#9650;", "Ground height", "FABDEM v1.2 (30 m), trees and buildings removed", "Error about &plusmn;1-2 m: a 1 m margin also absorbs part of this."),
    card("data", "&#9673;", "Flood outlines, whole season", "Sentinel-1 radar, every pass of the season", "Water level from the outline edge (FwDET); between houses the level is carried up to 300 m."),
    card("model", "&#8593;", "Worst water", "Highest level per cell over all passes", "Nearest worst-water level for every dry cell (chamfer distance), so low ground behind a village is still compared with the flood next to it."),
    card("model", "&#10004;", "Safe high ground", "freeboard &ge; margin, slope &le; 4&deg;, &ge; 60 m from water, &ge; 2,700 m&sup2;", "Room = half the patch area &divide; 3.5 m&sup2; per person (Sphere minimum covered space): the other half is paths, cattle, cooking."),
    card("data", "&#127979;", "Schools, colleges, halls, offices", "Overture Maps places (CDLA-Permissive-2.0) + OpenStreetMap", "Coaching centres and shops wrongly tagged as schools are filtered by name. Overture lists only part of all schools (about a third in Nalbari against UDISE), so these are a floor. ASDMA relief camps are published as counts, not locations."),
    card("model", "&#127979;", "Safe school / hall", "dry site (ground &ge; margin above the worst water) reachable on foot today", "Matched to the footprint that holds the point (else nearest within 40 m). A building standing in the worst water is rejected even with an upper floor: people there are trapped. Room = floors &times; footprint &times; 0.7 &divide; 3.5 m&sup2;."),
    card("assume", "&#8597;", "Floors = height &divide; 3 m", "No floor data", "Used for room only. Plinth height not known. No footprint matched: 200 m&sup2;."),
    card("model", "&#9201;", "Walk time", "Tobler hiking function on FABDEM slope, OSM roads, today's water", "6 km/h &times; e<sup>&minus;3.5|slope + 0.05|</sup>, &times;1.25 on roads; &times;0.5 in 10-30 cm, &times;0.25 in 30-50 cm, blocked above 50 cm and in rivers (roads cross rivers: bridges are narrower than 30 m)."),
    card("data", "&#128101;", "People", "MoHFW 2025 population grid (30 m)", "People on river cells are moved to the nearest land cell. Only people inside the district boundary are counted."),
    card("model", "&#9973;", "Cut off / river island", "no walking route to any safe spot", "Cut off by the flood: no dry route on the chosen day. River island: no route even with only the rivers (chars), boat-only all year."),
    card("assume", "&#9888;", "Not an evacuation order", "Planning aid", "Embankment breaches, flash flows, culverts and small bridges are not modelled. The forecast (GloFAS) says when; this says where to go.")];
  return `<h3>Try it: how a safe spot is chosen</h3>
<div class="sx-lab puff">
  <div class="stephint"><span class="tap"><svg viewBox="0 0 24 24" width="16" height="16"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10l4.6.9a2 2 0 0 1 1.6 2.3l-.9 4.8A3 3 0 0 1 14.3 20H11a3 3 0 0 1-2.4-1.2L5.4 14.5a1.4 1.4 0 0 1 2-2L9 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>Click the steps one by one, drag the sliders <b id="sxCount">1 of 5 seen</b></div>
  <div class="steps" id="sxSteps">${STEPS.map((t, i) => `<button data-s="${i}" class="${i ? "" : "on seen"}"><i>${i + 1}</i>${t}</button>${i < 4 ? '<span class="arr">&rsaquo;</span>' : ""}`).join("")}</div>
  <svg id="sxSvg" viewBox="0 0 760 250" xmlns="http://www.w3.org/2000/svg" font-family="system-ui" font-size="12"></svg>
  <div class="sx-ctl"><label id="sxM">Margin <input id="sxMargin" type="range" min="0" max="3" step="1" value="1"><b id="sxMv">1 m</b></label>
    <label id="sxT">Water today <input id="sxToday" type="range" min="0" max="42" value="24"><b id="sxTv"></b></label></div>
  <p class="steptext" id="sxText"></p><button class="nextstep" id="sxNext">Next step <span>&rarr;</span></button>
  <div class="sx-rules">
    <div><b>Open high ground</b> freeboard &ge; margin &middot; slope &le; 4&deg; &middot; &ge; 60 m from worst water &middot; &ge; 2,700 m&sup2;. Room = &frac12; area &divide; 3.5 m&sup2;.</div>
    <div><b>School / hall</b> ground &ge; margin above worst water (not standing in it, even with an upper floor) <i>and</i> reachable on foot today. Room = floors &times; footprint &times; 0.7 &divide; 3.5 m&sup2;.</div>
  </div>
</div>
<h3>What goes into a safe spot <small>(click a row for how)</small></h3>
<div class="grid well"><div class="th"><span>Kind</span><span>What</span><span>Source</span><span></span></div>${cards.join("")}</div>`;
}

export function mountSafeExplain(root) {
  const $ = id => root.querySelector("#" + id); if (!$("sxSvg")) return;
  let step = 0; const seen = new Set([0]);
  const pill = (x, y, t, bg) => `<g font-family="Space Grotesk, system-ui, sans-serif"><rect x="${x - 4}" y="${y - 13}" width="${t.length * 6 + 14}" height="19" fill="#161513" opacity=".9"/><rect x="${x - 4}" y="${y - 13}" width="2" height="19" fill="${bg}"/><text x="${x + 5}" y="${y + 1}" fill="#edeae4" font-weight="500" font-size="11">${t}</text></g>`;
  const bld = (x, fl, w, col) => { const g = gh(x), b = Y(g), H = fl * 3 * PX; let s = `<rect x="${x - w / 2}" y="${b - H}" width="${w}" height="${H}" fill="#cfcac0" stroke="#000"/>`;
    for (let f = 1; f < fl; f++) s += `<line x1="${x - w / 2}" y1="${b - f * 3 * PX}" x2="${x + w / 2}" y2="${b - f * 3 * PX}" stroke="#000" stroke-width="1.4"/>`;
    for (let f = 0; f < fl; f++) s += `<rect x="${x - w / 2 + 5}" y="${b - f * 3 * PX - 24}" width="8" height="9" fill="#1a1a1a"/><rect x="${x + w / 2 - 13}" y="${b - f * 3 * PX - 24}" width="8" height="9" fill="#1a1a1a"/>`;
    return s + `<polygon points="${x - w / 2 - 4},${b - H} ${x},${b - H - 12} ${x + w / 2 + 4},${b - H}" fill="${col}"/>`; };
  function draw() {
    const m = [0.5, 1, 2, 3][+$("sxMargin").value], hT = +$("sxToday").value / 10;
    $("sxMv").textContent = m + " m"; $("sxTv").textContent = `${hT.toFixed(1)} m (worst ${HW} m)`;
    $("sxM").classList.toggle("dim", step < 1); $("sxT").classList.toggle("dim", step < 4);
    const gp = "M" + G.map(([x, h]) => `${x} ${Y(h)}`).join(" L") + ` L760 250 L0 250 Z`;
    const wfill = (lev, col, op) => { let d = "", on = false; for (let x = 0; x <= W; x += 2) { const w = gh(x) < lev || (x >= RIV[0] && x <= RIV[1]); if (w && !on) { d += `M${x} ${Y(lev)} `; on = true; } if (w) d += `L${x} ${Y(Math.min(lev, gh(x)))} `; if (!w && on) { d += `L${x} ${Y(lev)} Z `; on = false; } } if (on) d += `L${W} ${Y(lev)} Z`; return `<path d="${d}" fill="${col}" opacity="${op}"/>`; };
    let s = `<defs><linearGradient id="sxSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#161513"/><stop offset="1" stop-color="#1e1d1a"/></linearGradient>
      <pattern id="sxH" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#edeae4" opacity=".04"/><line x1="0" y1="0" x2="0" y2="8" stroke="#edeae4" stroke-width="1" opacity=".35"/></pattern></defs>
      <rect width="760" height="250" fill="url(#sxSky)"/>`;
    s += wfill(step >= 4 ? hT : HW, "#2a6f9e", step >= 4 ? .85 : step === 0 ? .55 : .3);
    s += `<path d="${gp}" fill="#2a2825" stroke="rgba(237,234,228,.46)" stroke-width="1"/>`;
    s += `<rect x="${RIV[0]}" y="${Y(0.6)}" width="${RIV[1] - RIV[0]}" height="${BASE - Y(0.6) + 20}" fill="#1d5a86"/>`;
    // safe ground (steps 2-3): cells with freeboard >= m; step 3 also slope, 60 m buffer and size
    const ok = []; let cur = null;
    for (let x = 0; x <= W; x += 2) { const f = gh(x) - HW, sl = Math.abs(gh(x + 2) - gh(x - 2)) / (4 * MPX), good = f >= m && (step < 2 || sl <= Math.tan(4 * Math.PI / 180));
      if (good) { if (!cur) ok.push(cur = [x, x]); cur[1] = x; } else cur = null; }
    const edgeBuf = 60 / MPX, patches = step >= 2 ? ok.map(([a, b]) => [a > 2 ? a + edgeBuf : a, b < W - 2 ? b - edgeBuf : b]).filter(([a, b]) => (b - a) * MPX >= 90) : ok;
    if (step >= 1) for (const [a, b] of patches) { let d = `M${a} ${Y(gh(a))}`; for (let x = a; x <= b; x += 2) d += ` L${x} ${Y(gh(x))}`; s += `<path d="${d}" stroke="#63d69c" stroke-width="4" fill="none" stroke-linecap="butt"/>`; }
    if (step >= 1 && step < 4) s += `<rect x="0" y="${Y(HW + m)}" width="760" height="${m * PX}" fill="url(#sxH)"/>` + pill(200, Y(HW + m) - 6, `worst water + ${m} m`, "#edeae4");
    s += `<line x1="0" y1="${Y(HW)}" x2="760" y2="${Y(HW)}" stroke="#6fb6ff" stroke-width="1.5" stroke-dasharray="8 5"/>` + pill(8, Y(HW) + 18, `worst water ${HW} m`, "#6fb6ff");
    if (step === 2) { s += pill(400, Y(5.9) - 34, "embankment: high but steep, narrow", "#ff5a46");
      const a = ok.find(([p, q]) => q > 600); if (a) s += `<rect x="${a[0]}" y="${Y(gh(a[0])) - 8}" width="${edgeBuf}" height="16" fill="#ff5a46" opacity=".45"/>` + pill(a[0] - 10, Y(gh(a[0])) - 60, "60 m back from the edge", "#ff5a46"); }
    // village + people
    for (const dx of [-26, -8, 10]) { const x = VIL + dx, b = Y(gh(x)); s += `<rect x="${x - 7}" y="${b - 14}" width="14" height="14" fill="#8f8a82"/><polygon points="${x - 9},${b - 14} ${x},${b - 22} ${x + 9},${b - 14}" fill="#5c5852"/>`; }
    // schools
    const res = SITES.map(st => { const g = gh(st.x), wd = Math.max(0, HW - g), okS = g - HW >= m, dT = Math.max(0, hT - g);
      return { ...st, g, wd, okS, mode: "dry site", reach: okS && dT <= .5, dT }; });
    if (step >= 3) res.forEach((r, i) => { s += bld(r.x, r.fl, r.w, r.okS ? "#63d69c" : "#ff5a46");
      const t = !r.okS ? (r.wd > 0 ? `in ${r.wd.toFixed(1)} m worst water: trapped` : `only ${(r.g - HW).toFixed(1)} m above worst water`) : step >= 4 && !r.reach ? `safe, ${r.dT.toFixed(1)} m water today` : `${r.mode}`;
      s += pill(r.x - 40, Y(r.g + r.fl * 3) - 22 - (i === 1 ? 0 : 0), t, !r.okS ? "#ff5a46" : step >= 4 && !r.reach ? "#e2a84b" : "#63d69c"); });
    // step 5: walk from the village to the nearest reachable safe spot
    if (step >= 4) {
      const targets = [...res.filter(r => r.okS && r.reach).map(r => ({ x: r.x, n: r.name })), ...patches.map(([a, b]) => ({ x: b < VIL ? b : a, n: "safe high ground" }))];
      const path = (x0, x1) => { const d = x1 > x0 ? 2 : -2; for (let x = x0; d > 0 ? x <= x1 : x >= x1; x += d) { if ((x >= RIV[0] && x <= RIV[1]) || hT - gh(x) > .5) return null; } return Math.abs(x1 - x0) * MPX; };
      let best = null; for (const t of targets) { const L = path(VIL, t.x); if (L != null && (!best || L < best.L)) best = { ...t, L }; }
      const pb = Y(gh(VIL)); s += `<circle cx="${VIL}" cy="${pb - 30}" r="5" fill="#edeae4"/><line x1="${VIL}" y1="${pb - 25}" x2="${VIL}" y2="${pb - 12}" stroke="#edeae4" stroke-width="3"/>`;
      if (best) { const mins = Math.max(1, Math.round(best.L / 67)); s += `<path d="M${VIL} ${pb - 6} Q${(VIL + best.x) / 2} ${Math.min(pb, Y(gh(best.x))) - 40} ${best.x} ${Y(gh(best.x)) - 6}" stroke="#63d69c" stroke-width="2" fill="none" stroke-dasharray="7 5"><animate attributeName="stroke-dashoffset" values="24;0" dur=".8s" repeatCount="indefinite"/></path>` + pill(VIL - 200, pb - 62, `walk ~${mins} min → ${best.n}`, "#63d69c"); }
      else s += pill(VIL - 60, pb - 46, "cut off: boat needed", "#ff5a46"); }
    $("sxSvg").innerHTML = s; $("sxText").innerHTML = TXT[step];
    $("sxCount").textContent = seen.size === 5 ? "all 5 seen" : `${seen.size} of 5 seen`;
    root.querySelectorAll("#sxSteps button").forEach(b => { const i = +b.dataset.s; b.classList.toggle("on", i === step); b.classList.toggle("seen", seen.has(i)); b.classList.toggle("nudge", i === step + 1 && !seen.has(i)); });
    $("sxNext").style.display = step < 4 ? "" : "none"; }
  root.querySelectorAll("#sxSteps button").forEach(b => b.onclick = () => { step = +b.dataset.s; seen.add(step); draw(); });
  $("sxNext").onclick = () => { step = Math.min(4, step + 1); seen.add(step); draw(); };
  $("sxMargin").oninput = draw; $("sxToday").oninput = draw; draw();
}
