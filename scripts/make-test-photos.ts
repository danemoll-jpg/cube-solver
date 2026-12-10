// Makes fake photo pairs of known mid-solve cubes for the browser check
// (scripts/check-read.mjs) and a fake camera video (.y4m) for screenshots.
// Run: npx vite-node scripts/make-test-photos.ts <outDir> [count] [scene: plain|desk]
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { applyAlg, caseState, reHold, turnAndRename } from "../src/cube/sim";
import { cube3 } from "../src/data/cube3";
import { renderPhoto, rng } from "../src/read/synth";
import { findStep, routeFor } from "../src/read/stage";
import type { Img } from "../src/read/colour";

const out = process.argv[2] ?? "test-photos/synthetic";
const count = +(process.argv[3] ?? 12);
const scene = (process.argv[4] ?? "plain") as "plain" | "desk";
const cases = (id: string) => cube3.stages.find((s) => s.id === id)!.cases!;

export function png(img: Img): Buffer {
  const { width: w, height: h, data } = img;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(data.buffer, data.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const T = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

/** One-frame 640x480 YUV video with the photo in the middle (for Chrome's fake camera). */
function y4m(img: Img): Buffer {
  const W = 640, H = 480, Y = Buffer.alloc(W * H, 16), U = Buffer.alloc((W * H) / 4, 128), V = Buffer.alloc((W * H) / 4, 128);
  const ox = (W - img.width) / 2, oy = (H - img.height) / 2;
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++) {
      const i = (y * img.width + x) * 4, r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
      const X = x + ox, YY = y + oy;
      Y[YY * W + X] = Math.round(0.257 * r + 0.504 * g + 0.098 * b + 16);
      if (x % 2 === 0 && y % 2 === 0) {
        const j = (YY / 2) * (W / 2) + X / 2;
        U[j] = Math.round(-0.148 * r - 0.291 * g + 0.439 * b + 128);
        V[j] = Math.round(0.439 * r - 0.368 * g - 0.071 * b + 128);
      }
    }
  return Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F1:1 Ip A1:1 C420jpeg\nFRAME\n`), Y, U, V]);
}

const R = rng(99);
const pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
const list: { name: string; s: ReturnType<typeof caseState> }[] = [];
for (let i = 0; i < count; i++) {
  const kind = i % 3;
  if (kind === 0) { const c = pick(cases("oll")); list.push({ name: c.id, s: applyAlg(caseState(c.algs[0]), pick(["", "U", "U2", "U'"])) }); }
  if (kind === 1) { const c = pick(cases("pll")); list.push({ name: c.id, s: applyAlg(caseState(c.algs[0]), pick(["", "U", "U2", "U'"])) }); }
  if (kind === 2) { const c = pick(cases("f2l")); list.push({ name: c.id, s: turnAndRename(caseState(c.algs[0]), pick(["", "y", "y2", "y'"])) }); }
}
list.forEach(({ name, s }, i) => {
  const st = reHold(s);
  const dir = `${out}/${String(i).padStart(2, "0")}-${name}`;
  mkdirSync(dir, { recursive: true });
  const p1 = renderPhoto(st, 1, 500 + i, { size: 480, scene }), p2 = renderPhoto(st, 2, 500 + i, { size: 480, scene });
  writeFileSync(`${dir}/1.png`, png(p1));
  writeFileSync(`${dir}/2.png`, png(p2));
  writeFileSync(`${dir}/expected.txt`, routeFor(findStep(st)) + "\n");
  if (i === 0 && scene === "plain") writeFileSync(`${out}/camera.y4m`, y4m(p1));
});
console.log(`wrote ${list.length} photo pairs to ${out}`);

// Also list the same cubes as cubing.js set-up moves, so scripts/render-twisty.mjs
// can draw them with a different 3D renderer (real perspective and shading).
import { invertAlg } from "../src/cube/sim";
const tw: { dir: string; setup: string; expected: string }[] = [];
const R2 = rng(7);
const pick2 = <T>(a: T[]) => a[Math.floor(R2() * a.length)];
for (let i = 0; i < (scene === "plain" ? count : 0); i++) {
  const stage = ["oll", "pll", "f2l"][i % 3];
  const c = pick2(cases(stage));
  const pre = stage === "f2l" ? pick2(["", "y", "y2", "y'"]) : "";
  const auf = stage === "f2l" ? "" : pick2(["", "U", "U2", "U'"]);
  // our cube: caseState(alg) then AUF; for f2l, seen from another side (rename)
  let s = applyAlg(caseState(c.algs[0]), auf);
  if (pre) s = turnAndRename(s, pre);
  const setup = `${pre} ${invertAlg(c.algs[0])} ${auf} ${pre ? invertAlg(pre) : ""}`.replace(/\s+/g, " ").trim();
  const dir = `${out}-twisty/${String(i).padStart(2, "0")}-${c.id}`;
  mkdirSync(dir, { recursive: true });
  const exp = routeFor(findStep(reHold(s)));
  writeFileSync(`${dir}/expected.txt`, exp + "\n");
  tw.push({ dir, setup, expected: exp });
}
if (tw.length) writeFileSync(`${out}-twisty/twisty.json`, JSON.stringify(tw, null, 1));
