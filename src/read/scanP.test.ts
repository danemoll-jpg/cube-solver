// The pyraminx camera scan on fake pictures (Round 12): four triangle sides,
// pieces fitted, held any of the 12 ways, then the step. Prints the accuracy
// per scene; the rule (as for every scan): never confidently wrong.
import { describe, expect, it } from "vitest";
import { applyAlgP, invertAlgP, solvedP, wholeP, type PState, type Side } from "../cube/pyra";
import { pyraminx5 } from "../data/pyraN";
import { pyraminx } from "../data/pyraminx";
import { faceletsP, findStepP3, findStepPN, layoutP, readPyra, SLOTSP, truthP, type ScansP } from "./pyraScan";
import { findShape, isUnevenS, judgeShape, MAX_SHAPE_SCORE } from "./shapes";
import { renderShape, rng } from "./synthshape";
import { renderEmpty, type Scene } from "./synthface";
import type { RGB } from "./colour";

const N = 3;
/** Dan-like pyraminx plastic. */
const PLASTIC: Record<Side, RGB> = { F: [40, 170, 70], L: [222, 40, 40], R: [30, 90, 200], D: [240, 210, 20] };
const stepKey = (s: PState) => { const f = findStepP3(s); return f.kind === "solved" ? "solved" : f.stage; };
/** Held another way: the whole thing turned about its corners (all 12 ways). */
const HELD = ["", "U", "UU", "L", "LL", "UL", "ULL", "UUL", "UULL", "LU", "LUU", "LLU"];
const held = (s: PState, h: string): PState => [...h].reduce((a, c) => wholeP(a, c as "U" | "L"), s);

function testPyras(seed: number): { name: string; s: PState }[] {
  const R = rng(seed), pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
  const moves = (k: number, set: string[]) => Array.from({ length: k }, () => pick(set) + pick(["", "'"])).join(" ");
  const out: { name: string; s: PState }[] = [];
  const st = (id: string) => pyraminx.stages.find((x) => x.id === id)!;
  const inv = (a: string) => a.split(" ").reverse().map((t) => (t.endsWith("'") ? t.slice(0, -1) : t + "'")).join(" ");
  for (let i = 0; i < 4; i++) out.push({ name: "scrambled", s: applyAlgP(solvedP(N), moves(12, ["U", "L", "R", "B", "u", "l", "r", "b"]), N) });
  for (let i = 0; i < 4; i++) out.push({ name: "middles", s: applyAlgP(solvedP(N), moves(6, ["U", "L", "R", "B"]), N) });
  for (const c of st("bottom").cases ?? []) out.push({ name: c.id, s: applyAlgP(solvedP(N), inv(c.algs[0]), N) });
  for (const c of st("last").cases ?? []) out.push({ name: c.id, s: applyAlgP(solvedP(N), `${pick(["", "U", "U'"])} ${inv(c.algs[0])}`.trim(), N) });
  out.push({ name: "solved", s: solvedP(N) });
  return out.map((x) => ({ ...x, s: held(x.s, pick(HELD)) }));
}

function scanOf(s: PState, R: () => number, scene: Scene, N = 3) {
  const truth = truthP(s, N), scans: ScansP = {};
  let captured = 0, missed = 0;
  for (const slot of SLOTSP) {
    const L = layoutP(slot, N);
    // the live scan looks at many frames: a side that isn't taken is tried again (up to 3 pictures), as Dan holds it
    let r = findShape(renderShape(L, faceletsP(N).filter((f) => f.slot === slot).map((f) => PLASTIC[truth[f.i]]), R, { scene }), L);
    if (judgeShape(r).ok) captured++;
    for (let t = 0; t < 2 && !judgeShape(r).ok; t++) r = findShape(renderShape(L, faceletsP(N).filter((f) => f.slot === slot).map((f) => PLASTIC[truth[f.i]]), R, { scene }), L);
    if (!judgeShape(r).ok) missed++;
    scans[slot] = { samples: r.cells.map((c) => c.rgb), uneven: r.cells.map(isUnevenS) };
  }
  return { scans, truth, captured, missed };
}

describe("pyraminx steps", () => {
  it("knows each stage", () => {
    expect(stepKey(solvedP(N))).toBe("solved");
    expect(stepKey(applyAlgP(solvedP(N), "u r'", N))).toBe("tips");
    expect(stepKey(applyAlgP(solvedP(N), "U R' L", N))).toBe("middles");
    expect(stepKey(applyAlgP(solvedP(N), "R U R' U' L' U' L", N))).toBe("middles");
    const lastCase = pyraminx.stages.find((x) => x.id === "last")!.cases![0].algs[0];
    expect(stepKey(applyAlgP(solvedP(N), lastCase, N))).toBe("last");
  });
  it("the step doesn't depend on how it's held", () => {
    for (const x of testPyras(3)) for (const h of HELD) expect(stepKey(held(x.s, h)), x.name).toBe(stepKey(x.s));
  });
  it("a perfect read gives back the pyraminx, held any way", { timeout: 120000 }, () => {
    const R = rng(11);
    for (const x of testPyras(5).slice(0, 6)) {
      const { scans, truth } = scanOf(x.s, R, "normal");
      const rd = readPyra(scans, N);
      expect(rd.shown, x.name).toEqual(truth);
      expect(stepKey(rd.state), x.name).toBe(stepKey(x.s));
    }
  });
});

describe("pyraminx fake scans", () => {
  for (const scene of ["normal", "dim", "glare", "offset"] as Scene[]) {
    it(`${scene}: never confidently wrong`, { timeout: 120000 }, () => {
      const R = rng(scene.length * 101 + 7);
      const set = [...testPyras(21), ...testPyras(22)];
      let right = 0, ringedRight = 0, again = 0, ringedWrong = 0, wrong = 0, caps = 0, ok = 0, all = 0, notTaken = 0;
      for (const x of set) {
        const { scans, truth, captured, missed } = scanOf(x.s, R, scene);
        caps += captured;
        if (missed) { notTaken++; continue; } // a side not taken: the screen says "fill the outline"; nothing is read
        const rd = readPyra(scans, N);
        ok += rd.shown.filter((c, i) => c === truth[i]).length; all += truth.length;
        const good = stepKey(rd.state) === stepKey(x.s);
        if (rd.problem === "unreadable") again++;
        else if (rd.problem === "check") good ? ringedRight++ : ringedWrong++;
        else good ? right++ : wrong++;
      }
      const n = set.length;
      console.log(`PYRA SCAN ${scene}: right step ${right}/${n} (${((100 * right) / n).toFixed(1)}%) + ${ringedRight} right with red rings; ${again} "scan again"; ${ringedWrong} wrong but ringed; ${wrong} confidently wrong; ${notTaken} not taken in 3 pictures. Stickers ${((100 * ok) / all).toFixed(1)}%. Taken on the first picture ${caps}/${n * 4}.`);
      expect(wrong).toBe(0);
    });
  }
  it("an empty table is never taken", { timeout: 60000 }, () => {
    const R = rng(9);
    let taken = 0;
    for (let i = 0; i < 20; i++) for (const slot of SLOTSP) if (judgeShape(findShape(renderEmpty(R), layoutP(slot, N))).ok) taken++;
    console.log(`PYRA EMPTY table: ${taken}/80 captured (gate ${MAX_SHAPE_SCORE})`);
    expect(taken).toBe(0);
  });
});


// ---------- the 5-layer pyraminx (v5.5) ----------
const N5 = 5;
const step5 = (s: PState) => { const f = findStepPN(s, N5, pyraminx5.stages); return f.kind === "solved" ? "solved" : f.stage; };
function testPyras5(seed: number): { name: string; s: PState }[] {
  const R = rng(seed), pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
  const out: { name: string; s: PState }[] = [];
  for (const st of pyraminx5.stages) for (const c of st.cases ?? []) out.push({ name: c.id, s: applyAlgP(solvedP(N5), invertAlgP(c.algs[0]), N5) });
  const all = ["1U", "1L", "1R", "1B", "1-2U", "1-2L", "1-2R", "1-2B", "3U", "3L", "3R", "3B", "4U", "4L", "4R", "4B", "2U", "2L"];
  for (let i = 0; i < 4; i++) out.push({ name: "scrambled", s: applyAlgP(solvedP(N5), Array.from({ length: 25 }, () => pick(all) + pick(["", "'"])).join(" "), N5) });
  out.push({ name: "solved", s: solvedP(N5) });
  return out.map((x) => ({ ...x, s: held(x.s, pick(HELD)) }));
}
describe("5-layer pyraminx steps", () => {
  it("each case finds its own step, held any way", () => {
    for (const st of pyraminx5.stages) for (const c of st.cases ?? []) for (const h of HELD)
      expect(step5(held(applyAlgP(solvedP(N5), invertAlgP(c.algs[0]), N5), h)), c.id).toBe(st.id);
  });
});
describe("5-layer pyraminx fake scans", () => {
  for (const scene of ["normal", "dim", "glare", "offset"] as Scene[]) {
    it(`${scene}: never confidently wrong`, { timeout: 300000 }, () => {
      const R = rng(scene.length * 211 + 3);
      const set = testPyras5(31);
      let right = 0, ringedRight = 0, again = 0, ringedWrong = 0, wrong = 0, caps = 0, ok = 0, all = 0, notTaken = 0;
      for (const x of set) {
        const { scans, truth, captured, missed } = scanOf(x.s, R, scene, N5);
        caps += captured;
        if (missed) { notTaken++; continue; } // a side not taken: the screen says "fill the outline"; nothing is read
        const rd = readPyra(scans, N5);
        ok += rd.shown.filter((c, i) => c === truth[i]).length; all += truth.length;
        const good = step5(rd.state) === step5(x.s);
        if (rd.problem === "unreadable") again++;
        else if (rd.problem === "check") good ? ringedRight++ : ringedWrong++;
        else good ? right++ : wrong++;
      }
      const n = set.length;
      console.log(`PYRA5 SCAN ${scene}: right step ${right}/${n} (${((100 * right) / n).toFixed(1)}%) + ${ringedRight} right with red rings; ${again} "scan again"; ${ringedWrong} wrong but ringed; ${wrong} confidently wrong; ${notTaken} not taken in 3 pictures. Stickers ${((100 * ok) / all).toFixed(1)}%. Taken on the first picture ${caps}/${n * 4}.`);
      expect(wrong).toBe(0);
    });
  }
});
