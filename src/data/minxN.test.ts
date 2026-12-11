// The bigger megaminxes: our simulator against cubing.js, and every alg moves
// only the pieces of its step; with outer-side setups every piece is reachable.
import { describe, expect, it } from "vitest";
import { puzzles } from "cubing/puzzles";
import { applyAlgM, coloursM, geoOf, parseAlgM, solvedM, type MState } from "../cube/minx";
import { KPuzzle } from "cubing/kpuzzle";
import { getPuzzleGeometryByDesc } from "cubing/puzzle-geometry";
import { eliteKilominx, gigaminx, masterKilominx, teraminx } from "./minxN";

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
  }, 120000);
});

describe("teraminx", () => {
  const P = "teraminx";
  it("our simulator gives exactly cubing.js's pieces (its puzzle-geometry description)", () => {
    const kp = new KPuzzle(getPuzzleGeometryByDesc(geoOf(P).desc!, { allMoves: true }).getKPuzzleDefinition(true));
    const alg = "U 2R F' 3U 3F2 R 2F' BR 4U L2 3R'";
    const ours = applyAlgM(solvedM(P), alg, P), theirs = kp.defaultPattern().applyAlg(alg).patternData;
    for (const o of geoOf(P).orbits) { expect(ours[o.name].p).toEqual(theirs[o.name].pieces); expect(ours[o.name].o).toEqual(theirs[o.name].orientation); }
  });
  it("each step's alg: three pieces of its kind; it never moves pieces of earlier steps", () => {
    const kindOf = (st: (typeof teraminx.stages)[number]) => (st.caseMask as string).slice(2).split(",")[0];
    const steps = teraminx.stages.filter((s) => s.cases);
    steps.forEach((st, k) => {
      const earlier = new Set(steps.slice(0, k).map(kindOf));
      for (const c of st.cases!) {
        const m = movedBy(applyAlgM(solvedM(P), c.algs[0], P), P);
        expect(m[kindOf(st)]?.length, c.id).toBe(3);
        for (const o of Object.keys(m)) expect(earlier.has(o), `${c.id} moved ${o}, solved earlier`).toBe(false);
        if (k >= 2) expect(Object.keys(m), c.id).toEqual([kindOf(st)]); // from group 3 on: nothing else moves
      }
    });
  });
  it("with setup turns every piece of each kind can be reached", () => {
    const g = geoOf(P);
    const faces = Object.keys(g.moves).filter((m) => /^[A-Z]+$/.test(m) && !m.endsWith("v"));
    const turns = [...faces, ...faces.map((f) => "2" + f), ...faces.map((f) => "3" + f)].filter((t) => g.moves[t]);
    for (const st of teraminx.stages.filter((s) => s.cases)) {
      const kind = (st.caseMask as string).slice(2).split(",")[0], n = g.orbits.find((o) => o.name === kind)!.n;
      const perms = turns.map((t) => { const pm = g.moves[t][kind][0], inv: number[] = []; pm.forEach((x, i) => (inv[x] = i)); return inv; });
      const start = movedBy(applyAlgM(solvedM(P), st.cases![0].algs[0], P), P)[kind];
      const parent = Array.from({ length: n }, (_, i) => i);
      const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
      const seen = new Set([start.join()]), queue = [start];
      while (queue.length) {
        const cur = queue.pop()!;
        for (const x of cur.slice(1)) parent[find(x)] = find(cur[0]);
        for (const pm of perms) { const w = cur.map((x) => pm[x]).sort((a, b) => a - b); if (!seen.has(w.join())) { seen.add(w.join()); queue.push(w); } }
      }
      expect(new Set(Array.from({ length: n }, (_, i) => find(i))).size, st.id).toBe(1);
    }
  }, 120000);
});

describe("solve it like a megaminx", () => {
  it("outer turns keep every centre one colour; an inner layer breaks them (so the tip says outer only)", () => {
    for (const P of ["gigaminx", "teraminx", "masterkilominx", "elitekilominx"]) {
      const g = geoOf(P);
      const cap = (face: string) => g.polys.find((q) => q.face === face && g.orbits.find((o) => o.name === q.id.split("-")[0])!.n === 12)!.fill;
      const off = (a: string) => { const c = coloursM(applyAlgM(solvedM(P), a, P), P); return g.polys.filter((p) => p.id.startsWith("CENTERS") && c.get(p.id) !== cap(p.face)).length; };
      expect(off("U R F' L BR2 D"), P).toBe(0);
      expect(off("U 2U"), P).toBeGreaterThan(0);
    }
  });
});

describe.each([masterKilominx, eliteKilominx])("$name (Giga/Teraminx without the edge middles)", (pz) => {
  const P = pz.twisty;
  const kindOf = (st: (typeof pz.stages)[number]) => (st.caseMask as string).slice(2).split(",")[0];
  const steps = pz.stages.filter((s) => s.cases && s.id !== "parity");
  it("no middle piece on the edges, every other piece like the bigger puzzle", () => {
    const full = geoOf(P === "masterkilominx" ? "gigaminx" : "teraminx");
    expect(full.orbits.length - geoOf(P).orbits.length).toBe(1);
    expect(geoOf(P).polys.length).toBe(full.polys.length - 60); // 30 edge middles, 2 stickers each
  });
  it("each step's alg: three pieces of its kind; it never moves pieces of earlier steps", () => {
    steps.forEach((st, k) => {
      const earlier = new Set(steps.slice(0, k).map(kindOf));
      for (const c of st.cases!) {
        const m = movedBy(applyAlgM(solvedM(P), c.algs[0], P), P);
        expect(m[kindOf(st)]?.length, c.id).toBe(3);
        for (const o of Object.keys(m)) expect(earlier.has(o), `${c.id} moved ${o}, solved earlier`).toBe(false);
      }
    });
  });
  it("parity: only the top-left and top-right edges swap, every piece of them, nothing else", () => {
    const st = pz.stages.find((s) => s.id === "parity")!;
    const s = applyAlgM(solvedM(P), st.cases![0].algs[0], P);
    const m = movedBy(s, P);
    const wings = P === "masterkilominx" ? ["EDGES"] : ["EDGES", "EDGES2"];
    expect(Object.keys(m).sort()).toEqual(wings);
    for (const o of wings) {
      expect(m[o].length, o).toBe(4);
      for (const i of m[o]) expect(s[o].p[s[o].p[i]], "a swap, not a cycle").toBe(i);
      const ab = applyAlgM(solvedM(P), "U2'", P)[o].p; // the top-left edge's places go to the top-right's
      const g = geoOf(P);
      const faces = (i: number) => g.polys.filter((q) => q.id.startsWith(`${o}-l${i}-`)).map((q) => q.face).sort().join("/");
      expect([...new Set(m[o].map(faces))].sort(), o).toEqual(["L/U", "R/U"]);
      for (const i of m[o]) if (faces(i) === "L/U") expect(s[o].p[ab.indexOf(i)]).toBe(i);
    }
  });
});
