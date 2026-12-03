// Indian Railways trains for the 2.5D window (built with the district model's kit, so windows and lamps light up at night).
// Dimensions are the published Indian Railways ones (broad gauge, 1,676 mm):
//   WDP-4D diesel (EMD GT46PAC, twin cab, Bo1-1Bo):  ~21.2 m long, 3.15 m wide, 4.23 m high, 3-axle bogies, wheel 1,016 mm
//   LHB coach (Linke-Hofmann-Busch, Kapurthala):     23.54 m body, 3.24 m wide, 4.04 m high, FIAT bogies 2.56 m wheelbase, 14.9 m apart, wheel 915 mm
//   ICF coach (Integral Coach Factory, Chennai):      21.34 m body, 3.25 m wide, 4.03 m high, bogies 2.9 m wheelbase, 14.78 m apart
// Liveries are typical, not of a particular rake: LHB red + grey (Mail / Express), ICF blue with white bands (passenger), loco blue / white.
// x forward (along the track), y up from rail top, z across; metres. Origin = rail top, middle of the vehicle.
import * as THREE from 'three';
import { Kit, GLASS, TYRE, CHROME, LAMP, TAIL } from './kit.js?v=6';
import { EMIT } from './vlights.js?v=2';

const lin = c => c.map(v => Math.pow(v, 2.2));                 // kit colours are linear; liveries below are sRGB
const DARK = [0.035, 0.035, 0.04], STEEL = [0.16, 0.16, 0.17], BRAKE = [0.3, 0.28, 0.25], RUBBER = [0.02, 0.02, 0.02], YEL = lin([0.95, 0.75, 0.12]);
const WHEEL = [0.2, 0.19, 0.18];
const cylZ = (k, r, len, x, y, z, col, n = 14) => k.add(new THREE.CylinderGeometry(r, r, len, n).rotateX(Math.PI / 2).translate(x, y, z), col);
const cylY = (k, r, h, x, y, z, col, n = 12) => k.add(new THREE.CylinderGeometry(r, r, h, n).translate(x, y, z), col);

// bogie: side frames, axles with wheels on the rails (gauge 1.676 m), springs, axle boxes, brake cylinders
function bogie(k, x, axles, wb, r, frameCol = STEEL) {
  const n = axles, span = wb * (n - 1) / (n > 2 ? 2 : 1), g = 0.838;
  for (let i = 0; i < n; i++) { const ax = x - span / 2 + (n > 1 ? i * span / (n - 1) : 0);
    for (const s of [-1, 1]) { cylZ(k, r, 0.14, ax, r, s * g, WHEEL, 16); cylZ(k, r * 1.06, 0.03, ax, r, s * (g - 0.08), WHEEL, 16);   // wheel + flange
      k.box(0.36, 0.3, 0.26, ax, r, s * (g + 0.25), DARK); }                                                                    // axle box
    cylZ(k, 0.08, 2 * g, ax, r, 0, STEEL, 6); }                                                                                 // axle
  for (const s of [-1, 1]) { k.box(span + 1.4, 0.32, 0.18, x, r + 0.28, s * (g + 0.28), frameCol);                              // side frame
    for (const dx of [-span / 2 - 0.1, span / 2 + 0.1]) cylY(k, 0.13, 0.34, x + dx * 0.5, r + 0.6, s * (g + 0.28), YEL, 8); }  // coil springs (yellow, as painted)
  k.box(0.5, 0.3, 2 * g + 0.5, x, r + 0.32, 0, frameCol);                                                                       // bolster
  for (const s of [-1, 1]) k.box(0.4, 0.22, 0.22, x, r + 0.1, s * (g - 0.35), BRAKE);
}

// coach shell: body, rounded roof, window band (lit inside at night), doors near both ends, livery bands, gangway bellows, underframe
function coach({ L, W = 3.24, H = 4.04, bc, wb, r, body, band, roof, stripe, windows, ac, gen = false, tail = false }) {
  const k = new Kit(), y0 = 1.2, Z = W / 2, xw0 = -L / 2 + 2.3, xw1 = L / 2 - 2.3;
  k.box(L - 0.6, 0.55, W - 0.5, 0, y0 - 0.05, 0, DARK);                                       // underframe
  for (const x of [-2.5, 2.5]) k.box(1.6, 0.6, 1.9, x, y0 - 0.55, 0, STEEL);                   // tanks / equipment boxes
  for (const s of [-1, 1]) bogie(k, s * bc / 2, 2, wb, r);
  k.box(L, H - 0.55 - y0, W, 0, (y0 + H - 0.55) / 2, 0, body);                                 // body sides
  k.rbox(L, 0.9, W, 0.42, 0, H - 0.5, 0, roof);                                                // roof, rounded edges
  for (const [ya, h, col] of band) k.box(L + 0.01, h, W + 0.02, 0, ya, 0, col);                // livery bands
  if (stripe) k.box(L + 0.01, 0.12, W + 0.03, 0, stripe[0], 0, stripe[1]);
  // windows: AC coaches have wide sealed panes, non-AC have barred openings in pairs; generator car: louvres instead
  const yW = y0 + 1.25, hw = ac ? 0.75 : 0.95, n = windows;
  for (let i = 0; i < n; i++) { const x = xw0 + (i + 0.5) * (xw1 - xw0) / n, w = ac ? (xw1 - xw0) / n * 0.62 : (xw1 - xw0) / n * 0.5;
    for (const s of [-1, 1]) {
      if (gen) { k.box(w, hw * 0.8, 0.03, x, yW, s * (Z + 0.01), DARK); continue; }
      k.em(EMIT.CABIN, kk => kk.box(w, hw, 0.03, x, yW, s * (Z + 0.012), GLASS));
      if (!ac) for (let b = 1; b < 5; b++) k.box(0.025, hw, 0.04, x - w / 2 + b * w / 5, yW, s * (Z + 0.02), CHROME); } }   // window bars
  for (const xe of [-L / 2 + 1.0, L / 2 - 1.0]) for (const s of [-1, 1]) {                    // doors with a small window
    k.box(0.75, 2.1, 0.03, xe, y0 + 1.0, s * (Z + 0.01), body.map(v => v * 0.78));
    k.em(EMIT.CABIN, kk => kk.box(0.4, 0.45, 0.04, xe, y0 + 1.55, s * (Z + 0.02), GLASS));
    k.box(0.6, 0.18, 0.4, xe, y0 - 0.3, s * (Z - 0.1), STEEL); }                               // foot step
  for (const s of [-1, 1]) { k.box(0.5, 2.3, 1.45, s * (L / 2 + 0.2), y0 + 1.25, 0, RUBBER);    // gangway bellows
    k.box(0.3, 0.3, 0.4, s * (L / 2 + 0.15), y0 - 0.15, 0, DARK); }                            // coupler
  if (ac || gen) for (const x of [-L / 4, L / 4]) k.box(3.0, 0.35, 1.9, x, H - 0.1, 0, roof.map(v => v * 0.85));   // roof AC / exhaust units
  if (tail) { k.box(0.03, 0.5, 0.5, -L / 2 - 0.02, y0 + 1.4, 0, YEL); k.em(EMIT.TAIL, kk => kk.box(0.06, 0.18, 0.18, -L / 2 - 0.05, y0 + 0.4, Z - 0.5, TAIL)); }  // "X" board + tail lamp
  return k.build();
}

// WDP-4D twin-cab diesel: full-width cab at each end, narrower long hood between with walkways, radiator fans and exhaust on the roof
function loco({ body, stripe, face }) {
  const k = new Kit(), L = 21.2, W = 3.15, y0 = 1.45, H = 4.23, hood = 2.5;
  k.box(L - 0.4, 0.45, W, 0, y0 - 0.1, 0, DARK);                                               // underframe + walkway deck
  k.box(L - 0.4, 0.12, W + 0.02, 0, y0 + 0.08, 0, stripe);                                     // deck edge stripe
  for (const s of [-1, 1]) bogie(k, s * 6.3, 3, 1.95, 0.508, DARK);
  k.box(6, 0.9, 2.2, 0, y0 - 0.85, 0, STEEL);                                                  // fuel tank
  k.box(L - 6.4, H - y0 - 0.5, hood, 0, (y0 + H - 0.5) / 2 + 0.05, 0, body);                  // long hood
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.box(1.1, 0.9, 0.03, -6 + i * 2.4, y0 + 1.2, s * (hood / 2 + 0.01), DARK);   // grilles
  for (const x of [-4.5, -2.6, 2.6]) { cylY(k, 0.62, 0.12, x, H - 0.4, 0, DARK, 14); cylY(k, 0.5, 0.14, x, H - 0.34, 0, STEEL, 10); }   // radiator fans
  k.box(0.5, 0.5, 0.35, 0.8, H - 0.3, 0, DARK);                                                // exhaust
  for (const s of [-1, 1]) {                                                                   // cabs
    const xc = s * (L / 2 - 1.6);
    k.box(3.2, H - y0 - 0.3, W, xc, (y0 + H - 0.3) / 2 + 0.05, 0, body);
    k.box(0.3, H - y0 - 0.6, W - 0.1, s * (L / 2 - 0.05), (y0 + H - 0.6) / 2 + 0.05, 0, face);           // nose face
    k.box(0.35, 0.8, W - 0.5, s * (L / 2 - 0.02), H - 1.05, 0, GLASS);                                     // windscreens
    k.box(0.05, 0.85, 0.12, s * (L / 2 + 0.14), H - 1.05, 0, face);                                        // centre pillar
    for (const z of [-1, 1]) k.box(1.0, 0.7, 0.03, xc + s * 0.3, H - 1.05, z * (W / 2 + 0.01), GLASS);     // side windows
    k.em(EMIT.HEAD, kk => { kk.box(0.08, 0.22, 0.5, s * (L / 2 + 0.2), H - 0.35, 0, LAMP);                  // roof headlamp
      for (const z of [-1, 1]) kk.box(0.08, 0.18, 0.18, s * (L / 2 + 0.2), y0 + 0.5, z * 1.0, LAMP); });  // marker / ditch lamps
    k.box(0.25, 0.7, W - 0.2, s * (L / 2 + 0.1), y0 - 0.2, 0, DARK);                                       // buffer beam + cow-catcher
    k.box(0.3, 0.35, 0.4, s * (L / 2 + 0.3), y0 - 0.1, 0, DARK);                                           // coupler
    k.box(0.06, 0.15, W - 0.1, s * (L / 2 + 0.03), y0 + 0.9, 0, YEL); }                                     // yellow nose band
  for (const z of [-1, 1]) k.box(L - 6.6, 0.06, 0.04, 0, y0 + 1.15, z * (W / 2 - 0.05), CHROME);          // walkway handrails
  return k.build();
}

// rakes: express = WDP-4D + LHB (power car, AC, sleeper, general, power car); passenger = WDP-4D + ICF blue
const LHB = { L: 23.54, bc: 14.9, wb: 2.56, r: 0.4575, roof: lin([0.42, 0.42, 0.43]) };
const ICF = { L: 21.34, W: 3.25, bc: 14.78, wb: 2.9, r: 0.4575, roof: lin([0.3, 0.3, 0.32]) };
const RED = lin([0.62, 0.1, 0.09]), GREY = lin([0.74, 0.74, 0.72]), BLUE = lin([0.13, 0.25, 0.52]), WHITE = lin([0.92, 0.92, 0.9]);
export function trainTypes() {
  const lhb = (o) => coach({ ...LHB, body: GREY, band: [[0.95, 0.55, RED], [3.3, 0.18, RED]], ...o });
  const icf = (o) => coach({ ...ICF, body: BLUE, band: [[0.95, 0.5, BLUE]], stripe: [2.15 + 0.5, WHITE], ...o });
  return {
    loco: { geo: loco({ body: lin([0.16, 0.3, 0.62]), stripe: WHITE, face: lin([0.16, 0.3, 0.62]) }), L: 21.2 },
    lhbAC: { geo: lhb({ windows: 9, ac: true }), L: 23.54 }, lhbSL: { geo: lhb({ windows: 12, ac: false }), L: 23.54 },
    lhbGen: { geo: lhb({ windows: 6, gen: true }), L: 23.54 }, lhbEOG: { geo: lhb({ windows: 6, gen: true, tail: true }), L: 23.54 },
    icf: { geo: icf({ windows: 11, ac: false }), L: 21.34 }, icfTail: { geo: icf({ windows: 11, ac: false, tail: true }), L: 21.34 },
  };
}
// an express of 22 LHB coaches (2 power cars, 5 AC, 11 sleeper, 4 general) and a 12-coach ICF passenger
export const RAKES = {
  express: ['loco', 'lhbGen', ...Array(5).fill('lhbAC'), ...Array(11).fill('lhbSL'), ...Array(4).fill('lhbSL'), 'lhbEOG'],
  passenger: ['loco', ...Array(11).fill('icf'), 'icfTail'],
};
