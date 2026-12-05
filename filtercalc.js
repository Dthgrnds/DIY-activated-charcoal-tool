// Activated carbon filter designer — sizing calculation.
// SPDX-License-Identifier: MIT
//
// A radial-flow filter: air enters through a perforated outer wall, passes
// a ring-shaped carbon bed and leaves through a perforated inner tube to a
// fan on the lid, which pulls. Same model as radial-carbon-filter's
// calc/airflow.py, in plain JavaScript so it runs in a browser or Node.
//
// No DOM and no geometry engine here: lengths in mm, flow in m³/h,
// pressure in Pa (the page converts units).

// ---- units -------------------------------------------------------------------
export const FLOW_UNITS = { "m3/h": 1, CFM: 1.69901, "L/min": 0.06 };          // → m³/h
export const PRESSURE_UNITS = { Pa: 1, mmH2O: 9.80665, inH2O: 249.089 };     // → Pa
export const VOLUME_UNITS = { "m3": 1, "ft3": 0.0283168, L: 0.001 };         // → m³

// ---- air (20 °C, sea level) ----------------------------------------------------
const RHO_AIR = 1.204;        // kg/m³
const MU_AIR = 1.81e-5;       // Pa·s

// ---- carbon ------------------------------------------------------------------
// Typical values for activated carbon. Real products vary: the bulk density is
// on most data sheets and is worth entering.
export const CARBON_TYPES = {
  granular: {
    label: "Granular (crushed)",
    voidFraction: 0.40,       // irregular granules pack loosely, 0.35–0.45
    sphericity: 0.65,         // crushed / irregular
    bulkDensity: 480,         // kg/m³, coconut-shell GAC 450–520
  },
  pellet: {
    label: "Pellets (extruded)",
    voidFraction: 0.38,       // short cylinders, 0.35–0.40
    sphericity: 0.86,         // cylinder, length ≈ 1.5 × diameter
    bulkDensity: 500,         // kg/m³, 450–550
    sizeFactor: 1.31,         // equal-volume sphere / pellet diameter (L = 1.5 d)
  },
};

// ---- fans --------------------------------------------------------------------
// Typical 25 mm thick 12 V PC fans. Flow and static pressure as on data sheets
// (free air / closed). Real fans of one size differ by a factor of two or more:
// enter your own fan's values.
export const FAN_SIZES = {
  80: { holeSpacing: 71.5 },
  92: { holeSpacing: 82.5 },
  120: { holeSpacing: 105 },
  140: { holeSpacing: 124.5 },
  200: { holeSpacing: 154 },
};
export const FAN_PRESETS = [
  { id: "80-air", size: 80, kind: "Airflow", cfm: 25, mmH2O: 1.5 },
  { id: "80-sp", size: 80, kind: "Static pressure", cfm: 35, mmH2O: 3.0 },
  { id: "92-air", size: 92, kind: "Airflow", cfm: 35, mmH2O: 1.8 },
  { id: "92-sp", size: 92, kind: "Static pressure", cfm: 45, mmH2O: 3.0 },
  { id: "120-air", size: 120, kind: "Airflow", cfm: 50, mmH2O: 1.8 },
  { id: "120-sp", size: 120, kind: "Static pressure", cfm: 60, mmH2O: 3.5 },
  { id: "140-air", size: 140, kind: "Airflow", cfm: 70, mmH2O: 1.5 },
  { id: "140-sp", size: 140, kind: "Static pressure", cfm: 80, mmH2O: 2.5 },
  { id: "200-air", size: 200, kind: "Airflow", cfm: 110, mmH2O: 1.2 },
];
export function presetFan(id) {
  const f = FAN_PRESETS.find((x) => x.id === id);
  return {
    shape: "square", size: f.size, holeSpacing: FAN_SIZES[f.size].holeSpacing,
    qMax: f.cfm * FLOW_UNITS.CFM, pMax: f.mmH2O * PRESSURE_UNITS.mmH2O,
    label: `${f.size} mm ${f.kind.toLowerCase()} fan (${f.cfm} CFM, ${f.mmH2O} mmH₂O)`,
  };
}

// ---- losses outside the bed ----------------------------------------------------
const OPEN_FRACTION = 0.35;   // wave-lattice walls with the default lattice: 30–40 %
const K_PERFORATION = 2.5;    // thin perforated wall, on the velocity in the openings
const K_FAN_INLET = 1.0;      // inner tube into the fan plenum: sudden expansion
const DUCT_FRICTION = 0.05;   // Darcy factor, corrugated flexible duct
const K_DUCT_FITTINGS = 1.5;  // one bend + exit

// ---- design targets and fixed geometry ---------------------------------------------
export const TARGETS = {
  ebctMin: 0.1,               // s, below this capture drops off quickly
  vInnerMax: 0.5,             // m/s, at the inner face of the bed
  fanLoadMin: 0.3,            // operating flow / free-air flow; lower = fan near stall
};
export const DEFAULTS = {
  mode: "fan",                // "fan": size the filter for a fan; "room": pick fan and filter for a room
  fanPreset: "120-sp",
  fanShape: "square",         // "square" PC fan or "round" (duct / inline fan collar)
  fanSize: 120,               // mm, square frame or round collar diameter
  holeSpacing: 105,           // mm, square pattern
  qMax: 60 * FLOW_UNITS.CFM,  // m³/h free air
  pMax: 3.5 * PRESSURE_UNITS.mmH2O, // Pa, maximum static pressure
  roomVolume: 0,              // m³ (0 = not given)
  airChanges: 5,              // per hour
  carbonType: "granular",
  granule: 4,                 // mm, smallest typical granule / pellet diameter
  bulkDensity: 480,           // kg/m³
  ebct: 0.2,                  // s, target empty-bed contact time
  fanLoad: 0.4,               // design working point: flow / free-air flow of the fan
  bedDepth: 0,                // mm, radial carbon thickness (0 = auto)
  innerDiameter: 0,           // mm, inner tube = carbon bed inner diameter (0 = auto)
  ductLength: 0,              // m of flexible duct after the fan (0 = none)
  ductDiameter: 100,          // mm
  printerX: 220, printerY: 220, printerZ: 250,
  lineWidth: 1.2,             // wave lattice, see wavetube.js
  maxGap: 0,                  // mm (0 = auto: half the granule size)
  wavesPerCm: 0.75,
  bandHeight: 2.0,
};
export const FIXED = {
  settling: 0.05,             // carbon settles 3–5 % after filling and handling
  floor: 2.0,                 // mm, base floor (part of the outer grid)
  bottomSolid: 8.0,           // mm, closed band at the bottom of the outer grid, incl. floor
  socketHeight: 3.0,          // mm, ring on the floor that locates the inner grid
  socketWall: 1.6,
  clearance: 0.3,             // mm per side, sliding fits
  topInset: 0.3,              // mm, see wavetube.js
  plate: 6.0,                 // mm, lid plate thickness
  groove: 4.0,                // mm, groove depth under the lid (grid top + gasket)
  lidWall: 2.4,               // mm, walls of the lid and fan frame
  plenum: 15.0,               // mm, space between lid and a square fan
  collar: 25.0,               // mm, length of a round collar
  pilotHole: 3.3,             // mm, for M4 self-tapping fan screws
  depthStep: 5,               // mm, auto bed depth step when the filter is too tall
  minZone: 20,                // mm, smallest perforated height
};

const MM = 1e-3;
const round5 = (x) => Math.round(x / 5) * 5;

// Wall depth of a wave-lattice grid (wavetube.js: rOut − rIn).
export const gridDepth = (p) => gridGap(p) + 2 * p.lineWidth;
export const gridGap = (p) => (p.maxGap > 0 ? p.maxGap : Math.min(3, Math.max(0.8, 0.5 * p.granule)));
export const autoDepth = (p) => Math.max(25, round5(7.5 * p.granule));
export const autoInner = (p) => (p.fanShape === "round" ? round5(p.fanSize) : round5(0.75 * p.fanSize));

export function carbonProps(p) {
  const t = CARBON_TYPES[p.carbonType] || CARBON_TYPES.granular;
  return { ...t, particle: p.granule * MM * (t.sizeFactor || 1) };
}

// Ergun: dP/dr = a·μ·v + b·ρ·v² for superficial velocity v.
function ergun(c) {
  const d = c.sphericity * c.particle, e = c.voidFraction;
  return { a: (150 * (1 - e) ** 2) / (e ** 3 * d ** 2), b: (1.75 * (1 - e)) / (e ** 3 * d) };
}

// Geometry (m) of the bed for a perforated height hZone (mm).
function bed(p, depth, inner, hZone) {
  const ri = (inner / 2) * MM, ro = (inner / 2 + depth) * MM, h = hZone * MM;
  return { ri, ro, h, volume: Math.PI * (ro ** 2 - ri ** 2) * h };
}

// Pressure drop parts (Pa) at flow q (m³/h).
export function losses(p, depth, inner, hZone, qh) {
  const g = bed(p, depth, inner, hZone), c = carbonProps(p), k = ergun(c);
  const q = qh / 3600, s = q / (2 * Math.PI * g.h);
  const bedDp = k.a * MU_AIR * s * Math.log(g.ro / g.ri) + k.b * RHO_AIR * s ** 2 * (1 / g.ri - 1 / g.ro);
  const dyn = (v) => 0.5 * RHO_AIR * v * v;
  const wd = gridDepth(p) * MM;
  const vOut = q / (2 * Math.PI * (g.ro + wd) * g.h * OPEN_FRACTION);
  const vIn = q / (2 * Math.PI * g.ri * g.h * OPEN_FRACTION);
  const rTube = g.ri - wd;
  const grids = K_PERFORATION * (dyn(vOut) + dyn(vIn));
  const inlet = K_FAN_INLET * dyn(q / (Math.PI * rTube ** 2));
  let duct = 0;
  if (p.ductLength > 0) {
    const dd = p.ductDiameter * MM;
    duct = (DUCT_FRICTION * p.ductLength / dd + K_DUCT_FITTINGS) * dyn(q / (Math.PI * dd ** 2 / 4));
  }
  return { bed: bedDp, grids, inlet, duct, total: bedDp + grids + inlet + duct };
}

// Linear fan curve: pMax at no flow, no pressure at qMax. Real curves sag in
// the middle, so this is optimistic by roughly 10–20 % near the operating point.
export const fanPressure = (p, qh) => p.pMax * (1 - qh / p.qMax);

export function operatingPoint(p, depth, inner, hZone) {
  let lo = 0, hi = p.qMax;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (losses(p, depth, inner, hZone, mid).total < fanPressure(p, mid)) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// Unperforated band at the top of both grids. Carbon settles and leaves a gap
// under the lid; air must not short-cut through it. The detour through carbon
// (down, across, up) must be at least as long as the bed depth:
//   2·(band − settle) ≥ depth  →  band ≥ settle + depth / 2
// settle = settling × fill height, and the band is part of the fill height.
export function topBand(depth, hZone) {
  const s = FIXED.settling;
  return Math.ceil((s * (FIXED.bottomSolid + hZone) + depth / 2) / (1 - s));
}

// Everything about one filter: fan, bed depth, inner diameter, zone height.
export function evaluate(p, depth, inner, hZone) {
  const q = operatingPoint(p, depth, inner, hZone);
  const g = bed(p, depth, inner, hZone);
  const loss = losses(p, depth, inner, hZone, q);
  const band = topBand(depth, hZone);
  const wd = gridDepth(p);
  const height = FIXED.bottomSolid + hZone + band;                 // both grids end here
  const outerOD = inner + 2 * depth + 2 * wd;
  const groove = (r) => [r - wd + FIXED.topInset - FIXED.clearance, r - FIXED.topInset + FIXED.clearance];
  const outerGroove = groove(outerOD / 2), innerGroove = groove(inner / 2);
  const plateR = outerGroove[1] + FIXED.lidWall;
  const round = p.fanShape === "round";
  const collarR = p.fanSize / 2 + FIXED.clearance;
  const lidX = round ? 2 * Math.max(plateR, collarR + FIXED.lidWall) : Math.max(2 * plateR, p.fanSize);
  const lidZ = FIXED.plate + (round ? FIXED.collar : FIXED.plenum);
  // carbon fills from the floor to the top of the grids
  const fillH = height - FIXED.floor;
  const fillVolume = Math.PI * ((inner / 2 + depth) ** 2 - (inner / 2) ** 2) * fillH * 1e-6;   // L
  const c = carbonProps(p);
  return {
    depth, inner, hZone, q, loss,
    ebct: g.volume / (q / 3600),
    bedVolume: g.volume * 1e3,                                      // L, perforated zone
    fillVolume,                                                     // L, to the top of the grids
    carbonMass: (fillVolume / 1e3) * p.bulkDensity,                 // kg, before settling
    vOuter: q / 3600 / (2 * Math.PI * g.ro * g.h),
    vInner: q / 3600 / (2 * Math.PI * g.ri * g.h),
    fanLoad: q / p.qMax,
    topBand: band, height, wallDepth: wd, gap: gridGap(p),
    outerOD, outerBedD: inner + 2 * depth, innerID: inner - 2 * wd,
    outerGroove, innerGroove, plateR, collarR,
    lidX, lidZ,
    assemblyHeight: height + FIXED.plate - FIXED.groove + (round ? FIXED.collar : FIXED.plenum),
    fits: { x: Math.max(outerOD, lidX) <= Math.min(p.printerX, p.printerY), z: height <= p.printerZ },
    particle: c.particle / MM,
  };
}

// Smallest zone height (mm) at which f(h) reaches its target; f grows with h.
function zoneFor(f) {
  if (f(FIXED.minZone)) return FIXED.minZone;
  let lo = FIXED.minZone, hi = 200;
  while (!f(hi)) { lo = hi; hi *= 2; if (hi > 1e5) return Infinity; }
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (f(mid)) hi = mid; else lo = mid; }
  return Math.ceil(hi);
}

// Zone height for this fan, bed depth and inner diameter: tall enough for the
// target contact time AND for the fan to reach its design working point.
//  - Contact time EBCT = V/Q grows with height (V linear, Q bounded by the fan).
//    It has a floor: with a weak fan the bed limits the flow and a smaller bed
//    passes proportionally less air, so a tiny filter also "meets" the target.
//  - The working point stops that: below roughly 30–40 % of its free-air flow
//    a PC fan nears stall and the filter wastes most of the fan.
function zoneHeights(p, depth, inner) {
  const hEbct = zoneFor((h) => (bed(p, depth, inner, h).volume * 3600) / operatingPoint(p, depth, inner, h) >= p.ebct);
  const hLoad = zoneFor((h) => operatingPoint(p, depth, inner, h) >= p.fanLoad * p.qMax);
  return { hEbct, hLoad, h: Math.max(hEbct, hLoad) };
}

// Largest zone height whose grids fit the printer height.
const zoneMax = (p, depth) => {
  let h = p.printerZ - FIXED.bottomSolid;
  while (h > FIXED.minZone && FIXED.bottomSolid + h + topBand(depth, h) > p.printerZ) h--;
  return h;
};
const innerMax = (p) => p.fanSize;    // the plenum or collar must sit on the lid plate

// Size the filter for the fan in p. When it is too tall for the printer, the
// automatic dimensions grow (inner diameter first: more face area for the same
// pressure; then bed depth: more carbon per height) while the filter still
// fits the print bed. If it is still too tall, the height is capped and the
// filter gives less contact time or flow than asked (reported in the notes).
export function design(p) {
  const autoI = !(p.innerDiameter > 0), autoD = !(p.bedDepth > 0);
  let inner = autoI ? autoInner(p) : p.innerDiameter;
  let depth = autoD ? autoDepth(p) : p.bedDepth;
  const first = { inner, depth };
  const fitsX = (d, i) => evaluate(p, d, i, FIXED.minZone).fits.x;
  const tall = (d, i) => FIXED.bottomSolid + zoneHeights(p, d, i).h + topBand(d, zoneHeights(p, d, i).h) > p.printerZ;
  if (autoI) while (tall(depth, inner) && inner + FIXED.depthStep <= innerMax(p) && fitsX(depth, inner + FIXED.depthStep)) inner += FIXED.depthStep;
  if (autoD) {
    // deepen only while it lowers the height (it helps contact time, not flow)
    while (tall(depth, inner) && fitsX(depth + FIXED.depthStep, inner) &&
      zoneHeights(p, depth + FIXED.depthStep, inner).h < zoneHeights(p, depth, inner).h) depth += FIXED.depthStep;
  }
  const z = zoneHeights(p, depth, inner);
  const cap = zoneMax(p, depth);
  const d = evaluate(p, depth, inner, Math.min(z.h, cap));
  d.zoneEbct = z.hEbct; d.zoneLoad = z.hLoad; d.capped = z.h > cap;
  d.autoDepth = autoD; d.autoInner = autoI;
  d.grown = { inner: inner !== first.inner ? first.inner : 0, depth: depth !== first.depth ? first.depth : 0 };
  d.qRequired = p.roomVolume > 0 ? p.roomVolume * p.airChanges : 0;
  d.airChanges = p.roomVolume > 0 ? d.q / p.roomVolume : 0;
  d.notes = advice(p, d);
  return d;
}

// Room mode: size a filter for every preset fan and rank the ones that move
// enough air. The best is the one that meets the flow with the least carbon.
export function roomOptions(p) {
  const need = p.roomVolume * p.airChanges;
  const rows = FAN_PRESETS.map((f) => {
    const fan = presetFan(f.id);
    const q = { ...p, fanShape: "square", fanSize: fan.size, holeSpacing: fan.holeSpacing, qMax: fan.qMax, pMax: fan.pMax, innerDiameter: 0 };
    const d = design(q);
    return { preset: f.id, fan, design: d, meets: d.q >= need, fits: d.fits.x && d.fits.z };
  });
  const ok = rows.filter((r) => r.meets && r.fits).sort((a, b) => a.design.carbonMass - b.design.carbonMass);
  return { need, rows, best: ok.length ? ok[0].preset : null };
}

function advice(p, d) {
  const n = [];
  const f1 = (x) => x.toFixed(1);
  if (!d.fits.x) n.push(["bad", `The filter is ${f1(Math.max(d.outerOD, d.lidX))} mm wide, more than your printer's ${Math.min(p.printerX, p.printerY)} mm. Use a shorter contact time, a smaller fan or a thinner bed.`]);
  if (d.grown.inner) n.push(["warn", `The inner diameter was widened (${d.grown.inner} → ${d.inner} mm) so the grids fit your printer's height.`]);
  if (d.grown.depth) n.push(["warn", `The bed was made deeper (${d.grown.depth} → ${d.depth} mm) so the grids fit your printer's height.`]);
  if (d.capped) n.push(["warn", `Height limited by your printer: the filter would need ${Math.round(FIXED.bottomSolid + Math.max(d.zoneEbct, d.zoneLoad))}+ mm for the targets, so it gives ${d.ebct.toFixed(2)} s contact time at ${Math.round(100 * d.fanLoad)} % fan flow instead.`]);
  if (d.ebct < TARGETS.ebctMin) n.push(["warn", `Contact time ${d.ebct.toFixed(2)} s is short: below about ${TARGETS.ebctMin} s much of the vapour passes the carbon.`]);
  if (d.vInner > TARGETS.vInnerMax) n.push(["warn", `Air passes the inner face of the bed at ${d.vInner.toFixed(2)} m/s, faster than the ${TARGETS.vInnerMax} m/s aimed for. A taller or wider filter slows it.`]);
  if (d.fanLoad < TARGETS.fanLoadMin) n.push(["warn", `The fan runs at ${Math.round(100 * d.fanLoad)} % of its free-air flow, close to stall where real fans move less than the line model predicts. A static-pressure fan suits this filter better.`]);
  if (d.gap >= p.granule * 0.75) n.push(["bad", `Grid openings of ${d.gap.toFixed(1)} mm are too wide for ${p.granule} mm carbon. Keep them at most half the smallest granule.`]);
  if (d.qRequired > 0 && d.q < d.qRequired) n.push(["warn", `The fan moves ${Math.round(d.q)} m³/h through this filter; the room needs ${Math.round(d.qRequired)} m³/h for ${p.airChanges} air changes per hour.`]);
  return n;
}
