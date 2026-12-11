// The bigger megaminxes: our simulator against cubing.js, and every alg moves
// only the pieces of its step; with outer-side setups every piece is reachable.
import { describe, expect, it } from "vitest";
import { puzzles } from "cubing/puzzles";
import { applyAlgM, geoOf, parseAlgM, solvedM, type MState } from "../cube/minx";
import { gigaminx } from "./minxN";

const movedBy = (s: MState, P: string) => {
  const r = solvedM(P), out: Record<string, number[]> = {};
  for (const o of Object.keys(s)) {
    const idx = s[o].p.map((x, i) => (x !== r[o].p[i] || s[o].o[i] !== r[o].o[i] ? i : -1)).filter((i) => i >= 0);
    if (idx.length && !(o.startsWith("CENTERS") && s[o].p.length === 12)) out[o] = idx;
  }
  return out;
};

describe("gigaminx", () => {
  const P = "gigaminx";
  it("our simulator gives exactly cubing.js's pieces", async () => {
    const kp = await puzzles.gigaminx.kpuzzle();
    const mv = ["U", "2U", "R", "2R", "F", "3F", "BL", "2DR", "D", "FL"];
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let t = 0; t < 15; t++) {
      const alg = Array.from({ length: 10 }, () => mv[Math.floor(rnd() * mv.length)] + ["", "'", "2", "2'"][Math.floor(rnd() * 4)]).join(" ");
      const ours = applyAlgM(solvedM(P), alg, P), theirs = kp.defaultPattern().applyAlg(alg).patternData;
      for (const o of geoOf(P).orbits) { expect(ours[o.name].p).toEqual(theirs[o.name].pieces); expect(ours[o.name].o).toEqual(theirs[o.name].orientation); }
    }
  });
  const ALLOWED: Record<string, string[]> = { "t-centres": ["CENTERS2", "CENTERS", "EDGES"], "x-centres": ["CENTERS"], edges: ["EDGES"] };
  const MAIN: Record<string, string> = { "t-centres": "CENTERS2", "x-centres": "CENTERS", edges: "EDGES" };
  it("each alg: three pieces of its kind, nothing finished moves", () => {
    for (const st of gigaminx.stages.filter((s) => MAIN[s.id])) for (const c of st.cases!) {
      expect(() => parseAlgM(c.algs[0], P)).not.toThrow();
      const m = movedBy(applyAlgM(solvedM(P), c.algs[0], P), P);
      for (const o of Object.keys(m)) expect(ALLOWED[st.id], `${c.id} moved ${o}`).toContain(o);
      expect(m[MAIN[st.id]]?.length, c.id).toBe(3);
    }
    expect(gigaminx.stages.map((s) => s.id)).toEqual(["t-centres", "x-centres", "edges", "like-megaminx"]);
  });
  it("with setup turns (outer or 2nd layer) the 3-cycles reach every piece of their kind", () => {
    // where the three moved pieces can be brought by setup turns (any number): follow the
    // three places through single turns, and join every set of places reached
    const g = geoOf(P);
    const outer = ["U", "F", "R", "L", "BL", "BR", "D", "B", "DR", "DL", "FR", "FL"];
    const turns = [...outer, ...outer.map((f) => "2" + f)];
    for (const st of gigaminx.stages.filter((s) => MAIN[s.id])) {
      const kind = MAIN[st.id], n = g.orbits.find((o) => o.name === kind)!.n;
      const perms = turns.map((t) => g.moves[t][kind][0]);
      const start = movedBy(applyAlgM(solvedM(P), st.cases![0].algs[0], P), P)[kind];
      const parent = Array.from({ length: n }, (_, i) => i);
      const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
      const seen = new Set([start.join()]), queue = [start];
      while (queue.length) {
        const cur = queue.shift()!;
        for (const x of cur.slice(1)) parent[find(x)] = find(cur[0]);
        for (const pm of perms) {
          const where = cur.map((x) => pm.indexOf(x)).sort((a, b) => a - b); // where a turn takes these places
          const k = where.join();
          if (!seen.has(k)) { seen.add(k); queue.push(where); }
        }
      }
      expect(new Set(Array.from({ length: n }, (_, i) => find(i))).size, st.id).toBe(1);
    }
  });
});
