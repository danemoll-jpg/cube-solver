// Smart cube: the cube's strings and moves -> the app's cube -> the step.
// Everything here uses the fake cube; no Bluetooth.
// @ts-ignore -- Node built-in (tests run in Node; the app has no Node types)
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { applyAlg, caseState, colourAt, parseAlg, reHold, solved, type State } from "../cube/sim";
import { findStep } from "../read/stage";
import { cases, testCubes } from "../read/testcubes";
import { fromCube, fromRaw, kociembaToState, moveFromCube, stateToKociemba, toCube } from "./facelets";
import { Follower, OnTheWay, routeOfStep } from "./follow";
import { FakeCube } from "./link";

const SOLVED = "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB";
const same = (a: State, b: State) => stateToKociemba(reHold(a)) === stateToKociemba(reHold(b));
const routeOf = (s: State) => routeOfStep(findStep(s));

/** Follower hooked to a fake cube, like the app does. */
function hooked(start: string) {
  const fake = new FakeCube(start);
  const f = new Follower();
  fake.attach({ facelets: (s) => f.facelets(s), move: (m) => f.move(m), battery: () => {}, hardware: () => {}, disconnect: () => {} });
  return { fake, f };
}

describe("cube strings", () => {
  it("reads and writes the solved cube", () => {
    expect(stateToKociemba(solved())).toBe(SOLVED);
    expect(same(kociembaToState(SOLVED), solved())).toBe(true);
  });

  it("matches gan-web-bluetooth's own example (F R from solved)", () => {
    // from the library's docs (toKociembaFacelets)
    const ex = "UUFUUFLLFUUURRRRRRFFRFFDFFDRRBDDBDDBLLDLLDLLDLBBUBBUBB";
    expect(stateToKociemba(applyAlg(solved(), "F R"))).toBe(ex);
    // white-top F R (red is on the right) = the app's F L (red on the left)
    expect(same(fromCube(ex), applyAlg(solved(), "F L"))).toBe(true);
  });

  it("round-trips scrambled cubes", () => {
    for (let i = 0; i < 30; i++) {
      const alg = Array.from({ length: 25 }, (_, k) => "RLUDFB"[(i * 7 + k * 5) % 6] + ["", "'", "2"][(i + k) % 3]).join(" ");
      const s = applyAlg(solved(), alg);
      expect(same(kociembaToState(stateToKociemba(s)), s)).toBe(true);
      expect(same(fromCube(toCube(s)), s)).toBe(true);
    }
  });

  it("refuses strings that aren't a real cube", () => {
    expect(() => kociembaToState("U".repeat(54))).toThrow();
    expect(() => kociembaToState(SOLVED.slice(0, 53))).toThrow();
    const twoSame = SOLVED.split("");
    [twoSame[1], twoSame[19]] = [twoSame[19], twoSame[1]]; // one sticker of an edge swapped onto another face
    expect(() => kociembaToState(twoSame.join(""))).toThrow();
  });

  it("white top (cube) becomes yellow top (app)", () => {
    const s = fromCube(SOLVED);
    expect(colourAt(s, [0, 1, 0], [0, 1, 0])).toBe("U"); // app's U = yellow
    expect(colourAt(s, [0, 0, 1], [0, 0, 1])).toBe("F"); // green in front
    expect(colourAt(s, [1, 0, 0], [1, 0, 0])).toBe("R"); // orange on the right
    // turning the cube's white face is turning the app's bottom: the cross breaks
    const white = stateToKociemba(applyAlg(solved(), "U"));
    expect(findStep(fromCube(white)).kind).toBe("cross");
    // turning the cube's yellow face is turning the app's top: just turn it back
    const yellow = stateToKociemba(applyAlg(solved(), "D"));
    expect(findStep(fromCube(yellow))).toEqual({ kind: "turn-top", turns: "U'" });
    // and the cube held any way round in the hand doesn't matter (strings are by colour)
    expect(moveFromCube("R'")).toBe("L'");
    expect(moveFromCube("U2")).toBe("D2");
  });
});

describe("cube -> step (every case)", () => {
  const all = testCubes(11);
  it(`lands on the same step as the face scan would, ${all.length} cubes`, () => {
    let n = 0;
    for (const c of all) {
      const { fake, f: g } = hooked(toCube(c.s));
      expect(g.known).toBe(false); // nothing until the cube sends its string
      fake.ask("FACELETS");
      const got = g.step("full");
      expect(got, c.name).not.toBeNull();
      expect(got!.route, c.name).toBe(routeOf(c.s));
      // (F2L cubes may have a second empty gap that is picked first, so only OLL/PLL by name)
      if (["oll", "pll"].some((k) => cases(k).some((x) => x.id === c.name))) expect(got!.route, c.name).toContain(c.name);
      n++;
    }
    expect(n).toBe(all.length);
  });

  it("covers every OLL and PLL case and two-look sets", () => {
    for (const st of ["oll", "pll"]) {
      for (const c of cases(st)) {
        for (const auf of ["", "U", "U2", "U'"]) {
          const s = applyAlg(caseState(c.algs[0]), auf);
          const { fake, f } = hooked(toCube(s));
          fake.ask("FACELETS");
          expect(f.step("full")!.route, c.id).toBe(`/3x3/${st}/c/${c.id}`);
          expect(f.step("2look")!.route, c.id).toBe(routeOfStep(findStep(s, "2look")));
        }
      }
    }
  });
});

describe("following moves", () => {
  it("tracks turns exactly like a fresh string would", () => {
    const { fake, f } = hooked(SOLVED);
    fake.ask("FACELETS");
    const moves = "R U R' U' F' L2 D B' R2 U2 L F D' B2".split(" ");
    for (const m of moves) {
      fake.play(m);
      expect(same(f.cube()!, fromCube(fake.facelets))).toBe(true);
    }
    expect(f.moves).toBe(moves.reduce((k, m) => k + (m.endsWith("2") ? 2 : 1), 0));
  });

  it("moves before the first string are ignored (then the string fixes it)", () => {
    const { fake, f } = hooked(SOLVED);
    fake.play("R U");
    expect(f.known).toBe(false);
    fake.ask("FACELETS");
    expect(same(f.cube()!, fromCube(fake.facelets))).toBe(true);
  });

  it("follows a solve: last layer case -> its alg -> next step", () => {
    // an OLL case whose first alg uses only face turns (what a smart cube reports)
    const faceOnly = (a: string) => parseAlg(a).every((m) => "RLUDFB".includes(m.face));
    const c = cases("oll").find((x) => faceOnly(x.algs[0]))!;
    const s = caseState(c.algs[0]);
    const { fake, f } = hooked(toCube(s));
    fake.ask("FACELETS");
    expect(f.step("full")!.route).toBe(`/3x3/oll/c/${c.id}`);
    // Dan does the alg (the app's names; the cube reports them white-top)
    for (const m of parseAlg(c.algs[0])) fake.play(moveFromCube(m.face + (m.amount === 1 ? "" : m.amount === 2 ? "2" : "'")));
    const next = f.step("full")!;
    expect(next.route.startsWith("/3x3/pll") || next.route === "/3x3/found").toBe(true);
    expect(ollSolved(next.cube)).toBe(true);
  });

  it("whole solve of a PLL case ends solved", () => {
    const faceOnly = (a: string) => parseAlg(a).every((m) => "RLUDFB".includes(m.face));
    for (const c of cases("pll").filter((x) => faceOnly(x.algs[0]))) {
      const { fake, f } = hooked(toCube(caseState(c.algs[0])));
      fake.ask("FACELETS");
      for (const m of parseAlg(c.algs[0])) fake.play(moveFromCube(m.face + (m.amount === 1 ? "" : m.amount === 2 ? "2" : "'")));
      const k = f.step("full")!.found.kind;
      expect(["solved", "turn-top"], c.id).toContain(k);
    }
  });

  it("a cube that sends nothing (wrong code) never gives a step", () => {
    const { fake, f } = hooked(SOLVED);
    fake.talks = false;
    fake.ask("FACELETS");
    fake.play("R U");
    expect(f.step("full")).toBeNull();
  });
});

function ollSolved(s: State) {
  for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (colourAt(s, [x, 1, z], [0, 1, 0]) !== "U") return false;
  return true;
}

describe("against gan-web-bluetooth's own facelet function", () => {
  // Kociemba's cubie moves (corners URF UFL ULB UBR DFR DLF DBL DRB, edges UR UF UL UB DR DF DL DB FR FL BL BR):
  // the library's toKociembaFacelets(cp, co, ep, eo) turns these into the string every GAN generation sends.
  type Cubie = { cp: number[]; co: number[]; ep: number[]; eo: number[] };
  const z8 = Array(8).fill(0), z12 = Array(12).fill(0), i12 = [...Array(12).keys()];
  const BASIC: Record<string, Cubie> = {
    U: { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: z8, ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: z12 },
    R: { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: z12 },
    F: { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
    D: { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: z8, ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: z12 },
    L: { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: z12 },
    B: { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
  };
  const mul = (a: Cubie, b: Cubie): Cubie => ({
    cp: b.cp.map((p) => a.cp[p]), co: b.cp.map((p, i) => (a.co[p] + b.co[i]) % 3),
    ep: b.ep.map((p) => a.ep[p]), eo: b.ep.map((p, i) => (a.eo[p] + b.eo[i]) % 2),
  });
  // the library's CommonJS build (its ESM build needs a bundler for aes-js)
  const lib = () => createRequire(import.meta.url)("gan-web-bluetooth") as typeof import("gan-web-bluetooth");
  const SOLVED_C: Cubie = { cp: [...Array(8).keys()], co: z8, ep: i12, eo: z12 };

  it("the cubie moves reproduce the library's documented F R example", async () => {
    const { toKociembaFacelets } = lib();
    const c = mul(mul(SOLVED_C, BASIC.F), BASIC.R);
    expect(c.cp).toEqual([0, 5, 2, 1, 7, 4, 6, 3]);
    expect(toKociembaFacelets(c.cp, c.co, c.ep, c.eo)).toBe("UUFUUFLLFUUURRRRRRFFRFFDFFDRRBDDBDDBLLDLLDLLDLBBUBBUBB");
  }, 60_000); // first load of the library is slow

  it("200 random turn sequences: the library's string = our cube after the same turns", async () => {
    const { toKociembaFacelets } = lib();
    let seed = 12345;
    const rnd = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2 ** 31), seed % n);
    for (let k = 0; k < 200; k++) {
      const moves: string[] = [];
      for (let j = 0; j < 1 + rnd(30); j++) moves.push("URFDLB"[rnd(6)] + ["", "'", "2"][rnd(3)]);
      let c = SOLVED_C;
      for (const m of moves) for (let t = 0; t < (m.endsWith("'") ? 3 : m.endsWith("2") ? 2 : 1); t++) c = mul(c, BASIC[m[0]]);
      const lib = toKociembaFacelets(c.cp, c.co, c.ep, c.eo);
      const raw = applyAlg(solved(), moves.join(" ")); // the cube's own hold and names
      expect(stateToKociemba(raw), moves.join(" ")).toBe(lib);
      // and the app reads it as the same cube turned with white<->yellow, red<->orange
      expect(same(fromCube(lib), applyAlg(solved(), moves.map(moveFromCube).join(" ")))).toBe(true);
    }
  });

  // Dan's real cube (2026-12-10): right after connecting it showed OLL 35 correctly, one turn later "White cross".
  const libAfter = (seq: string[]) => {
    let c = SOLVED_C;
    for (const m of seq) for (let t = 0; t < (m.endsWith("'") ? 3 : m.endsWith("2") ? 2 : 1); t++) c = mul(c, BASIC[m[0]]);
    return lib().toKociembaFacelets(c.cp, c.co, c.ep, c.eo);
  };
  const oll35 = "R U2 R2 F R F' R U2 R'"; // app's names
  const toOll35 = parseAlg(oll35).reverse().map((m) => moveFromCube(m.face + ["", "'", "2", ""][(4 - m.amount) % 4 === 1 ? 0 : (4 - m.amount) % 4 === 2 ? 2 : 1]));

  it("OLL 35 from the library's own string, then every single turn: followed turn = the cube's new string", () => {
    const start = libAfter(toOll35);
    expect(new Follower().facelets(start)).toBe(true);
    const f0 = new Follower(); f0.facelets(start);
    expect(f0.step("full")!.route).toBe("/3x3/oll/c/oll-35");
    for (const m of ["U", "U'", "D", "D'", "R", "R'", "L", "L'", "F", "F'", "B", "B'"]) {
      const f = new Follower();
      f.facelets(start, 10);
      expect(f.move(m + " ".slice(m.length - 1), 11)).toBe(true); // the library sends "U " for a clockwise turn
      expect(f.rawString(), m).toBe(libAfter([...toOll35, m]));
      const g = new Follower();
      g.facelets(libAfter([...toOll35, m]), 11);
      expect(f.step("full")!.route, m).toBe(g.step("full")!.route);
    }
    // turning the yellow top (the cube's D) keeps the step on the top: never "White cross"
    const f = new Follower(); f.facelets(start, 10); f.move("D", 11);
    expect(f.step("full")!.route).not.toBe("/3x3/cross");
  }, 60_000);

  it("a turn the cube's string already has is not applied twice (string before the turn's message)", () => {
    const start = libAfter(toOll35);
    const f = new Follower();
    f.facelets(start, 10);
    f.facelets(libAfter([...toOll35, "D"]), 11); // the cube's new string, which includes the turn
    expect(f.move("D", 11)).toBe("skip"); // then the turn's own message: already in
    expect(f.rawString()).toBe(libAfter([...toOll35, "D"]));
    expect(f.move("D", 12)).toBe(true); // a new turn is applied
    expect(f.move("D", 9)).toBe("skip"); // an old one never is
  });

});

describe("Dan's real GAN i4 (2026-12-10): one R turn in the middle of OLL 35", () => {
  // from "Send what the cube says" (test-photos/from-phone/2026-12-10-20-37-26): the cube's own strings, white on top
  const before = "UUUUUUUUURRRRRRLDBFFFFFFRRDDDFDDLRBDLLLLLLDFFBBBBBBLDB"; // serial 7
  const after = "BUUBUUBUURRRRRRLDBUFFUFFURDFDFFDLRBDDLLFLLFLLBBRBBDLDD"; // serial 8, after the cube's MOVE "L"
  const algs = cases("oll").find((c) => c.id === "oll-35")!.algs;

  it("the cube was right: its L (orange side) is Dan's R, and the string after it is exactly that turn", () => {
    expect(moveFromCube("L")).toBe("R");
    expect(stateToKociemba(applyAlg(kociembaToState(before), "L"))).toBe(after);
    const f = new Follower();
    f.facelets(before, 7);
    expect(f.step("full")!.route).toBe("/3x3/oll/c/oll-35");
    expect(f.move("L", 8)).toBe(true);
    expect(f.rawString()).toBe(after);
    // on its own, the cube after R really has a white-cross edge lifted: that's why it said "White cross"
    expect(f.step("full")!.route).toBe("/3x3/cross");
  });

  it("partway through the card's moves, the app stays on the card", () => {
    const w = new OnTheWay();
    w.set("/3x3/oll/c/oll-35", fromCube(before), algs);
    expect(w.where(fromCube(after))).toEqual({ done: 1, total: 9, alg: algs[0] });
    // every turn of the alg, as the cube reports quarter turns (white top), stays on the card until the end
    let raw = kociembaToState(before);
    const quarters = parseAlg(algs[0]).flatMap((m) => {
      const c = moveFromCube(m.face); // cube's own name for this face
      return m.amount === 2 ? [c, c] : [m.amount === 3 ? c + "'" : c];
    });
    quarters.forEach((q, i) => {
      raw = applyAlg(raw, q);
      const there = w.where(fromRaw(raw));
      if (i < quarters.length - 1) expect(there, `after ${i + 1} turns`).not.toBeNull();
      else expect(there).toBeNull(); // done: on to the next step
    });
    const end = new Follower();
    end.facelets(stateToKociemba(raw));
    expect(end.step("full")!.route === "/3x3/found" || end.step("full")!.route.startsWith("/3x3/pll")).toBe(true);
    // lining up the top first (U, U2, U') is fine too, and so is undoing the R
    expect(w.where(applyAlg(fromCube(before), "U"))).not.toBeNull();
    expect(w.where(applyAlg(fromCube(before), "U R"))).not.toBeNull();
    // a turn that isn't on the way is a real change
    expect(w.where(applyAlg(fromCube(before), "F"))).toBeNull();
  });
});

describe("live cube picture", () => {
  it("the flat net shows all 54 stickers in the right colours", async () => {
    const { netSvg } = await import("../ui/live");
    const svg = netSvg(solved());
    expect(svg.match(/<rect/g)!.length).toBe(54);
    expect(svg.match(/#ffd500/g)!.length).toBe(9); // yellow
    const after = netSvg(fromCube("UDUDUDUDURLRLRLRLRFBFBFBFBFDUDUDUDUDLRLRLRLRLBFBFBFBFB")); // Dan's checkerboard
    expect(after.match(/#ffd500/g)!.length).toBe(9);
    expect(after).not.toBe(svg);
  });
});
