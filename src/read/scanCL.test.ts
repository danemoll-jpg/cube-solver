// The cubes' last layer from three photos (v6.7): the photo geometry against the simulator's moves, every
// last layer a real cube can have, perfect reads, and fake photos (never confidently wrong).
import { describe, expect, it } from "vitest";
import { applyAlg, solved, type State } from "../cube/sim";
import type { RGB } from "./colour";
import { allLL, layoutL, readLast, SLOTS_L, stateOfLL, truthL } from "./cubeLast";
import { findShape, isUnevenS, judgeShape } from "./shapes";
import { findStep } from "./stage";
import { findStep2 } from "./stage2";
import { renderEmpty, type Scene } from "./synthface";
import { renderShape, rng } from "./synthshape";
import type { ColSq } from "./sq1Scan";

const PLASTIC: Record<ColSq, RGB> = { Y: [238, 205, 12], W: [238, 238, 232], G: [55, 165, 60], B: [35, 95, 150], O: [255, 112, 25], R: [228, 52, 38] };
const rows = (x: string[], n: number) => SLOTS_L.map((_, k) => x.slice(k * n * n, (k + 1) * n * n).join("")).join(" | ");
const step = (n: 2 | 3, s: State) => JSON.stringify(n === 3 ? findStep(s) : findStep2(s));
const scansOf = (t: ColSq[], n: number) => Object.fromEntries(SLOTS_L.map((sl, k) => [sl, { samples: t.slice(k * n * n, (k + 1) * n * n).map((c) => PLASTIC[c]) }]));

describe("last layer from three photos", () => {
  it("the photos show the right stickers (checked with single turns on the simulator)", () => {
    expect(rows(truthL(applyAlg(solved(), "R"), 3), 3)).toBe("YYGYYGYYG | GGWGGWGGW | OOOOOOOOO");
    expect(rows(truthL(applyAlg(solved(), "F"), 3), 3)).toBe("YYYYYYRRR | GGGGGGGGG | YOOYOOYOO");
    expect(rows(truthL(applyAlg(solved(), "U"), 3), 3)).toBe("YYYYYYYYY | OOOGGGGGG | BBBOOOOOO");
    // turned a quarter to the left first: orange faces you, blue on the right
    expect(rows(truthL(solved(), 3, 1), 3)).toBe("YYYYYYYYY | OOOOOOOOO | BBBBBBBBB");
  });
  it("every real last layer is in the list, and only those", () => {
    expect(allLL(3).length).toBe(62208);
    expect(allLL(2).length).toBe(648);
    const key = (s: State) => s.filter((k) => k.pos[1] === 1).map((k) => `${k.pos}/${k.n}:${k.homeN}`).sort().join(" ");
    const set = new Set(allLL(3).map((l) => key(stateOfLL(l))));
    for (const a of ["R U R' U R U2 R'", "R U R' U' R' F R2 U' R' U' R U R' F'", "F R U R' U' F'", "M2 U M2 U2 M2 U M2", "U", "R U2 R' U' R U' R' U2 R' U2 R U R' U R"]) expect(set.has(key(applyAlg(solved(), a))), a).toBe(true);
  });
  for (const n of [3, 2] as const)
    it(`${n}x${n}: a perfect read gives the same step, held any of the four ways`, () => {
      const R = rng(n * 5), L = allLL(n);
      for (let i = 0; i < 40; i++) {
        const s = stateOfLL(L[Math.floor(R() * L.length)]), r = readLast(n, scansOf(truthL(s, n, i % 4), n));
        expect(r.problem).toBe(null);
        expect(step(n, r.state)).toBe(step(n, s));
      }
    });
  it("more than the top left: it says so", () => {
    const r = readLast(3, scansOf(truthL(applyAlg(solved(), "R U R'"), 3), 3));
    expect(r.below.length).toBeGreaterThan(0);
  });
});

describe("last layer, fake photos", () => {
  for (const n of [3, 2] as const)
    for (const scene of ["normal", "dim", "glare", "offset"] as Scene[])
      it(`${n}x${n} ${scene}: never confidently wrong`, { timeout: 300_000 }, () => {
        const R = rng(scene.length * 17 + n), L = allLL(n), lay = layoutL(n);
        let right = 0, ringed = 0, again = 0, wrong = 0, notTaken = 0;
        const total = 30;
        for (let i = 0; i < total; i++) {
          const s = stateOfLL(L[Math.floor(R() * L.length)]), t = truthL(s, n, i % 4), scans: Record<string, { samples: RGB[]; uneven: boolean[] }> = {};
          let missed = 0;
          SLOTS_L.forEach((sl, k) => {
            const cols = t.slice(k * n * n, (k + 1) * n * n).map((c) => PLASTIC[c]);
            let r = findShape(renderShape(lay, cols, R, { scene }), lay);
            for (let j = 0; j < 2 && !judgeShape(r).ok; j++) r = findShape(renderShape(lay, cols, R, { scene }), lay);
            if (!judgeShape(r).found) missed++;
            scans[sl] = { samples: r.cells.map((c) => c.rgb), uneven: r.cells.map((c) => isUnevenS(c) || c.kind === "bad") };
          });
          if (missed) { notTaken++; continue; }
          const rd = readLast(n, scans);
          if (rd.problem === "unreadable") { again++; continue; }
          const good = step(n, rd.state) === step(n, s) && !rd.below.length;
          if (rd.problem === "check") ringed++;
          else if (good) right++; else wrong++;
        }
        console.log(`LAST LAYER ${n}x${n} ${scene}: right step ${right}/${total} + ${ringed} with red rings; ${again} "take it again"; ${wrong} confidently wrong; ${notTaken} not taken in 3 pictures.`);
        expect(wrong).toBe(0);
      });
  it("an empty table is never taken", () => {
    const R = rng(5);
    for (const n of [2, 3] as const) for (let i = 0; i < 20; i++) expect(judgeShape(findShape(renderEmpty(R), layoutL(n))).found).toBe(false);
  });
});
