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
//  - Outer lid: a ring with one slot, glued onto the top of the outer tube.
//    Its inner edge is a 45° conical seat.
//  - Inner lid: a plate over the whole carbon ring with the slot for the
//    inner tube and the opening to the fan. Its 45° outer edge drops into the
//    outer lid's seat, which centres and seals it (gasket tape); the tops of
//    both lids are flush.
//    On both lids the wall on the air side of the slot runs down the whole
//    closed band, so air cannot reach the settling gap without passing the
//    carbon. Both print upside down, top face on the bed: a slot that opens
//    downwards cannot be printed the right way up without supports.
//  - Fan holder: flat plate, plenum frame and square walls the fan slots
//    into (or a round collar); four 1.75 mm filament pins locate it on the
//    inner lid.
//
// Lattice lid: a plate that closes the carbon ring. Two grooves underneath take the
// top rings of both grids (with a gasket), a hole leads into the
// inner tube, and on top sits a square fan frame (plenum with four pilot
// holes) or a round collar for a duct or inline fan.
//
// All parts print without supports in the orientation they are returned in.
// `wt` is wavetube.js, `wasm` the initialised manifold-3d module, `p` the
// inputs and `d` the result of filtercalc.design().

import { FIXED } from "./filtercalc.js";

const TAU = 2 * Math.PI;

export const PART_LABELS = {
  outer: "Outer grid", inner: "Inner grid", lid: "Lid", base: "Base", outerLid: "Outer lid", innerLid: "Inner lid", fanHolder: "Fan holder",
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
  return { base: { z: 0, flip: false }, outerLid: { z: d.height, flip: true }, innerLid: { z: d.height, flip: true }, fanHolder: { z: d.height, flip: false } };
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
  // ... and polygons [[r, z], ...] (for the 45° seats)
  const revolve = (rects, rMax, polys = []) => {
    const cs = keep(CrossSection.union([
      ...rects.map(([r0, r1, z0, z1]) => keep(CrossSection.square([r1 - r0, z1 - z0]).translate([r0, z0]))),
      ...polys.map((pts) => keep(new CrossSection([pts]))),
    ]));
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
    // ---- mesh: base, outer and inner lid, fan holder ----
    const m = d.mesh, F = FIXED.meshFloor, s = FIXED.slotDepth, band = d.topBand;
    const [oa, ob] = m.outerSlot, [ia, ib] = m.innerSlot, [oR0, oR1] = m.outerRing, [iR0, iR1] = m.innerRing;
    out.base = { mesh: revolve([
      [0, oR1, 0, F],                                         // floor
      [oR0, oa, F - 0.01, F + s], [ob, oR1, F - 0.01, F + s], // outer slot walls
      [iR0, ia, F - 0.01, F + s], [ib, iR1, F - 0.01, F + s], // inner slot walls
    ], oR1) };
    // Lids in print orientation: top face on the bed (z = 0), walls up.
    // The seat: below a vertical land L at the top face (no knife edge), the
    // outer lid's opening narrows at 45° to oR0 at its underside; the inner
    // lid's edge follows it, c smaller.
    const T = FIXED.meshLid, c = FIXED.clearance, h = d.holder, L = FIXED.seatLand, rTop = oR0 + T - L;
    const pinHoles = (m) => {
      const cut = [];
      for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + (k * Math.PI) / 2;
        cut.push(lift(circle(FIXED.pin / 2).extrude(FIXED.pinDepth + 0.01), -0.01).translate([h.pinR * Math.cos(a), h.pinR * Math.sin(a), 0]));
      }
      cut.forEach(keep);
      return m.subtract(keep(Manifold.union(cut)));
    };
    out.outerLid = { mesh: revolve([
      [oR0, oa, T, T + s],                                    // carbon side: slot depth
      [ob, oR1, T, T + band],                                 // air side: whole closed band
    ], oR1, [[[rTop, 0], [oR1, 0], [oR1, T], [oR0, T], [rTop, L]]]) };
    const innerLid = keep(revolve([
      [iR0, ia, T, T + band],                                 // air side (inside): whole closed band
      [ib, iR1, T, T + s],                                    // carbon side: slot depth
    ], rTop, [[[iR0, 0], [rTop - c, 0], [rTop - c, L], [oR0 - c, T], [iR0, T]]]));
    out.innerLid = { mesh: pinHoles(innerLid) };

    // fan holder, upright: plate on the bed
    const P = FIXED.holderPlate;
    const parts = [];
    if (h.round) {
      parts.push(keep(keep(circle(h.plateR).subtract(circle(h.holeR))).extrude(P)));
      parts.push(lift(annulus(h.collarR, h.collarR + FIXED.lidWall).extrude(FIXED.collar), P - 0.01));
    } else {
      const sq = (a) => keep(CrossSection.square([a, a], true));
      parts.push(keep(keep(sq(h.side).subtract(circle(h.holeR))).extrude(P)));
      parts.push(lift(keep(sq(h.side).subtract(circle(p.fanSize / 2 - 2))).extrude(FIXED.plenum + 0.01), P - 0.01));
      parts.push(lift(keep(sq(h.side).subtract(sq(h.pocket))).extrude(FIXED.fanPocket + 0.01), P + FIXED.plenum - 0.01));
    }
    let holder = keep(Manifold.union(parts));
    if (!h.round) {
      const sp = p.holeSpacing / 2, depth = FIXED.plenum - 1, cut = [];
      for (const [x, y] of [[sp, sp], [-sp, sp], [sp, -sp], [-sp, -sp]])
        cut.push(lift(circle(FIXED.pilotHole / 2).extrude(depth + 0.01), P + FIXED.plenum - depth).translate([x, y, 0]));
      cut.forEach(keep);
      holder = keep(holder.subtract(keep(Manifold.union(cut))));
    }
    out.fanHolder = { mesh: pinHoles(holder) };
  }
  if (d.wall === "mesh") return finish(out, trash);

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
  return finish(out, trash);
}

function finish(out, trash) {
  for (const o of trash) o.delete();
  for (const v of Object.values(out)) {
    const m = v.mesh;
    v.stats = { volume: m.volume(), triangles: m.numTri(), genus: m.genus(), status: m.status(), bbox: m.boundingBox(), lattice: v.lattice, holeR: v.holeR };
  }
  return out;
}
