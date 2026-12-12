// The 4x4 camera scan on fake pictures (Round 6b): 16 dots per side, sides
// by order, pieces fitted, then middles / edges / 3x3 stage / parity.
import { describe, expect, it } from "vitest";
import { applyAlg, caseState, solved } from "../cube/sim";
import { applyAlgN, caseStateN, solvedN, type StateN } from "../cube/simN";
import { cube3 } from "../data/cube3";
import { faceletsN, readFacesN, SLOTSN, truthN, type ScansN } from "./facesN";
import { findGrid, isUneven, MAX_GRID_SCORE } from "./grid";
import { judge2 } from "./scan2";
import { findStep, routeFor } from "./stage";
import { findStepN, routeForN } from "./stageN";
import { renderEmpty, renderFace, rng, type Scene } from "./synthface";

const N = 4;
const flip = "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2";
const swap = "2R2 U2 2R2 2Uw2 2R2 2Uw2 U2";
const outerOnly = (a: string) => /^[RLUDFB2' xyz]*$/.test(a.replace(/\s+/g, " ")) && !/[MESrludfb]/.test(a);
const route = (s: StateN) => routeForN(findStepN(s, N));

/** 4x4 cubes with a known answer. */
function testCubes4(seed: number): { name: string; s: StateN }[] {
  const R = rng(seed);
  const pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
  const AUF = ["", "U", "U2", "U'"];
  const out: { name: string; s: StateN }[] = [];
  const oll = cube3.stages.find((s) => s.id === "oll")!.cases!.filter((c) => outerOnly(c.algs[0]));
  const pll = cube3.stages.find((s) => s.id === "pll")!.cases!.filter((c) => outerOnly(c.algs[0]));
  oll.forEach((c, i) => i % 4 === 0 && out.push({ name: c.id, s: applyAlgN(caseStateN(c.algs[0], N), pick(AUF), N) }));
  pll.forEach((c, i) => i % 3 === 0 && out.push({ name: c.id, s: applyAlgN(caseStateN(c.algs[0], N, pick(AUF)), pick(AUF), N) }));
  for (let i = 0; i < 3; i++) out.push({ name: "oll-parity", s: applyAlgN(caseStateN(flip, N), pick(AUF), N) });
  for (let i = 0; i < 3; i++) out.push({ name: "pll-parity", s: applyAlgN(caseStateN(swap, N), pick(AUF), N) });
  for (let i = 0; i < 3; i++) out.push({ name: "f2l", s: applyAlgN(solvedN(N), Array.from({ length: 4 }, () => pick(["R U R'", "F' U' F", "L' U' L"])).join(" "), N) });
  for (let i = 0; i < 3; i++) out.push({ name: "edges", s: applyAlgN(solvedN(N), Array.from({ length: 3 }, () => pick(["Uw R U' R' Uw'", "Dw' L' F L Dw", "R U"])).join(" "), N) });
  for (let i = 0; i < 3; i++) out.push({ name: "scrambled", s: applyAlgN(solvedN(N), Array.from({ length: 25 }, () => pick(["R", "U", "F", "Rw", "Uw", "Fw", "L", "D"]) + pick(["", "'", "2"])).join(" "), N) });
  out.push({ name: "solved", s: solvedN(N) });
  return out;
}

describe("4x4 steps", () => {
  it("knows each stage", () => {
    expect(route(solvedN(N))).toBe("/4x4/found");
    expect(route(caseStateN("Rw U Rw'", N))).toBe("/4x4/centres");
    expect(route(caseStateN("Uw' R U' R' Uw", N))).toBe("/4x4/edges");
    for (const u of ["", "U", "U2", "U'"]) {
      expect(route(applyAlgN(caseStateN(flip, N), u, N))).toBe("/4x4/parity/c/oll-parity");
      expect(route(applyAlgN(caseStateN(swap, N), u, N))).toBe("/4x4/parity/c/pll-parity");
    }
  });
  it("as a 3x3, the same step as the 3x3 finder", () => {
    const cases = ["oll", "pll"].flatMap((id) => cube3.stages.find((s) => s.id === id)!.cases!).filter((c) => outerOnly(c.algs[0]));
    expect(cases.length).toBeGreaterThan(20);
    for (const c of cases) expect(route(caseStateN(c.algs[0], N)), c.id).toBe(routeFor(findStep(caseState(c.algs[0]))));
    expect(route(applyAlgN(solvedN(N), "R U R'", N))).toBe(routeFor(findStep(applyAlg(solved(), "R U R'"))));
  });
  it("a perfect read gives back the cube", () => {
    const s = applyAlgN(caseStateN(flip, N), "U", N);
    const truth = truthN(s, N);
    const R = rng(7);
    const scans: ScansN = {};
    for (const slot of SLOTSN) {
      const g = findGrid(renderFace(faceletsN(N).filter((f) => f.slot === slot).map((f) => truth[f.i]), R, { scene: "normal" }), undefined, N);
      scans[slot] = { samples: g.cells.map((x) => x.rgb) };
    }
    const r = readFacesN(scans, N);
    expect(r.shown).toEqual(truth);
    expect(routeForN(findStepN(r.state, N))).toBe("/4x4/parity/c/oll-parity");
  }, 60_000);
});

function run(scene: Scene, seed: number) {
  const R = rng(seed);
  let right = 0, ringsRight = 0, warned = 0, ringsWrong = 0, confWrong = 0, captured = 0, faces = 0, stickers = 0, stickersRight = 0;
  const wrong: string[] = [];
  for (const c of testCubes4(seed)) {
    const truth = truthN(c.s, N);
    const scans: ScansN = {};
    let last: [number, number, number][] | undefined;
    const scores: Record<string, number> = {};
    for (const slot of SLOTSN) {
      const colours = faceletsN(N).filter((f) => f.slot === slot).map((f) => truth[f.i]);
      let g = findGrid(renderFace(colours, R, { scene }), undefined, N);
      let j = judge2(g, last);
      for (let frame = 1; frame < 8 && !j.ok; frame++) { g = findGrid(renderFace(colours, R, { scene }), undefined, N); j = judge2(g, last); }
      faces++;
      scores[slot] = g.score;
      if (j.ok) captured++;
      scans[slot] = { samples: g.cells.map((x) => x.rgb), uneven: g.cells.map(isUneven) };
      last = scans[slot]!.samples;
    }
    const r = readFacesN(scans, N);
    stickers += truth.length;
    stickersRight += r.shown.filter((f, i) => f === truth[i]).length;
    const got = route(r.state), want = route(c.s);
    const ok = got === want;
    if (r.problem === "unreadable") warned++;
    else if (r.problem === "check") ok ? ringsRight++ : ringsWrong++;
    else if (ok) right++;
    else { confWrong++; const bad = r.shown.map((f, i) => (f !== truth[i] ? `${i}:${truth[i]}→${f} rgb ${r.samples[i]} ${r.kinds[i]} side ${faceletsN(N)[i].slot} score ${(scores[faceletsN(N)[i].slot] ?? 0).toFixed(2)}` : "")).filter(Boolean); wrong.push(`${c.name}: ${got} (want ${want}) ${bad.join(" | ")}`); }
  }
  const n = right + ringsRight + warned + ringsWrong + confWrong;
  const pct = (x: number, d = n) => `${((100 * x) / d).toFixed(1)}%`;
  console.log(`4x4 SCAN ${scene}: right step ${right}/${n} (${pct(right)}) + ${ringsRight} right with red rings; ${warned} "scan again"; ${ringsWrong} wrong but ringed; ${confWrong} confidently wrong${wrong.length ? ` [${wrong.join("; ")}]` : ""}. Stickers ${pct(stickersRight, stickers)}. Auto-capture ${captured}/${faces}.`);
  return { right, ringsRight, n, confWrong };
}

describe("4x4 face scan on fake pictures", () => {
  it("normal light", () => { const r = run("normal", 201); expect(r.right + r.ringsRight).toBeGreaterThanOrEqual(0.9 * r.n); expect(r.confWrong).toBe(0); }, 300_000);
  it("dim, warm lamp", () => { const r = run("dim", 202); expect(r.confWrong).toBe(0); }, 300_000);
  it("glare spot", () => { const r = run("glare", 203); expect(r.confWrong).toBe(0); }, 300_000);
  it("cube off the guide", () => { const r = run("offset", 204); expect(r.confWrong).toBe(0); }, 300_000);
  it("an empty table never auto-captures", { timeout: 60000 }, () => {
    const R = rng(205);
    let caught = 0;
    for (let i = 0; i < 20; i++) if (judge2(findGrid(renderEmpty(R), undefined, N)).ok) caught++;
    console.log(`4x4 EMPTY table: ${caught}/20 captured (gate ${MAX_GRID_SCORE})`);
    expect(caught).toBe(0);
  });
});
