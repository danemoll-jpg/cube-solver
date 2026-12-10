// Debug helper: score given camera guesses on a decoded real pair and save an overlay.
// Run: npx vite-node scripts/debug-cam.ts <dir> '<cam1 json>' '<cam2 json>' out.html
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { refine, scorer } from "../../src/read/align";
import { guideLines, type Cam } from "../../src/read/geometry";

const dir = process.argv[2];
const load = (n: number) => ({ width: 480, height: 480, data: new Uint8Array(readFileSync(join(dir, `${n}.rgba`))) });
const svgs: string[] = [];
for (const n of [1, 2] as const) {
  const s = scorer(load(n), n);
  let cam: Cam = { ...s.base, ...JSON.parse(process.argv[2 + n]) };
  if (process.env.REFINE) cam = refine((c) => s.parts(c).total, { cam, score: s.parts(cam).total }, s.base.f, 0.5).cam;
  console.log(JSON.stringify(Object.fromEntries(Object.entries(cam).map(([k, v]) => [k, +v.toFixed(3)]))));
  const p = s.parts(cam);
  console.log(n, JSON.stringify({ total: +p.total.toFixed(3), edge: +p.edge.toFixed(3), colour: +p.col.cost.toFixed(3), clear: p.col.clear.toFixed(2), topYellow: p.col.topYellow.toFixed(2), outside: p.outside.toFixed(2) }));
  const { outline, grid } = guideLines(cam);
  const img = readFileSync(join(dir, `${n}.jpg`)).toString("base64");
  svgs.push(`<svg width="480" height="480" xmlns="http://www.w3.org/2000/svg"><image href="data:image/jpeg;base64,${img}" width="480" height="480"/>
${grid.map(([p, q]) => `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="#f0f" stroke-width="2"/>`).join("")}
<polygon points="${outline.map((p) => p.join(",")).join(" ")}" fill="none" stroke="#0ff" stroke-width="3"/></svg>`);
}
if (process.argv[5]) writeFileSync(process.argv[5], `<html><body style="margin:0;display:flex">${svgs.join("")}</body></html>`);
