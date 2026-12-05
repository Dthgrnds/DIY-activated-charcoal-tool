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
  // Mixed-flow inline duct fans (round collar), e.g. AC Infinity Cloudline S4
  // (205 CFM, 223 Pa) and S6 (about 400 CFM, 503 Pa). Their curve sags more
  // than the straight-line model in the middle; it stays an estimate.
  { id: "duct-100", size: 100, kind: "Inline duct fan", shape: "round", cfm: 205, mmH2O: 22.7 },
  { id: "duct-150", size: 150, kind: "Inline duct fan", shape: "round", cfm: 400, mmH2O: 51.3 },
];
export const isDuct = (id) => (FAN_PRESETS.find((x) => x.id === id) || {}).shape === "round";
export function presetFan(id) {
  const f = FAN_PRESETS.find((x) => x.id === id);
  return {
    shape: f.shape || "square", size: f.size, holeSpacing: f.shape === "round" ? 0 : FAN_SIZES[f.size].holeSpacing,
    qMax: f.cfm * FLOW_UNITS.CFM, pMax: f.mmH2O * PRESSURE_UNITS.mmH2O,
    label: `${f.size} mm ${f.kind.toLowerCase()}${f.shape === "round" ? "" : " fan"} (${f.cfm} CFM, ${f.mmH2O} mmH₂O)`,
  };
}

// ---- losses outside the bed ----------------------------------------------------
const OPEN_FRACTION = 0.40;   // wave-lattice walls with the default lattice: 40–43 % (built parts)
const K_PERFORATION = 2.5;    // thin perforated wall, on the velocity in the openings
// Woven wire mesh (Idelchik): K = 1.3·(1 − α) + (1/α − 1)², on the approach velocity.
const kScreen = (a) => 1.3 * (1 - a) + (1 / a - 1) ** 2;
const K_FAN_INLET = 1.0;      // inner tube into the fan plenum: sudden expansion
const DUCT_FRICTION = 0.05;   // Darcy factor, corrugated flexible duct
const K_DUCT_FITTINGS = 1.5;  // one bend + exit

// ---- design targets and fixed geometry ---------------------------------------------
export const TARGETS = {
  ebctMin: 0.05,              // s; commercial odour filters are rated at about 0.1 s
  ebctMinPass: 0.03,          // per pass, recirculating at full speed through a thin bed               // s, below this capture drops off quickly
  vInnerMax: 0.5,             // m/s, at the inner face of the bed
  fanLoadMin: 0.3,            // operating flow / free-air flow; lower = fan near stall
  speedMin: 0.3,              // slowest fan speed (share of full) to plan for; many PC fans stop at 20–30 %
  speedMax: 0.7,              // fastest planned speed for a room-sized filter: reserve for the line
                              // model's optimism and for dust in the carbon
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
  fanControl: "full",         // with a room: "full" speed through a thin bed, or "slowed" (PWM / controller)
  airPath: "recirculate",     // "recirculate" (air goes back into the space) or "exhaust" (out of it, one pass)
  carbonKg: 0,                // carbon you have (kg); > 0 sizes the filter to hold it
  granule: 4,                 // mm, smallest typical granule / pellet diameter
  bulkDensity: 480,           // kg/m³
  ebct: 0.1,                  // s, target empty-bed contact time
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
  wall: "lattice",            // "lattice": printed wave-lattice grids; "mesh": ready-made wire mesh in printed slots
  meshAperture: 1.0,          // mm, opening between wires
  meshWire: 0.3,              // mm, wire diameter
  meshOverlap: 15,            // mm, seam overlap when the mesh is rolled into a tube
  meshMaxHeight: 300,         // mm, tallest mesh tube you can cut (sheet or roll width)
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
  meshFloor: 3.0,             // mm, floor of the mesh base
  slotDepth: 8.0,             // mm, depth of the mesh slots (base and lids)
  meshLid: 4.0,               // mm, plate of the outer and inner lid ring (45° seat between them)
  holderPlate: 4.0,           // mm, plate of the fan holder
  fanPocket: 12.0,            // mm, square walls the fan slots into, above the plenum
  pin: 2.0,                   // mm, holes for 1.75 mm filament pins (fan holder ↔ inner lid)
  pinDepth: 2.5,              // mm, in each part
  seatLand: 1.2,              // mm, vertical edge above the 45° seat between the mesh lids
};

const MM = 1e-3;
const round5 = (x) => Math.round(x / 5) * 5;

// Wall depth of a wave-lattice grid (wavetube.js: rOut − rIn).
export const gridDepth = (p) => gridGap(p) + 2 * p.lineWidth;
export const gridGap = (p) => (p.maxGap > 0 ? p.maxGap : Math.min(3, Math.max(0.8, 0.5 * p.granule)));
export const autoDepth = (p) => Math.max(25, round5(7.5 * p.granule));
export const isMesh = (p) => p.wall === "mesh";
export const meshThickness = (p) => 2 * p.meshWire;                 // woven: the wires cross
export const meshOpen = (p) => (p.meshAperture / (p.meshAperture + p.meshWire)) ** 2;
// Slot width: the seam overlap doubles the mesh, plus a sliding fit both sides.
export const slotWidth = (p) => 2 * meshThickness(p) + 2 * FIXED.clearance;

// Radial layout of the walls around the carbon bed (mm, radii). The bed runs
// from inner/2 to inner/2 + depth.
//  lattice: grids of depth wd outside the bed; the lid grooves fit their top rings.
//  mesh: each mesh stands in a slot (base and lid) between two printed walls;
//  "rings" are the radial extent of those slot walls.
export function walls(p, depth, inner) {
  const ri = inner / 2, ro = inner / 2 + depth, w = FIXED.lidWall, c = FIXED.clearance;
  const rings = (outerSlot, innerSlot) => ({ outerSlot, innerSlot,
    outerRing: [outerSlot[0] - w, outerSlot[1] + w], innerRing: [innerSlot[0] - w, innerSlot[1] + w] });
  if (!isMesh(p)) {
    // the lid slots take the grids' closed top bands (inset by topInset)
    const wd = gridDepth(p);
    const slot = (r) => [r - wd + FIXED.topInset - c, r - FIXED.topInset + c];
    const r = rings(slot(ro + wd), slot(ri));
    return { wd, rTube: r.innerRing[0], outerR: ro + wd, ...r };
  }
  const t = meshThickness(p), sw = slotWidth(p);
  const r = rings([ro - c, ro - c + sw], [ri + c - sw, ri + c]);
  return { wd: t, rTube: r.innerRing[0], outerR: r.outerRing[1], ...r };
}
// Closed height under the perforated zone: grid bottom band, or mesh floor + slot.
const bottomBlock = (p) => (isMesh(p) ? FIXED.meshFloor + FIXED.slotDepth : FIXED.bottomSolid);
// Height that limits the design: grid height (printer) or mesh height (sheet).
const wallHeight = (p, depth, hZone) => (isMesh(p) ? FIXED.slotDepth : FIXED.bottomSolid) + hZone + topBand(p, depth, hZone);
const heightLimit = (p) => (isMesh(p) ? p.meshMaxHeight : p.printerZ);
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
  const wl = walls(p, depth, inner);
  const aOut = 2 * Math.PI * (g.ro + wl.wd * MM) * g.h, aIn = 2 * Math.PI * g.ri * g.h;
  const rTube = wl.rTube * MM;
  const grids = isMesh(p)
    ? kScreen(meshOpen(p)) * (dyn(q / aOut) + dyn(q / aIn))
    : K_PERFORATION * (dyn(q / aOut / OPEN_FRACTION) + dyn(q / aIn / OPEN_FRACTION));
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
// With mesh walls the band is the tall wall of each top ring, and at least
// as deep as the slot plus 2 mm.
export function topBand(p, depth, hZone) {
  const s = FIXED.settling;
  const band = Math.ceil((s * (bottomBlock(p) + hZone) + depth / 2) / (1 - s));
  return isMesh(p) ? Math.max(band, FIXED.slotDepth + 2) : band;
}

// Mesh pieces to cut: each is rolled into a tube with an overlapping seam.
// The outer tube's inside is the bed's outside, the inner tube's outside the
// bed's inside; the cut length follows the mesh's centre line.
function meshInfo(p, depth, inner, meshH, wl) {
  const t = meshThickness(p);
  const cut = (dMid) => ({ length: Math.PI * dMid + p.meshOverlap, height: meshH, diameter: dMid });
  const outer = cut(inner + 2 * depth + t), innerCut = cut(inner - t);
  return {
    thickness: t, open: meshOpen(p), slotWidth: slotWidth(p), slotDepth: FIXED.slotDepth, height: meshH,
    outer, inner: innerCut, area: (outer.length * outer.height + innerCut.length * innerCut.height) / 1e6,   // m²
    outerSlot: wl.outerSlot, innerSlot: wl.innerSlot, outerRing: wl.outerRing, innerRing: wl.innerRing,
  };
}

// Fan holder on the lid rings. Square fan: plate and square walls the fan
// slots into; it rests on corner posts so air spreads to the whole fan.
// Round fan: plate and collar. Four filament pins on the diagonals locate it on the
// inner lid; the opening is no larger than the inner lid's.
export function fanHolder(p, wl) {
  const c = FIXED.clearance, w = FIXED.lidWall, round = p.fanShape === "round";
  const bore = wl.innerRing[0];
  const pinR = wl.innerRing[1] + 3;                                  // over the carbon, in solid plate
  if (round) {
    const collarR = p.fanSize / 2 + c;
    const plateR = Math.max(collarR + w, pinR + FIXED.pin / 2 + 2);
    return { round, bore, holeR: Math.min(bore, collarR), pinR, collarR, plateR, width: 2 * plateR,
      height: FIXED.holderPlate + FIXED.collar };
  }
  // Square inside walls the whole height. The fan rests on four square
  // corner posts (pilot hole in each), outside the blades, plenum-high.
  const pocket = p.fanSize + 2 * c, side = pocket + 2 * w;
  const postIn = Math.min(p.holeSpacing / 2 - 4.5, pocket / 2 - 6);
  return { round, bore, holeR: Math.min(bore, p.fanSize / 2 - 2), pinR, pocket, side, postIn, width: side,
    height: FIXED.holderPlate + FIXED.plenum + FIXED.fanPocket };
}

// Everything about one filter: fan, bed depth, inner diameter, zone height.
export function evaluate(p, depth, inner, hZone) {
  const q = operatingPoint(p, depth, inner, hZone);
  const g = bed(p, depth, inner, hZone);
  const loss = losses(p, depth, inner, hZone, q);
  const band = topBand(p, depth, hZone);
  const wl = walls(p, depth, inner), wd = wl.wd, mesh = isMesh(p);
  const meshH = FIXED.slotDepth + hZone + band;                    // mesh tubes, floor to lid
  // top of the grids, or of the mesh lids (flush with each other)
  const height = mesh ? FIXED.meshFloor + meshH + FIXED.meshLid : FIXED.bottomSolid + hZone + band;
  const lidTop = mesh ? height : height + FIXED.meshLid;            // lid rings sit on the walls
  const outerOD = 2 * wl.outerR;
  const round = p.fanShape === "round";
  const collarR = p.fanSize / 2 + FIXED.clearance;
  const holder = fanHolder(p, wl);
  // lid rings: slot depth, and how far the air-side wall reaches down
  const lidSlot = mesh ? FIXED.slotDepth : FIXED.groove;
  const lidAir = mesh ? band : lidSlot;                             // grids have their own closed band
  const lidX = Math.max(2 * wl.outerRing[1], holder.width);
  const lidZ = holder.height;
  // carbon fills from the floor to the top of the grids or rings
  const fillH = mesh ? meshH : height - FIXED.floor;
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
    topBand: band, height, wallDepth: wd, gap: mesh ? p.meshAperture : gridGap(p),
    outerOD, outerBedD: inner + 2 * depth, innerID: 2 * wl.rTube, walls: wl, wall: mesh ? "mesh" : "lattice",
    mesh: mesh ? meshInfo(p, depth, inner, meshH, wl) : null,
    collarR, lidX, lidZ, holder, lidTop, lidSlot, lidAir,
    innerLidD: 2 * (wl.outerRing[0] + FIXED.meshLid - FIXED.seatLand - FIXED.clearance),
    assemblyHeight: lidTop + holder.height,
    fits: {
      x: Math.max(outerOD, lidX) <= Math.min(p.printerX, p.printerY),
      z: Math.max(FIXED.meshLid + lidAir, holder.height, mesh ? 0 : height) <= p.printerZ,
      mesh: !mesh || meshH <= p.meshMaxHeight,
    },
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
  let h = heightLimit(p);
  while (h > FIXED.minZone && wallHeight(p, depth, h) > heightLimit(p)) h--;
  return h;
};
const innerMax = (p) => p.fanSize;    // the plenum or collar must sit on the lid plate

// Size the filter for the fan in p. When it is too tall for the printer, the
// automatic dimensions grow (inner diameter first: more face area for the same
// pressure; then bed depth: more carbon per height) while the filter still
// fits the print bed. If it is still too tall, the height is capped and the
// filter gives less contact time or flow than asked (reported in the notes).
export function design(p) {
  const need = p.roomVolume > 0 ? p.roomVolume * p.airChanges : 0;
  let d;
  if (p.carbonKg > 0) d = designForCarbon(p, p.carbonKg);
  else {
    const full = designForFan(p);
    // A recirculating room that needs less air than the fan moves through its
    // own filter gets a filter sized for the room. Exhaust air passes once, so
    // it keeps the contact time per pass.
    // A room that needs more air than that gets a thin bed at full speed (as
    // much air as the printer allows if it cannot reach the target).
    let room = null;
    const fullMeets = full.q >= 0.97 * need;
    if (need > 0 && p.airPath !== "exhaust")
      room = fullMeets ? (p.fanControl === "slowed" ? designForFlow(p, need) : designFullSpeed(p, need))
        : designFullSpeed(p, need) || designMostAir(p, need);
    const better = room && (fullMeets ? room.carbonMass < full.carbonMass : room.q > full.q);
    d = better ? room : full;
  }
  d.qRequired = need;
  d.airChanges = p.roomVolume > 0 ? d.q / p.roomVolume : 0;
  d.contactPerHour = d.airChanges * d.ebct;                          // s per hour
  d.notes = advice(p, d);
  return d;
}

// Fan affinity laws: at speed k (share of full speed) the free-air flow
// scales with k and the pressure with k².
export const slowedFan = (p, k) => ({ ...p, qMax: k * p.qMax, pMax: k * k * p.pMax });

// Filter for a fixed airflow q (m³/h) below what the fan moves at full speed:
// tall enough for the target contact time at q, and for the fan to push q at
// no more than speedMax; then the fan speed that pushes q through it.
// The working-point target does not apply: the flow is set by the speed, and
// the line model errs in the middle of the curve, not near its pressure end.
// Null if that does not fit the printer (the full-speed design then applies).
function designForFlow(p, q) {
  const autoI = !(p.innerDiameter > 0), autoD = !(p.bedDepth > 0);
  const inner = autoI ? autoInner(p) : p.innerDiameter;
  const depth = autoD ? autoDepth(p) : p.bedDepth;
  const hEbct = zoneFor((h) => (bed(p, depth, inner, h).volume * 3600) / q >= p.ebct);
  const hSpeed = zoneFor((h) => operatingPoint(slowedFan(p, TARGETS.speedMax), depth, inner, h) >= q);
  const cap = zoneMax(p, depth);
  if (Math.max(hEbct, hSpeed) > cap) return null;
  const h = Math.max(hEbct, hSpeed);
  const qFull = operatingPoint(p, depth, inner, h);
  let lo = 0.01, hi = 1;
  for (let i = 0; i < 50; i++) {
    const k = (lo + hi) / 2;
    if (operatingPoint(slowedFan(p, k), depth, inner, h) < q) lo = k; else hi = k;
  }
  const k = hi, ps = slowedFan(p, k);
  const d = evaluate(ps, depth, inner, h);
  d.zoneEbct = hEbct; d.zoneLoad = 0; d.zoneSpeed = hSpeed; d.capped = false;
  d.autoDepth = autoD; d.autoInner = autoI;
  d.grown = { inner: 0, depth: 0 };
  d.sizedForRoom = true;
  d.fanSpeed = k;
  d.fanCurve = { qMax: ps.qMax, pMax: ps.pMax };
  d.fullSpeed = { q: qFull, ebct: (bed(p, depth, inner, h).volume * 3600) / qFull };
  return d;
}

// Recirculating room, fan at full speed, no speed control. Per hour, the air
// spends  air changes × contact time per pass  in the carbon, which is
// carbon volume ÷ room volume, whatever the flow. So the carbon is sized for
// the target contact time at the room's airflow (the same carbon as the
// slowed design), and the fan runs flat out through it: more passes, each
// shorter. To keep the full-speed flow up, the bed is thin (thinDepth), and
// tall enough for the fan's design working point. Null if that does not fit.
function designFullSpeed(p, q) {
  const autoI = !(p.innerDiameter > 0), autoD = !(p.bedDepth > 0);
  const inner = autoI ? autoInner(p) : p.innerDiameter;
  const depth = autoD ? thinDepth(p) : p.bedDepth;
  const hCarbon = zoneFor((h) => (bed(p, depth, inner, h).volume * 3600) / q >= p.ebct);
  const hLoad = zoneFor((h) => operatingPoint(p, depth, inner, h) >= Math.max(p.fanLoad * p.qMax, q));
  const cap = zoneMax(p, depth), h = Math.max(hCarbon, hLoad);
  if (h > cap) return null;
  const d = evaluate(p, depth, inner, h);
  d.zoneEbct = hCarbon; d.zoneLoad = hLoad; d.capped = false;
  d.autoDepth = autoD; d.autoInner = autoI;
  d.grown = { inner: 0, depth: 0 };
  d.sizedForRoom = true; d.fullSpeedRoom = true;
  d.fanSpeed = 1;
  d.fanCurve = { qMax: p.qMax, pMax: p.pMax };
  return d;
}
// As tall and wide as the printer allows. The bed is the deepest (most
// carbon) that still moves the room's air; if none does, the thin bed (most air).
function designMostAir(p, need) {
  const autoI = !(p.innerDiameter > 0), autoD = !(p.bedDepth > 0);
  const at = (depth) => {
    const cap = zoneMax(p, depth);
    let inner = autoI ? autoInner(p) : p.innerDiameter;
    if (autoI) while (inner + FIXED.depthStep <= innerMax(p) && evaluate(p, depth, inner + FIXED.depthStep, cap).fits.x) inner += FIXED.depthStep;
    return evaluate(p, depth, inner, cap);
  };
  let d = at(autoD ? thinDepth(p) : p.bedDepth);
  if (autoD && d.q >= 0.97 * need)
    for (let depth = d.depth + FIXED.depthStep; depth <= autoDepth(p) * 2; depth += FIXED.depthStep) {
      const e = at(depth);
      if (e.q < 0.97 * need || !e.fits.x) break;
      d = e;
    }
  d.zoneEbct = d.hZone; d.zoneLoad = d.hZone; d.capped = false;
  d.autoDepth = autoD; d.autoInner = autoI;
  d.grown = { inner: 0, depth: 0 };
  d.sizedForRoom = true; d.fullSpeedRoom = true; d.mostAir = true;
  d.fanSpeed = 1;
  d.fanCurve = { qMax: p.qMax, pMax: p.pMax };
  return d;
}
// Thin bed for full-speed recirculation: 5 granules, at least 10 mm. (Finer
// carbon does not help the flow here: resistance grows with depth ÷ size².)
export const thinDepth = (p) => Math.max(10, Math.ceil((5 * p.granule) / FIXED.depthStep) * FIXED.depthStep);

// Filter that holds the carbon you have, fan at full speed. Recirculating:
// a thin bed (many short passes); exhaust: the normal bed depth (one pass).
// Starts at the automatic inner diameter; widens it when the carbon would
// make the walls too tall, narrows it when the filter would be very short.
// If the carbon does not fit, the filter holds as much as fits.
function designForCarbon(p, kg) {
  const autoI = !(p.innerDiameter > 0), autoD = !(p.bedDepth > 0);
  const recirc = p.airPath !== "exhaust";
  const depth = autoD ? (recirc ? thinDepth(p) : autoDepth(p)) : p.bedDepth;
  let inner = autoI ? autoInner(p) : p.innerDiameter;
  const mass = (i, h) => evaluate(p, depth, i, h).carbonMass;
  const fitsX = (i) => evaluate(p, depth, i, FIXED.minZone).fits.x;
  const first = inner;
  if (autoI) {
    while (mass(inner, zoneMax(p, depth)) < kg && inner + FIXED.depthStep <= innerMax(p) && fitsX(inner + FIXED.depthStep)) inner += FIXED.depthStep;
    while (mass(inner, FIXED.minZone) > kg && inner - FIXED.depthStep >= 40) inner -= FIXED.depthStep;
  }
  const cap = zoneMax(p, depth);
  let h;
  if (mass(inner, cap) <= kg) h = cap;
  else if (mass(inner, FIXED.minZone) >= kg) h = FIXED.minZone;
  else {
    let lo = FIXED.minZone, hi = cap;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (mass(inner, mid) < kg) lo = mid; else hi = mid; }
    h = Math.floor(lo);
  }
  const d = evaluate(p, depth, inner, h);
  d.zoneEbct = 0; d.zoneLoad = 0; d.capped = false;
  d.autoDepth = autoD; d.autoInner = autoI;
  d.grown = { inner: 0, depth: 0 };
  d.sizedForCarbon = true; d.carbonGiven = kg; d.carbonShort = d.carbonMass < 0.97 * kg;
  // least carbon (same bed) at which this fan reaches the lowest comfortable working point
  const hMin = zoneFor((z) => operatingPoint(p, depth, inner, z) >= TARGETS.fanLoadMin * p.qMax);
  d.carbonForFan = hMin <= cap ? mass(inner, hMin) : Infinity;
  d.innerFrom = inner !== first ? first : 0;
  d.sizedForRoom = false; d.fullSpeedRoom = recirc && p.roomVolume > 0;
  d.fanSpeed = 1;
  d.fanCurve = { qMax: p.qMax, pMax: p.pMax };
  return d;
}

// Filter sized for the fan at full speed.
function designForFan(p) {
  const autoI = !(p.innerDiameter > 0), autoD = !(p.bedDepth > 0);
  let inner = autoI ? autoInner(p) : p.innerDiameter;
  let depth = autoD ? autoDepth(p) : p.bedDepth;
  const first = { inner, depth };
  const fitsX = (d, i) => evaluate(p, d, i, FIXED.minZone).fits.x;
  const tall = (d, i) => wallHeight(p, d, zoneHeights(p, d, i).h) > heightLimit(p);
  // A weak fan needs a large bed area to pass its air; with a deep bed that
  // area holds more carbon than the contact time needs (carbon ∝ depth² for
  // the same pressure). Take the depth, from thin to normal, with the least
  // carbon that still meets both targets and fits.
  if (autoD) {
    let best = null;
    for (let dep = thinDepth(p); dep <= depth; dep += FIXED.depthStep) {
      let i = inner;
      if (autoI) while (tall(dep, i) && i + FIXED.depthStep <= innerMax(p) && fitsX(dep, i + FIXED.depthStep)) i += FIXED.depthStep;
      if (tall(dep, i) || !fitsX(dep, i)) continue;
      const m = evaluate(p, dep, i, zoneHeights(p, dep, i).h).carbonMass;
      if (!best || m < best.m - 1e-9) best = { dep, i, m };
    }
    if (best) { depth = best.dep; inner = best.i; }
    first.depth = depth;
  }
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
  d.sizedForRoom = false;
  d.fanSpeed = 1;
  d.fanCurve = { qMax: p.qMax, pMax: p.pMax };
  return d;
}

// Room mode: size a filter for every preset fan and rank the ones that move
// enough air. The best is the one that meets the flow with the least carbon.
export function roomOptions(p) {
  const need = p.roomVolume * p.airChanges;
  const rows = FAN_PRESETS.map((f) => {
    const fan = presetFan(f.id);
    const q = { ...p, fanShape: fan.shape, fanSize: fan.size, holeSpacing: fan.holeSpacing, qMax: fan.qMax, pMax: fan.pMax, innerDiameter: 0 };
    const d = design(q);
    return { preset: f.id, fan, design: d, meets: d.q >= 0.995 * need, fits: d.fits.x && d.fits.z && d.fits.mesh };
  });
  // PC fans before duct fans, fans that need not run slower than speedMin first,
  // then least carbon, then the smaller fan
  const slow = (r) => (r.design.fanSpeed < TARGETS.speedMin ? 1 : 0), duct = (r) => (isDuct(r.preset) ? 1 : 0);
  const ok = rows.filter((r) => r.meets && r.fits)
    .sort((a, b) => duct(a) - duct(b) || slow(a) - slow(b) || a.design.carbonMass - b.design.carbonMass || a.fan.size - b.fan.size);
  return { need, rows, best: ok.length ? ok[0].preset : null };
}

function advice(p, d) {
  const n = [];
  const f1 = (x) => x.toFixed(1);
  if (!d.fits.x) n.push(["bad", `The filter is ${f1(Math.max(d.outerOD, d.lidX))} mm wide, more than your printer's ${Math.min(p.printerX, p.printerY)} mm. Use a shorter contact time, a smaller fan or a thinner bed.`]);
  const lim = isMesh(p) ? "the mesh height limit" : "your printer's height";
  if (d.grown.inner) n.push(["warn", `The inner diameter was widened (${d.grown.inner} → ${d.inner} mm) so the walls stay within ${lim}.`]);
  if (d.grown.depth) n.push(["warn", `The bed was made deeper (${d.grown.depth} → ${d.depth} mm) so the walls stay within ${lim}.`]);
  if (d.capped) n.push(["warn", `Height limited by ${lim}: the filter would need ${Math.round(wallHeight(p, d.depth, Math.max(d.zoneEbct, d.zoneLoad)))}+ mm tall walls for the targets, so it gives ${d.ebct.toFixed(2)} s contact time at ${Math.round(100 * d.fanLoad)} % fan flow instead.`]);
  if (d.fullSpeedRoom ? d.ebct < TARGETS.ebctMinPass : d.ebct < TARGETS.ebctMin) n.push(["warn", d.fullSpeedRoom
    ? `Each pass is only ${d.ebct.toFixed(3)} s in the carbon; below about ${TARGETS.ebctMinPass} s air may slip through a bed this thin. A smaller fan, or the slowed option, suits this room better.`
    : `Contact time ${d.ebct.toFixed(2)} s is short: commercial odour filters are rated at about 0.1 s, and below about ${TARGETS.ebctMin} s much of the vapour passes the carbon.`]);
  if (d.vInner > TARGETS.vInnerMax) n.push(["warn", `Air passes the inner face of the bed at ${d.vInner.toFixed(2)} m/s, faster than the ${TARGETS.vInnerMax} m/s aimed for. A taller or wider filter slows it.`]);
  if (d.sizedForCarbon && d.fanLoad < TARGETS.fanLoadMin) n.push(["warn", `${p.carbonKg} kg is too little carbon for this fan: the filter chokes it to ${Math.round(100 * d.fanLoad)} % of its free-air flow, near stall. ${Number.isFinite(d.carbonForFan) ? `It works comfortably from about ${d.carbonForFan.toFixed(1)} kg, or use a smaller fan.` : "Use a smaller fan."}`]);
  else if (!d.sizedForRoom && d.fanLoad < TARGETS.fanLoadMin) n.push(["warn", `The fan runs at ${Math.round(100 * d.fanLoad)} % of its free-air flow, close to stall where real fans move less than the line model predicts. A static-pressure fan suits this filter better.`]);
  if (d.gap >= p.granule * 0.75) n.push(["bad", `${isMesh(p) ? "Mesh" : "Grid"} openings of ${d.gap.toFixed(1)} mm are too wide for ${p.granule} mm carbon. Keep them at most half the smallest granule.`]);
  if (isMesh(p) && meshOpen(p) < 0.3) n.push(["warn", `This mesh is only ${Math.round(100 * meshOpen(p))} % open; fine meshes also clog with carbon dust.`]);
  if (d.sizedForCarbon) {
    n.push(["info", d.carbonShort
      ? `Your ${p.carbonKg} kg does not fit within ${isMesh(p) ? "the mesh height limit" : "your printer's height"}: the filter holds ${d.carbonMass.toFixed(2)} kg, the rest is a refill.`
      : `Sized to hold your ${p.carbonKg} kg of carbon (${d.fillVolume.toFixed(1)} L) in a ${d.depth} mm bed.`]);
  } else if (d.mostAir) {
    n.push(["info", `The room needs more air than this fan moves through a filter sized for contact time, so the filter is as tall and wide as your printer allows, with the deepest bed (${d.depth} mm) that still lets the fan move ${d.q >= 0.97 * d.qRequired ? "the room's air" : "the most air"}: ${Math.round(d.q)} m³/h. Per hour the air spends ${d.contactPerHour.toFixed(1)} s in the carbon; a second filter doubles that.`]);
  } else if (d.fullSpeedRoom) {
    n.push(["info", `Sized for the room with the fan at full speed: a thin bed (${d.depth} mm) lets it move ${Math.round(d.q)} m³/h, ${d.airChanges.toFixed(0)} air changes per hour at ${d.ebct.toFixed(2)} s each. Per hour that is ${d.contactPerHour.toFixed(1)} s in the carbon, the same as ${p.airChanges} changes at ${(d.contactPerHour / p.airChanges).toFixed(2)} s. Short passes use the carbon well; the carbon amount sets how long it lasts.`]);
  } else if (d.sizedForRoom) {
    n.push(["info", `Sized for the room (${Math.round(d.q * 10) / 10} m³/h): run the fan at about ${Math.round(100 * d.fanSpeed)} % speed, with PWM or a fan speed controller. At full speed it would push ${Math.round(d.fullSpeed.q)} m³/h through this filter, at only ${d.fullSpeed.ebct.toFixed(2)} s contact time.`]);
    if (d.fanSpeed < TARGETS.speedMin) n.push(["warn", `${Math.round(100 * d.fanSpeed)} % speed is slower than many PC fans run reliably (they often stop at 20–30 %). A smaller fan suits this room better, or let it run faster for more air changes.`]);
  }
  if (d.qRequired > 0 && d.q < 0.995 * d.qRequired) n.push(["warn", `The fan moves ${Math.round(d.q)} m³/h through this filter; the room needs ${Math.round(d.qRequired)} m³/h for ${p.airChanges} air changes per hour.`]);
  return n;
}
