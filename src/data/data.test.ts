// Checks every alg in the data files: it must do its job without breaking
// what's already solved, and every case must be a different picture.
import { describe, expect, it } from "vitest";
import { applyAlg, caseState, isCorner, piecesHome, reHold, solved, type State } from "../cube/sim";
import { f2lKey, ollKey, pllKey } from "../cube/ll";
import { cube3 } from "./cube3";
import { cube2 } from "./cube2";
import type { Puzzle } from "./types";

const stage = (p: Puzzle, id: string) => p.stages.find((s) => s.id === id)!;
const allUp = (s: State, cornersOnly = false) =>
  s.filter((k) => k.pos[1] === 1 && k.n[1] === 1 && (!cornersOnly || isCorner(k.pos))).every((k) => k.homeN[1] === 1);
const f2lHome = (s: State) => piecesHome(reHold(s), (h) => h[1] <= 0);
const llOnly = (alg: string) => f2lHome(applyAlg(solved(), alg));
const cornersD = (s: State) => piecesHome(reHold(s), (h) => h[1] === -1 && isCorner(h));

function distinct(keys: string[]) {
  return new Set(keys).size === keys.length;
}

describe("3x3 CFOP data", () => {
  it("every alg in every case parses and keeps orientation", () => {
    for (const st of cube3.stages) for (const c of st.cases ?? []) for (const a of c.algs) applyAlg(solved(), a);
  });

  it("F2L: 41 different cases, each alg only fixes the front-right pair", () => {
    const cs = stage(cube3, "f2l").cases!;
    expect(cs.length).toBe(41);
    const keys = cs.map((c) => {
      for (const a of c.algs) {
        const s = caseState(a);
        expect(piecesHome(reHold(s), (h) => h[1] <= 0 && !(h[0] === 1 && h[2] === 1)), `${c.id} ${a}`).toBe(true);
        expect(f2lKey(s), `${c.id} alt alg ${a} is a different case`).toBe(f2lKey(caseState(c.algs[0])));
      }
      return f2lKey(caseState(c.algs[0]));
    });
    expect(distinct(keys)).toBe(true);
    expect(keys).not.toContain(f2lKey(solved()));
  });

  it("OLL: 57 different cases, algs keep F2L", () => {
    const cs = stage(cube3, "oll").cases!;
    expect(cs.length).toBe(57);
    const keys = cs.map((c) => {
      for (const a of c.algs) expect(llOnly(a), `${c.id}: ${a}`).toBe(true);
      return ollKey(caseState(c.algs[0]), 3);
    });
    const dup = keys.map((k, i) => [cs[i].id, cs[keys.indexOf(k)].id]).filter(([a, b]) => a !== b);
    expect(dup).toEqual([]);
    expect(keys).not.toContain(ollKey(solved(), 3));
  });

  it("PLL: 21 different cases, algs keep F2L and the yellow top", () => {
    const cs = stage(cube3, "pll").cases!;
    expect(cs.length).toBe(21);
    const keys = cs.map((c) => {
      for (const a of c.algs) {
        expect(llOnly(a), `${c.id}: ${a}`).toBe(true);
        expect(allUp(caseState(a)), `${c.id} changes orientation`).toBe(true);
      }
      return pllKey(caseState(c.algs[0]), 3);
    });
    const dup = keys.map((k, i) => [cs[i].id, cs[keys.indexOf(k)].id]).filter(([a, b]) => a !== b);
    expect(dup).toEqual([]);
    expect(keys).not.toContain(pllKey(solved(), 3));
  });

  it("2-look sets", () => {
    const eo = stage(cube3, "oll-eo").cases!.map((c) => ollKey(caseState(c.algs[0]), 3, "edges"));
    expect(eo.length).toBe(3);
    expect(distinct(eo)).toBe(true);
    const co = stage(cube3, "oll-co").cases!;
    expect(co.length).toBe(7);
    expect(distinct(co.map((c) => ollKey(caseState(c.algs[0]), 3)))).toBe(true);
    for (const c of co) expect(ollKey(caseState(c.algs[0]), 3, "edges")).toBe(ollKey(solved(), 3, "edges"));
    const cp = stage(cube3, "pll-cp").cases!.map((c) => pllKey(caseState(c.algs[0]), 3, "corners"));
    expect(cp.length).toBe(2);
    expect(distinct(cp)).toBe(true);
    const ep = stage(cube3, "pll-ep").cases!;
    expect(ep.length).toBe(4);
    for (const c of ep) expect(pllKey(caseState(c.algs[0]), 3, "corners")).toBe(pllKey(solved(), 3, "corners"));
  });
});

describe("2x2 data", () => {
  it("white-layer corner cases: 5 different, each only moves the front-right white corner", () => {
    const cs = stage(cube2, "layer").cases!;
    expect(cs.length).toBe(5);
    const keyOf = (s: State) => s.filter((k) => k.home.join() === "1,-1,1").map((k) => k.homeN.join() + ">" + k.pos.join() + ">" + k.n.join()).sort().join(" ");
    const keys = cs.map((c) => {
      for (const a of c.algs) {
        const s = caseState(a);
        expect(piecesHome(s, (h) => h[1] === -1 && isCorner(h) && !(h[0] === 1 && h[2] === 1)), `${c.id}: ${a}`).toBe(true);
        expect(keyOf(s), `${c.id}: ${a} is a different case`).toBe(keyOf(caseState(c.algs[0])));
      }
      return keyOf(caseState(c.algs[0]));
    });
    expect(distinct(keys)).toBe(true);
  });
  it("top-yellow cases: 7 different, keep the white layer", () => {
    const cs = stage(cube2, "top").cases!;
    for (const c of cs) for (const a of c.algs) expect(cornersD(applyAlg(solved(), a)), `${c.id}: ${a}`).toBe(true);
    const keys = cs.map((c) => ollKey(caseState(c.algs[0]), 2));
    expect(cs.length).toBe(7);
    const dup = keys.map((k, i) => [cs[i].id, cs[keys.indexOf(k)].id]).filter(([a, b]) => a !== b);
    expect(dup).toEqual([]);
  });
  it("side cases: 2 different, keep yellow top", () => {
    const cs = stage(cube2, "sides").cases!;
    for (const c of cs) {
      expect(cornersD(applyAlg(solved(), c.algs[0]))).toBe(true);
      expect(allUp(caseState(c.algs[0]), true)).toBe(true);
    }
    expect(distinct(cs.map((c) => pllKey(caseState(c.algs[0]), 2)))).toBe(true);
  });
});

describe("stage pictures", () => {
  it("all parse", () => {
    for (const p of [cube3, cube2]) for (const s of p.stages) applyAlg(solved(), s.picture.setup);
  });
});
