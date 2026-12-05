// Compares printest.js with OrcaSlicer 2.5 estimates and fits the speed
// constants. Run: node test/print-check.mjs [--fit]
// Reference: Flashforge Adventurer 5M profile, PETG, 2 walls, 15 % infill,
// layer = nozzle / 2, line widths scaled with the nozzle.
import { readFileSync } from "node:fs";
import Module from "../vendor/manifold.js";
import * as WT from "../wavetube.js";
import * as C from "../filtercalc.js";
import { buildParts, latticeZone } from "../filterparts.js";
import * as PE from "../printest.js";

const wasm = await Module({ wasmBinary: readFileSync(new URL("../vendor/manifold.wasm", import.meta.url)) });
wasm.setup();

const h = (s) => { const m = s.match(/(\d+)h (\d+)m (\d+)s/); return +m[1] * 3600 + +m[2] * 60 + +m[3]; };
// design, part, nozzle, max flow, grams, time
const REF = [
  ["i90", "outer", 0.4, 12, 240.47, "7h 3m 31s"], ["i90", "inner", 0.4, 12, 110.54, "3h 26m 30s"],
  ["i90", "outerLid", 0.4, 12, 21.53, "0h 40m 52s"], ["i90", "innerLid", 0.4, 12, 38.56, "1h 4m 45s"], ["i90", "fanHolder", 0.4, 12, 65.10, "1h 48m 23s"],
  ["i120", "outer", 0.4, 12, 286.29, "8h 17m 49s"], ["i120", "inner", 0.4, 12, 142.79, "4h 23m 27s"],
  ["i120", "outerLid", 0.4, 12, 25.62, "0h 48m 51s"], ["i120", "innerLid", 0.4, 12, 49.12, "1h 22m 22s"], ["i120", "fanHolder", 0.4, 12, 54.74, "1h 34m 19s"],
  ["i150", "outer", 0.4, 12, 319.23, "9h 13m 45s"], ["i150", "inner", 0.4, 12, 162.63, "4h 57m 37s"],
  ["i150", "outerLid", 0.4, 12, 29.72, "0h 56m 27s"], ["i150", "innerLid", 0.4, 12, 59.80, "1h 39m 46s"], ["i150", "fanHolder", 0.4, 12, 50.70, "1h 27m 49s"],
  ["i90", "inner", 0.6, 12, 120.89, "3h 8m 50s"], ["i90", "innerLid", 0.6, 12, 51.09, "1h 5m 29s"], ["i90", "fanHolder", 0.6, 12, 80.93, "1h 47m 4s"],
  ["i90", "inner", 0.8, 12, 155.19, "3h 18m 4s"], ["i90", "innerLid", 0.8, 12, 61.73, "1h 11m 8s"], ["i90", "fanHolder", 0.8, 12, 90.80, "1h 48m 13s"],
  ["i90", "inner", 0.4, 24, 110.54, "3h 10m 1s"], ["i90", "innerLid", 0.4, 24, 38.56, "0h 52m 58s"], ["i90", "fanHolder", 0.4, 24, 65.10, "1h 28m 11s"],
  ["i90", "inner", 0.6, 24, 120.89, "2h 1m 45s"], ["i90", "innerLid", 0.6, 24, 51.09, "0h 37m 3s"], ["i90", "fanHolder", 0.6, 24, 80.93, "1h 0m 19s"],
  ["i90", "inner", 0.8, 24, 155.19, "2h 3m 34s"], ["i90", "innerLid", 0.8, 24, 61.73, "0h 37m 36s"], ["i90", "fanHolder", 0.8, 24, 90.80, "0h 58m 59s"],
  ["mesh", "base", 0.4, 12, 74.23, "1h 59m 3s"], ["mesh", "base", 0.8, 12, 106.37, "2h 11m 42s"],
  ["mesh", "outerLid", 0.4, 12, 51.77, "1h 25m 42s"], ["mesh", "outerLid", 0.8, 12, 58.77, "1h 13m 24s"],
  ["mesh", "innerLid", 0.4, 12, 55.78, "1h 31m 23s"], ["mesh", "innerLid", 0.8, 12, 79.32, "1h 39m 58s"],
  ["round", "fanHolder", 0.4, 12, 33.12, "0h 58m 29s"], ["round", "fanHolder", 0.8, 12, 43.71, "0h 56m 4s"],
  ["round", "innerLid", 0.4, 12, 70.12, "1h 52m 25s"], ["round", "innerLid", 0.8, 12, 115.35, "2h 23m 7s"],
];
// the settings the reference parts were sliced with (before the 0.1 s / thin-bed defaults)
const OLD = { ebct: 0.2, bedDepth: 30 };
const DESIGNS = {
  i90: { ...C.DEFAULTS, ...OLD, innerDiameter: 90 }, i120: { ...C.DEFAULTS, ...OLD, innerDiameter: 120 }, i150: { ...C.DEFAULTS, ...OLD, innerDiameter: 150 },
  mesh: { ...C.DEFAULTS, ...OLD, wall: "mesh" }, round: { ...C.DEFAULTS, ...OLD, bedDepth: 50, innerDiameter: 100, fanShape: "round", fanSize: 100, qMax: 187, pMax: 250 },
};
const built = {};
for (const [k, p] of Object.entries(DESIGNS)) { const d = C.design(p); built[k] = { p, d, parts: buildParts(wasm, WT, p, d) }; }
const rows = REF.map(([dk, part, n, F, g, t]) => {
  const { p, d, parts } = built[dk];
  const lat = latticeZone(p, d, part);
  const vol = PE.printedVolume(wasm, parts[part].mesh, n, lat);
  return { id: `${dk}/${part}@${n}/${F}`, n, F, g, t: h(t), vol, lat: !!lat };
});

function score() {
  let eg = 0, et = 0;
  for (const r of rows) {
    eg += (PE.grams(r.vol) / r.g - 1) ** 2;
    et += (PE.printTime(r.vol, r.n, r.F, r.lat) / r.t - 1) ** 2;
  }
  return { g: Math.sqrt(eg / rows.length), t: Math.sqrt(et / rows.length) };
}
if (process.argv.includes("--fit")) {
  let best = null;
  for (let k = 1; k <= 6; k += 0.5) for (let ss = 10; ss <= 120; ss += 2) for (let sl = 10; sl <= 120; sl += 2) for (let e = 0.5; e <= 1.0; e += 0.02) {
    Object.assign(PE.PRINT, { speedSolid: ss, speedLattice: sl, eff: e, sharp: k });
    const s = score().t;
    if (!best || s < best.s) best = { s, ss, sl, e, k };
  }
  Object.assign(PE.PRINT, { speedSolid: best.ss, speedLattice: best.sl, eff: +best.e.toFixed(2), sharp: best.k });
  console.log("fitted", JSON.stringify({ speedSolid: best.ss, speedLattice: best.sl, eff: +best.e.toFixed(2), sharp: best.k }));
}
let worst = 0;
for (const r of rows) {
  const g = PE.grams(r.vol), t = PE.printTime(r.vol, r.n, r.F, r.lat);
  const eg = g / r.g - 1, et = t / r.t - 1;
  worst = Math.max(worst, Math.abs(eg), Math.abs(et));
  console.log(r.id.padEnd(26), `g ${g.toFixed(0).padStart(4)} vs ${r.g.toFixed(0).padStart(4)} ${(100 * eg).toFixed(0).padStart(4)} %`,
    `  time ${(t / 3600).toFixed(2)} vs ${(r.t / 3600).toFixed(2)} h ${(100 * et).toFixed(0).padStart(4)} %`);
}
const s = score();
console.log(`rms error: filament ${(100 * s.g).toFixed(1)} %, time ${(100 * s.t).toFixed(1)} %; worst ${(100 * worst).toFixed(0)} %`);
process.exit(worst > 0.3 ? 1 : 0);
