// Build the parts in Node and check they are clean solids of the expected size.
import { readFileSync } from "node:fs";
import Module from "../vendor/manifold.js";
import * as WT from "../wavetube.js";
import * as C from "../filtercalc.js";
import { buildParts } from "../filterparts.js";
const wasm = await Module({ wasmBinary: readFileSync(new URL("../vendor/manifold.wasm", import.meta.url)) });
wasm.setup();
const cases = {
  default: { ...C.DEFAULTS },
  fan80air: { ...C.DEFAULTS, ...pick("80-air") },
  round100: { ...C.DEFAULTS, fanShape: "round", fanSize: 100, qMax: 187, pMax: 250 },
  small: { ...C.DEFAULTS, ebct: 0.05, fanLoad: 0.3, ...pick("80-sp") },
};
function pick(id) { const f = C.presetFan(id); return { fanSize: f.size, holeSpacing: f.holeSpacing, qMax: f.qMax, pMax: f.pMax }; }
let bad = 0;
for (const [name, p] of Object.entries(cases)) {
  const d = C.design(p);
  const t0 = performance.now();
  const parts = buildParts(wasm, WT, p, d);
  const ms = performance.now() - t0;
  console.log(`${name}: OD ${d.outerOD} inner ${d.inner} H ${d.height} band ${d.topBand} — ${(ms / 1000).toFixed(1)} s`);
  const expect = { outer: [d.outerOD, d.height], inner: [d.inner, d.height - C.FIXED.floor], lid: [d.lidX, d.lidZ] };
  for (const [k, part] of Object.entries(parts)) {
    const shells = part.mesh.decompose(); const nShells = shells.length; shells.forEach((x) => x.delete());
    const s = part.stats, b = s.bbox, w = b.max[0] - b.min[0], h = b.max[2] - b.min[2];
    const ok = nShells === 1 && s.status === "NoError" && s.genus >= 0 && Math.abs(w - expect[k][0]) < 0.6 && Math.abs(h - expect[k][1]) < 0.01 && b.min[2] > -0.001;
    if (!ok) bad++;
    console.log(`  ${k.padEnd(5)} ${ok ? "ok " : "BAD"} ${s.status} shells ${nShells} genus ${s.genus} bbox ${w.toFixed(1)} × ${h.toFixed(1)} (expect ${expect[k][0].toFixed(1)} × ${expect[k][1].toFixed(1)}) vol ${(s.volume / 1000).toFixed(1)} cm³ tris ${s.triangles}${s.lattice ? ` open ${(100 * s.lattice.openFraction).toFixed(0)} % bridge ${s.lattice.bridgeSpanMax.toFixed(1)}` : ""}`);
    part.mesh.delete();
  }
}
process.exit(bad ? 1 : 0);
