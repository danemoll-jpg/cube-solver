// Debug helper: read some fake photos of a scene and say what happened to each.
// Run: npx vite-node scripts/debug/debug-fake.ts <desk|hard|normal|empty> [count] [start]
// With OUT=x.html also draws the first one: green = true outline, pink = the fit.
import { writeFileSync } from "node:fs";
import { readPhotos } from "../../src/read/index";
import { renderPhoto } from "../../src/read/synth";
import { testCubes } from "../../src/read/testcubes";
import { findStep } from "../../src/read/stage";
import { solved } from "../../src/cube/sim";
import { hsv } from "../../src/read/align";
import { guideLines, type Cam } from "../../src/read/geometry";
import type { Img } from "../../src/read/colour";

const scene = process.argv[2];
const cubes = scene === "empty" ? Array.from({ length: 8 }, () => ({ name: "empty", s: solved() })) : testCubes(scene === "desk" ? 33 : scene === "hard" ? 22 : 11, scene === "desk" ? 3 : 2);
const from = +(process.argv[4] ?? 0), count = +(process.argv[3] ?? 10);

function lines(c: Cam, col: string) {
  const g = guideLines(c);
  return g.grid.map(([p, q]) => `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${col}" stroke-width="1.5"/>`).join("") +
    `<polygon points="${g.outline.map((p) => p.join(",")).join(" ")}" fill="none" stroke="${col}" stroke-width="2"/>`;
}
function pane(img: Img, cam: Cam, truth: Cam) {
  return `<div style="position:relative;width:${img.width}px;height:${img.height}px"><canvas width="${img.width}" height="${img.height}" data-b="${Buffer.from(img.data).toString("base64")}"></canvas><svg style="position:absolute;left:0;top:0" width="${img.width}" height="${img.height}">${lines(truth, "#0f0")}${lines(cam, "#f0f")}</svg></div>`;
}

cubes.slice(from, from + count).forEach(({ name, s }, k) => {
  const n = from + k;
  const seed = scene === "empty" ? 700 + n : n * 13 + (scene === "hard" ? 5 : scene === "desk" ? 9 : 0);
  const o = { hard: scene === "hard", scene: scene === "desk" ? ("desk" as const) : scene === "empty" ? ("empty" as const) : undefined };
  const i1 = renderPhoto(s, 1, seed, o), i2 = renderPhoto(s, 2, seed, o);
  const r = readPhotos(i1, i2);
  if (process.env.OUT && k === 0) {
    const t = (i: Img) => (i as unknown as { cam: Cam }).cam;
    writeFileSync(process.env.OUT, `<html><body style="margin:0;display:flex">${pane(i1, r.cams[0], t(i1))}${pane(i2, r.cams[1], t(i2))}<script>document.querySelectorAll("canvas").forEach(c=>{const x=c.getContext("2d");const im=x.createImageData(c.width,c.height);const s=atob(c.dataset.b);for(let i=0;i<s.length;i++)im.data[i]=s.charCodeAt(i);x.putImageData(im,0,0)})</script></body></html>`);
  }
  let ok = false;
  try { ok = JSON.stringify(findStep(r.fit.state)) === JSON.stringify(findStep(s)); } catch { /* not a legal cube */ }
  const c = (p: 1 | 2, i: number) => { const x = (r.samples as unknown as Record<number, Record<number, [number, number, number]>>)[p][i]; const h = hsv(x); return `${x.join(",")}(h${h.h.toFixed(0)} s${h.s.toFixed(2)})`; };
  console.log(`${n} ${name}: ${r.problem ?? "read"} ${ok ? "RIGHT" : "wrong"} fit ${r.alignScores.map((x) => x.toFixed(3)).join("/")} doubt ${r.fit.doubtful.length} topMis ${r.topMismatch.toFixed(3)} q ${r.quality!.map((q) => `clear${q.clear.toFixed(2)} ty${q.topYellow.toFixed(2)}`).join(" ")}`);
  if (r.problem === "hold" || r.problem === "unclear") console.log(`   top ${c(1, 4)} ${c(2, 4)} L1 ${c(1, 13)} R1 ${c(1, 22)} L2 ${c(2, 31)} R2 ${c(2, 40)} :: ${r.advice ?? ""}`);
});

// With PARTS=1: how the true outline and the fitted one score, per photo.
if (process.env.PARTS) {
  const { scorer } = await import("../../src/read/align");
  cubes.slice(from, from + count).forEach(({ s }, k) => {
    const n = from + k;
    const seed = scene === "empty" ? 700 + n : n * 13 + (scene === "hard" ? 5 : scene === "desk" ? 9 : 0);
    const o = { hard: scene === "hard", scene: scene === "desk" ? ("desk" as const) : scene === "empty" ? ("empty" as const) : undefined };
    for (const p of [1, 2] as const) {
      const img = renderPhoto(s, p, seed, o);
      const sc = scorer(img, p);
      const truth = (img as unknown as { cam: Cam }).cam;
      const fitCam = readPhotos(renderPhoto(s, 1, seed, o), renderPhoto(s, 2, seed, o)).cams[p - 1];
      const f = (c: Cam) => { const q = sc.parts(c); return `total ${q.total.toFixed(3)} edge ${q.edge.toFixed(3)} colour ${q.col.cost.toFixed(2)} (clear ${q.col.clear.toFixed(2)} ty ${q.col.topYellow.toFixed(2)}) out ${q.outside.toFixed(2)} f ${(c.f / sc.base.f).toFixed(2)}`; };
      console.log(`${n} photo ${p}\n  truth ${f(truth)}\n  fit   ${f(fitCam)}`);
    }
  });
}

// With CANDS=1: the candidate fits of each photo vs the truth.
if (process.env.CANDS) {
  const { alignCandidates, topColours, topDisagreement } = await import("../../src/read/align");
  cubes.slice(from, from + count).forEach(({ s }, k) => {
    const n = from + k;
    const seed = n * 13 + (scene === "hard" ? 5 : scene === "desk" ? 9 : 0);
    const o = { hard: scene === "hard", scene: scene === "desk" ? ("desk" as const) : undefined };
    const imgs = [renderPhoto(s, 1, seed, o), renderPhoto(s, 2, seed, o)];
    const truthTop = topColours(imgs[0], (imgs[0] as unknown as { cam: Cam }).cam, 1);
    for (const p of [1, 2] as const) {
      const img = imgs[p - 1], truth = (img as unknown as { cam: Cam }).cam;
      const { cands } = alignCandidates(img, p);
      const d = (c: Cam) => `dx ${(c.cx - truth.cx).toFixed(0)} dy ${(c.cy - truth.cy).toFixed(0)} f ${(c.f / truth.f).toFixed(2)} el ${(c.elev - truth.elev).toFixed(2)} yaw ${(c.yaw - truth.yaw).toFixed(2)}`;
      console.log(`${n} photo ${p}:`);
      for (const c of cands) console.log(`   ${c.score.toFixed(3)} agree ${topDisagreement(truthTop, topColours(img, c.cam, p)).toFixed(3)}  ${d(c.cam)}`);
    }
  });
}
