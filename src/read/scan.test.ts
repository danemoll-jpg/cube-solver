// The straight-on face scan on fake camera pictures: find the grid, read the
// colours, build the cube, find the step. Prints accuracy per scene.
import { describe, expect, it } from "vitest";
import type { Face } from "../cube/sim";
import { CELL, readFaces, SLOTS, type Scans, type Slot } from "./faces";
import { probsFromState } from "./fit";
import { findGrid, isUneven, MAX_GRID_SCORE } from "./grid";
import { judge } from "./scan";
import { findStep, routeFor, type Found } from "./stage";
import { renderEmpty, renderFace, rng, type Scene } from "./synthface";
import { testCubes } from "./testcubes";

const route = (f: Found) => (["solved", "turn-top", "f2l-stuck"].includes(f.kind) ? `/3x3/found (${f.kind})` : routeFor(f));
const SIDE_OF: Record<Slot, "U" | "F" | "R" | "B" | "L"> = { yellow: "U", green: "F", blue: "B", warmA: "R", warmB: "L" };

/** Frames tried per side before a manual capture (the live scan sees ~8 frames a second). */
const FRAMES = 8;

function run(scene: Scene, seed: number, every: number) {
  const R = rng(seed);
  let right = 0, ringsRight = 0, warned = 0, ringsWrong = 0, confWrong = 0, captured = 0, faces = 0, stickers = 0, stickersRight = 0;
  const scores: number[] = [], wrong: string[] = [];
  for (const c of testCubes(seed, every)) {
    const truth = probsFromState(c.s).map((q) => (Object.keys(q) as Face[]).find((k) => q[k] === 1)!);
    const scans: Scans = {};
    // shown in a random order (sides are known by their middle); red sometimes before orange
    const order: Slot[] = ["yellow", ...(R() < 0.5 ? ["green", "warmA", "blue", "warmB"] : ["warmB", "blue", "warmA", "green"]) as Slot[]];
    for (const slot of order) {
      const side = SIDE_OF[slot];
      const turn = side === "U" && R() < 0.2 ? 1 + Math.floor(R() * 3) : 0;
      // like the live camera: new frames (the hand moves, the shine moves) until one passes the auto-capture check
      let g = findGrid(renderFace(CELL[side].map((i) => truth[i]), R, { scene, turn }));
      let j = judge(g, scans);
      for (let frame = 1; frame < FRAMES && !j.slot; frame++) {
        g = findGrid(renderFace(CELL[side].map((i) => truth[i]), R, { scene, turn }));
        j = judge(g, scans);
      }
      scores.push(g.score);
      faces++;
      if (j.slot) captured++; // else: Dan presses the button (manual capture of the last frame)
      // a capture fills the slot the app decided on (warm order = order shown)
      const got = j.slot ?? (side === "U" ? "yellow" : side === "F" ? "green" : side === "B" ? "blue" : !scans.warmA ? "warmA" : "warmB");
      scans[got] = { samples: g.cells.map((x) => x.rgb), uneven: g.cells.map(isUneven) };
    }
    const r = readFaces(scans);
    stickers += 45;
    stickersRight += r.shown.filter((f, i) => f === truth[i]).length;
    let got = "no step";
    try { got = route(findStep(r.fit.state)); } catch { /* no step */ }
    const want = route(findStep(c.s));
    const ok = got === want && r.fit.legal;
    if (r.problem === "unreadable") warned++;
    else if (r.problem === "check") ok ? ringsRight++ : ringsWrong++;
    else if (ok) right++;
    else { confWrong++; wrong.push(`${c.name}→${got}`); }
  }
  const n = right + ringsRight + warned + ringsWrong + confWrong;
  scores.sort((a, b) => a - b);
  const pct = (x: number, d = n) => `${((100 * x) / d).toFixed(1)}%`;
  console.log(`FACE SCAN ${scene} (${FRAMES} frames max per side): right step ${right}/${n} (${pct(right)}) + ${ringsRight} right with red rings; ${warned} "not a real cube, scan again"; ${ringsWrong} wrong but ringed; ${confWrong} confidently wrong${wrong.length ? ` [${wrong.join(", ")}]` : ""}. Stickers ${pct(stickersRight, stickers)}. Auto-capture ${captured}/${faces}. Grid score median ${scores[scores.length >> 1].toFixed(2)}, max ${scores[scores.length - 1].toFixed(2)}`);
  return { right, ringsRight, n, confWrong, captured, faces };
}

describe("face scan on fake pictures", () => {
  it("normal light", () => {
    const r = run("normal", 11, 2);
    expect(r.right + r.ringsRight).toBeGreaterThanOrEqual(0.95 * r.n);
    expect(r.confWrong).toBe(0);
  }, 300_000);
  it("dim, warm lamp", () => {
    const r = run("dim", 22, 2);
    expect(r.right + r.ringsRight).toBeGreaterThanOrEqual(0.85 * r.n);
    expect(r.confWrong).toBe(0);
  }, 300_000);
  it("glare spot (moves when the cube is tilted)", () => {
    const r = run("glare", 33, 2);
    expect(r.right + r.ringsRight).toBeGreaterThanOrEqual(0.8 * r.n);
    expect(r.confWrong).toBe(0);
  }, 300_000);
  it("a shine that never moves (information only)", () => {
    const r = run("glare-stuck", 66, 4);
    expect(r.confWrong).toBe(0);
  }, 300_000);
  it("cube off the guide (size, position, tilt, slight perspective)", () => {
    const r = run("offset", 44, 2);
    expect(r.right + r.ringsRight).toBeGreaterThanOrEqual(0.9 * r.n);
    expect(r.confWrong).toBe(0);
  }, 300_000);
  it("an empty table never auto-captures", { timeout: 60000 }, () => {
    const R = rng(55);
    let caught = 0;
    const scores: number[] = [];
    for (let i = 0; i < 20; i++) {
      const g = findGrid(renderEmpty(R));
      scores.push(g.score);
      if (judge(g, {}).slot || judge(g, { yellow: { samples: [] } }).slot) caught++;
    }
    console.log(`EMPTY table: ${caught}/20 captured; grid scores min ${Math.min(...scores).toFixed(2)} (gate ${MAX_GRID_SCORE})`);
    expect(caught).toBe(0);
  });
  it("all five slots are needed", () => {
    expect(() => readFaces({ yellow: { samples: [] } })).toThrow();
    expect(SLOTS.length).toBe(5);
  });
});
