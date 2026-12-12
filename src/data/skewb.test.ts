// Every Skewb card does what it says, sticker by sticker, and the cards cover everything that can happen.
import { describe, expect, it } from "vitest";
import { isCentre, isCorner, piecesHome, type State } from "../cube/sim";
import { allDone, applyAlgS, caseStateS, cornersDone, layerDone, solvedS, topDone } from "../cube/skewb";
import { skewb } from "./skewb";

const cases = (id: string) => skewb.stages.find((s) => s.id === id)!.cases!;
const Y = ["", "y", "y2", "y'"];
/** the same position held a quarter turn round, colours renamed with it */
const held = (alg: string, y: string) => caseStateS(`${y} ${alg} ${y === "y" ? "y'" : y === "y'" ? "y" : y}`.trim());
const key = (s: State, which: (h: [number, number, number]) => boolean) => s.filter((k) => which(k.home)).map((k) => `${k.home}/${k.homeN}:${k.pos}/${k.n}`).sort().join(" ");

describe("skewb cards", () => {
  it("white corner: keeps the white middle and the other three white corners, and puts this one in", () => {
    for (const c of cases("layer")) for (const a of c.algs) {
      const s = caseStateS(a);
      expect(piecesHome(s, (h) => h[1] === -1 && h.join() !== "1,-1,1"), a).toBe(true);
      expect(layerDone(s), a).toBe(false);
      expect(layerDone(applyAlgS(s, a)), a).toBe(true);
    }
    // the corner for this gap can only be on top at the front left or back right, or here (3 ways round each), or
    // across in the far corner of the bottom, which one F lifts to the top: 9 places less the right one
    expect(new Set(cases("layer").map((c) => key(caseStateS(c.algs[0]), (h) => h.join() === "1,-1,1"))).size).toBe(8);
  });
  it("a white corner stuck at the front right: one F lifts it to the top", () => {
    const at = applyAlgS(solvedS(), "F").find((k) => k.home.join() === "1,-1,1")!;
    expect(at.pos[1]).toBe(1);
  });
  it("yellow corners: keeps the white side; the two cards, held four ways, are all eight positions", () => {
    const seen = new Set<string>();
    for (const c of cases("twist")) for (const a of c.algs) {
      const s = caseStateS(a);
      expect(layerDone(s), a).toBe(true);
      expect(cornersDone(s), a).toBe(false);
      expect(cornersDone(applyAlgS(s, a)), a).toBe(true);
      for (const y of Y) seen.add(key(held(a, y), isCorner));
    }
    expect(seen.size).toBe(8);
  });
  it("yellow middle: keeps every corner and the white middle, and brings the left middle up", () => {
    for (const c of cases("top")) for (const a of c.algs) {
      const s = caseStateS(a);
      expect(cornersDone(s)).toBe(true);
      expect(s.find((k) => k.home.join() === "0,1,0")!.pos.join()).toBe("-1,0,0");
      expect(topDone(applyAlgS(s, a))).toBe(true);
    }
  });
  it("last middles: only the side middles change; the four cards, held four ways, are all eleven positions", () => {
    const seen = new Set<string>();
    for (const c of cases("sides")) for (const a of c.algs) {
      const s = caseStateS(a);
      expect(topDone(s), a).toBe(true);
      expect(allDone(s), a).toBe(false);
      expect(allDone(applyAlgS(s, a)), a).toBe(true);
      for (const y of Y) seen.add(key(held(a, y), isCentre));
    }
    expect(seen.size).toBe(11);
  });
});
