// Photo reading: piece fitting, stage finding, and reading fake photos.
import { describe, expect, it } from "vitest";
import { applyAlg, caseState, invertAlg, reHold, solved, turnAndRename, type State } from "../cube/sim";
import { cube3 } from "../data/cube3";
import { fitCube, probsFromState } from "./fit";
import { readPhotos } from "./index";
import { findStep, type Found } from "./stage";
import { renderPhoto, rng } from "./synth";

const cases = (id: string) => cube3.stages.find((s) => s.id === id)!.cases!;
const AUF = ["", "U", "U2", "U'"];
const Y = ["", "y", "y2", "y'"];

/** Mid-solve cubes with a known answer, held yellow-top green-front. */
export function testCubes(seed: number, every = 1): { name: string; s: State }[] {
  const R = rng(seed);
  const pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
  const out: { name: string; s: State }[] = [];
  cases("oll").forEach((c, i) => i % every === 0 && out.push({ name: c.id, s: applyAlg(caseState(c.algs[0]), pick(AUF)) }));
  cases("pll").forEach((c, i) => i % every === 0 && out.push({ name: c.id, s: applyAlg(caseState(c.algs[0], pick(AUF)), pick(AUF)) }));
  cases("f2l").forEach((c, i) => {
    if (i % every) return;
    let s = turnAndRename(caseState(c.algs[0]), pick(Y));
    // sometimes leave a second slot empty too
    if (R() < 0.4) s = turnAndRename(applyAlg(turnAndRename(s, "y2"), invertAlg("R U R'")), "y2");
    out.push({ name: c.id, s });
  });
  for (let i = 0; i < Math.max(1, 6 / every); i++) {
    const moves = Array.from({ length: 20 }, () => pick(["R", "L", "U", "D", "F", "B"]) + pick(["", "'", "2"])).join(" ");
    out.push({ name: "scrambled", s: applyAlg(solved(), moves) });
  }
  out.push({ name: "solved", s: solved() }, { name: "top-off", s: applyAlg(solved(), "U'") });
  return out.map((c) => ({ ...c, s: reHold(c.s) }));
}

const same = (a: Found, b: Found) => JSON.stringify(a) === JSON.stringify(b);

describe("piece fitting", () => {
  it("rebuilds the exact cube from exact colours", () => {
    for (const { s } of testCubes(1, 3)) {
      const fit = fitCube(probsFromState(s));
      expect(fit.legal).toBe(true);
      expect(fit.doubtful).toEqual([]);
      expect(same(findStep(fit.state), findStep(s))).toBe(true);
    }
  });
});

describe("finding the step", () => {
  it("names the right stage and case", () => {
    expect(findStep(solved()).kind).toBe("solved");
    expect(findStep(applyAlg(solved(), "U2"))).toEqual({ kind: "turn-top", turns: "U2" });
    expect(findStep(caseState("R U R' U R U2 R'"))).toEqual({ kind: "case", stage: "oll", caseId: "oll-27" });
    expect(findStep(caseState("R U R' U R U2 R'"), "2look")).toEqual({ kind: "case", stage: "oll-co", caseId: "oll-27" });
    expect(findStep(applyAlg(caseState("R U R' U' R' F R2 U' R' U' R U R' F'"), "U"))).toEqual({ kind: "case", stage: "pll", caseId: "pll-t" });
    expect(findStep(applyAlg(solved(), "F")).kind).toBe("cross");
    const f = findStep(turnAndRename(caseState("R U R'"), "y"));
    expect(f.kind).toBe("f2l");
  });
  it("every data case is found from its own picture", () => {
    for (const st of ["oll", "pll", "f2l"])
      for (const c of cases(st)) {
        const f = findStep(caseState(c.algs[0]));
        expect(f.kind === "case" ? f.caseId : f.kind === "f2l" ? f.caseId : f.kind, c.id).toBe(c.id);
      }
  });
});

describe("reading fake photos", () => {
  for (const hard of [false, true]) {
    it(`${hard ? "hard" : "normal"} photos: right step`, () => {
      const cubes = testCubes(hard ? 22 : 11, 2);
      let right = 0, stickers = 0, stickerRight = 0;
      const wrong: string[] = [];
      cubes.forEach(({ name, s }, n) => {
        const r = readPhotos(renderPhoto(s, 1, n * 13 + (hard ? 5 : 0), { hard }), renderPhoto(s, 2, n * 13 + (hard ? 5 : 0), { hard }), { wide: true });
        const truth = fitCube(probsFromState(s)).colours;
        truth.forEach((c, i) => { stickers++; if (r.fit.colours[i] === c) stickerRight++; });
        let ok = false;
        try { ok = !r.problem && same(findStep(r.fit.state), findStep(s)); } catch { ok = false; }
        if (ok) right++; else wrong.push(`${name}${r.problem ? ` (${r.problem})` : ""}`);
      });
      const acc = right / cubes.length;
      console.log(`${hard ? "hard" : "normal"}: ${right}/${cubes.length} right step (${(acc * 100).toFixed(1)}%), stickers ${(100 * stickerRight / stickers).toFixed(2)}%; wrong: ${wrong.join(", ") || "none"}`);
      expect(acc).toBeGreaterThan(hard ? 0.85 : 0.95);
    }, 300_000);
  }
});
