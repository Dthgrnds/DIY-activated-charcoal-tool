// Write the three STLs of a design (default, or "round") to a folder.
import { readFileSync, writeFileSync } from "node:fs";
import Module from "../vendor/manifold.js";
import * as WT from "../wavetube.js";
import * as C from "../filtercalc.js";
import { buildParts } from "../filterparts.js";
const [dir, which = "default"] = process.argv.slice(2);
const wasm = await Module({ wasmBinary: readFileSync(new URL("../vendor/manifold.wasm", import.meta.url)) });
wasm.setup();
const p = which === "round" ? { ...C.DEFAULTS, fanShape: "round", fanSize: 100, qMax: 187, pMax: 250, pointsPerWave: 24 } : { ...C.DEFAULTS, pointsPerWave: 24 };
const parts = buildParts(wasm, WT, p, C.design(p));
for (const [k, v] of Object.entries(parts)) writeFileSync(`${dir}/${which}_${k}.stl`, new Uint8Array(WT.toSTL(v.mesh)));
console.log("written", Object.keys(parts).join(", "));
