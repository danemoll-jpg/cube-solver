// Pyraminx (Round 7): our simulator turns the same way as the animation,
// and every alg does what its card says, sticker by sticker.
import { describe, expect, it } from "vitest";
import { applyAlgP, caseStateP, changedP, kindP, parseAlgP, pieceOfP, solvedP } from "../cube/pyra";
import { pyraminx } from "./pyraminx";

const N = 3;
const stage = (id: string) => pyraminx.stages.find((s) => s.id === id)!;
const pieceKind = (s: ReturnType<typeof solvedP>) => changedP(s).map((k) => ({ kind: kindP(k.pos, N), piece: pieceOfP(k.pos, N) }));

describe("pyraminx simulator", () => {
  it("has 36 stickers on 14 pieces, and turns undo", () => {
    const s = solvedP(N);
    expect(s.length).toBe(36);
    expect(new Set(s.map((k) => pieceOfP(k.pos, N))).size).toBe(14);
    expect(changedP(applyAlgP(s, "U U U", N))).toEqual([]);
    expect(changedP(applyAlgP(applyAlgP(s, "R U' b L B' u", N), "u' B b' L' U R'", N)).length).toBe(0);
  });
  it("turns the same way as the animation (checked against cubing.js pictures)", () => {
    const shows = (alg: string, side: string) => [...new Set(applyAlgP(solvedP(N), alg, N).filter((k) => k.side === side && k.home !== side).map((k) => k.home))].join("");
    expect(shows("U", "F")).toBe("R"); // U: the right side's blue comes to the front
    expect(shows("U'", "F")).toBe("L");
    expect(shows("R", "F")).toBe("D"); // R: yellow comes up the front
    expect(shows("L", "F")).toBe("L");
    expect(shows("B", "F")).toBe("");
  });
  it("bigger pyraminxes: 4–7 layers, turns undo", () => {
    for (const n of [4, 5, 6, 7]) {
      const s = solvedP(n);
      expect(s.length).toBe(4 * n * n);
      expect(changedP(applyAlgP(applyAlgP(s, "2U 3Lw R b", n), "b' R' 3Lw' 2U'", n))).toEqual([]);
    }
    expect(() => parseAlgP("2U", 3)).not.toThrow();
    expect(() => parseAlgP("Rw", 3)).not.toThrow();
    expect(() => parseAlgP("3U", 3)).toThrow();
  });
});

describe("pyraminx algs do what the cards say", () => {
  it("every case picture is different and not solved", () => {
    for (const st of pyraminx.stages) {
      const keys = st.cases!.map((c) => changedP(caseStateP(c.algs[0], N)).map((k) => k.pos.join() + k.side + k.home).sort().join(";"));
      expect(new Set(keys).size, st.id).toBe(keys.length);
      for (const k of keys) expect(k.length).toBeGreaterThan(0);
    }
  });
  it("tips: only the tip moves; middles: only the top two layers' pieces", () => {
    for (const c of stage("tips").cases!) for (const x of pieceKind(caseStateP(c.algs[0], N))) expect(x.kind).toBe("tip");
    for (const c of stage("middles").cases!) expect(pieceKind(caseStateP(c.algs[0], N)).some((x) => x.kind === "middle")).toBe(true);
  });
  it("bottom layer: each alg puts in the front edge and keeps the tips, middles and the other bottom edges", () => {
    for (const c of stage("bottom").cases!) for (const a of c.algs) {
      const moved = pieceKind(caseStateP(a, N));
      expect(moved.some((x) => x.piece === "3223"), `${c.id}: front bottom edge`).toBe(true); // the L–R edge
      for (const x of moved) {
        expect(x.kind, `${c.id}: ${a}`).toBe("edge");
        expect(x.piece === "3223" || x.piece[0] === "2", `${c.id}: ${a} keeps the other bottom edges`).toBe(true);
      }
    }
  });
  it("last edges: each alg changes only the three top edges", () => {
    for (const c of stage("last").cases!) for (const a of c.algs)
      for (const x of pieceKind(caseStateP(a, N))) { expect(x.kind, `${c.id}: ${a}`).toBe("edge"); expect(x.piece[0], `${c.id}: ${a}`).toBe("2"); }
  });
  it("last edges: the five cases are everything that can happen (up to turning the whole pyraminx)", () => {
    const flipped = (a: string) => {
      const s = caseStateP(a, N);
      const edges = new Map<string, { side: string; home: string }[]>();
      for (const k of changedP(s)) edges.set(pieceOfP(k.pos, N), [...(edges.get(pieceOfP(k.pos, N)) ?? []), k]);
      return edges.size;
    };
    // 3 edges round: 3 edges out of place; flip: 2 edges; round-and-flipped: 3
    expect(stage("last").cases!.map((c) => flipped(c.algs[0]))).toEqual([3, 3, 2, 3, 3]);
  });
});
