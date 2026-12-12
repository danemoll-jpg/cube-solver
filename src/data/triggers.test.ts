// Named chunks of moves: every alg splits back into exactly its own moves.
import { describe, expect, it } from "vitest";
import { parseAlgN } from "../cube/simN";
import { cube2 } from "./cube2";
import { cube3 } from "./cube3";
import { chunkAt, chunkMoves, splitAlg, TRIGGERS } from "./triggers";
import { parseAlg } from "../cube/sim";
import { parseAlgS } from "../cube/skewb";
import { chunkLine, nowText } from "../ui/chunks";

const allAlgs = [cube3, cube2].flatMap((p) => p.stages.flatMap((s) => (s.cases ?? []).flatMap((c) => c.algs.map((a) => ({ id: `${p.id}/${c.id}`, a })))));
const toks = (a: string) => a.replace(/[()[\]]/g, " ").trim().split(/\s+/).filter(Boolean);

describe("trigger names", () => {
  it("every trigger is real notation", () => {
    // (big-cube chunks are read by the big-cube simulator)
    for (const t of TRIGGERS) expect(() => (/\d[RLUDFB]/.test(t.moves) ? parseAlgN(t.moves, 4) : /UR|UL/.test(t.moves) ? parseAlgS(t.moves) : parseAlg(t.moves)), t.name).not.toThrow();
  });

  it(`every alg (${allAlgs.length}) splits back into exactly its moves`, () => {
    let named = 0;
    for (const { id, a } of allAlgs) {
      const c = splitAlg(a);
      expect(chunkMoves(c), id).toEqual(toks(a));
      if (c.some((x) => x.name)) named++;
      // the move count used by the smart cube (parseAlg) matches too
      expect(chunkMoves(c).length, id).toBe(parseAlg(a).length);
    }
    console.log(`${named} of ${allAlgs.length} algs have at least one named chunk`);
    expect(named).toBeGreaterThan(20);
  });

  it("names the well-known ones", () => {
    expect(chunkLine("F R U R' U' F'")).toBe("F · Sexy move · F'");
    expect(chunkLine("R U R' U R U2 R'")).toBe("Sune");
    expect(chunkLine("R U R' U' R U R' U' R U R' U'")).toBe("Sexy move ×3");
    expect(chunkLine("R' F R F' R U R' U'")).toBe("Sledgehammer · Sexy move");
    const c = splitAlg("R U R' U' R U R' U'");
    expect(chunkAt(c, 5)).toEqual({ chunk: c[0], go: 2, inGo: 2 });
  });

  it("the strip line while doing the moves", () => {
    expect(nowText("F R U R' U' F'", 2)).toBe("Now: Sexy move · next: U");
    expect(nowText("R U R' U' R U R' U'", 4)).toBe("Now: Sexy move (2 of 2) · next: R");
    // Dan's real OLL 35, after his first R
    expect(nowText("R U2 R2 F R F' R U2 R'", 1)).toContain("next: U2");
  });
});
