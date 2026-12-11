// Our megaminx simulator against cubing.js itself.
import { describe, expect, it } from "vitest";
import { puzzles } from "cubing/puzzles";
import { applyAlgM, changedM, coloursM, geoOf, moveFaceTitle, solvedM } from "./minx";

describe("megaminx simulator", () => {
  it("gives exactly cubing.js's pieces for random algs", async () => {
    const kp = await puzzles.megaminx.kpuzzle();
    const faces = ["U", "R", "F", "L", "BL", "BR", "D", "DR", "DL", "FR", "FL", "B"];
    let seed = 5;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let t = 0; t < 30; t++) {
      const alg = Array.from({ length: 12 }, () => faces[Math.floor(rnd() * 12)] + ["", "'", "2", "2'"][Math.floor(rnd() * 4)]).join(" ");
      const ours = applyAlgM(solvedM(), alg);
      const theirs = kp.defaultPattern().applyAlg("x2 " + alg).patternData;
      for (const o of geoOf("megaminx").orbits) {
        expect(ours[o.name].p, alg).toEqual(theirs[o.name].pieces);
        expect(ours[o.name].o, alg).toEqual(theirs[o.name].orientation);
      }
    }
  });
  it("grey on top; a turned face stays one colour; 5 turns undo", () => {
    const g = geoOf("megaminx");
    const top = g.polys.filter((p) => p.face === "U").map((p) => coloursM(solvedM()).get(p.id));
    expect(new Set(top)).toEqual(new Set(["#888888"]));
    const titles = moveFaceTitle();
    for (const f of ["U", "R", "F", "DR", "B"]) {
      const c = coloursM(applyAlgM(solvedM(), f));
      const onFace = g.polys.filter((p) => p.face === titles[f]).map((p) => c.get(p.id));
      expect(new Set(onFace).size, f).toBe(1);
      expect(changedM(applyAlgM(solvedM(), `${f} ${f} ${f} ${f} ${f}`))).toEqual([]);
      expect(changedM(applyAlgM(solvedM(), `${f}2 ${f}2'`))).toEqual([]);
    }
  });
});
