// Activated carbon filter designer — filament and print-time estimate.
// SPDX-License-Identifier: MIT
//
// A rough slicer: the part is cut every `step` mm. In each cut, a skin of
// WALL_LINES line widths and the layers within TOP / BOTTOM layers of a
// horizontal surface print solid; the rest at the infill density. The
// wave-lattice zone of the grids is all thin strips and prints solid, but a
// strip narrower than two lines is printed as two lines (more plastic with a
// large nozzle). Print time = plastic ÷ an effective flow, limited both by
// the hotend (max volumetric speed) and by the print speed for the line
// size; curvy lattice paths print slower.
// The constants are fitted to OrcaSlicer 2.5 estimates (Flashforge
// Adventurer 5M profile, PETG, 2 walls, 15 % infill, layer = nozzle / 2, at
// 0.4, 0.6 and 0.8 mm nozzles and 12 and 24 mm³/s); see test/print-check.mjs.

export const NOZZLES = [0.4, 0.6, 0.8];
export const PRINT = {
  density: 1.27,          // g/cm³, PETG
  filament: 1.75,         // mm
  lineFactor: 1.08,       // line width ÷ nozzle
  wallLines: 2,
  topLayers: 5, bottomLayers: 3,
  infill: 0.15,
  speedSolid: 0,          // mm³/s per mm² of nozzle² (fitted below)
  speedLattice: 0,
  eff: 0,                 // share of the hotend's max flow reached on average
  sharp: 1,               // how sharply the two limits combine (1 = harmonic sum)
  latticeFill: 0.9,       // lattice zone: plastic ÷ solid volume (strips overlap at crossings)
};
// fitted (test/print-check.mjs)
Object.assign(PRINT, { speedSolid: 66, speedLattice: 56, eff: 0.94, sharp: 2 });

// Plastic (mm³) for one part. lattice: { z0, z1 } of the wave-lattice zone
// and the strip width, or null.
export function printedVolume(wasm, mesh, nozzle, lattice) {
  const lw = PRINT.lineFactor * nozzle, layer = nozzle / 2;
  const wall = PRINT.wallLines * lw, tTop = PRINT.topLayers * layer, tBot = PRINT.bottomLayers * layer;
  const bb = mesh.boundingBox(), zA = bb.min[2], zB = bb.max[2];
  const trash = [];
  const keep = (o) => (trash.push(o), o);
  const cut = (z) => (z <= zA || z >= zB ? null : keep(mesh.slice(z)));
  const solidPart = (z0, z1) => {
    // plastic between z0 and z1, slicing every step
    const n = Math.max(2, Math.ceil((z1 - z0) / Math.min(1.0, Math.max(layer, (z1 - z0) / 60))));
    const dz = (z1 - z0) / n;
    let v = 0;
    for (let i = 0; i < n; i++) {
      const z = z0 + (i + 0.5) * dz;
      const s = cut(z);
      if (!s) continue;
      const a = s.area();
      if (a <= 0) continue;
      let inner = keep(s.offset(-wall, "Square"));
      const up = cut(z + tTop), down = cut(z - tBot);
      inner = up && down ? keep(keep(inner.intersect(keep(up.offset(-wall, "Square")))).intersect(keep(down.offset(-wall, "Square")))) : null;
      const ai = inner ? inner.area() : 0;
      v += (a - (1 - PRINT.infill) * ai) * dz;
    }
    return v;
  };
  let v;
  if (lattice) {
    // solid bands by slicing; the lattice zone from the remaining volume
    const bands = solidPart(zA, lattice.z0) + solidPart(lattice.z1, zB);
    const bandSolid = sliceVolume(mesh, zA, lattice.z0, keep) + sliceVolume(mesh, lattice.z1, zB, keep);
    const zone = mesh.volume() - bandSolid;
    const two = 2 * lw * 0.85;                                   // narrowest two-line strip
    v = bands + zone * PRINT.latticeFill * Math.max(1, two / lattice.strip);
  } else v = solidPart(zA, zB);
  for (const o of trash) o.delete();
  return v;
}

function sliceVolume(mesh, z0, z1, keep) {
  if (z1 <= z0) return 0;
  const n = Math.max(2, Math.ceil(z1 - z0)), dz = (z1 - z0) / n;
  let v = 0;
  for (let i = 0; i < n; i++) v += keep(mesh.slice(z0 + (i + 0.5) * dz)).area() * dz;
  return v;
}

// Print time (s) for `volume` mm³ of plastic.
export function printTime(volume, nozzle, maxFlow, lattice) {
  const speedFlow = (lattice ? PRINT.speedLattice : PRINT.speedSolid) * nozzle * nozzle;
  const k = PRINT.sharp;
  const flow = ((PRINT.eff * maxFlow) ** -k + speedFlow ** -k) ** (-1 / k);
  return volume / flow;
}

export const grams = (volume) => (volume / 1000) * PRINT.density;
export const metres = (volume) => volume / (Math.PI * (PRINT.filament / 2) ** 2) / 1000;
