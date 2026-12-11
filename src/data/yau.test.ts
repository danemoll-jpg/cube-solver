// Yau for the 4x4 (Round 11): every move list keeps what that step must keep,
// checked sticker by sticker on the big-cube simulator.
import { describe, expect, it } from "vitest";
import { applyAlgN, faceOfN, kindN, solvedN, type StateN } from "../cube/simN";
import { cube4yau } from "./big";
import { findPuzzle, groupRoute } from "./index";

const N = 4, M = 3, s0 = solvedN(N);
const key = (k: { pos: number[]; n: number[] }) => k.pos.join() + "|" + k.n.join();
const col = (s: StateN) => new Map(s.map((k) => [key(k), faceOfN(k.homeN)]));
/** Does the alg (from solved) leave these middles and these bottom-edge places as they were? */
function keeps(alg: string, centres: string[], cross: string[]) {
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
const st = (id: string) => cube4yau.stages.find((s) => s.id === id)!;
const ALL = ["U", "D", "F", "B", "R", "L"];

describe("4x4 Yau", () => {
  it("has the Yau steps in order", () => {
    expect(cube4yau.stages.map((s) => s.id)).toEqual(["centres2", "cross3", "centres4", "cross4", "edges", "solve3", "parity"]);
  });
  it("three cross edges: keep white and yellow middles and the cross edges already in", () => {
    for (const c of st("cross3").cases!) expect(keeps(c.algs[0], ["U", "D"], ["DL", "DB", "DR"]), c.id).toEqual([]);
  });
  it("last four middles: keep white, yellow and the three cross edges (white on the right while doing it)", () => {
    for (const c of st("centres4").cases!) {
      expect(keeps(c.algs[0], ["U", "D"], ["DL", "DB", "DR"]), c.id).toEqual([]);
      expect(keeps(c.algs[0], ALL, []).length, `${c.id} moves middles`).toBeGreaterThan(0);
    }
  });
  it("last cross edge: keeps all six middles and the other three cross edges", () => {
    for (const c of st("cross4").cases!) expect(keeps(c.algs[0], ALL, ["DL", "DB", "DR"]), c.id).toEqual([]);
  });
  it("pairing the other edges keeps every middle and the whole cross", () => {
    for (const c of st("edges").cases!) expect(keeps(c.algs[0], ALL, ["DL", "DB", "DR", "DF"]), c.id).toEqual([]);
  });
  it("the reduction tip is right: with white and yellow left and right, a bar drop keeps them", () => {
    expect(keeps("z Rw U Rw' z'", ["U", "D"], [])).toEqual([]);
    expect(keeps("Rw U Rw'", ["U"], []).length).toBeGreaterThan(0); // (with yellow on top it would break it)
  });
  it("is reachable from the 4x4's method switch, and Back goes to Cubes", () => {
    expect(findPuzzle("4x4yau")).toBe(cube4yau);
    expect(groupRoute("4x4yau")).toBe("/g/cubes");
  });
});
