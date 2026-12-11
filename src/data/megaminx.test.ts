// Megaminx (3 layers): every alg checked piece by piece with our simulator,
// which is cubing.js's own puzzle (src/cube/minx.test.ts).
import { describe, expect, it } from "vitest";
import { applyAlgM, caseStateM, changedM, coloursM, geoOf, parseAlgM, solvedM, stepOfPlace } from "../cube/minx";
import { megaminx } from "./megaminx";

const stepOf = (k: string) => { const [o, i] = k.split(":"); return stepOfPlace(o, +i); };
const STEP: Record<string, number> = { star: 1, corners: 2, edges2: 3, corners2: 4, edges5: 5, corners6: 6, edges7: 7 };

describe("megaminx", () => {
  const stages = megaminx.stages;
  it("piece places fall into the right steps (5 / 5 / 5 / 5 / 10 / 5 / 5 / 10)", () => {
    const count = new Map<number, number>();
    for (const [o, n] of [["CORNERS", 20], ["EDGES", 30]] as const) for (let i = 0; i < n; i++) count.set(stepOfPlace(o, i), (count.get(stepOfPlace(o, i)) ?? 0) + 1);
    expect([...count].sort((a, b) => a[0] - b[0])).toEqual([[1, 5], [2, 5], [3, 5], [4, 5], [5, 10], [6, 5], [7, 5], [9, 10]]);
  });
  it("every alg reads; pictures in a step all differ", () => {
    for (const s of stages) {
      const keys = s.cases!.map((c) => [...coloursM(caseStateM(c.algs[0]))].join());
      expect(new Set(keys).size, s.id).toBe(keys.length);
      for (const c of s.cases!) for (const a of c.algs) expect(() => parseAlgM(a)).not.toThrow();
    }
  });
  it("steps 1–7: each alg puts exactly one piece of its step home and breaks nothing finished", () => {
    for (const s of stages.filter((x) => STEP[x.id])) for (const c of s.cases!) {
      const changed = changedM(applyAlgM(solvedM(), c.algs[0]));
      for (const k of changed) expect(stepOf(k), `${c.id} moved a step-${stepOf(k)} piece`).toBeGreaterThanOrEqual(STEP[s.id]);
      expect(changed.filter((k) => stepOf(k) === STEP[s.id]).length, c.id).toBe(1);
    }
  });
  const grey = "#888888";
  const top = (kind: string) => geoOf("megaminx").polys.filter((p) => p.face === "U" && p.id.startsWith(kind)).map((p) => p.id);
  it("grey star: only the top moves, and the star comes out", () => {
    for (const c of stages.find((s) => s.id === "star-top")!.cases!) {
      for (const k of changedM(applyAlgM(solvedM(), c.algs[0]))) expect(stepOf(k)).toBe(9);
      const before = coloursM(caseStateM(c.algs[0]));
      expect(top("EDGES").filter((id) => before.get(id) !== grey).length, c.id).toBeGreaterThan(0);
    }
  });
  it("grey edges and corners in place: only the top moves; corners-in-place moves only 3 corners", () => {
    for (const id of ["edges-top", "corners-place"]) for (const c of stages.find((s) => s.id === id)!.cases!) {
      const ch = changedM(applyAlgM(solvedM(), c.algs[0]));
      for (const k of ch) expect(stepOf(k), c.id).toBe(9);
      if (id === "corners-place") expect(ch.sort()).toEqual(ch.filter((k) => k.startsWith("CORNERS")).sort()), expect(ch.length).toBe(3);
      else { // edges never flip; grey stays on top
        const after = coloursM(caseStateM(c.algs[0]));
        for (const e of top("EDGES")) expect(after.get(e)).toBe(grey);
      }
    }
  });
  it("turning corners: ×2 then a top turn then ×4 puts everything back except the top", () => {
    const [x2, x4] = stages.find((s) => s.id === "corners-turn")!.cases!.map((c) => c.algs[0]);
    for (const u of ["U", "U2", "U'", "U2'"]) {
      const ch = changedM(applyAlgM(solvedM(), `${x2} ${u} ${x4} ${u.endsWith("'") ? u.slice(0, -1) : u + "'"}`));
      expect(ch.length).toBe(2);
      for (const k of ch) expect(k.startsWith("CORNERS") && stepOf(k) === 9).toBe(true);
    }
    expect(changedM(applyAlgM(solvedM(), `${x2} ${x4}`))).toEqual([]);
  });
});
