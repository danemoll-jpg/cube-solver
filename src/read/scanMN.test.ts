// Camera scan of the bigger megaminxes on fake pictures (Round 13): same 12
// sides as the megaminx (held white on top, as cubing.js starts them), step
// from the pieces. The rule as everywhere: never confidently wrong.
import { describe, expect, it } from "vitest";
import { applyAlgM, caseStateM, solvedM, type MState } from "../cube/minx";
import { eliteKilominx, gigaminx, masterKilominx, teraminx } from "../data/minxN";
import { cellsPerSide, findStepMinxN, layoutM, readMinx, SLOT_IDS, truthM, type ScansM } from "./minxScan";
import { findShape, isUnevenS, judgeShape } from "./shapes";
import { renderShape, rng } from "./synthshape";
import type { Scene } from "./synthface";
import type { RGB } from "./colour";
import type { Puzzle } from "../data/types";

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const SCENES: Scene[] = ["normal", "dim", "glare", "offset"];

for (const p of [gigaminx, masterKilominx, teraminx, eliteKilominx] as Puzzle[]) {
  const P = p.twisty, C = cellsPerSide(P);
  const key = (s: MState) => { const f = findStepMinxN(P, s, p.stages); return f.kind === "stage" ? f.stage : f.kind; };
  const set = (seed: number) => {
    const R = rng(seed), pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
    const out: { name: string; s: MState; k: number }[] = [];
    for (const st of p.stages) { const c = st.cases?.[0]; if (c) out.push({ name: c.id, s: caseStateM(c.algs[0], P), k: Math.floor(R() * 5) }); }
    out.push({ name: "outer scramble", s: applyAlgM(solvedM(P), Array.from({ length: 20 }, () => pick(["R", "U", "F", "L", "BR", "BL"]) + pick(["", "'", "2"])).join(" "), P), k: Math.floor(R() * 5) });
    out.push({ name: "solved", s: solvedM(P), k: Math.floor(R() * 5) });
    return out;
  };
  describe(`${p.name} camera scan`, () => {
    it("every case lands on its own step", () => {
      for (const st of p.stages) for (const c of st.cases ?? []) expect(key(caseStateM(c.algs[0], P)), c.id).toBe(st.id);
      expect(key(solvedM(P))).toBe("solved");
    });
    for (const scene of SCENES) it(`${scene}: never confidently wrong`, { timeout: 1_800_000 }, () => {
      const R = rng(scene.length * 97 + C);
      const xs = set(C);
      let right = 0, ringedRight = 0, again = 0, ringedWrong = 0, wrong = 0, notTaken = 0;
      const bad: string[] = [];
      for (const x of xs) {
        const t = truthM(P, x.s, x.k), scans: ScansM = {};
        let missed = 0;
        SLOT_IDS.forEach((id, n) => {
          const L = layoutM(P, id), cols = t.fills.slice(n * C, n * C + C).map(hex);
          let r = findShape(renderShape(L, cols, R, { scene }), L);
          for (let i = 0; i < 2 && !judgeShape(r).ok; i++) r = findShape(renderShape(L, cols, R, { scene }), L);
          if (!judgeShape(r).ok) missed++;
          scans[id] = { samples: r.cells.map((c) => c.rgb), uneven: r.cells.map(isUnevenS) };
        });
        if (missed) { notTaken++; continue; }
        const rd = readMinx(P, scans), good = key(rd.state) === key(x.s);
        if (rd.problem === "unreadable") again++;
        else if (rd.problem === "check") good ? ringedRight++ : ringedWrong++;
        else if (good) right++; else { wrong++; bad.push(`${x.name}: ${key(rd.state)} want ${key(x.s)}`); }
      }
      console.log(`MINX SCAN ${p.id} ${scene}: right step ${right}/${xs.length} + ${ringedRight} right with red rings; ${again} "scan again"; ${ringedWrong} wrong but ringed; ${wrong} confidently wrong${bad.length ? ` [${bad.join("; ")}]` : ""}; ${notTaken} not taken in 3 pictures.`);
      expect(wrong).toBe(0);
    });
  });
}
