// Our Square-1 simulator against cubing.js itself (Round 10).
import { describe, expect, it } from "vitest";
import { puzzles } from "cubing/puzzles";
import { applySq1, canSlash, invertSq1, PIECE, pieceOf, isCorner, sameSq1, solvedSq1 } from "./sq1";

describe("square-1 simulator", () => {
  it("gives exactly cubing.js's pieces for random legal algs", async () => {
    const kp = await puzzles.square1.kpuzzle();
    const s0 = solvedSq1();
    let seed = 7;
    const rnd = (n: number) => Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n);
    for (let t = 0; t < 40; t++) {
      let s = solvedSq1(), alg = "";
      for (let k = 0; k < 10; k++) {
        let a = 0, b = 0;
        do { a = rnd(12) - 5; b = rnd(12) - 5; } while (!canSlash(applySq1(s, `(${a},${b})`)));
        alg += ` (${a},${b}) /`;
        s = applySq1(s, `(${a},${b}) /`);
      }
      const theirs = kp.defaultPattern().applyAlg(alg).patternData;
      expect(theirs.WEDGES.pieces.map((p) => s0.w[p]), alg).toEqual(s.w);
      expect(theirs.EQUATOR.orientation[1] / 3, alg).toBe(s.mid);
      expect(sameSq1(applySq1(s, invertSq1(alg)), s0), alg).toBe(true);
    }
  });
  it("has cubing.js's colours: red front, blue left, orange back, green right", async () => {
    const s = solvedSq1();
    const side = (w: number) => PIECE[pieceOf(s.w[w])].sides[isCorner(s.w[w]) ? s.w[w] & 1 : 0];
    // cubing.js's sticker colours for wedges 0–23 (its Square-1 SVG)
    const theirs = "RBBBOOOGGGRRRRGGGOOOBBBR";
    expect(Array.from({ length: 24 }, (_, w) => side(w)).join("")).toBe(theirs);
  });
  it("refuses a slice through a corner", () => {
    expect(() => applySq1(solvedSq1(), "(2,0) /")).toThrow();
    expect(() => applySq1(solvedSq1(), "(0,1) /")).toThrow();
  });
});
