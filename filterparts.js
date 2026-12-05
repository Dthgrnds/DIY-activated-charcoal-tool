// Activated carbon filter designer — printable parts.
// SPDX-License-Identifier: MIT
//
// Walls, one of:
//  - Printed wave-lattice grids ("lattice"):
//    - Outer grid: wave-lattice tube with a closed floor (the filter's base)
//      and a low ring on the floor that locates the inner grid.
//    - Inner grid: wave-lattice tube, open at both ends, on the floor.
//  - Ready-made wire mesh ("mesh"), cut, rolled into two tubes and glued into
//    slots:
//    - Base: floor with two slots, one per mesh tube.
//
// Lid, three parts for both wall types:
//  - Outer lid ring: a slot over the top of the outer grid or mesh. Its inner
//    edge is a 45° conical seat.
//  - Inner lid ring: a plate over the whole carbon ring with the slot for the
//    inner grid or mesh and the opening to the fan. Its 45° outer edge drops
//    into the outer ring's seat, which centres and seals it (gasket tape);
//    the tops of both rings are flush.
//    With mesh, the wall on the air side of each slot runs down the whole
//    closed band, so air cannot reach the settling gap without passing the
//    carbon (printed grids have that band themselves).
//    Both rings print upside down, top face on the bed: a slot that opens
//    downwards cannot be printed the right way up without supports.
//  - Fan holder: flat plate with square walls the fan slots into; the fan
//    rests on four corner posts (pilot holes) so air spreads to the whole
//    fan. A round fan gets a collar instead. Four 1.75 mm filament pins
//    locate it on the inner lid ring.
//
// Every part has a flat face on the bed and prints without supports in the
// orientation it is returned in.
// `wt` is wavetube.js, `wasm` the initialised manifold-3d module, `p` the
// inputs and `d` the result of filtercalc.design().

import { FIXED } from "./filtercalc.js";

const TAU = 2 * Math.PI;

export const PART_LABELS = {
  outer: "Outer grid", inner: "Inner grid", base: "Base",
  outerLid: "Outer lid ring", innerLid: "Inner lid ring", fanHolder: "Fan holder",
};
export const partKeys = (d) => (d.wall === "mesh" ? ["base"] : ["outer", "inner"]).concat(["outerLid", "innerLid", "fanHolder"]);

export function gridParams(p, d, which) {
  const base = {
    lineWidth: p.lineWidth, maxGap: d.gap, wavesPerCm: p.wavesPerCm, bandHeight: p.bandHeight,
    topSolid: d.topBand, topInset: FIXED.topInset, pointsPerWave: p.pointsPerWave || 32,
  };
  return which === "outer"
    ? { ...base, outerDiameter: d.outerOD, height: d.height, bottomSolid: FIXED.bottomSolid, floor: FIXED.floor }
    : { ...base, outerDiameter: d.inner, height: d.height - FIXED.floor, bottomSolid: FIXED.bottomSolid - FIXED.floor, floor: 0 };
}

// The wave-lattice zone of a grid in its print orientation (for printest.js),
// or null for a solid part.
export function latticeZone(p, d, key) {
  if (d.wall === "mesh" || (key !== "outer" && key !== "inner")) return null;
  const g = gridParams(p, d, key);
  return { z0: g.bottomSolid, z1: g.height - g.topSolid, strip: p.lineWidth };
}

// Where each part sits in the assembled filter: lift (mm) and whether it is
// turned upside down from its print orientation.
export function placement(p, d) {
  const lids = { outerLid: { z: d.lidTop, flip: true }, innerLid: { z: d.lidTop, flip: true }, fanHolder: { z: d.lidTop, flip: false } };
  return d.wall === "mesh"
    ? { base: { z: 0, flip: false }, ...lids }
    : { outer: { z: 0, flip: false }, inner: { z: FIXED.floor, flip: false }, ...lids };
}

export function buildParts(wasm, wt, p, d) {
  const { Manifold, CrossSection } = wasm;
  const trash = [];
  const keep = (o) => (trash.push(o), o);
  const seg = (r) => Math.max(64, Math.ceil(TAU * r / 1.0));    // ≤ 1 mm chords
  const circle = (r) => keep(CrossSection.circle(r, seg(r)));
  const annulus = (ri, ro) => keep(circle(ro).subtract(circle(ri)));
  const lift = (m, z) => keep(keep(m).translate([0, 0, z]));
  const union = (list) => keep(Manifold.union(list.map(keep)));
  // solid of revolution from [r0, r1, z0, z1] rectangles and [[r, z], ...] polygons
  const revolve = (rects, rMax, polys = []) => {
    const cs = keep(CrossSection.union([
      ...rects.map(([r0, r1, z0, z1]) => keep(CrossSection.square([r1 - r0, z1 - z0]).translate([r0, z0]))),
      ...polys.map((pts) => keep(new CrossSection([pts]))),
    ]));
    return Manifold.revolve(cs, seg(rMax));
  };
  const wl = d.walls, out = {};
  const [oa, ob] = wl.outerSlot, [ia, ib] = wl.innerSlot, [oR0, oR1] = wl.outerRing, [iR0, iR1] = wl.innerRing;

  // ---- walls ----
  if (d.wall !== "mesh") {
    const outerG = wt.build(wasm, gridParams(p, d, "outer"));
    const innerG = wt.build(wasm, gridParams(p, d, "inner"));
    const r0 = d.inner / 2 + FIXED.clearance;
    const socket = lift(annulus(r0, r0 + FIXED.socketWall).extrude(FIXED.socketHeight), FIXED.floor);
    out.outer = { mesh: Manifold.union([outerG.tube, socket]), lattice: outerG.stats };
    outerG.tube.delete();
    out.inner = { mesh: innerG.tube, lattice: innerG.stats };
  } else {
    const F = FIXED.meshFloor, s = FIXED.slotDepth;
    out.base = { mesh: revolve([
      [0, oR1, 0, F],                                         // floor
      [oR0, oa, F, F + s], [ob, oR1, F, F + s],               // outer slot walls
      [iR0, ia, F, F + s], [ib, iR1, F, F + s],               // inner slot walls
    ], oR1) };
  }

  // ---- lid rings, print orientation: top face on the bed (z = 0), walls up ----
  // The seat: below a vertical land L at the top face (no knife edge), the
  // outer ring's opening narrows at 45° to oR0 at its underside; the inner
  // ring's edge follows it, c smaller.
  const T = FIXED.meshLid, c = FIXED.clearance, h = d.holder, L = FIXED.seatLand, rTop = oR0 + T - L;
  const slot = d.lidSlot, air = d.lidAir;
  const pinHoles = (m) => {
    const cut = [];
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      cut.push(lift(circle(FIXED.pin / 2).extrude(FIXED.pinDepth + 0.01), -0.01).translate([h.pinR * Math.cos(a), h.pinR * Math.sin(a), 0]));
    }
    return m.subtract(union(cut));
  };
  out.outerLid = { mesh: revolve([
    [oR0, oa, T, T + slot],                                   // carbon side: slot depth
    [ob, oR1, T, T + air],                                    // air side (outside)
  ], oR1, [[[rTop, 0], [oR1, 0], [oR1, T], [oR0, T], [rTop, L]]]) };
  out.innerLid = { mesh: pinHoles(keep(revolve([
    [iR0, ia, T, T + air],                                    // air side (inside)
    [ib, iR1, T, T + slot],                                   // carbon side: slot depth
  ], rTop, [[[iR0, 0], [rTop - c, 0], [rTop - c, L], [oR0 - c, T], [iR0, T]]]))) };

  // ---- fan holder, upright: plate on the bed ----
  const P = FIXED.holderPlate;
  let holder;
  if (h.round) {
    holder = union([
      keep(circle(h.plateR).subtract(circle(h.holeR))).extrude(P),
      keep(annulus(h.collarR, h.collarR + FIXED.lidWall).extrude(FIXED.collar)).translate([0, 0, P - 0.01]),
    ]);
  } else {
    const sq = (a) => keep(CrossSection.square([a, a], true));
    const wallH = FIXED.plenum + FIXED.fanPocket, postW = h.pocket / 2 - h.postIn;
    const posts = [];
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const cx = sx * (h.postIn + postW / 2), cy = sy * (h.postIn + postW / 2);
      posts.push(keep(sq(postW + 0.02).extrude(FIXED.plenum + 0.01)).translate([cx, cy, P - 0.01]));
    }
    holder = union([
      keep(sq(h.side).subtract(circle(h.holeR))).extrude(P),
      keep(keep(sq(h.side).subtract(sq(h.pocket))).extrude(wallH + 0.01)).translate([0, 0, P - 0.01]),
      ...posts,
    ]);
    const sp = p.holeSpacing / 2, depth = FIXED.plenum - 1, cut = [];
    for (const [x, y] of [[sp, sp], [-sp, sp], [sp, -sp], [-sp, -sp]])
      cut.push(lift(circle(FIXED.pilotHole / 2).extrude(depth + 0.01), P + FIXED.plenum - depth).translate([x, y, 0]));
    holder = keep(holder.subtract(union(cut)));
  }
  out.fanHolder = { mesh: pinHoles(holder) };

  for (const o of trash) o.delete();
  for (const v of Object.values(out)) {
    const m = v.mesh;
    v.stats = { volume: m.volume(), triangles: m.numTri(), genus: m.genus(), status: m.status(), bbox: m.boundingBox(), lattice: v.lattice };
  }
  return out;
}
