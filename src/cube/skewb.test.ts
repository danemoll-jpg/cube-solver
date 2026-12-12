import { describe, expect, it } from "vitest";
import { puzzles } from "cubing/puzzles";
import { allDone, applyAlgS, caseStateS, coloursS, CORNER_OF, invertAlgS, solvedS } from "./skewb";

const NAMES = [...Object.keys(CORNER_OF), "x", "y", "z"];
const random = (n: number, seed: number) => { let x = seed; const r = () => (x = (x * 16807) % 2147483647) / 2147483647; return Array.from({ length: n }, () => NAMES[Math.floor(r() * NAMES.length)] + (r() < 0.5 ? "'" : "")).join(" "); };

describe("skewb simulator", () => {
  it("every turn three times is nothing; undoing works", () => {
    for (const m of Object.keys(CORNER_OF)) { expect(allDone(applyAlgS(solvedS(), m))).toBe(false); expect(allDone(applyAlgS(solvedS(), `${m} ${m} ${m}`)), m).toBe(true); }
    for (let i = 1; i < 20; i++) { const a = random(12, i); expect(allDone(applyAlgS(caseStateS(a), a)), a).toBe(true); expect(allDone(applyAlgS(applyAlgS(solvedS(), a), invertAlgS(a))), a).toBe(true); }
  });
  it("is cubing.js's skewb: the same stickers after the same moves", async () => {
    const kp = await puzzles.skewb.kpuzzle(), svg = await puzzles.skewb.svg();
    // cubing.js's picture: which piece-sticker is on which side, when solved
    const side = new Map<string, string>();
    for (const g of svg.split("<g>").slice(1)) { const f = g.match(/<title>([^<]+)/)![1]; for (const m of g.matchAll(/polygon id="([^"]+)"/g)) side.set(m[1], f); }
    const def = kp.definition.orbits;
    // a corner place by its three sides; the colours it shows there
    const theirs = (alg: string) => {
      const p = kp.defaultPattern().applyAlg(alg).patternData, out = new Map<string, string>();
      for (const o of def) for (let i = 0; i < o.numPieces; i++) {
        const n = o.orbitName === "CORNERS" ? 3 : 1;
        const place = Array.from({ length: n }, (_, k) => side.get(`${o.orbitName}-l${i}-o${k}`)!);
        for (let k = 0; k < n; k++) {
          const from = (k + (n === 3 ? 3 - p[o.orbitName].orientation[i] : 0)) % n;
          out.set([...place].sort().join("") + ":" + place[k], side.get(`${o.orbitName}-l${p[o.orbitName].pieces[i]}-o${from}`)!);
        }
      }
      return out;
    };
    const ours = (alg: string) => {
      const out = new Map<string, string>(), FACE: Record<string, string> = { "1,0,0": "R", "-1,0,0": "L", "0,1,0": "U", "0,-1,0": "D", "0,0,1": "F", "0,0,-1": "B" };
      for (const [k, c] of coloursS(applyAlgS(solvedS(), alg))) {
        const [pos, n] = k.split("|"), p = pos.split(",").map(Number);
        const place = p.map((v, a) => (v ? FACE[[0, 1, 2].map((b) => (b === a ? v : 0)).join()] : "")).filter(Boolean).sort().join("");
        out.set(`${place}:${FACE[n]}`, c);
      }
      return out;
    };
    for (const a of ["", ...NAMES, ...Array.from({ length: 30 }, (_, i) => random(10, i + 100))]) expect(Object.fromEntries(ours(a)), a).toEqual(Object.fromEntries(theirs(a)));
  });
});
