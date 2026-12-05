import * as C from "../filtercalc.js";
const p = { ...C.DEFAULTS };
// reference: radial-carbon-filter calc/airflow.py, granule 3.5 mm, bed 150/90 x 200
const ref = { ...p, granule: 3.5 };
for (const q of [20, 50, 100]) console.log("bed Pa @", q, C.losses(ref, 30, 90, 200, q).bed.toFixed(1), "(py: 8.2 / 26.1 / 71.0)");
const pyCase = { ...ref, qMax: 50 * 1.699, pMax: 1.8 * 9.81 }, pySp = { ...ref, qMax: 60 * 1.699, pMax: 3.5 * 9.81 };
console.log("op case", C.operatingPoint(pyCase, 30, 90, 200).toFixed(1), "(py 26)", "op sp", C.operatingPoint(pySp, 30, 90, 200).toFixed(1), "(py 39)");
const show = (d) => console.log(JSON.stringify({ depth: d.depth, inner: d.inner, hZone: d.hZone, H: d.height, band: d.topBand, q: +d.q.toFixed(1), ebct: +d.ebct.toFixed(3), dP: +d.loss.total.toFixed(1), L: +d.fillVolume.toFixed(2), kg: +d.carbonMass.toFixed(2), OD: d.outerOD, lidX: +d.lidX.toFixed(1), vin: +d.vInner.toFixed(3), load: +d.fanLoad.toFixed(2), notes: d.notes.map(n=>n[1]) }));
for (const id of C.FAN_PRESETS.map(f => f.id)) { const f = C.presetFan(id); process.stdout.write(id + " "); show(C.design({ ...p, fanSize: f.size, holeSpacing: f.holeSpacing, qMax: f.qMax, pMax: f.pMax })); }
console.log("pellet 4mm 120sp"); show(C.design({ ...p, carbonType: "pellet", bulkDensity: 500 }));
console.log("round 100 inline 187 m3/h 250Pa"); show(C.design({ ...p, fanShape: "round", fanSize: 100, qMax: 187, pMax: 250 }));
const r = C.roomOptions({ ...p, roomVolume: 0.5, airChanges: 60 });
console.log("room 0.5 m3 x 60/h need", r.need, "best", r.best);
for (const row of r.rows) console.log(row.preset, row.meets, row.fits, row.design.q.toFixed(0), row.design.carbonMass.toFixed(2), row.design.height, row.design.outerOD);
let t = performance.now(); for (let i = 0; i < 20; i++) C.design(p); console.log("design ms", ((performance.now() - t) / 20).toFixed(1));
