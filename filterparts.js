// Activated carbon filter designer — printable parts.
// SPDX-License-Identifier: MIT
//
// Printed wave-lattice walls ("lattice"), three parts:
//  - Outer grid: wave-lattice tube with a closed floor (the filter's base)
//    and a low ring on the floor that locates the inner grid.
//  - Inner grid: wave-lattice tube, open at both ends, standing on the floor.
//  - Lid (below).
//
// Ready-made wire mesh ("mesh"), four parts; the mesh is cut, rolled into two
// tubes and glued into slots:
//  - Base: floor with two slots, one per mesh tube.
//  - Outer and inner top ring: one slot each, pushed onto the top of each
//    mesh tube separately (easy to place). The wall on the air side runs down
//    the whole closed band, so air cannot reach the settling gap under the lid
//    without passing the carbon. Printed upside down: a slot that opens
//    downwards cannot be printed the right way up without supports.
//  - Lid (below).
//
// Lid: a plate that closes the carbon ring. Two grooves underneath take the
// top of both grids or both top rings (with a gasket), a hole leads into the
// inner tube, and on top sits a square fan frame (plenum with four pilot
// holes) or a round collar for a duct or inline fan.
//
// All parts print without supports in the orientation they are returned in.
// `wt` is wavetube.js, `wasm` the initialised manifold-3d module, `p` the
// inputs and `d` the result of filtercalc.design().

import { FIXED } from "./filtercalc.js";

const TAU = 2 * Math.PI;

export const PART_LABELS = {
  outer: "Outer grid", inner: "Inner grid", base: "Base", outerRing: "Outer top ring", innerRing: "Inner top ring", lid: "Lid",
};

export function gridParams(p, d, which) {
  const base = {
    lineWidth: p.lineWidth, maxGap: d.gap, wavesPerCm: p.wavesPerCm, bandHeight: p.bandHeight,
    topSolid: d.topBand, topInset: FIXED.topInset, pointsPerWave: p.pointsPerWave || 32,
  };
  return which === "outer"
    ? { ...base, outerDiameter: d.outerOD, height: d.height, bottomSolid: FIXED.bottomSolid, floor: FIXED.floor }
    : { ...base, outerDiameter: d.inner, height: d.height - FIXED.floor, bottomSolid: FIXED.bottomSolid - FIXED.floor, floor: 0 };
}

// Where each part sits in the assembled filter: lift (mm) and whether it is
// turned upside down from its print orientation.
export function placement(p, d) {
  const lid = { z: d.height - FIXED.groove, flip: false };
  if (d.wall !== "mesh") return { outer: { z: 0, flip: false }, inner: { z: FIXED.floor, flip: false }, lid };
  return { base: { z: 0, flip: false }, outerRing: { z: d.height, flip: true }, innerRing: { z: d.height, flip: true }, lid };
}

export function buildParts(wasm, wt, p, d) {
  const { Manifold, CrossSection } = wasm;
  const trash = [];
  const keep = (o) => (trash.push(o), o);
  const seg = (r) => Math.max(64, Math.ceil(TAU * r / 1.0));    // ≤ 1 mm chords
  const circle = (r) => keep(CrossSection.circle(r, seg(r)));
  const annulus = (ri, ro) => keep(circle(ro).subtract(circle(ri)));
  const lift = (m, z) => keep(keep(m).translate([0, 0, z]));
  // solid of revolution from [r0, r1, z0, z1] rectangles of the profile
  const revolve = (rects, rMax) => {
    const cs = keep(CrossSection.union(rects.map(([r0, r1, z0, z1]) => keep(CrossSection.square([r1 - r0, z1 - z0]).translate([r0, z0])))));
    return Manifold.revolve(cs, seg(rMax));
  };
  const out = {};

  if (d.wall !== "mesh") {
    // ---- printed grids ----
    const outerG = wt.build(wasm, gridParams(p, d, "outer"));
    const innerG = wt.build(wasm, gridParams(p, d, "inner"));
    const r0 = d.inner / 2 + FIXED.clearance;
    const socket = lift(annulus(r0, r0 + FIXED.socketWall).extrude(FIXED.socketHeight), FIXED.floor);
    out.outer = { mesh: Manifold.union([outerG.tube, socket]), lattice: outerG.stats };
    outerG.tube.delete();
    out.inner = { mesh: innerG.tube, lattice: innerG.stats };
  } else {
    // ---- mesh: base and top rings ----
    const m = d.mesh, F = FIXED.meshFloor, s = FIXED.slotDepth, C = FIXED.ringCeiling, band = d.topBand;
    const [oa, ob] = m.outerSlot, [ia, ib] = m.innerSlot, [oR0, oR1] = m.outerRing, [iR0, iR1] = m.innerRing;
    out.base = { mesh: revolve([
      [0, oR1, 0, F],                                         // floor
      [oR0, oa, F - 0.01, F + s], [ob, oR1, F - 0.01, F + s], // outer slot walls
      [iR0, ia, F - 0.01, F + s], [ib, iR1, F - 0.01, F + s], // inner slot walls
    ], oR1) };
    // print orientation: ceiling on the bed, walls up. Tall wall on the air side.
    out.outerRing = { mesh: revolve([
      [oR0, oR1, 0, C],
      [oR0, oa, C - 0.01, C + s],                             // carbon side: slot depth
      [ob, oR1, C - 0.01, C + band],                          // air side: whole closed band
    ], oR1) };
    out.innerRing = { mesh: revolve([
      [iR0, iR1, 0, C],
      [iR0, ia, C - 0.01, C + band],                          // air side (inside): whole closed band
      [ib, iR1, C - 0.01, C + s],                             // carbon side: slot depth
    ], iR1) };
  }

  // ---- lid ----
  const T = FIXED.plate, round = p.fanShape === "round";
  const holeR = Math.min(d.innerGroove[0] - FIXED.lidWall / 2, round ? d.collarR : Infinity);
  let foot = circle(d.plateR);
  if (round) foot = keep(foot.add(circle(d.collarR + FIXED.lidWall)));
  else foot = keep(foot.add(keep(CrossSection.square([p.fanSize, p.fanSize], true))));
  const parts = [keep(foot.extrude(T))];
  if (round) {
    parts.push(lift(annulus(d.collarR, d.collarR + FIXED.lidWall).extrude(FIXED.collar), T));
  } else {
    const frame = keep(keep(CrossSection.square([p.fanSize, p.fanSize], true)).subtract(circle(p.fanSize / 2 - 2)));
    parts.push(lift(frame.extrude(FIXED.plenum), T));
  }
  const lid = keep(Manifold.union(parts));
  const cuts = [
    lift(annulus(...d.outerGroove).extrude(FIXED.groove), -0.01),
    lift(annulus(...d.innerGroove).extrude(FIXED.groove), -0.01),
    lift(circle(holeR).extrude(T + 0.02), -0.01),
  ];
  if (!round) {
    const s = p.holeSpacing / 2, depth = FIXED.plenum - 1;
    for (const [x, y] of [[s, s], [-s, s], [s, -s], [-s, -s]])
      cuts.push(lift(circle(FIXED.pilotHole / 2).extrude(depth + 0.01), T + FIXED.plenum - depth));
  }
  out.lid = { mesh: lid.subtract(keep(Manifold.union(cuts))), holeR };
  for (const o of trash) o.delete();

  for (const v of Object.values(out)) {
    const m = v.mesh;
    v.stats = { volume: m.volume(), triangles: m.numTri(), genus: m.genus(), status: m.status(), bbox: m.boundingBox(), lattice: v.lattice, holeR: v.holeR };
  }
  return out;
}
