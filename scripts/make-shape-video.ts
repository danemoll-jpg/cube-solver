// A fake camera video for the shaped scans (Round 12, headless browser check):
// a table, then each side of a known puzzle in scan order, with gaps while
// it's turned. Writes <dir>/<pid>-<scene>.y4m and expected-<pid>.txt.
// Run: npx vite-node scripts/make-shape-video.ts -- [dir] [scene] [pyraminx]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { applyAlgP, solvedP, type Side } from "../src/cube/pyra";
import { faceletsP, findStepP3, findStepPN, layoutP, SLOTSP, truthP } from "../src/read/pyraScan";
import { pyraminx5 } from "../src/data/pyraN";
import { applyAlgM, caseStateM } from "../src/cube/minx";
import { cellsPerSide, findStepMega, findStepMinxN, layoutM, SLOT_IDS, truthM } from "../src/read/minxScan";
import { findPuzzle } from "../src/data";
import { applyAlgS, caseStateS } from "../src/cube/skewb";
import { LAYOUT_K, readSkewb, SLOTS_K, truthK } from "../src/read/skewbScan";
import { cubeLastDef, minxDef, skewbDef } from "../src/ui/scanDefs";
import { applyAlg, solved } from "../src/cube/sim";
import { layoutL, readLast, SLOTS_L, truthL } from "../src/read/cubeLast";
import { geoLast, heldM, megaAlgOn, readMinxLast, truthLast } from "../src/read/minxLast";
import { caseStateSq1 } from "../src/cube/sq1";
import { cellCountSq, findStepSq1, firstIndexSq, layoutSq, SLOTS_SQ, truthSq } from "../src/read/sq1Scan";
import { renderShape as tidy } from "../src/read/synthshape";
import { handHeld, roomOnly } from "../src/read/synthreal";
import type { Layout } from "../src/read/shapes";
import { renderEmpty, rng, type Scene } from "../src/read/synthface";
import type { Img, RGB } from "../src/read/colour";

const args = process.argv.slice(2).filter((a) => a !== "--");
const dir = args[0] ?? "test-photos/scan-video";
const scene = (args[1] ?? "normal") as Scene;
const pid = args[2] ?? "pyraminx";
// LAST=1 (v6.6): only the last side, one photo (the megaminx family)
const lastOnly = process.env.LAST === "1";
mkdirSync(dir, { recursive: true });
const R = rng(2027);
// scene "hand" (v6.2): held in a shaky hand in front of a messy room, every frame different
const inHand = args[1] === "hand", cams: (() => Img)[] = [];
const renderShape = (L: Layout, cols: RGB[], r: () => number, o: { scene: Scene }): Img => {
  if (!inHand) return tidy(L, cols, r, o);
  const cam = handHeld(L, cols, r, { body: pid.includes("minx") && !pid.startsWith("pyra") ? "stickerless" : "black", slope: pid.startsWith("pyra") ? 19.5 : pid.includes("minx") ? 26.5 : 0, rough: cams.length % 2 === 1 });
  cams.push(cam);
  return cam();
};
const PLASTIC: Record<Side, RGB> = { F: [40, 170, 70], L: [222, 40, 40], R: [30, 90, 200], D: [240, 210, 20] };
let expected: string, sides: Img[];
if (lastOnly && (pid === "3x3" || pid === "2x2")) {
  // a last layer held with the orange side in front: 3x3 a T-perm case after a Sune, 2x2 a Sune
  const n = pid === "3x3" ? 3 : 2, s = applyAlg(solved(), n === 3 ? "R U R' U R U2' R' U R U R' U' R' F R2 U' R' U' R U R' F'" : "R U2 R' U' R U' R'"), t = truthL(s, n, 1), N = n * n;
  const P: Record<string, RGB> = { Y: [238, 205, 12], W: [238, 238, 232], G: [55, 165, 60], B: [35, 95, 150], O: [255, 112, 25], R: [228, 52, 38] };
  expected = cubeLastDef(n).step(readLast(n, Object.fromEntries(SLOTS_L.map((sl, k) => [sl, { samples: t.slice(k * N, k * N + N).map((c) => P[c]) }]))), {}, {}).route;
  sides = SLOTS_L.map((_, k) => renderShape(layoutL(n), t.slice(k * N, k * N + N).map((c) => P[c]), R, { scene }));
} else if (lastOnly) {
  // the grey side: edges to swap round (Dan's case), any way round
  const pz = findPuzzle(pid)!, P = pz.twisty, s = applyAlgM(heldM(P), megaAlgOn(P, "R2 U2 R2' U R2 U2 R2' U"), P), t = truthLast(P, s), G = geoLast(P);
  const pal: RGB[] = [[128, 128, 132], [235, 200, 20], [200, 30, 40], [30, 80, 200], [40, 160, 70], [245, 120, 20]];
  const col = (f: string) => pal[G.faces.indexOf(f)];
  expected = minxDef(pz).last!.step(readMinxLast(P, t.map(col)), {}, {}).route;
  sides = [renderShape(G.layout, t.map(col), R, { scene })];
} else if (pid === "megaminx") {
  // the 2nd-layer edges step, turned over with the third lower side in front
  const m = applyAlgM(caseStateM("FR' DR' R' DR FR", "megaminx"), "U", "megaminx"), t = truthM("megaminx", m, 2), C = cellsPerSide("megaminx");
  const f = findStepMega(m);
  expected = f.kind === "stage" ? `/${pid}/${f.stage}` : `/${pid}/found`;
  const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
  sides = SLOT_IDS.map((id, n) => renderShape(layoutM("megaminx", id), t.fills.slice(n * C, n * C + C).map(hex), R, { scene }));
} else if (pid === "square1") {
  // corners into place (adj/diag), held turned half round
  const q = caseStateSq1("/ (3,0) / (-3,0) / (3,0) / (-3,0) /"), t = truthSq(q, 1), f = findStepSq1(q);
  expected = f.kind === "stage" ? `/${pid}/${f.stage}` : `/${pid}/found`;
  const P: Record<string, RGB> = { Y: [238, 205, 12], W: [238, 238, 232], G: [55, 165, 60], B: [35, 95, 150], O: [255, 112, 25], R: [228, 52, 38] };
  sides = SLOTS_SQ.map((sl) => renderShape(layoutSq(sl), t.slice(firstIndexSq(sl), firstIndexSq(sl) + cellCountSq(sl)).map((c) => P[c]), R, { scene }));
} else if (pid === "skewb") {
  // two of the yellow corners step, held lying on its side
  const st = applyAlgS(caseStateS("UR' F UR F' y UR' F UR F' y'"), "x y"), t = truthK(st);
  const P: Record<string, RGB> = { Y: [238, 205, 12], W: [238, 238, 232], G: [55, 165, 60], B: [35, 95, 150], O: [255, 112, 25], R: [228, 52, 38] };
  expected = skewbDef(findPuzzle("skewb")!).step({ ...readSkewb(Object.fromEntries(SLOTS_K.map((sl, n) => [sl, { samples: t.slice(n * 5, n * 5 + 5).map((c) => P[c]) }]))) }, {}, {}).route;
  sides = SLOTS_K.map((_, n) => renderShape(LAYOUT_K, t.slice(n * 5, n * 5 + 5).map((c) => P[c]), R, { scene }));
} else if (/minx$/.test(pid) && !pid.startsWith("pyra")) {
  // the bigger ones: the first case of the second step, turned over with the second lower side in front
  const pz = findPuzzle(pid)!, m = caseStateM(pz.stages[1].cases![0].algs[0], pz.twisty), t = truthM(pz.twisty, m, 1), C = cellsPerSide(pz.twisty);
  const f = findStepMinxN(pz.twisty, m, pz.stages);
  expected = f.kind === "stage" ? `/${pid}/${f.stage}` : `/${pid}/found`;
  const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
  sides = SLOT_IDS.map((id, n) => renderShape(layoutM(pz.twisty, id), t.fills.slice(n * C, n * C + C).map(hex), R, { scene }));
} else {
  const N = pid === "pyraminx5" ? 5 : 3;
  const s = applyAlgP(solvedP(N), N === 3 ? "R U R' U' L' U' L" : "3U 3L 3R' 3L 3R 3L' 3U' 3L'", N), truth = truthP(s, N);
  const f = N === 3 ? findStepP3(s) : findStepPN(s, N, pyraminx5.stages);
  expected = f.kind === "solved" ? `/${pid}/found` : `/${pid}/${f.stage}`;
  sides = SLOTSP.map((slot) => renderShape(layoutP(slot, N), faceletsP(N).filter((x) => x.slot === slot).map((x) => PLASTIC[truth[x.i]]), R, { scene }));
}

const FPS = 10, UP = 2;
const frames: Img[] = [];
const hold = (img: Img, secs: number) => { for (let i = 0; i < secs * FPS; i++) frames.push(img); };
if (inHand) { const room = roomOnly(R); for (let i = 0; i < 2 * FPS; i++) frames.push(room()); } else hold(renderEmpty(R), 1.5);
// a bigger megaminx takes longer to lock on (about a second the first time)
if (inHand) for (const cam of cams) { for (let i = 0; i < 4.5 * FPS; i++) frames.push(cam()); const room = roomOnly(R); for (let i = 0; i < FPS; i++) frames.push(room()); }
else for (const img of sides) { hold(img, img.width > 200 ? 5 : 2.5); hold(renderEmpty(R), 0.8); }
const W = Math.max(...sides.map((s) => s.width)) > 200 ? Math.max(...sides.map((s) => s.width)) : 200 * UP; // many small stickers: same size as the app reads, no blur from resizing
const parts: Buffer[] = [Buffer.from(`YUV4MPEG2 W${W} H${W} F${FPS}:1 Ip A1:1 C420jpeg\n`)];
for (const img of frames) {
  const Y = Buffer.alloc(W * W), U = Buffer.alloc((W / 2) * (W / 2)), V = Buffer.alloc((W / 2) * (W / 2));
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const o = (Math.floor((y * img.width) / W) * img.width + Math.floor((x * img.width) / W)) * 4; // any picture size onto the 400-pixel video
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
writeFileSync(join(dir, `${pid}-${lastOnly ? "last-" : ""}${scene}.y4m`), Buffer.concat(parts));
writeFileSync(join(dir, `expected-${pid}${lastOnly && pid.includes("x") ? "-last" : ""}.txt`), expected + "\n");
console.log(`wrote ${pid}-${lastOnly ? "last-" : ""}${scene}.y4m (${frames.length} frames), expected ${expected}`);
