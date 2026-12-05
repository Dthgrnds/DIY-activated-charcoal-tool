// Activated carbon filter designer — printable parts.
// SPDX-License-Identifier: MIT
//
// Three parts, all printed upright as they sit in the filter, no supports:
//  - Outer grid: wave-lattice tube with a closed floor (the filter's base)
//    and a low ring on the floor that locates the inner grid.
//  - Inner grid: wave-lattice tube, open at both ends, standing on the floor.
//  - Lid: a plate that closes the carbon ring. Two grooves underneath take the
//    top rings of both grids (with a gasket), a hole leads into the inner
//    grid, and on top sits a square fan frame (plenum with four pilot holes)
//    or a round collar for a duct or inline fan.
//
// `wt` is wavetube.js, `wasm` the initialised manifold-3d module, `p` the
// inputs and `d` the result of filtercalc.design().

import { FIXED } from "./filtercalc.js";

const TAU = 2 * Math.PI;

export function gridParams(p, d, which) {
  const base = {
    lineWidth: p.lineWidth, maxGap: d.gap, wavesPerCm: p.wavesPerCm, bandHeight: p.bandHeight,
    topSolid: d.topBand, topInset: FIXED.topInset, pointsPerWave: p.pointsPerWave || 32,
  };
  return which === "outer"
    ? { ...base, outerDiameter: d.outerOD, height: d.height, bottomSolid: FIXED.bottomSolid, floor: FIXED.floor }
    : { ...base, outerDiameter: d.inner, height: d.height - FIXED.floor, bottomSolid: FIXED.bottomSolid - FIXED.floor, floor: 0 };
}

export function buildParts(wasm, wt, p, d) {
  const { Manifold, CrossSection } = wasm;
  const trash = [];
  const keep = (o) => (trash.push(o), o);
  const seg = (r) => Math.max(64, Math.ceil(TAU * r / 1.0));    // ≤ 1 mm chords
  const circle = (r) => keep(CrossSection.circle(r, seg(r)));
  const annulus = (ri, ro) => keep(circle(ro).subtract(circle(ri)));

  // ---- grids ----
  const outerG = wt.build(wasm, gridParams(p, d, "outer"));
  const innerG = wt.build(wasm, gridParams(p, d, "inner"));
  const r0 = d.inner / 2 + FIXED.clearance;
  const socket = keep(annulus(r0, r0 + FIXED.socketWall).extrude(FIXED.socketHeight)).translate([0, 0, FIXED.floor]);
  const outer = Manifold.union([outerG.tube, socket]);
  socket.delete(); outerG.tube.delete();

  // ---- lid ----
  const T = FIXED.plate, round = p.fanShape === "round";
  const holeR = Math.min(d.innerGroove[0] - FIXED.lidWall / 2, round ? d.collarR : Infinity);
  let foot = circle(d.plateR);
  if (round) foot = keep(foot.add(circle(d.collarR + FIXED.lidWall)));
  else foot = keep(foot.add(keep(CrossSection.square([p.fanSize, p.fanSize], true))));
  const lift = (m, z) => keep(keep(m).translate([0, 0, z]));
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
  const cutAll = keep(Manifold.union(cuts));
  const lidOut = lid.subtract(cutAll);
  for (const o of trash) o.delete();

  const info = (m) => ({ volume: m.volume(), triangles: m.numTri(), genus: m.genus(), status: m.status(), bbox: m.boundingBox() });
  return {
    outer: { mesh: outer, stats: { ...info(outer), lattice: outerG.stats } },
    inner: { mesh: innerG.tube, stats: { ...info(innerG.tube), lattice: innerG.stats } },
    lid: { mesh: lidOut, stats: { ...info(lidOut), holeR } },
  };
}
