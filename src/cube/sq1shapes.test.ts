// Square-1 shape map (v6.0): every shape pair, and every arrow checked on the simulator.
import { describe, expect, it } from "vitest";
import { applySq1, type Sq1 } from "./sq1";
import { keyOf, mirrorKey, shapeMap, SOLVED_BOTTOM, SOLVED_TOP } from "./sq1shapes";
import { screenSq1Map } from "../ui/sq1map";

// a puzzle with this shape (any pieces will do: only the shape is checked)
const toSim = (top: string, bot: string): Sq1 => { const w: number[] = []; let ck = 0, ek = 16; for (const ch of top + bot) { if (ch === "a") w.push(2 * ck); else if (ch === "b") w.push(2 * ck++ + 1); else w.push(ek++); } return { w, mid: 0 }; };
const fromSim = (s: Sq1) => { const f = s.w.map((c) => (c >= 16 ? "e" : c % 2 ? "b" : "a")).join(""); return keyOf(f.slice(0, 12), f.slice(12)); };

describe("square-1 shape map", () => {
  const m = shapeMap();
  it("has all 170 shape pairs, at most 7 slices from a cube", () => {
    expect(m.size).toBe(170);
    expect(Math.max(...[...m.values()].map((n) => n.dist))).toBe(7);
    expect(m.get(keyOf(SOLVED_TOP, SOLVED_BOTTOM))!.dist).toBe(0);
  });
  it("the simulator's own solved puzzle is the cube shape", () => {
    expect(fromSim({ w: [0, 1, 16, 2, 3, 17, 4, 5, 18, 6, 7, 19, 20, 8, 9, 21, 10, 11, 22, 12, 13, 23, 14, 15], mid: 0 })).toBe(keyOf(SOLVED_TOP, SOLVED_BOTTOM));
  });
  it("every arrow: the turn and slice on the simulator give the next shape, one slice closer", () => {
    for (const n of m.values()) {
      if (!n.dist) continue;
      const s = applySq1(toSim(n.top, n.bottom), `(${n.turn![0]},${n.turn![1]}) /`);
      expect(fromSim(s), n.key).toBe(n.next);
      expect(m.get(n.next!)!.dist).toBe(n.dist - 1);
    }
  });
  it("following the arrows always reaches the cube", () => {
    for (const n of m.values()) { let x = n, steps = 0; while (x.dist) { x = m.get(x.next!)!; steps++; } expect(steps).toBe(n.dist); }
  });
  it("a mirror image is a real shape with the same distance", () => {
    for (const n of m.values()) expect(m.get(mirrorKey(n.key))?.dist, n.key).toBe(n.dist);
  });
  it("the screens draw for every shape", () => {
    const h = (t: string) => `<h1>${t}</h1>`;
    for (const n of m.values()) expect(screenSq1Map(h, "square1", "s", n.key.replace("/", "_"))).toContain("<svg");
    for (const c of [2, 3, 4, 5, 6]) expect(screenSq1Map(h, "square1", "top", String(c))).toContain("shape-tile");
  });
});
