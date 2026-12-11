// The 6x6 and 7x7 camera scans on fake pictures (Round 13): the same screens
// and code as the 4x4/5x5 (36 / 49 dots per side, sides by order, pieces
// fitted), then middles / edges / parity / the 3x3 step.
import { describe, expect, it } from "vitest";
import { applyAlgN, caseStateN, solvedN, type StateN } from "../cube/simN";
import { cube3 } from "../data/cube3";
import { cube6, cube7 } from "../data/big";
import { faceletsN, readFacesN, SLOTSN, truthN, type ScansN } from "./facesN";
import { findGrid, isUneven } from "./grid";
import { judge2 } from "./scan2";
import { findStepN, routeForN } from "./stageN";
import { renderFace, rng, type Scene } from "./synthface";

const outerOnly = (a: string) => /^[RLUDFB2' xyz]*$/.test(a.replace(/\s+/g, " ")) && !/[MESrludfb]/.test(a);
const route = (s: StateN, N: 6 | 7) => { try { return routeForN(findStepN(s, N), `${N}x${N}`); } catch { return "unreadable"; } };

function testCubes(N: 6 | 7, seed: number): { name: string; s: StateN }[] {
  const R = rng(seed);
  const pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
  const AUF = ["", "U", "U2", "U'"];
  const out: { name: string; s: StateN }[] = [];
  const oll = cube3.stages.find((s) => s.id === "oll")!.cases!.filter((c) => outerOnly(c.algs[0]));
  const pll = cube3.stages.find((s) => s.id === "pll")!.cases!.filter((c) => outerOnly(c.algs[0]));
  oll.forEach((c, i) => i % 12 === 0 && out.push({ name: c.id, s: applyAlgN(caseStateN(c.algs[0], N), pick(AUF), N) }));
  pll.forEach((c, i) => i % 7 === 0 && out.push({ name: c.id, s: applyAlgN(caseStateN(c.algs[0], N, pick(AUF)), pick(AUF), N) }));
  const p = (N === 6 ? cube6 : cube7).stages;
  for (const st of p) for (const c of st.cases ?? []) if (/parity/.test(c.id)) out.push({ name: c.id, s: applyAlgN(caseStateN(c.algs[0], N), pick(AUF), N) });
  for (let i = 0; i < 2; i++) out.push({ name: "f2l", s: applyAlgN(solvedN(N), Array.from({ length: 4 }, () => pick(["R U R'", "F' U' F", "L' U' L"])).join(" "), N) });
  for (let i = 0; i < 2; i++) out.push({ name: "edges", s: applyAlgN(solvedN(N), Array.from({ length: 3 }, () => pick(["Uw R U' R' Uw'", "Dw' L' F L Dw", "R U"])).join(" "), N) });
  for (let i = 0; i < 2; i++) out.push({ name: "scrambled", s: applyAlgN(solvedN(N), Array.from({ length: 30 }, () => pick(["R", "U", "F", "Rw", "Uw", "Fw", "3Rw", "3Uw", "2R", "3R"]) + pick(["", "'", "2"])).join(" "), N) });
  out.push({ name: "solved", s: solvedN(N) });
  return out;
}

function run(N: 6 | 7, scene: Scene, seed: number) {
  const R = rng(seed);
  let right = 0, ringsRight = 0, warned = 0, ringsWrong = 0, confWrong = 0, captured = 0, faces = 0, stickers = 0, stickersRight = 0;
  const wrong: string[] = [];
  for (const c of testCubes(N, seed)) {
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
    const got = route(r.state, N), want = route(c.s, N);
    const ok = got === want;
    if (r.problem === "unreadable" || got === "unreadable") warned++;
    else if (r.problem === "check") ok ? ringsRight++ : ringsWrong++;
    else if (ok) right++;
    else { confWrong++; wrong.push(`${c.name}: ${got} (want ${want})`); }
  }
  const n = right + ringsRight + warned + ringsWrong + confWrong;
  const pct = (x: number, d = n) => `${((100 * x) / d).toFixed(1)}%`;
  console.log(`${N}x${N} SCAN ${scene}: right step ${right}/${n} (${pct(right)}) + ${ringsRight} right with red rings; ${warned} "scan again"; ${ringsWrong} wrong but ringed; ${confWrong} confidently wrong${wrong.length ? ` [${wrong.join("; ")}]` : ""}. Stickers ${pct(stickersRight, stickers)}. Auto-capture ${captured}/${faces}.`);
  return { right, ringsRight, n, confWrong };
}

for (const N of [6, 7] as const) {
  describe(`${N}x${N} steps`, () => {
    it("knows each stage and parity case", () => {
      const pid = `${N}x${N}`;
      expect(route(solvedN(N), N)).toBe(`/${pid}/found`);
      expect(route(caseStateN("Rw U Rw'", N), N)).toBe(`/${pid}/centres`);
      expect(route(caseStateN("Uw' R U' R' Uw", N), N)).toBe(`/${pid}/edges`);
      for (const st of (N === 6 ? cube6 : cube7).stages) for (const c of st.cases ?? [])
        if (/^l2e/.test(c.id)) for (const u of ["", "U"]) expect(route(applyAlgN(caseStateN(c.algs[0], N), u, N), N), c.id).toBe(`/${pid}/edges/c/${c.id}`);
    });
    it("a perfect read gives back the cube", () => {
      for (const c of testCubes(N, 9).slice(0, 4)) {
        const truth = truthN(c.s, N), R = rng(7), scans: ScansN = {};
        for (const slot of SLOTSN) {
          // as the live scan: frames until one is good enough to take
          const pic = () => findGrid(renderFace(faceletsN(N).filter((f) => f.slot === slot).map((f) => truth[f.i]), R, { scene: "normal" }), undefined, N);
          let g = pic();
          for (let t = 0; t < 8 && !judge2(g).ok; t++) g = pic();
          scans[slot] = { samples: g.cells.map((x) => x.rgb) };
        }
        const r = readFacesN(scans, N);
        // never confidently wrong: a read without red rings is exactly the cube
        if (!r.problem) { expect(r.shown, c.name).toEqual(truth); expect(route(r.state, N), c.name).toBe(route(c.s, N)); }
        else expect(r.doubtful.length, c.name).toBeGreaterThan(0);
      }
    }, 300_000);
  });
  describe(`${N}x${N} face scan on fake pictures`, () => {
    for (const [scene, seed] of [["normal", 601], ["dim", 602], ["glare", 603], ["offset", 604]] as [Scene, number][])
      it(scene, () => { const r = run(N, scene, seed + N * 10); expect(r.confWrong).toBe(0); }, 600_000);
  });
}
