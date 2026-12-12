// A fake camera video for the face scan (headless browser check): a table,
// then the five sides of a known cube shown one after another, straight on,
// with short gaps while the cube is turned. Edge plays it as the camera with
// --use-file-for-fake-video-capture. Writes <dir>/<scene>.y4m + expected.txt.
// Run: npm run scan:video -- [dir] [scene] [2x2|4x4]
// Scene "hand" (v6.2): held in a shaky hand in front of a messy room, every frame different.
// With "4x4": a 4x4 with OLL parity (top turned once), same order as the 2x2.
// With "2x2": a 2x2 (Anti-Sune case, held turned) shown top, front, right, back, left.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { applyAlg, caseState, reHold, type Face } from "../src/cube/sim";
import { cube3 } from "../src/data/cube3";
import { CELL } from "../src/read/faces";
import { probsFromState } from "../src/read/fit";
import { findStep, routeFor } from "../src/read/stage";
import { PLASTIC, renderEmpty, renderFace, rng, type Scene } from "../src/read/synthface";
import { handHeld, roomOnly, squareLayout } from "../src/read/synthreal";
import type { Img } from "../src/read/colour";
import { cube2 } from "../src/data/cube2";
import { FACELETS2, SLOTS2, truth2 } from "../src/read/faces2";
import { findStep2, routeFor2 } from "../src/read/stage2";
import { applyAlgN, caseStateN } from "../src/cube/simN";
import { faceletsN, truthN } from "../src/read/facesN";
import { findStepN, routeForN } from "../src/read/stageN";

const dir = process.argv[2] ?? "test-photos/scan-video";
const scene = (process.argv[3] ?? "normal") as Scene;
const big = process.argv[4] === "4x4";
const two = process.argv[4] === "2x2" || big;
mkdirSync(dir, { recursive: true });
// Dan's case from dan-01/dan-02 (eye check): headlights, OLL 23, with a top turn
const oll23 = cube3.stages.find((s) => s.id === "oll")!.cases!.find((c) => c.id === "oll-23")!;
const cube = reHold(applyAlg(caseState(oll23.algs[0]), "U"));
const truth = probsFromState(cube).map((q) => (Object.keys(q) as Face[]).find((k) => q[k] === 1)!);
const anti = cube2.stages.find((s) => s.id === "top")!.cases!.find((c) => c.id === "antisune")!;
const cube2s = applyAlg(applyAlg(caseState(anti.algs[0]), "U"), "y");
const cube4 = applyAlgN(caseStateN("2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2", 4), "U", 4);
const truth2s = big ? truthN(cube4, 4) : truth2(cube2s);
const FL = big ? faceletsN(4) : FACELETS2;
const expected = big ? routeForN(findStepN(cube4, 4)) : two ? routeFor2(findStep2(cube2s)) : routeFor(findStep(cube));

const FPS = 10, UP = 2; // 200 px pictures shown at 400 px
const R = rng(2026);
const frames: Img[] = [];
const hold = (img: Img, secs: number) => { for (let i = 0; i < secs * FPS; i++) frames.push(img); };
const inHand = process.argv[3] === "hand";
const moving = (cam: () => Img, secs: number) => { for (let i = 0; i < secs * FPS; i++) frames.push(cam()); };
let nth = 0;
/** One side, then the gap while it's turned. */
const show = (cols: Face[]) => {
  if (inHand) { const L = squareLayout(Math.round(Math.sqrt(cols.length))); moving(handHeld(L, cols.map((c) => PLASTIC[c]), R, { body: big ? "black" : "stickerless", slope: 0, rough: nth++ % 2 === 1 }), 4); moving(roomOnly(R), 1); }
  else { hold(renderFace(cols, R, { scene }), 2.5); hold(renderEmpty(R), 0.8); }
};
if (inHand) moving(roomOnly(R), 2); else hold(renderEmpty(R), 1.5);
// red before orange, to check sides are known by their middle, not by order
if (two)
  for (const slot of SLOTS2) {
    show(FL.filter((f) => f.slot === slot).map((f) => truth2s[f.i]));
  }
else
  for (const side of ["U", "F", "L", "B", "R"] as const) {
    show(CELL[side].map((i) => truth[i]));
  }

const W = 200 * UP;
const parts: Buffer[] = [Buffer.from(`YUV4MPEG2 W${W} H${W} F${FPS}:1 Ip A1:1 C420jpeg\n`)];
for (const img of frames) {
  const Y = Buffer.alloc(W * W), U = Buffer.alloc((W / 2) * (W / 2)), V = Buffer.alloc((W / 2) * (W / 2));
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const o = (Math.floor(y / UP) * img.width + Math.floor(x / UP)) * 4;
      const r = img.data[o], g = img.data[o + 1], b = img.data[o + 2];
      Y[y * W + x] = Math.max(0, Math.min(255, 0.299 * r + 0.587 * g + 0.114 * b));
      if (x % 2 === 0 && y % 2 === 0) {
        const k = (y / 2) * (W / 2) + x / 2;
        U[k] = Math.max(0, Math.min(255, 128 - 0.168736 * r - 0.331264 * g + 0.5 * b));
        V[k] = Math.max(0, Math.min(255, 128 + 0.5 * r - 0.418688 * g - 0.081312 * b));
      }
    }
  parts.push(Buffer.from("FRAME\n"), Y, U, V);
}
const tag = big ? "4x4" : "2x2";
const name = two ? `${scene}-${tag}` : scene;
writeFileSync(join(dir, `${name}.y4m`), Buffer.concat(parts));
writeFileSync(join(dir, two ? `expected-${tag}.txt` : "expected.txt"), expected + "\n");
console.log(`wrote ${join(dir, name + ".y4m")} (${frames.length} frames, ${frames.length / FPS} s); expected step ${expected}`);
