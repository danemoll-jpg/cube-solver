// The auto-photo on lifelike pictures (v6.2): a puzzle in a shaky hand, tilted,
// rounded tips, fingers on the rim, a shine, a messy room. Every side must be
// taken by itself within a few seconds, with no sticker confidently wrong, and
// an empty room must never be taken.
import { describe, expect, it } from "vitest";
import { applyAlgP, solvedP, type Side } from "../cube/pyra";
import { AutoShot, NEED_MS, NEED_SHINY_MS, sameSide, type AutoFrame } from "./auto";
import type { RGB } from "./colour";
import { findGrid, isUneven, type Grid } from "./grid";
import { layoutM } from "./minxScan";
import { faceletsP, layoutP, readPyra, SLOTSP, truthP, type ScansP } from "./pyraScan";
import { judge2 } from "./scan2";
import { LAYOUT_K } from "./skewbScan";
import { layoutL } from "./cubeLast";
import { findShape, isUnevenS, judgeShape, type Layout, type Place } from "./shapes";
import { layoutSq } from "./sq1Scan";
import { rng } from "./synthface";
import { handHeld, roomOnly, squareLayout } from "./synthreal";
import type { Img } from "./colour";

const C: RGB[] = [[40, 170, 70], [222, 40, 40], [30, 90, 200], [240, 210, 20]];
const shares = (c: RGB) => c.map((v) => v / (c[0] + c[1] + c[2] + 1));
const nearest = (c: RGB) => { const d = C.map((q) => Math.hypot(...shares(q).map((v, i) => v - shares(c)[i]))); return d.indexOf(Math.min(...d)); };

/** Frames every 130 ms, as the app looks, until it takes the photo (or gives up). */
function watch(cam: () => Img, L: Layout, n: number, secs = 5) {
  const A = new AutoShot();
  let g: Grid | undefined, pl: Place | undefined;
  for (let t = 0; t < secs * 1000; t += 130) {
    const img = cam(), r = n ? findGrid(img, g, n) : findShape(img, L, pl);
    if ("grid" in r) g = r.grid; else pl = r.place;
    const at = "grid" in r ? r.grid : r.place, uneven = r.cells.map("grid" in r ? isUneven : isUnevenS);
    const found = "grid" in r ? judge2(r).found : judgeShape(r).found;
    const a = A.feed({ t, key: "x", found, rgb: r.cells.map((c) => c.rgb), unsure: r.cells.map((c, k) => c.kind === "bad" || uneven[k]), uneven, x: at.cx / img.width, y: at.cy / img.width });
    if (a.take) return { ...a.take, secs: t / 1000 };
  }
  return null;
}

const KINDS: [string, (i: number) => Layout, number, number, number][] = [
  // name, side, cube size (0 = not a cube), slope, how many to try
  ["pyraminx", (i) => layoutP(SLOTSP[i % 4], 3), 0, 19.5, 16], ["5-layer pyraminx", (i) => layoutP(SLOTSP[i % 4], 5), 0, 19.5, 12],
  ["2x2", () => squareLayout(2), 2, 0, 12], ["3x3", () => squareLayout(3), 3, 0, 12], ["4x4", () => squareLayout(4), 4, 0, 10], ["5x5", () => squareLayout(5), 5, 0, 8],
  ["6x6", () => squareLayout(6), 6, 0, 5], ["7x7", () => squareLayout(7), 7, 0, 5],
  ["megaminx", () => layoutM("megaminx", "s1"), 0, 26.5, 8], ["gigaminx", () => layoutM("gigaminx", "s1"), 0, 26.5, 4], ["square-1 top", () => layoutSq("top"), 0, 0, 8], ["square-1 side", () => layoutSq("front"), 0, 0, 8], ["skewb", () => LAYOUT_K, 0, 0, 12], ["3x3 last layer", () => layoutL(3), 0, 0, 12], ["2x2 last layer", () => layoutL(2), 0, 0, 12],
];
describe("auto-photo, held in a hand", () => {
  for (const [name, side, n, slope, count] of KINDS)
    it(`${name}: taken by itself, no sticker confidently wrong; an empty room never`, { timeout: 400000 }, () => {
      const R = rng(4242);
      let taken = 0, wrong = 0, unsure = 0, all = 0, slow = 0, rooms = 0;
      for (let i = 0; i < count; i++) {
        const L = side(i), cols = L.cells.map(() => Math.floor(R() * C.length));
        const t = watch(handHeld(L, cols.map((c) => C[c]), R, { body: i % 2 ? "stickerless" : "black", slope, rough: i % 4 > 1, dim: i % 5 === 4 }), L, n);
        if (t) { taken++; slow = Math.max(slow, t.secs); t.samples.forEach((c, k) => { all++; if (t.uneven[k]) unsure++; else if (nearest(c) !== cols[k]) wrong++; }); }
        if (watch(roomOnly(R, L.px), L, n, 2)) rooms++;
      }
      console.log(`AUTO ${name}: taken ${taken}/${count}, slowest ${slow.toFixed(1)} s, unsure ${((100 * unsure) / all).toFixed(1)}%, wrong ${wrong}/${all}; empty room taken ${rooms}/${count}`);
      expect(rooms).toBe(0);
      expect(taken).toBeGreaterThanOrEqual(Math.floor(count * 0.9));
      expect(wrong).toBeLessThanOrEqual(all * 0.02);
    });
  it("pyraminx start to finish: photos by themselves, then read: never confidently wrong", { timeout: 400000 }, () => {
    const PL: Record<Side, RGB> = { F: C[0], L: C[1], R: C[2], D: C[3] };
    const R = rng(99), pick = (a: string[]) => a[Math.floor(R() * a.length)];
    let right = 0, ringed = 0, again = 0, missed = 0, bad = 0;
    for (let i = 0; i < 12; i++) {
      const N = i % 3 === 2 ? 5 : 3, sets = N === 3 ? ["U", "L", "R", "B", "u", "l"] : ["1U", "1-2L", "3R", "1-2B", "2U"];
      const truth = truthP(applyAlgP(solvedP(N), Array.from({ length: 12 }, () => pick(sets)).join(" "), N), N), scans: ScansP = {};
      for (const s of SLOTSP) {
        const L = layoutP(s, N), t = watch(handHeld(L, faceletsP(N).filter((f) => f.slot === s).map((f) => PL[truth[f.i]]), R, { body: i % 2 ? "stickerless" : "black", slope: 19.5, rough: i % 4 > 1 }), L, 0);
        if (t) scans[s] = t;
      }
      if (SLOTSP.some((s) => !scans[s])) { missed++; continue; }
      const r = readPyra(scans, N), ok = r.shown.every((c, k) => c === truth[k]);
      if (r.problem === "unreadable") again++; else if (r.problem === "check") ringed++; else if (ok) right++; else bad++;
    }
    console.log(`AUTO pyraminx start to finish: ${right} right, ${ringed} with red rings, ${again} "scan again", ${missed} not taken, ${bad} confidently wrong (of 12)`);
    expect(bad).toBe(0);
    expect(right + ringed).toBeGreaterThanOrEqual(10);
  });
});

describe("auto-photo rule", () => {
  const G: RGB = [40, 170, 70];
  const frame = (t: number, o: Partial<AutoFrame> = {}): AutoFrame => ({ t, key: "a", found: true, rgb: [G, G, G, G], unsure: [false, false, false, false], uneven: [false, false, false, false], x: 0.5, y: 0.5, ...o });
  const run = (f: (i: number) => Partial<AutoFrame>, n = 40) => { const A = new AutoShot(); for (let i = 0; i < n; i++) if (A.feed(frame(i * 100, f(i))).take) return i * 100; return -1; };
  it("a clear, still side: about 0.6 s", () => expect(run(() => ({}))).toBe(NEED_MS));
  it("a shine that stays: a bit longer, then taken anyway, that sticker unsure", () => {
    expect(run(() => ({ unsure: [true, false, false, false], uneven: [true, false, false, false] }))).toBe(NEED_SHINY_MS);
    const A = new AutoShot(); let t = null;
    for (let i = 0; !t; i++) t = A.feed(frame(i * 100, { unsure: [true, false, false, false], uneven: [true, false, false, false] })).take;
    expect(t.uneven).toEqual([true, false, false, false]);
  });
  it("one bad frame doesn't start the wait over", () => expect(run((i) => ({ found: i !== 4 }))).toBeLessThanOrEqual(900));
  it("mostly unreadable, moving, or nothing there: not taken", () => {
    expect(run(() => ({ unsure: [true, true, true, false] }))).toBe(-1);
    expect(run((i) => ({ x: i % 2 ? 0.4 : 0.6 }))).toBe(-1);
    expect(run(() => ({ found: false }))).toBe(-1);
  });
  it("knows the side it just took, in other light and with a shine, but not a new one", () => {
    const a = [C[0], C[1], C[2], C[3], C[0], C[1], C[2], C[3], C[0]], dimmer = a.map((c) => c.map((v) => v * 0.8) as RGB);
    expect(sameSide(dimmer, a)).toBe(true);
    expect(sameSide(a.map((c, i): RGB => (i === 3 ? [255, 255, 255] : c)), a, a.map((_, i) => i === 3))).toBe(true);
    expect(sameSide(a.map((_, i) => C[(i + 1) % 4]), a)).toBe(false);
    expect(sameSide([C[0], C[1], C[2], C[3], C[0]], [C[0], C[1], C[2], C[3]])).toBe(false); // the next side has more stickers (Square-1)
    expect(sameSide([C[0], C[1], C[2], C[0]], [C[0], C[1], C[2], C[3]])).toBe(false);
  });
});
