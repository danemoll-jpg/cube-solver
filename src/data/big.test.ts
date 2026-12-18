// Big cubes (Round 6): our NxN simulator agrees with the 3x3 one, and every
// big-cube alg does what its card says (checked sticker by sticker).
import { describe, expect, it } from "vitest";
import { applyAlg, solved } from "../cube/sim";
import { applyAlgN, caseStateN, changedN, coloursN, FACE_N, faceOfN, kindN, parseAlgN, solvedN } from "../cube/simN";
import { bigCube, danFlip, noBackFlip } from "./big";
import { chunkLine } from "../ui/chunks";

const cubes = ([4, 5, 6, 7] as const).map(bigCube);
const stage = (N: number, id: string) => cubes.find((p) => p.size === N)!.stages.find((s) => s.id === id);

describe("big-cube simulator", () => {
  it("as a 3x3 it agrees with the 3x3 simulator", () => {
    const a = "R U2 F' L D B2 x U' y R' z2 F M E' S";
    const s3 = applyAlg(solved(), a), sN = applyAlgN(solvedN(3), a, 3);
    for (const k of s3) {
      const m = sN.find((t) => t.pos.join() === k.pos.map((v) => v * 2).join() && t.n.join() === k.n.join())!;
      expect(m.homeN).toEqual(k.homeN);
    }
  });
  it("moves undo themselves", () => {
    for (const N of [4, 5, 6, 7]) {
      const a = "Rw U 2R' 3Fw2 x Lw' Dw B2 y' 2U";
      const inv = a.split(" ").reverse().map((t) => (t.endsWith("2") ? t : t.endsWith("'") ? t.slice(0, -1) : t + "'")).join(" ");
      expect(changedN(applyAlgN(applyAlgN(solvedN(N), a, N), inv, N), N)).toEqual([]);
    }
  });
  it("refuses what it can't read", () => {
    expect(() => parseAlgN("M", 4)).toThrow();
    expect(() => parseAlgN("5Rw", 4)).toThrow();
    expect(() => parseAlgN("r", 4)).toThrow();
  });
});

describe("big-cube algs do what the cards say", () => {
  it("every alg reads on its own cube", () => {
    for (const p of cubes) for (const st of p.stages) {
      applyAlgN(solvedN(p.size), st.picture.setup, p.size);
      for (const c of st.cases ?? []) for (const a of c.algs) expect(() => parseAlgN(a, p.size), `${p.id} ${c.id}`).not.toThrow();
    }
  });
  it("every case picture is different and not a solved cube", () => {
    for (const p of cubes) for (const st of p.stages) {
      const keys = (st.cases ?? []).map((c) => [...coloursN(caseStateN(c.algs[0], p.size)).entries()].sort().join(";"));
      expect(new Set(keys).size, `${p.id} ${st.id}`).toBe(keys.length);
      for (const c of st.cases ?? []) expect(changedN(caseStateN(c.algs[0], p.size), p.size).length, `${p.id} ${c.id}`).toBeGreaterThan(0);
    }
  });
  it("edge pairing never breaks the middles", () => {
    for (const p of cubes) for (const c of stage(p.size, "edges")!.cases!) for (const a of c.algs) {
      const moved = changedN(applyAlgN(solvedN(p.size), a, p.size), p.size).filter((x) => kindN(x.pos, p.size) === "centre");
      expect(moved, `${p.id} ${c.id}: ${a}`).toEqual([]);
    }
  });
  it("Dan's 4x4 case (2026-12-11): green edge on the blue side, red on green, orange on red, blue on orange — fixed by the criss-cross card", () => {
    const c = stage(4, "parity")!.cases!.find((x) => x.id === "pll-parity-cross")!;
    const s = caseStateN(c.algs[0], 4);
    const sideEdge = (n: string) => { const k = s.filter((t) => t.n.join() === n && t.pos[1] === 3 && kindN(t.pos, 4) === "edge").map((t) => faceOfN(t.homeN)); expect(k[0]).toBe(k[1]); return k[0]; };
    // the app's sides: F green, R orange, B blue, L red
    expect([FACE_N.F, FACE_N.R, FACE_N.B, FACE_N.L].map((n) => sideEdge(n.join()))).toEqual(["L", "B", "F", "R"]);
    for (const x of changedN(s, 4)) { expect(kindN(x.pos, 4)).toBe("edge"); expect(x.pos[1]).toBe(3); }
    expect(changedN(applyAlgN(s, c.algs[0], 4), 4)).toEqual([]);
  });
  it("the 4x4's PLL parity cards cover every way the top edges can be wrong with the corners done", () => {
    const looks = new Set(stage(4, "parity")!.cases!.filter((c) => c.id.startsWith("pll-parity")).map((c) => {
      const s = caseStateN(c.algs[0], 4);
      return [FACE_N.F, FACE_N.R, FACE_N.B, FACE_N.L].map((n) => faceOfN(s.find((t) => t.n.join() === n.join() && t.pos[1] === 3 && kindN(t.pos, 4) === "edge")!.homeN)).join("");
    }));
    // up to turning the whole cube: across, next to each other, criss-cross, one step round (both ways)
    expect(looks.size).toBe(5);
  });
  it("parity algs: the first one only changes the one or two top edges; others keep the first two layers", () => {
    for (const p of cubes) {
      const parityCases = [...(stage(p.size, "parity")?.cases ?? []), ...stage(p.size, "edges")!.cases!.filter((c) => c.id.includes("parity"))];
      if (p.size % 2 === 0) expect(parityCases.map((c) => c.id)).toContain("oll-parity");
      else expect(parityCases.map((c) => c.id)).toContain("l2e-parity");
      for (const c of parityCases)
        c.algs.forEach((a, i) => {
          const ch = changedN(applyAlgN(solvedN(p.size), a, p.size), p.size);
          if (i === 0) {
            // flips and swaps: 4 stickers; the 4x4's three- and four-edge PLL parity cases: up to 8
            if (c.id.startsWith("pll-parity-")) expect(ch.length, `${p.id} ${c.id}`).toBeGreaterThanOrEqual(4);
            // (the 6x6's whole-edge ones: both pairs of halves, 8)
            else expect(ch.length, `${p.id} ${c.id}`).toBe(p.size === 6 && /^(oll|pll)-parity$/.test(c.id) ? 8 : 4);
            for (const x of ch) { expect(kindN(x.pos, p.size)).toBe("edge"); expect(x.pos[1]).toBe(p.size - 1); }
          } else for (const x of ch) expect(x.pos[1], `${p.id} ${c.id} alt ${i}`).toBe(p.size - 1);
        });
    }
  });
});

// Dan (2026-12-18): "the move I normally do does not have a turn on the back side of the cube".
describe("OLL parity with no back turns", () => {
  const WHICH: [number, number, string][] = [[4, 2, "whole edge"], [5, 3, "outer halves"], [6, 3, "whole edge"], [6, 4, "outer halves"], [7, 4, "whole edge"], [7, 5, "outer halves"]];
  const frontTop = (N: number, alg: string) => [...new Set(changedN(applyAlgN(solvedN(N), alg, N), N).filter((c) => c.pos[1] === N - 1 && c.pos[2] === N - 1 && kindN(c.pos, N) === "edge").map((c) => c.pos[0]))].sort((a, b) => a - b).join();
  it("no B or F turns; nothing under the top and no middle moves; the same halves of the front edge flip as the old moves", () => {
    for (const [N, w] of WHICH) {
      const a = noBackFlip(w);
      expect(a).not.toMatch(/[BF]/);
      const ch = changedN(applyAlgN(solvedN(N), a, N), N);
      expect(ch.filter((c) => c.pos[1] < N - 1), `${N} ${a}`).toEqual([]);
      expect(ch.filter((c) => kindN(c.pos, N) === "centre"), `${N} ${a}`).toEqual([]);
    }
    expect(frontTop(4, noBackFlip(2))).toBe(frontTop(4, "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2"));
    for (const [N, w, what] of WHICH) expect(frontTop(N, noBackFlip(w)), `${N} ${what}`).toBe(what === "whole edge" ? [...Array(N - 2)].map((_, i) => 3 - N + 2 * i).filter((x) => N % 2 === 0 || x !== 0).join() : [3 - N, N - 3].join());
  });
  it("cubing.js (the animations) agrees: its wide turns are the same layers, and every middle stays on its side", async () => {
    const { puzzles } = await import("cubing/puzzles");
    for (const [N, w] of WHICH) {
      const a = noBackFlip(w), kp = await puzzles[`${N}x${N}x${N}` as "4x4x4"].kpuzzle(), p = kp.defaultPattern().applyAlg(a);
      const spelled = a.split(" ").map((t) => { const m = /^(\d*)([RL])w(.?)$/.exec(t); if (!m) return t; return Array.from({ length: parseInt(m[1] || "2") }, (_, i) => (i ? `${i + 1}` : "") + m[2] + m[3]).join(" "); }).join(" ");
      expect(kp.defaultPattern().applyAlg(spelled).isIdentical(p), `${N} ${a}`).toBe(true);
      for (const o of Object.keys(p.patternData).filter((o) => o.startsWith("CENTERS"))) {
        const x = p.patternData[o].pieces, per = x.length / 6;
        x.forEach((v, i) => expect(Math.floor(v / per), `${N} ${o}`).toBe(Math.floor(i / per)));
      }
      for (const o of ["CORNERS", "EDGES"]) expect(p.patternData[o].pieces.filter((v, i) => v !== i).length).toBeGreaterThan(0);
    }
  }, 120_000);
  it("the cards show Dan's move first, then the old moves, then the no-back-turn one", () => {
    const first = (N: number, st: string, id: string) => stage(N, st)!.cases!.find((c) => c.id === id)!.algs;
    expect(first(4, "parity", "oll-parity")).toEqual([danFlip(2), expect.stringContaining("B2"), noBackFlip(2)]);
    expect(first(6, "parity", "oll-parity")[0]).toBe(danFlip([2, 3]));
    expect(first(6, "parity", "oll-parity-outer")).toEqual([danFlip(2), expect.stringContaining("B2"), noBackFlip(4)]);
    expect(first(6, "parity", "oll-parity-inner")[0]).toBe(danFlip(3));
    expect(first(5, "edges", "l2e-parity")).toEqual([danFlip(2), expect.stringContaining("B2"), noBackFlip(3)]);
    expect(first(7, "edges", "l2e-parity")).toEqual([danFlip(2), expect.stringContaining("B2"), noBackFlip(5)]);
    expect(first(7, "edges", "l2e-parity-inner")[0]).toBe(danFlip(3));
  });
});

// Dan's own move (2026-12-18, three parts from a video): r' U2 l F2 l' F2 | r2 U2 r U2 r' U2 | F2 r2 F2 (r, l = inner slices).
describe("Dan's OLL parity", () => {
  it("written as in the video, with r = 2R and l = 2L", () => {
    expect(danFlip(2)).toBe("2R' U2 2L F2 2L' F2 2R2 U2 2R U2 2R' U2 F2 2R2 F2");
    expect(chunkLine(danFlip(2))).toBe("Part 1 (r' U2 l F2 l' F2) · Part 2 (r2 U2 r U2 r' U2) · Part 3 (F2 r2 F2)");
  });
  it("only the front-top edge's halves swap, nothing else moves; the same as the old moves", () => {
    const CASES: [number, number | number[]][] = [[4, 2], [5, 2], [6, 2], [6, 3], [6, [2, 3]], [7, 2], [7, 3], [7, [2, 3]]];
    for (const [N, k] of CASES) {
      const ch = changedN(applyAlgN(solvedN(N), danFlip(k), N), N), ks = Array.isArray(k) ? k : [k];
      const xs = ks.flatMap((d) => [N + 1 - 2 * d, 2 * d - N - 1]).sort((a, b) => a - b);
      expect(ch.length, `${N} ${k}`).toBe(4 * ks.length);
      expect([...new Set(ch.map((c) => `${c.pos[0]},${c.pos[1]},${c.pos[2]}`))].sort(), `${N} ${k}`).toEqual(xs.map((x) => `${x},${N - 1},${N - 1}`).sort());
    }
  });
  it("cubing.js (the animations) gives exactly the same cube as the old moves", async () => {
    const { puzzles } = await import("cubing/puzzles");
    for (const N of [4, 5, 6, 7]) {
      const kp = await puzzles[`${N}x${N}x${N}` as "4x4x4"].kpuzzle();
      const old = "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2";
      expect(kp.defaultPattern().applyAlg(danFlip(2)).isIdentical(kp.defaultPattern().applyAlg(old)), `${N}`).toBe(true);
    }
  }, 120_000);
});
