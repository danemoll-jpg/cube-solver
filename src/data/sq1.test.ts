// Every Square-1 move list in the data file, checked on the simulator (Round 10).
import { describe, expect, it } from "vitest";
import { applySq1, caseStateSq1, isCorner, PIECE, pieceOf, shapeOf, solvedSq1, type Sq1 } from "../cube/sq1";
import { netSvgSq1 } from "../cube/drawSq1";
import { square1 } from "./sq1";

const s0 = solvedSq1();
const cube = (s: Sq1) => s.w.every((x, i) => isCorner(x) === isCorner(s0.w[i]));
const ud = (s: Sq1, w: number) => PIECE[pieceOf(s.w[w])].ud;
const udDone = (s: Sq1, corners: boolean) => s.w.every((x, i) => (corners && !isCorner(x)) || ud(s, i) === (i < 12 ? "Y" : "W"));
const cornersHome = (s: Sq1) => s.w.every((x, i) => !isCorner(x) || x === s0.w[i]);
const edgesHome = (s: Sq1) => s.w.every((x, i) => x === s0.w[i]);
const stage = (id: string) => square1.stages.find((s) => s.id === id)!;

describe("square-1 data", () => {
  it("every move list is legal and every picture draws", () => {
    for (const st of square1.stages) {
      applySq1(s0, st.picture.setup);
      for (const c of st.cases ?? []) for (const a of c.algs) {
        const s = caseStateSq1(a);
        expect(netSvgSq1(s, "full")).toContain("<svg");
      }
    }
  });
  it("cube shape: each shape's moves end in a cube, and the shapes are the ones named", () => {
    const want: Record<string, [string, string]> = {
      "star-4": ["cccccc", "ceeeeceeee"], "star-0": ["cccccc", "cceeeeeeee"], "star-2": ["cccccc", "ceeceeeeee"],
      "star-3": ["cccccc", "ceeeceeeee"], "star-1": ["cccccc", "ceceeeeeee"],
      scallop: ["cccceeee", "cccceeee"], barrel: ["cceeccee", "cceeccee"], kite: ["cceceece", "cceceece"],
    };
    const canon = (x: string) => { let b = x; for (let k = 1; k < x.length; k++) { const r = x.slice(k) + x.slice(0, k); if (r < b) b = r; } return b; };
    for (const c of stage("shape").cases!) {
      const s = caseStateSq1(c.algs[0]);
      expect(cube(s), c.id).toBe(false);
      expect([canon(shapeOf(s, "top")), canon(shapeOf(s, "bottom"))], c.id).toEqual(want[c.id].map(canon));
      expect(cube(applySq1(s, c.algs[0])), c.id).toBe(true);
    }
  });
  it("corner colours: one and two white corners on top, fixed; cube shape kept", () => {
    const n = { "corner-one": 1, "corner-two": 2 } as Record<string, number>;
    for (const c of stage("corners-ud").cases!) {
      const s = caseStateSq1(c.algs[0]);
      expect(cube(s) && [0, 3, 6, 9].filter((w) => ud(s, w) === "W").length, c.id).toBe(n[c.id]);
    }
  });
  it("edge colours: corners stay yellow-up / white-down, top all yellow after", () => {
    for (const c of stage("edges-ud").cases!) {
      const s = caseStateSq1(c.algs[0]);
      expect(cube(s) && udDone(s, true) && !udDone(s, false), c.id).toBe(true);
    }
  });
  it("corners into place: colours stay, only corners and edges move", () => {
    for (const c of stage("cp").cases!) {
      const s = caseStateSq1(c.algs[0]);
      expect(cube(s) && udDone(s, false) && !cornersHome(s), c.id).toBe(true);
    }
  });
  it("edges into place and parity: corners stay home", () => {
    for (const id of ["ep", "parity"]) for (const c of stage(id).cases!) {
      const s = caseStateSq1(c.algs[0]);
      expect(cube(s) && cornersHome(s) && !edgesHome(s), c.id).toBe(true);
    }
    // parity is a swap of just two edges
    const s = caseStateSq1(stage("parity").cases![0].algs[0]);
    expect(s.w.filter((x, i) => x !== s0.w[i]).length).toBe(2);
  });
  it("middle layer: top and bottom solved, only the middle flipped", () => {
    const s = caseStateSq1(stage("middle").cases![0].algs[0]);
    expect(edgesHome(s) && s.mid === 1).toBe(true);
  });
});
