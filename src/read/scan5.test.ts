// The 5x5 camera scan on fake pictures (Round 11): 25 dots per side, sides by
// order (as the 4x4), pieces fitted (corners, edge halves, edge middles, two
// groups of middles and the fixed middles), then middles / edges / last-edge
// parity / the 3x3 step. A 5x5 has no 3x3-stage parity.
import { describe, expect, it } from "vitest";
import { applyAlg, caseState, solved } from "../cube/sim";
import { applyAlgN, caseStateN, solvedN, type StateN } from "../cube/simN";
import { cube3 } from "../data/cube3";
import { cube5 } from "../data/big";
import { faceletsN, readFacesN, SLOTSN, truthN, type ScansN } from "./facesN";
import { findGrid, isUneven, MAX_GRID_SCORE } from "./grid";
import { judge2 } from "./scan2";
import { findStep, routeFor } from "./stage";
import { findStepN, routeForN } from "./stageN";
import { renderEmpty, renderFace, rng, type Scene } from "./synthface";

const N = 5;
const flipOuter = cube5.stages.find((s) => s.id === "edges")!.cases!.find((c) => c.id === "l2e-parity")!.algs[0];
const outerOnly = (a: string) => /^[RLUDFB2' xyz]*$/.test(a.replace(/\s+/g, " ")) && !/[MESrludfb]/.test(a);
const route = (s: StateN) => { try { return routeForN(findStepN(s, N), "5x5"); } catch { return "unreadable"; } };

function testCubes5(seed: number): { name: string; s: StateN }[] {
  const R = rng(seed);
  const pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
  const AUF = ["", "U", "U2", "U'"];
  const out: { name: string; s: StateN }[] = [];
  const oll = cube3.stages.find((s) => s.id === "oll")!.cases!.filter((c) => outerOnly(c.algs[0]));
  const pll = cube3.stages.find((s) => s.id === "pll")!.cases!.filter((c) => outerOnly(c.algs[0]));
  oll.forEach((c, i) => i % 6 === 0 && out.push({ name: c.id, s: applyAlgN(caseStateN(c.algs[0], N), pick(AUF), N) }));
  pll.forEach((c, i) => i % 4 === 0 && out.push({ name: c.id, s: applyAlgN(caseStateN(c.algs[0], N, pick(AUF)), pick(AUF), N) }));
  for (let i = 0; i < 3; i++) out.push({ name: "l2e-parity", s: applyAlgN(caseStateN(flipOuter, N), pick(AUF), N) });
  for (let i = 0; i < 3; i++) out.push({ name: "f2l", s: applyAlgN(solvedN(N), Array.from({ length: 4 }, () => pick(["R U R'", "F' U' F", "L' U' L"])).join(" "), N) });
  for (let i = 0; i < 3; i++) out.push({ name: "edges", s: applyAlgN(solvedN(N), Array.from({ length: 3 }, () => pick(["Uw R U' R' Uw'", "Dw' L' F L Dw", "R U"])).join(" "), N) });
  for (let i = 0; i < 3; i++) out.push({ name: "scrambled", s: applyAlgN(solvedN(N), Array.from({ length: 30 }, () => pick(["R", "U", "F", "Rw", "Uw", "Fw", "L", "D", "3R", "3U"]) + pick(["", "'", "2"])).join(" "), N) });
  out.push({ name: "solved", s: solvedN(N) });
  return out;
}

describe("5x5 steps", () => {
  it("knows each stage", () => {
    expect(route(solvedN(N))).toBe("/5x5/found");
    expect(route(caseStateN("Rw U Rw'", N))).toBe("/5x5/centres");
    expect(route(caseStateN("Uw' R U' R' Uw", N))).toBe("/5x5/edges");
    for (const u of ["", "U", "U2", "U'"]) expect(route(applyAlgN(caseStateN(flipOuter, N), u, N))).toBe("/5x5/edges/c/l2e-parity");
  });
  it("as a 3x3, the same step as the 3x3 finder", () => {
    const cases = ["oll", "pll"].flatMap((id) => cube3.stages.find((s) => s.id === id)!.cases!).filter((c) => outerOnly(c.algs[0]));
    for (const c of cases) expect(route(caseStateN(c.algs[0], N)), c.id).toBe(routeFor(findStep(caseState(c.algs[0]))));
    expect(route(applyAlgN(solvedN(N), "R U R'", N))).toBe(routeFor(findStep(applyAlg(solved(), "R U R'"))));
  });
  it("a perfect read gives back the cube, held any way", () => {
    for (const hold of ["", "y", "x2", "z y'"]) {
      const s = applyAlgN(applyAlgN(caseStateN(flipOuter, N), "U", N), hold, N);
      const truth = truthN(s, N);
      const R = rng(7);
      const scans: ScansN = {};
      for (const slot of SLOTSN) {
        const g = findGrid(renderFace(faceletsN(N).filter((f) => f.slot === slot).map((f) => truth[f.i]), R, { scene: "normal" }), undefined, N);
        scans[slot] = { samples: g.cells.map((x) => x.rgb) };
      }
      const r = readFacesN(scans, N);
      expect(r.shown, hold).toEqual(truth);
      expect(routeForN(findStepN(r.state, N), "5x5"), hold).toBe("/5x5/edges/c/l2e-parity");
    }
  }, 120_000);
});

function run(scene: Scene, seed: number) {
  const R = rng(seed);
  let right = 0, ringsRight = 0, warned = 0, ringsWrong = 0, confWrong = 0, captured = 0, faces = 0, stickers = 0, stickersRight = 0;
  const wrong: string[] = [];
  for (const c of testCubes5(seed)) {
    const truth = truthN(c.s, N);
    const scans: ScansN = {};
    let last: [number, number, number][] | undefined;
    for (const slot of SLOTSN) {
      const colours = faceletsN(N).filter((f) => f.slot === slot).map((f) => truth[f.i]);
      let g = findGrid(renderFace(colours, R, { scene }), undefined, N);
      let j = judge2(g, last);
      for (let frame = 1; frame < 8 && !j.ok; frame++) { g = findGrid(renderFace(colours, R, { scene }), undefined, N); j = judge2(g, last); }
      faces++;
      if (j.ok) captured++;
      scans[slot] = { samples: g.cells.map((x) => x.rgb), uneven: g.cells.map(isUneven) };
      last = scans[slot]!.samples;
    }
    const r = readFacesN(scans, N);
    stickers += truth.length;
    stickersRight += r.shown.filter((f, i) => f === truth[i]).length;
    const got = route(r.state), want = route(c.s);
    const ok = got === want;
    if (r.problem === "unreadable" || got === "unreadable") warned++;
    else if (r.problem === "check") ok ? ringsRight++ : ringsWrong++;
    else if (ok) right++;
    else { confWrong++; wrong.push(`${c.name}: ${got} (want ${want})`); }
  }
  const n = right + ringsRight + warned + ringsWrong + confWrong;
  const pct = (x: number, d = n) => `${((100 * x) / d).toFixed(1)}%`;
  console.log(`5x5 SCAN ${scene}: right step ${right}/${n} (${pct(right)}) + ${ringsRight} right with red rings; ${warned} "scan again"; ${ringsWrong} wrong but ringed; ${confWrong} confidently wrong${wrong.length ? ` [${wrong.join("; ")}]` : ""}. Stickers ${pct(stickersRight, stickers)}. Auto-capture ${captured}/${faces}.`);
  return { right, ringsRight, n, confWrong };
}

describe("5x5 face scan on fake pictures", () => {
  it("normal light", () => { const r = run("normal", 301); expect(r.right + r.ringsRight).toBeGreaterThanOrEqual(0.9 * r.n); expect(r.confWrong).toBe(0); }, 400_000);
  it("dim, warm lamp", () => { const r = run("dim", 302); expect(r.confWrong).toBe(0); }, 400_000);
  it("glare spot", () => { const r = run("glare", 303); expect(r.confWrong).toBe(0); }, 400_000);
  it("cube off the guide", () => { const r = run("offset", 304); expect(r.confWrong).toBe(0); }, 400_000);
  it("an empty table never auto-captures", { timeout: 60000 }, () => {
    const R = rng(305);
    let caught = 0;
    for (let i = 0; i < 20; i++) if (judge2(findGrid(renderEmpty(R), undefined, N)).ok) caught++;
    console.log(`5x5 EMPTY table: ${caught}/20 captured (gate ${MAX_GRID_SCORE})`);
    expect(caught).toBe(0);
  });
});
