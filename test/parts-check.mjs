// Build the parts in Node and check they are single clean solids of the expected size.
import { readFileSync } from "node:fs";
import Module from "../vendor/manifold.js";
import * as WT from "../wavetube.js";
import * as C from "../filtercalc.js";
import { buildParts } from "../filterparts.js";
const wasm = await Module({ wasmBinary: readFileSync(new URL("../vendor/manifold.wasm", import.meta.url)) });
wasm.setup();
const pick = (id) => { const f = C.presetFan(id); return { fanSize: f.size, holeSpacing: f.holeSpacing, qMax: f.qMax, pMax: f.pMax }; };
const D = { ...C.DEFAULTS, pointsPerWave: 24 };
const cases = {
  default: D,
  fan80air: { ...D, ...pick("80-air") },
  round100: { ...D, fanShape: "round", fanSize: 100, qMax: 187, pMax: 250 },
  small: { ...D, ebct: 0.05, fanLoad: 0.3, ...pick("80-sp") },
  mesh: { ...D, wall: "mesh" },
  meshRound: { ...D, wall: "mesh", fanShape: "round", fanSize: 100, qMax: 187, pMax: 250, meshWire: 0.5, meshAperture: 1.5 },
};
const F = C.FIXED;
function expected(d) {
  if (d.wall !== "mesh") return { outer: [d.outerOD, d.height], inner: [d.inner, d.height - F.floor], lid: [d.lidX, d.lidZ] };
  const m = d.mesh;
  const T = F.meshLid, oR0 = m.outerRing[0];
  return { base: [2 * m.outerRing[1], F.meshFloor + F.slotDepth], outerLid: [2 * m.outerRing[1], T + d.topBand],
    innerLid: [2 * (oR0 + T - F.seatLand - F.clearance), T + d.topBand], fanHolder: [d.holder.width, d.holder.height] };
}
let bad = 0;
for (const [name, p] of Object.entries(cases)) {
  const d = C.design(p);
  const t0 = performance.now();
  const parts = buildParts(wasm, WT, p, d);
  console.log(`${name}: ${d.wall} OD ${d.outerOD.toFixed(1)} inner ${d.inner} H ${d.height} band ${d.topBand} — ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  const exp = expected(d);
  if (Object.keys(exp).join() !== Object.keys(parts).join()) { bad++; console.log("  BAD part list", Object.keys(parts)); }
  for (const [k, part] of Object.entries(parts)) {
    const shells = part.mesh.decompose(); const n = shells.length; shells.forEach((x) => x.delete());
    const s = part.stats, b = s.bbox, w = b.max[0] - b.min[0], h = b.max[2] - b.min[2];
    const ok = n === 1 && s.status === "NoError" && s.genus >= 0 && Math.abs(w - exp[k][0]) < 0.6 && Math.abs(h - exp[k][1]) < 0.01 && Math.abs(b.min[2]) < 0.001;
    if (!ok) bad++;
    console.log(`  ${k.padEnd(9)} ${ok ? "ok " : "BAD"} ${s.status} shells ${n} genus ${s.genus} bbox ${w.toFixed(1)} × ${h.toFixed(1)} (expect ${exp[k][0].toFixed(1)} × ${exp[k][1].toFixed(1)}) vol ${(s.volume / 1000).toFixed(1)} cm³ tris ${s.triangles}${s.lattice ? ` open ${(100 * s.lattice.openFraction).toFixed(0)} % bridge ${s.lattice.bridgeSpanMax.toFixed(1)}` : ""}`);
    part.mesh.delete();
  }
}
process.exit(bad ? 1 : 0);
