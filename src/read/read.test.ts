// Photo reading: piece fitting, stage finding, and reading fake photos.
import { describe, expect, it } from "vitest";
import { applyAlg, caseState, solved, turnAndRename, type State } from "../cube/sim";
import type { Img } from "./colour";
import { fitCube, probsFromState } from "./fit";
import { MAX_FIT_SCORE, readPhotos } from "./index";
import { findStep, type Found } from "./stage";
import { renderPhoto } from "./synth";
import { cases, testCubes } from "./testcubes";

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

const pct = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * q))];
const fmt = (xs: number[]) => `median ${pct(xs, 0.5).toFixed(3)}, 90% ${pct(xs, 0.9).toFixed(3)}, max ${pct(xs, 1).toFixed(3)}`;

describe("reading fake photos", () => {
  // A reading is one of: right step, "couldn't see clearly" (no reading shown),
  // or wrong. Wrong-but-flagged ("unreadable"/"hold") at least warns Dan;
  // confidently wrong is the one that must not happen.
  for (const scene of ["normal", "hard", "desk"] as const) {
    it(`${scene} photos: right step`, () => {
      const hard = scene === "hard";
      const cubes = testCubes(scene === "desk" ? 33 : hard ? 22 : 11, scene === "desk" ? 3 : 2);
      let right = 0, unclear = 0, flaggedRight = 0, stickers = 0, stickerRight = 0;
      const wrong: string[] = [], confWrong: string[] = [], scores: number[] = [];
      cubes.forEach(({ name, s }, n) => {
        const seed = n * 13 + (hard ? 5 : scene === "desk" ? 9 : 0);
        const o = { hard, scene: scene === "desk" ? ("desk" as const) : undefined };
        const r = readPhotos(renderPhoto(s, 1, seed, o), renderPhoto(s, 2, seed, o));
        scores.push(...r.alignScores);
        const truth = fitCube(probsFromState(s)).colours;
        truth.forEach((c, i) => { stickers++; if (r.fit.colours[i] === c) stickerRight++; });
        let same_ = false;
        try { same_ = same(findStep(r.fit.state), findStep(s)); } catch { same_ = false; }
        if (r.problem === "unclear") { unclear++; return; }
        if (!r.problem && same_) { right++; return; }
        if (r.problem === "unreadable" && same_) flaggedRight++;
        wrong.push(`${name}${r.problem ? ` (${r.problem})` : ""}`);
        if (!r.problem && !same_) confWrong.push(name);
      });
      const acc = right / cubes.length;
      console.log(`FAKE ${scene}: ${right}/${cubes.length} right step (${(acc * 100).toFixed(1)}%) + ${flaggedRight} right but shown with "check the red rings", ${unclear} "couldn't see clearly", ${confWrong.length} confidently wrong; stickers ${(100 * stickerRight / stickers).toFixed(2)}%; wrong: ${wrong.join(", ") || "none"}\n  fit scores: ${fmt(scores)} (gate ${MAX_FIT_SCORE})`);
      // desk: a dim stickerless cube in front of a lit keyboard (like Dan's first real photo) is the hardest scene
      expect(acc).toBeGreaterThan(scene === "normal" ? 0.95 : scene === "hard" ? 0.85 : 0.75);
      expect(confWrong.length / cubes.length).toBeLessThanOrEqual(scene === "normal" ? 0.02 : 0.04);
    }, 300_000);
  }

  it("held the wrong way: right advice, never a reading", () => {
    // each: how the two photos were really taken, and the words the advice must contain
    const ways: { name: string; photos: (s: State, seed: number) => [Img, Img]; says: string }[] = [
      { name: "photos swapped", photos: (s, k) => [renderPhoto(s, 2, k), renderPhoto(s, 1, k)], says: "other way round" },
      { name: "photo 2 not turned", photos: (s, k) => [renderPhoto(s, 1, k), renderPhoto(s, 1, k + 1)], says: "same way round" },
      { name: "photo 2 a quarter turn", photos: (s, k) => [renderPhoto(s, 1, k), renderPhoto(applyAlg(s, "y"), 2, k)], says: "quarter" },
      { name: "held a quarter off", photos: (s, k) => [renderPhoto(applyAlg(s, "y'"), 1, k), renderPhoto(applyAlg(s, "y'"), 2, k)], says: "In photo 1 I saw" },
      { name: "white on top", photos: (s, k) => [renderPhoto(applyAlg(s, "x2"), 1, k), renderPhoto(applyAlg(s, "x2"), 2, k)], says: "middle of the top" },
    ];
    const cubes = testCubes(44, 12).slice(0, 4);
    const rows: string[] = [];
    let rightAdvice = 0, unclear = 0, total = 0, readings = 0, wrongAdvice = 0;
    for (const w of ways)
      cubes.forEach(({ s }, n) => {
        const [a, b] = w.photos(s, 900 + n * 7);
        const r = readPhotos(a, b);
        total++;
        if (r.problem === "hold" && r.advice?.includes(w.says)) rightAdvice++;
        else if (r.problem === "hold") { wrongAdvice++; rows.push(`${w.name}: wrong advice: ${r.advice}`); }
        else if (r.problem === "unclear") unclear++;
        else { readings++; rows.push(`${w.name}: gave a reading (${r.problem ?? "confident"})`); }
      });
    console.log(`FAKE wrong hold: ${rightAdvice}/${total} right advice, ${unclear} "couldn't see clearly", ${wrongAdvice} wrong advice, ${readings} readings\n  ${rows.join("\n  ")}`);
    expect(readings).toBe(0);
    expect(wrongAdvice).toBe(0);
  }, 300_000);

  it("a desk with no cube is never read as a cube", () => {
    const scores: number[] = [];
    const got: string[] = [];
    for (let n = 0; n < 8; n++) {
      const r = readPhotos(renderPhoto(solved(), 1, 700 + n, { scene: "empty" }), renderPhoto(solved(), 2, 700 + n, { scene: "empty" }));
      scores.push(...r.alignScores);
      got.push(r.problem ?? "a reading");
    }
    console.log(`FAKE empty desk: ${got.filter((g) => g === "unclear").length}/8 "couldn't see clearly"; fit scores: ${fmt(scores)}`);
    expect(got.every((g) => g === "unclear")).toBe(true);
  }, 120_000);
});

