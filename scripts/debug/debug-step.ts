// Debug helper: the step a decoded real pair leads to.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readPhotos } from "../../src/read/index";
import { findStep, routeFor } from "../../src/read/stage";
const dir = process.argv[2];
const load = (n: number) => ({ width: 480, height: 480, data: new Uint8Array(readFileSync(join(dir, `${n}.rgba`))) });
const r = readPhotos(load(1), load(2));
const f = findStep(r.fit.state);
console.log("topMismatch", r.topMismatch.toFixed(3), r.problem, r.advice ?? "", JSON.stringify(f), ["solved", "turn-top", "f2l-stuck"].includes(f.kind) ? "/3x3/found" : routeFor(f));
console.log(r.fit.colours.join(""), "doubtful", r.fit.doubtful.join(","), "legal", r.fit.legal);
