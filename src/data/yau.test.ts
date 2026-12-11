// Yau for the 4x4 and 5x5 (Round 11): every move list keeps what that step
// must keep, checked sticker by sticker on the big-cube simulator (on the
// 5x5 that includes the edge middles and the fixed middles).
import { describe, expect, it } from "vitest";
import { applyAlgN, faceOfN, kindN, solvedN, type StateN } from "../cube/simN";
import { cube4yau, cube5yau } from "./big";
import { findPuzzle, groupRoute } from "./index";

const key = (k: { pos: number[]; n: number[] }) => k.pos.join() + "|" + k.n.join();
const col = (s: StateN) => new Map(s.map((k) => [key(k), faceOfN(k.homeN)]));
/** Does the alg (from solved) leave these middles and these bottom-edge places as they were? */
function keeps(N: number, alg: string, centres: string[], cross: string[]) {
  const M = N - 1, s0 = solvedN(N);
  const a = col(s0), b = col(applyAlgN(s0, alg, N));
  const broken: string[] = [];
  for (const k of s0) {
    const kind = kindN(k.pos, N);
    if (kind === "centre" && centres.includes(faceOfN(k.n)) && a.get(key(k)) !== b.get(key(k))) broken.push(`middle ${faceOfN(k.n)}`);
    if (kind === "edge" && k.pos[1] === -M) {
      const slot = k.pos[0] === M ? "DR" : k.pos[0] === -M ? "DL" : k.pos[2] === M ? "DF" : "DB";
      if (cross.includes(slot) && a.get(key(k)) !== b.get(key(k))) broken.push(`edge ${slot}`);
    }
  }
  return [...new Set(broken)];
}
const ALL = ["U", "D", "F", "B", "R", "L"];

for (const [N, P] of [[4, cube4yau], [5, cube5yau]] as const) {
  const st = (id: string) => P.stages.find((s) => s.id === id)!;
  describe(`${N}x${N} Yau`, () => {
    it("has the Yau steps in order", () => {
      expect(P.stages.map((s) => s.id)).toEqual(["centres2", "cross3", "centres4", "cross4", "edges", "solve3", ...(N === 4 ? ["parity"] : [])]);
    });
    it("three cross edges: keep white and yellow middles and the cross edges already in", () => {
      for (const c of st("cross3").cases!) expect(keeps(N, c.algs[0], ["U", "D"], ["DL", "DB", "DR"]), c.id).toEqual([]);
    });
    it("last four middles: keep white, yellow and the three cross edges (white on the right while doing it)", () => {
      for (const c of st("centres4").cases!) {
        expect(keeps(N, c.algs[0], ["U", "D"], ["DL", "DB", "DR"]), c.id).toEqual([]);
        expect(keeps(N, c.algs[0], ALL, []).length, `${c.id} moves middles`).toBeGreaterThan(0);
      }
    });
    it("last cross edge: keeps all six middles and the other three cross edges", () => {
      for (const c of st("cross4").cases!) expect(keeps(N, c.algs[0], ALL, ["DL", "DB", "DR"]), c.id).toEqual([]);
    });
    it("pairing the other edges keeps every middle and the whole cross", () => {
      for (const c of st("edges").cases!) expect(keeps(N, c.algs[0], ALL, ["DL", "DB", "DR", "DF"]), c.id).toEqual([]);
    });
    it("the reduction tip is right: with white and yellow left and right, a bar drop keeps them", () => {
      expect(keeps(N, "z Rw U Rw' z'", ["U", "D"], [])).toEqual([]);
      expect(keeps(N, "Rw U Rw'", ["U"], []).length).toBeGreaterThan(0); // (with yellow on top it would break it)
    });
    it("is reachable from the method switch, and Back goes to Cubes", () => {
      expect(findPuzzle(`${N}x${N}yau`)).toBe(P);
      expect(groupRoute(`${N}x${N}yau`)).toBe("/g/cubes");
    });
  });
}

it("5x5 Yau: last-edge flip only touches the front top edge", () => {
  const alg = cube5yau.stages.find((s) => s.id === "edges")!.cases!.find((c) => c.id === "l2e-parity")!.algs[0];
  const s = applyAlgN(solvedN(5), alg, 5), a = col(solvedN(5)), b = col(s);
  const moved = solvedN(5).filter((k) => a.get(key(k)) !== b.get(key(k)));
  expect(moved.length).toBeGreaterThan(0);
  for (const k of moved) { expect(k.pos[1]).toBe(4); expect(k.pos[2]).toBe(4); } // UF only
});
