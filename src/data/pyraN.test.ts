// The bigger pyraminxes (Round 8): every alg only moves the pieces its step is
// about, checked sticker by sticker with our simulator.
import { describe, expect, it } from "vitest";
import { applyAlgP, caseStateP, changedP, kindP, parseAlgP, pieceOfP, solvedP } from "../cube/pyra";
import { pyraminx4, pyraminx5, pyraminx6, pyraminx7 } from "./pyraN";

const sortedPiece = (pos: [number, number, number], N: number) => [...pieceOfP(pos, N)].sort().join("");

describe("4-layer pyraminx", () => {
  const N = 4, p = pyraminx4;
  const moved = (a: string) => changedP(applyAlgP(solvedP(N), a, N)).map((k) => ({ kind: kindP(k.pos, N), piece: sortedPiece(k.pos, N), k }));
  it("every alg reads and undoes", () => {
    for (const st of p.stages) for (const c of st.cases!) for (const a of c.algs) {
      expect(() => parseAlgP(a, N)).not.toThrow();
      expect(changedP(applyAlgP(caseStateP(a, N), a, N)), `${c.id}`).toEqual([]);
    }
  });
  it("pictures are all different and not solved", () => {
    for (const st of p.stages) {
      const keys = st.cases!.map((c) => changedP(caseStateP(c.algs[0], N)).map((k) => k.pos.join() + k.side + k.home).sort().join(";"));
      expect(new Set(keys).size, st.id).toBe(keys.length);
      for (const k of keys) expect(k.length).toBeGreaterThan(0);
    }
  });
  it("each step's moves touch only that step's pieces", () => {
    const only: Record<string, (x: { kind: string; piece: string }) => boolean> = {
      tips: (x) => x.kind === "tip",
      middles: (x) => x.kind !== "centre", // edges may move here (they come later)
      centres: (x) => x.kind !== "tip" && x.kind !== "middle", // edges may move here; tips and middles never
      inner: (x) => x.piece === "3344",
      outer: (x) => x.piece === "2344",
    };
    for (const st of p.stages) for (const c of st.cases!) for (const a of c.algs) {
      const m = moved(a);
      expect(m.length, `${c.id}`).toBeGreaterThan(0);
      for (const x of m) expect(only[st.id](x), `${c.id}: ${a} moved a ${x.kind} ${x.piece}`).toBe(true);
    }
    // centres stage really moves centres
    for (const c of p.stages.find((s) => s.id === "centres")!.cases!) expect(moved(c.algs[0]).some((x) => x.kind === "centre")).toBe(true);
  });
  it("inner edges: 3-cycles move exactly 3 pieces; the flip flips exactly 2 in place", () => {
    const inner = p.stages.find((s) => s.id === "inner")!.cases!;
    for (const c of inner) {
      const m = moved(c.algs[0]);
      const pieces = new Set(m.map((x) => pieceOfP(x.k.pos, N)));
      if (c.id.includes("flip")) {
        expect(pieces.size).toBe(2);
        for (const x of m) expect(m.some((y) => pieceOfP(y.k.pos, N) === pieceOfP(x.k.pos, N) && y.k.side === x.k.home && y.k.home === x.k.side)).toBe(true);
      } else expect(pieces.size).toBe(3);
    }
  });
  it("outer edges: 3 pieces each", () => {
    for (const c of p.stages.find((s) => s.id === "outer")!.cases!) expect(new Set(moved(c.algs[0]).map((x) => pieceOfP(x.k.pos, N))).size).toBe(3);
  });
});

describe("5-layer pyraminx (Dan's video order)", () => {
  const N = 5, p = pyraminx5;
  const moved = (a: string) => changedP(applyAlgP(solvedP(N), a, N)).map((k) => ({ kind: kindP(k.pos, N), piece: sortedPiece(k.pos, N), id: pieceOfP(k.pos, N), k }));
  const only: Record<string, (x: { kind: string; piece: string }) => boolean> = {
    middles: (x) => x.kind !== "centre",
    "side-centres": (x) => x.kind !== "tip" && x.kind !== "middle",
    inner: (x) => x.piece === "3355",
    outer: (x) => x.piece === "2455",
    second: (x) => x.piece === "3455" || x.piece === "3445", // one-colour centres come after
    centres: (x) => x.piece === "3445",
    tips: (x) => x.kind === "tip",
  };
  it("every alg reads, undoes and touches only its step's pieces", () => {
    expect(p.stages.map((s) => s.id)).toEqual(Object.keys(only));
    for (const st of p.stages) for (const c of st.cases!) for (const a of c.algs) {
      expect(() => parseAlgP(a, N)).not.toThrow();
      expect(changedP(applyAlgP(caseStateP(a, N), a, N))).toEqual([]);
      const m = moved(a);
      expect(m.length, c.id).toBeGreaterThan(0);
      for (const x of m) expect(only[st.id](x), `${c.id}: ${a} moved ${x.piece}`).toBe(true);
    }
  });
  it("3-cycles move 3 pieces of their kind; the flip flips 2 in place; pictures differ", () => {
    const main: Record<string, string> = { inner: "3355", outer: "2455", second: "3455", centres: "3445", "side-centres": "4445" };
    for (const st of p.stages) {
      const keys = st.cases!.map((c) => changedP(caseStateP(c.algs[0], N)).map((k) => k.pos.join() + k.side + k.home).sort().join(";"));
      expect(new Set(keys).size, st.id).toBe(keys.length);
      if (!main[st.id]) continue;
      for (const c of st.cases!) {
        const m = moved(c.algs[0]).filter((x) => x.piece === main[st.id]);
        const pieces = new Set(m.map((x) => x.id));
        if (c.id.includes("flip")) {
          expect(pieces.size).toBe(2);
          for (const x of m) expect(m.some((y) => y.id === x.id && y.k.side === x.k.home && y.k.home === x.k.side)).toBe(true);
        } else expect(pieces.size, c.id).toBe(c.id.includes("swap") ? 4 : 3);
      }
    }
  });
});

for (const p of [pyraminx6, pyraminx7]) describe(`${p.size}-layer pyraminx`, () => {
  const N = p.size;
  const sideOf = (pc: string) => pc.split("").filter((x) => x === String(N)).length; // 3 middle, 2 edge, 1 centre
  const pairSum = (s: string) => s.split("").map(Number).filter((x) => x !== N).reduce((a, b) => a + b, 0);
  const moved = (a: string) => changedP(applyAlgP(solvedP(N), a, N)).map((k) => ({ kind: kindP(k.pos, N), piece: sortedPiece(k.pos, N), id: pieceOfP(k.pos, N), k }));
  it("steps in the videos' order", () => {
    expect(p.stages.map((s) => s.id)).toEqual(["middles", ...(N % 2 ? ["side-centres"] : []), "edges", "second", "centres", "tips"]);
  });
  it("every alg reads, undoes, and moves only its own group (3 round, or 2 flipped in place)", () => {
    for (const st of p.stages) {
      const keys = st.cases!.map((c) => changedP(caseStateP(c.algs[0], N)).map((k) => k.pos.join() + k.side + k.home).sort().join(";"));
      expect(new Set(keys).size, st.id).toBe(keys.length);
      for (const c of st.cases!) for (const a of c.algs) {
        expect(() => parseAlgP(a, N)).not.toThrow();
        expect(changedP(applyAlgP(caseStateP(a, N), a, N))).toEqual([]);
        const m = moved(a);
        expect(m.length, c.id).toBeGreaterThan(0);
        if (st.id === "middles") { for (const x of m) expect(x.kind).not.toBe("centre"); continue; }
        if (st.id === "side-centres") { for (const x of m) expect(["tip", "middle"]).not.toContain(x.kind); continue; }
        if (st.id === "tips") { for (const x of m) expect(x.kind).toBe("tip"); continue; }
        const want = st.id === "centres" ? "centre" : "edge";
        const main = m.filter((x) => x.kind === want);
        const kinds = new Set(main.map((x) => x.piece));
        expect(kinds.size, `${c.id} moves one group`).toBe(1);
        const kind = [...kinds][0];
        if (st.id === "edges") expect(pairSum(kind), c.id).toBe(N + 1); // on the pyramid's edge
        if (st.id === "second") expect(pairSum(kind), c.id).toBeGreaterThan(N + 1);
        for (const x of m) expect(x.kind === want || (st.id === "second" && x.kind === "centre"), `${c.id} moved a ${x.kind}`).toBe(true);
        const pieces = new Set(main.map((x) => x.id));
        if (c.id.endsWith("-flip")) {
          expect(pieces.size).toBe(2);
          for (const x of main) expect(main.some((y) => y.id === x.id && y.k.side === x.k.home && y.k.home === x.k.side)).toBe(true);
        } else expect(pieces.size, c.id).toBe(3);
      }
    }
  });
  it("with outer-layer setups the moves reach every piece (each group of pieces is covered)", () => {
    const S = solvedP(N);
    const inv = (a: string) => a.split(" ").filter(Boolean).reverse().map((m) => (m.endsWith("'") ? m.slice(0, -1) : m + "'")).join(" ");
    const outer = ["U", "U'", "L", "L'", "R", "R'", "B", "B'"];
    const setups = ["", ...outer, ...outer.flatMap((a) => outer.filter((b) => b[0] !== a[0]).map((b) => `${a} ${b}`))];
    // pieces that can be swapped by turning are one "orbit": every orbit of edges/centres must be joined up by our moves
    const pieces = [...new Set(S.map((k) => pieceOfP(k.pos, N)))].filter((x) => sideOf(x) < 3 && !(sideOf(x) === 1 && new Set(x.replace(String(N), "")).size === 1));
    const orbit = new Map(pieces.map((x) => [x, x])), linked = new Map(pieces.map((x) => [x, x]));
    const find = (m: Map<string, string>, x: string): string => (m.get(x) === x ? x : find(m, m.get(x)!));
    const join = (m: Map<string, string>, a: string, b: string) => m.set(find(m, a), find(m, b));
    for (let k = 1; k < N; k++) for (const C of ["U", "L", "R", "B"]) {
      const t = applyAlgP(S, `${k}${C}`, N);
      t.forEach((x, i) => { const a = pieceOfP(S[i].pos, N), b = pieceOfP(x.pos, N); if (orbit.has(a) && orbit.has(b)) join(orbit, a, b); });
    }
    const algs = p.stages.filter((s) => ["edges", "second", "centres"].includes(s.id)).flatMap((s) => s.cases!.map((c) => [s.id, c.algs[0]] as const));
    for (const [sid, a] of algs) for (const su of setups) {
      const want = sid === "centres" ? 1 : 2;
      const ps = [...new Set(changedP(applyAlgP(S, `${su} ${a} ${inv(su)}`, N)).map((k) => pieceOfP(k.pos, N)).filter((x) => sideOf(x) === want && linked.has(x)))];
      for (const x of ps) for (const y of ps) if ([...x].sort().join("") === [...y].sort().join("") && find(orbit, x) === find(orbit, y)) join(linked, x, y);
    }
    for (const x of pieces) for (const y of pieces) if (find(orbit, x) === find(orbit, y)) expect(find(linked, x), `${x} and ${y}`).toBe(find(linked, y));
  });
});

describe("pyraminx sizes Dan owns (3 and 5 along an edge)", () => {
  it("each side is drawn on its own: 9 triangles (rows 1, 3, 5) and 25 (rows 1, 3, 5, 7, 9)", async () => {
    const { netSvgP } = await import("../cube/drawP");
    for (const [N, per] of [[3, 9], [5, 25]]) {
      const svg = netSvgP(solvedP(N), N, "full");
      const polys = svg.match(/<polygon/g)!.length;
      expect(polys - 4, `${N} layers`).toBe(4 * per); // 4 dark side outlines + the stickers
    }
  });
  it("the animation's puzzle has the same number per side", async () => {
    const { getPuzzleGeometryByDesc } = await import("cubing/puzzle-geometry");
    const desc5 = "t " + [1, 2, 3, 4].map((k) => `v ${(-1 + (4 * k) / 5).toFixed(6)}`).join(" ");
    for (const [d, per] of [["t v 0.333333333333333 v 1.66666666666667", 9], [desc5, 25]] as const) {
      const svg = getPuzzleGeometryByDesc(d, { allMoves: true }).generatesvg(800, 500, 10, false);
      expect(svg.match(/<polygon/g)!.length / 4).toBe(per);
    }
  });
});
