// The bigger pyraminxes (Round 8): every alg only moves the pieces its step is
// about, checked sticker by sticker with our simulator.
import { describe, expect, it } from "vitest";
import { applyAlgP, caseStateP, changedP, kindP, parseAlgP, pieceOfP, solvedP } from "../cube/pyra";
import { pyraminx4, pyraminx5 } from "./pyraN";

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
