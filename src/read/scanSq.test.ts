// Square-1 camera scan on fake pictures (Round 13): cube shape, six photos,
// held any of the four ways, pieces fitted, then the step. The rule as
// everywhere: never confidently wrong.
import { describe, expect, it } from "vitest";
import { applySq1, caseStateSq1, solvedSq1, type Sq1 } from "../cube/sq1";
import { square1 } from "../data/sq1";
import { cellCountSq, cubeShape, findStepSq1, firstIndexSq, layoutSq, readSq1, SLOTS_SQ, truthSq, type ColSq, type ScansSq } from "./sq1Scan";
import { findShape, isUnevenS, judgeShape } from "./shapes";
import { renderShape, rng } from "./synthshape";
import { renderEmpty, type Scene } from "./synthface";
import type { RGB } from "./colour";

const PLASTIC: Record<ColSq, RGB> = { Y: [238, 205, 12], W: [238, 238, 232], G: [55, 165, 60], B: [35, 95, 150], O: [255, 112, 25], R: [228, 52, 38] };
const key = (s: Sq1) => { const f = findStepSq1(s); return f.kind === "stage" ? f.stage : f.kind; };
const STAGES = square1.stages.filter((s) => s.id !== "shape");

function testSet(seed: number): { name: string; s: Sq1; hold: number }[] {
  const R = rng(seed), pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
  const algs = STAGES.flatMap((s) => (s.cases ?? []).map((c) => c.algs[0]));
  const out: { name: string; s: Sq1; hold: number }[] = [];
  for (const st of STAGES) for (const c of st.cases ?? []) out.push({ name: c.id, s: applySq1(caseStateSq1(c.algs[0]), `(${pick([0, 3, 6, 9])},${pick([0, 3, 6, 9])})`), hold: Math.floor(R() * 4) });
  for (let i = 0; i < 6; i++) {
    let s = solvedSq1();
    for (let j = 0; j < 5; j++) s = applySq1(s, `(${pick([0, 3, 6, 9])},${pick([0, 3, 6, 9])}) ${pick(algs)}`);
    out.push({ name: "mixed", s, hold: Math.floor(R() * 4) });
  }
  out.push({ name: "solved", s: solvedSq1(), hold: Math.floor(R() * 4) });
  return out;
}

describe("square-1 steps", () => {
  it("every case lands on its own step (any quarter turns of the layers)", () => {
    for (const st of STAGES) for (const c of st.cases ?? []) for (const u of ["", "(3,0)", "(0,6)", "(9,3)"]) {
      const s = applySq1(caseStateSq1(c.algs[0]), u);
      expect(cubeShape(s), c.id).toBe(true);
      expect(key(s), c.id).toBe(st.id);
    }
    expect(key(solvedSq1())).toBe("solved");
  });
  it("a perfect read gives the puzzle back, held any of the four ways", () => {
    for (const x of testSet(3)) for (let hold = 0; hold < 4; hold++) {
      const t = truthSq(x.s, hold), scans: ScansSq = {};
      for (const sl of SLOTS_SQ) { const f = firstIndexSq(sl); scans[sl] = { samples: t.slice(f, f + cellCountSq(sl)).map((c) => PLASTIC[c]) }; }
      const rd = readSq1(scans);
      expect(rd.problem, x.name).toBe(null);
      expect(JSON.stringify(rd.state), x.name).toBe(JSON.stringify(x.s));
    }
  });
});

describe("square-1 fake scans", () => {
  for (const scene of ["normal", "dim", "glare", "offset"] as Scene[]) {
    it(`${scene}: never confidently wrong`, { timeout: 600_000 }, () => {
      const R = rng(scene.length * 71 + 5), set = testSet(17);
      let right = 0, ringedRight = 0, again = 0, ringedWrong = 0, wrong = 0, notTaken = 0;
      const bad: string[] = [];
      for (const x of set) {
        const t = truthSq(x.s, x.hold), scans: ScansSq = {};
        let missed = 0;
        for (const sl of SLOTS_SQ) {
          const L = layoutSq(sl), f = firstIndexSq(sl), cols = t.slice(f, f + cellCountSq(sl)).map((c) => PLASTIC[c]);
          let r = findShape(renderShape(L, cols, R, { scene }), L);
          for (let i = 0; i < 2 && !judgeShape(r).ok; i++) r = findShape(renderShape(L, cols, R, { scene }), L);
          if (!judgeShape(r).ok) missed++;
          scans[sl] = { samples: r.cells.map((c) => c.rgb), uneven: r.cells.map(isUnevenS) };
        }
        if (missed) { notTaken++; continue; }
        const rd = readSq1(scans), good = key(rd.state) === key(x.s);
        if (rd.problem === "unreadable") again++;
        else if (rd.problem === "check") good ? ringedRight++ : ringedWrong++;
        else if (good) right++; else { wrong++; bad.push(`${x.name}: ${key(rd.state)} want ${key(x.s)}`); }
      }
      console.log(`SQ1 SCAN ${scene}: right step ${right}/${set.length} (${((100 * right) / set.length).toFixed(1)}%) + ${ringedRight} right with red rings; ${again} "scan again"; ${ringedWrong} wrong but ringed; ${wrong} confidently wrong${bad.length ? ` [${bad.join("; ")}]` : ""}; ${notTaken} not taken in 3 pictures.`);
      expect(wrong).toBe(0);
    });
  }
  it("an empty table is never taken", () => {
    const R = rng(9);
    let taken = 0;
    for (let i = 0; i < 20; i++) for (const sl of ["top", "front"] as const) if (judgeShape(findShape(renderEmpty(R), layoutSq(sl))).ok) taken++;
    console.log(`SQ1 EMPTY table: ${taken}/40 captured`);
    expect(taken).toBe(0);
  });
});
