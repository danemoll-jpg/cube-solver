// The 2x2 face scan on fake camera pictures (Round 5): find the 4-dot grid,
// read the colours, build the cube, find the step. Prints accuracy per scene.
import { describe, expect, it } from "vitest";
import { applyAlg, caseState, solved, type State } from "../cube/sim";
import { cube2 } from "../data/cube2";
import { FACELETS2, readFaces2, SLOTS2, truth2, type Scans2 } from "./faces2";
import { findGrid, isUneven, MAX_GRID_SCORE } from "./grid";
import { judge2 } from "./scan2";
import { findStep2, HOLDS, routeFor2, type Found2 } from "./stage2";
import { renderEmpty, renderFace, rng, type Scene } from "./synthface";

const cases = (id: string) => cube2.stages.find((s) => s.id === id)!.cases!;
const AUF = ["", "U", "U2", "U'"];
const label = (f: Found2) => `${routeFor2(f)}${["solved", "turn-top", "layer-stuck"].includes(f.kind) ? ` (${f.kind})` : ""}`;

/** Mid-solve 2x2s with a known answer, held any way (no middles on a 2x2). */
function testCubes2(seed: number): { name: string; s: State }[] {
  const R = rng(seed);
  const pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
  const out: { name: string; s: State }[] = [];
  for (const c of cases("top")) out.push({ name: c.id, s: applyAlg(caseState(c.algs[0]), pick(AUF)) });
  for (const c of cases("sides")) out.push({ name: c.id, s: applyAlg(caseState(c.algs[0], pick(AUF)), pick(AUF)) });
  for (const c of cases("layer")) out.push({ name: c.id, s: applyAlg(caseState(c.algs[0]), pick(AUF)) });
  for (let i = 0; i < 4; i++) out.push({ name: "scrambled", s: applyAlg(solved(), Array.from({ length: 12 }, () => pick(["R", "U", "F"]) + pick(["", "'", "2"])).join(" ")) });
  out.push({ name: "solved", s: solved() }, { name: "top-off", s: applyAlg(solved(), "U2") });
  // held as Dan would: white layer at the bottom but any side in front (sometimes upside down)
  return out.map((c) => ({ ...c, s: applyAlg(c.s, R() < 0.8 ? pick(["", "y", "y2", "y'"]) : pick(HOLDS)) }));
}

function run(scene: Scene, seed: number) {
  const R = rng(seed);
  let right = 0, ringsRight = 0, warned = 0, ringsWrong = 0, confWrong = 0, captured = 0, faces = 0, stickers = 0, stickersRight = 0;
  const wrong: string[] = [];
  for (const c of testCubes2(seed)) {
    const truth = truth2(c.s);
    const scans: Scans2 = {};
    let last: number[][] | undefined;
    for (const slot of SLOTS2) {
      const colours = FACELETS2.filter((f) => f.slot === slot).map((f) => truth[f.i]);
      let g = findGrid(renderFace(colours, R, { scene }), undefined, 2);
      let j = judge2(g, last as never);
      for (let frame = 1; frame < 8 && !j.ok; frame++) { g = findGrid(renderFace(colours, R, { scene }), undefined, 2); j = judge2(g, last as never); }
      faces++;
      if (j.ok) captured++;
      scans[slot] = { samples: g.cells.map((x) => x.rgb), uneven: g.cells.map(isUneven) };
      last = scans[slot]!.samples;
    }
    const r = readFaces2(scans);
    stickers += 20;
    stickersRight += r.shown.filter((f, i) => f === truth[i]).length;
    const got = label(findStep2(r.state)), want = label(findStep2(c.s));
    const ok = got === want;
    if (r.problem === "unreadable") warned++;
    else if (r.problem === "check") ok ? ringsRight++ : ringsWrong++;
    else if (ok) right++;
    else { confWrong++; wrong.push(`${c.name}: ${got} (want ${want})`); }
  }
  const n = right + ringsRight + warned + ringsWrong + confWrong;
  const pct = (x: number, d = n) => `${((100 * x) / d).toFixed(1)}%`;
  console.log(`2x2 SCAN ${scene}: right step ${right}/${n} (${pct(right)}) + ${ringsRight} right with red rings; ${warned} "scan again"; ${ringsWrong} wrong but ringed; ${confWrong} confidently wrong${wrong.length ? ` [${wrong.join("; ")}]` : ""}. Stickers ${pct(stickersRight, stickers)}. Auto-capture ${captured}/${faces}.`);
  return { right, ringsRight, n, confWrong };
}

describe("2x2 steps", () => {
  it("every case is found, whichever way the cube is held", () => {
    for (const st of ["layer", "top", "sides"] as const)
      for (const c of cases(st))
        for (const hold of HOLDS) {
          const f = findStep2(applyAlg(caseState(c.algs[0]), hold));
          expect(f.kind === "layer" || f.kind === "case" ? f.caseId : f.kind, `${c.id} held ${hold}`).toBe(c.id);
        }
    expect(findStep2(applyAlg(solved(), "x y")).kind).toBe("solved");
    expect(findStep2(applyAlg(solved(), "U'")).kind).toBe("turn-top");
  });
  it("a top corner not above its gap: turn the top first", () => {
    const f = findStep2(applyAlg(caseState("R U R'"), "U2"));
    expect(f.kind).toBe("layer");
  });
  it("a fake scan of a known cube reads back exactly (perfect colours)", () => {
    const s = applyAlg(caseState(cases("top")[0].algs[0]), "y");
    const R = rng(3);
    const scans: Scans2 = {};
    const truth = truth2(s);
    for (const slot of SLOTS2) {
      const g = findGrid(renderFace(FACELETS2.filter((f) => f.slot === slot).map((f) => truth[f.i]), R, { scene: "normal" }), undefined, 2);
      scans[slot] = { samples: g.cells.map((x) => x.rgb) };
    }
    const r = readFaces2(scans);
    expect(r.shown).toEqual(truth);
    expect(r.problem).toBe(null);
  });
});

describe("2x2 face scan on fake pictures", () => {
  it("normal light", () => { const r = run("normal", 101); expect(r.right + r.ringsRight).toBeGreaterThanOrEqual(0.95 * r.n); expect(r.confWrong).toBe(0); }, 300_000);
  it("dim, warm lamp", () => { const r = run("dim", 102); expect(r.confWrong).toBe(0); }, 300_000);
  it("glare spot", () => { const r = run("glare", 103); expect(r.confWrong).toBe(0); }, 300_000);
  it("cube off the guide", () => { const r = run("offset", 104); expect(r.right + r.ringsRight).toBeGreaterThanOrEqual(0.85 * r.n); expect(r.confWrong).toBe(0); }, 300_000);
  it("an empty table never auto-captures", { timeout: 60000 }, () => {
    const R = rng(105);
    let caught = 0;
    for (let i = 0; i < 20; i++) if (judge2(findGrid(renderEmpty(R), undefined, 2)).ok) caught++;
    console.log(`2x2 EMPTY table: ${caught}/20 captured (gate ${MAX_GRID_SCORE})`);
    expect(caught).toBe(0);
  });
});
