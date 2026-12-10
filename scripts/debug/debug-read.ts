// Debug helper: read one decoded real pair (1.rgba/2.rgba) and print what the
// reader decided; with a second argument, also save an overlay picture.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readPhotos } from "../../src/read/index";
import { guideLines } from "../../src/read/geometry";

const dir = process.argv[2];
const load = (n: number) => ({ width: 480, height: 480, data: new Uint8Array(readFileSync(join(dir, `${n}.rgba`))) });
const t = Date.now();
const r = readPhotos(load(1), load(2), { wide: true });
console.log(JSON.stringify({ ms: Date.now() - t, cams: r.cams.map((c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, +v.toFixed(3)]))), alignScores: r.alignScores, quality: (r as any).quality, problem: r.problem, advice: r.advice, doubtful: r.fit.doubtful, colours: r.fit.colours.join("") }, null, 1));
if (process.argv[3]) {
  const svg = (n: 1 | 2) => {
    const { outline, grid } = guideLines(r.cams[n - 1]);
    const file = ["jpg", "png"].map((x) => join(dir, `${n}.${x}`)).find(existsSync)!;
    const img = `${file.endsWith("png") ? "png" : "jpeg"};base64,${readFileSync(file).toString("base64")}`;
    return `<svg width="480" height="480" xmlns="http://www.w3.org/2000/svg"><image href="data:image/${img}" width="480" height="480"/>
${grid.map(([p, q]) => `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="#f0f" stroke-width="2"/>`).join("")}
<polygon points="${outline.map((p) => p.join(",")).join(" ")}" fill="none" stroke="#0ff" stroke-width="3"/></svg>`;
  };
  writeFileSync(process.argv[3], `<html><body style="margin:0;display:flex">${svg(1)}${svg(2)}</body></html>`);
}
