// Every Square-2 move list, checked on the simulator (Round 10).
import { describe, expect, it } from "vitest";
import { applySq1, applySq2, caseStateSq2, invertSq1, sameSq1, solvedSq1, canSlash } from "../cube/sq1";
import { netSvgSq1 } from "../cube/drawSq1";
import { square1 } from "./sq1";
import { square2 } from "./sq2";

const s0 = solvedSq1();
const moved = (alg: string) => { const s = caseStateSq2(alg); return s.w.map((x, i) => (x !== s0.w[i] ? i : -1)).filter((i) => i >= 0); };

describe("square-2 data", () => {
  it("pairing moves: each moves exactly three pieces and leaves the middle", () => {
    const want: Record<string, number[]> = { down: [0, 11, 17], up: [0, 11, 17], top3: [0, 10, 11] };
    for (const c of square2.stages[0].cases!) {
      expect(moved(c.algs[0]), c.id).toEqual(want[c.id]);
      expect(caseStateSq2(c.algs[0]).mid, c.id).toBe(0);
    }
  });
  it("down and up undo each other; top3 is a 3-cycle (three times = nothing)", () => {
    const [down, up, top3] = square2.stages[0].cases!.map((c) => c.algs[0]);
    expect(sameSq1(applySq2(s0, `${down} ${up}`), s0)).toBe(true);
    expect(sameSq1(applySq2(s0, `${top3} ${top3}`), s0)).toBe(false);
    expect(sameSq1(applySq2(s0, `${top3} ${top3} ${top3}`), s0)).toBe(true);
  });
  it("after pairing it is a Square-1: every Square-1 move does the same on the Square-2", () => {
    for (const st of square1.stages) for (const c of st.cases ?? []) for (const a of c.algs) {
      const s1 = applySq1(s0, invertSq1(a)), s2 = caseStateSq2(a);
      if (st.id !== "shape") expect(sameSq1(s1, s2), `${c.id}`).toBe(true);
    }
    // the later steps are the Square-1's own
    expect(square2.stages.slice(1).map((s) => s.id)).toEqual(square1.stages.slice(1).map((s) => s.id));
  });
  it("on a Square-2 a slice is always possible, and the pictures draw a line between every two pieces", () => {
    const s = applySq2(s0, "(2,0)");
    expect(canSlash(s)).toBe(false); // it would be on a Square-1
    expect(() => applySq2(s, "/")).not.toThrow();
    const lines = (svg: string) => (svg.match(/<line /g) ?? []).length;
    expect(lines(netSvgSq1(s0, "full", 160, true)) - lines(netSvgSq1(s0, "full", 160))).toBe(8);
  });
});
