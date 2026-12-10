// Debug helper: why is each doubtful sticker doubtful? (sample, look, best probabilities)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readPhotos } from "../../src/read/index";
import { hsv } from "../../src/read/align";
const dir = process.argv[2];
const load = (n: number) => ({ width: 480, height: 480, data: new Uint8Array(readFileSync(join(dir, `${n}.rgba`))) });
const r = readPhotos(load(1), load(2));
for (const i of r.fit.doubtful) {
  const s = [1, 2].map((p) => (r.samples as any)[p][i]).filter(Boolean);
  const pr = Object.entries(r.probs[i]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k}${v.toFixed(2)}`);
  console.log(i, r.fit.colours[i], JSON.stringify(s), s.map((c) => { const h = hsv(c); return `h${h.h.toFixed(0)} s${h.s.toFixed(2)} v${h.v}`; }).join(" / "), pr.join(" "));
}
console.log("problem", r.problem, "scores", r.alignScores.map((x) => x.toFixed(3)));
