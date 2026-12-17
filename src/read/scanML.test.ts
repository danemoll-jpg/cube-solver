// One photo of the grey side (v6.6): the megaminx family read from straight above, everything under the
// grey side taken as done. Fake pictures in each scene; the rule as everywhere: never confidently wrong.
import { describe, expect, it } from "vitest";
import { puzzles } from "cubing/puzzles";
import { applyAlgM, coloursM, geoOf, solvedM } from "../cube/minx";
import { findPuzzle } from "../data";
import { megaminx } from "../data/megaminx";
import type { RGB } from "./colour";
import { findStepLast, geoLast, heldM, megaAlgOn, possibleM, readMinxLast, truthLast } from "./minxLast";
import { findStepMega } from "./minxScan";
import { findShape, isUnevenS, judgeShape } from "./shapes";
import { renderEmpty, type Scene } from "./synthface";
import { renderShape, rng } from "./synthshape";

const PUZZLES = ["megaminx", "gigaminx", "teraminx", "masterkilominx", "elitekilominx"];
const LL = megaminx.stages.filter((s) => ["star-top", "edges-top", "corners-place"].includes(s.id)).flatMap((s) => s.cases!.map((c) => c.algs[0]));
const AUF = ["", "U", "U2", "U'", "U2'"];
const llScramble = (R: () => number) => Array.from({ length: 3 }, () => `${LL[Math.floor(R() * LL.length)]} ${AUF[Math.floor(R() * 5)]}`).join(" ");
/** The puzzle's own colours (cubing.js's), by side. */
function colours(P: string): (f: string) => RGB {
  const g = geoOf(P), c = coloursM(solvedM(P), P), by = new Map(g.polys.map((p) => [p.face, c.get(p.id)!]));
  return (f) => { const h = by.get(f)!; return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB; };
}
const key = (f: ReturnType<typeof findStepLast>) => JSON.stringify(f);

describe("grey side in one photo", () => {
  it("Dan's edge alg (as it should be) only swaps three grey edges round, on cubing.js's own megaminx too", async () => {
    const kp = await puzzles.megaminx.kpuzzle();
    for (const a of ["R2 U2 R2' U R2 U2 R2'", "R2 U2' R2' U' R2 U2' R2'"]) {
      const t = kp.defaultPattern().applyAlg(a).patternData, s0 = kp.defaultPattern().patternData;
      const moved = (o: string) => t[o].pieces.filter((p: number, i: number) => p !== s0[o].pieces[i] || t[o].orientation[i] !== s0[o].orientation[i]).length;
      expect(moved("EDGES"), a).toBe(3);
      expect(moved("CORNERS"), a).toBeLessThanOrEqual(5); // grey corners only: they're placed next
    }
  });
  for (const P of PUZZLES)
    it(`${P}: the photo's pieces sit right; a perfect picture gives the puzzle and the megaminx's step back`, () => {
      const G = geoLast(P), col = colours(P), R = rng(P.length * 13);
      // each grey corner's grey sticker is next to its own side stickers (not mirrored)
      const mid = (p: [number, number][]) => [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];
      const top = G.faces[0];
      for (const c of G.cells.filter((x) => x.ll && x.face === top && x.orbit === "CORNERS")) {
        const a = mid(c.poly);
        for (const d of G.cells.filter((x) => x.orbit === "CORNERS" && x.i === c.i && x.face !== top)) {
          const b = mid(d.poly), dd = Math.hypot(b[0] - a[0], b[1] - a[1]);
          for (const e of G.cells.filter((x) => x.face === d.face && x.orbit === "CORNERS" && x.ll && x.i !== c.i)) { const o = mid(e.poly); expect(Math.hypot(o[0] - a[0], o[1] - a[1])).toBeGreaterThan(dd); }
        }
      }
      for (let i = 0; i < 12; i++) {
        const alg = llScramble(R), s = applyAlgM(heldM(P), megaAlgOn(P, alg), P);
        expect(possibleM(P, s)).toBe(true);
        const t = truthLast(P, s), r = readMinxLast(P, t.map(col));
        expect(r.problem).toBe(null);
        expect(truthLast(P, r.state).join()).toBe(t.join());
        const f = findStepLast(P, r, findPuzzle(P)!.stages);
        expect(f.kind).toBe("mega");
        if (f.kind === "mega") expect(JSON.stringify(f.found)).toBe(JSON.stringify(findStepMega(applyAlgM(solvedM("megaminx"), alg))));
      }
    });
  it("a corner turned or two edges swapped isn't a real megaminx", () => {
    const s = applyAlgM(heldM("megaminx"), "R U R' U R U2' R'");
    expect(possibleM("megaminx", { ...s, CORNERS: { ...s.CORNERS, o: s.CORNERS.o.map((v, i) => (i === 1 ? (v + 1) % 3 : v)) } })).toBe(false);
    const p = [...s.EDGES.p]; [p[1], p[7]] = [p[7], p[1]];
    expect(possibleM("megaminx", { ...s, EDGES: { ...s.EDGES, p } })).toBe(false);
  });
  it("more than the grey side left: it says so instead of guessing", () => {
    const P = "megaminx", s = applyAlgM(heldM(P), "R U R'"), col = colours(P);
    const r = readMinxLast(P, truthLast(P, s).map((f) => col(f) ?? [20, 20, 20]));
    expect(findStepLast(P, r, megaminx.stages).kind).toBe("below");
  });
});

describe("grey side, fake photos", () => {
  for (const [P, n] of [["megaminx", 10], ["gigaminx", 4], ["masterkilominx", 3]] as const)
    for (const scene of ["normal", "dim", "glare", "offset"] as Scene[])
      it(`${P} ${scene}: never confidently wrong`, { timeout: 600_000 }, () => {
        const R = rng(scene.length * 31 + P.length), G = geoLast(P), col = colours(P), stages = findPuzzle(P)!.stages;
        let right = 0, ringed = 0, again = 0, wrong = 0, notTaken = 0;
        for (let i = 0; i < n; i++) {
          const alg = llScramble(R), s = applyAlgM(heldM(P), megaAlgOn(P, alg), P), t = truthLast(P, s), cols = t.map(col);
          let r = findShape(renderShape(G.layout, cols, R, { scene }), G.layout);
          for (let k = 0; k < 2 && !judgeShape(r).ok; k++) r = findShape(renderShape(G.layout, cols, R, { scene }), G.layout);
          if (!judgeShape(r).found) { notTaken++; continue; }
          const rd = readMinxLast(P, r.cells.map((c) => c.rgb), r.cells.map((c) => isUnevenS(c) || c.kind === "bad"));
          if (rd.problem === "unreadable") { again++; continue; }
          const good = key(findStepLast(P, rd, stages)) === key({ kind: "mega", found: findStepMega(applyAlgM(solvedM("megaminx"), alg)) });
          if (rd.problem === "check") ringed++;
          else if (good) right++; else wrong++;
        }
        console.log(`GREY SIDE ${P} ${scene}: right step ${right}/${n} + ${ringed} with red rings; ${again} "take it again"; ${wrong} confidently wrong; ${notTaken} not taken in 3 pictures.`);
        expect(wrong).toBe(0);
      });
  it("an empty table is never taken", { timeout: 120_000 }, () => {
    const R = rng(3), G = geoLast("megaminx");
    let taken = 0;
    for (let i = 0; i < 20; i++) if (judgeShape(findShape(renderEmpty(R), G.layout)).found) taken++;
    expect(taken).toBe(0);
  });
});
