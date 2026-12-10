// Smart cube: the cube's strings and moves -> the app's cube -> the step.
// Everything here uses the fake cube; no Bluetooth.
import { describe, expect, it } from "vitest";
import { applyAlg, caseState, colourAt, parseAlg, reHold, solved, type State } from "../cube/sim";
import { findStep } from "../read/stage";
import { cases, testCubes } from "../read/testcubes";
import { fromCube, kociembaToState, moveFromCube, stateToKociemba, toCube } from "./facelets";
import { Follower, routeOfStep } from "./follow";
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
