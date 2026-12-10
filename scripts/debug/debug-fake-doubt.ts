// Debug helper: why are a fake photo's stickers doubtful? Run: <scene> <index>
import { readPhotos } from "../../src/read/index";
import { renderPhoto } from "../../src/read/synth";
import { testCubes } from "../../src/read/testcubes";
import { fitCube, probsFromState } from "../../src/read/fit";
import { hsv } from "../../src/read/align";
const scene = process.argv[2], n = +process.argv[3];
const cubes = testCubes(scene === "desk" ? 33 : scene === "hard" ? 22 : 11, scene === "desk" ? 3 : 2);
const { s } = cubes[n];
const seed = n * 13 + (scene === "hard" ? 5 : scene === "desk" ? 9 : 0);
const o = { hard: scene === "hard", scene: scene === "desk" ? ("desk" as const) : undefined };
const r = readPhotos(renderPhoto(s, 1, seed, o), renderPhoto(s, 2, seed, o));
const truth = fitCube(probsFromState(s)).colours;
for (const i of r.fit.doubtful) {
  const sm = [1, 2].map((p) => (r.samples as any)[p][i]).filter(Boolean);
  const pr = Object.entries(r.probs[i]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k}${v.toFixed(2)}`);
  console.log(i, "read", r.fit.colours[i], "true", truth[i], JSON.stringify(sm), sm.map((c) => { const h = hsv(c); return `h${h.h.toFixed(0)} s${h.s.toFixed(2)} v${h.v}`; }).join(" / "), pr.join(" "));
}
