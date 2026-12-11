// The megaminx camera scan on fake pictures (Round 13): 12 sides, grey half
// then turned over (which side faced you then is worked out), pieces fitted,
// then the step. The rule as everywhere: never confidently wrong.
import { describe, expect, it } from "vitest";
import { applyAlgM, caseStateM, solvedM, type MState } from "../cube/minx";
import { megaminx } from "../data/megaminx";
import { cellsPerSide, findStepMega, layoutM, readMinx, SLOT_IDS, truthM, type ScansM } from "./minxScan";
import { findShape, isUnevenS, judgeShape } from "./shapes";
import { renderShape, rng } from "./synthshape";
import { renderEmpty, type Scene } from "./synthface";
import type { RGB } from "./colour";

const P = "megaminx", C = cellsPerSide(P);
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const key = (s: MState) => { const f = findStepMega(s); return f.kind === "stage" ? f.stage : f.kind; };

function testMinx(seed: number): { name: string; s: MState; k: number }[] {
  const R = rng(seed), pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
  const out: { name: string; s: MState; k: number }[] = [];
  for (const st of megaminx.stages) if (st.id !== "corners-turn") for (const c of (st.cases ?? []).filter((_, i) => i % 3 === 0)) out.push({ name: c.id, s: applyAlgM(caseStateM(c.algs[0], P), pick(["", "U", "U2'"]), P), k: Math.floor(R() * 5) });
  for (let i = 0; i < 3; i++) out.push({ name: "scrambled", s: applyAlgM(solvedM(P), Array.from({ length: 30 }, () => pick(["R", "U", "F", "L", "BR", "BL", "DR", "DL"]) + pick(["", "'", "2"])).join(" "), P), k: Math.floor(R() * 5) });
  out.push({ name: "solved", s: solvedM(P), k: 0 });
  return out;
}

function scanOf(x: { s: MState; k: number }, R: () => number, scene: Scene) {
  const t = truthM(P, x.s, x.k), scans: ScansM = {};
  let missed = 0;
  SLOT_IDS.forEach((id, n) => {
    const L = layoutM(P, id), cols = t.fills.slice(n * C, n * C + C).map(hex);
    let r = findShape(renderShape(L, cols, R, { scene }), L);
    for (let i = 0; i < 2 && !judgeShape(r).ok; i++) r = findShape(renderShape(L, cols, R, { scene }), L);
    if (!judgeShape(r).ok) missed++;
    scans[id] = { samples: r.cells.map((c) => c.rgb), uneven: r.cells.map(isUnevenS) };
  });
  return { scans, truth: t.sides, missed };
}

describe("megaminx steps", () => {
  it("every case lands on its own step (any turn of the top)", () => {
    for (const st of megaminx.stages) if (st.id !== "corners-turn") for (const c of st.cases ?? []) for (const u of ["", "U", "U2'"])
      expect(key(applyAlgM(caseStateM(c.algs[0], P), u, P)), c.id).toBe(st.id);
    expect(key(solvedM(P))).toBe("solved");
  });
});

describe("megaminx fake scans", () => {
  for (const scene of ["normal", "dim", "glare", "offset"] as Scene[]) {
    it(`${scene}: never confidently wrong`, { timeout: 900_000 }, () => {
      const R = rng(scene.length * 313 + 1);
      const set = testMinx(41);
      let right = 0, ringedRight = 0, again = 0, ringedWrong = 0, wrong = 0, notTaken = 0, ok = 0, all = 0;
      const bad: string[] = [];
      for (const x of set) {
        const { scans, truth, missed } = scanOf(x, R, scene);
        if (missed) { notTaken++; continue; }
        const rd = readMinx(P, scans);
        ok += rd.shown.filter((c, i) => c === truth[i]).length; all += truth.length;
        const good = key(rd.state) === key(x.s);
        if (rd.problem === "unreadable") again++;
        else if (rd.problem === "check") good ? ringedRight++ : ringedWrong++;
        else if (good) right++; else { wrong++; bad.push(`${x.name}: ${key(rd.state)} want ${key(x.s)}`); }
      }
      const n = set.length;
      console.log(`MEGA SCAN ${scene}: right step ${right}/${n} (${((100 * right) / n).toFixed(1)}%) + ${ringedRight} right with red rings; ${again} "scan again"; ${ringedWrong} wrong but ringed; ${wrong} confidently wrong${bad.length ? ` [${bad.join("; ")}]` : ""}; ${notTaken} not taken in 3 pictures. Stickers ${((100 * ok) / Math.max(1, all)).toFixed(1)}%.`);
      expect(wrong).toBe(0);
    });
  }
  it("an empty table is never taken", { timeout: 120_000 }, () => {
    const R = rng(77);
    let taken = 0;
    for (let i = 0; i < 20; i++) for (const id of ["s0", "s1"]) if (judgeShape(findShape(renderEmpty(R), layoutM(P, id))).ok) taken++;
    console.log(`MEGA EMPTY table: ${taken}/40 captured`);
    expect(taken).toBe(0);
  });
});
