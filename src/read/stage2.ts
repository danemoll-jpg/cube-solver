// The 2x2's next step (Dan's method, confirmed 2026-12-10: white layer
// first, then the top). A 2x2 has no fixed middles, so the cube is tried in
// all 24 ways it can be held: the white layer is done when, held one way,
// all four bottom corners are home. The simulator's middles mean nothing on
// a 2x2 and are ignored (only corners are looked at).
import { applyAlg, caseState, isCorner, piecesHome, type State, type Vec } from "../cube/sim";
import { ollKey, pllKey } from "../cube/ll";
import { cube2 } from "../data/cube2";

export type Found2 =
  | { kind: "solved"; hold: string }
  | { kind: "turn-top"; turns: string; hold: string }
  /** hold: whole-cube turn so the gap is front-right (its corner is always white–green–orange); top: turn the top first */
  | { kind: "layer"; caseId: string; hold: string; top: string; done: number }
  | { kind: "layer-stuck"; hold: string; done: number }
  | { kind: "case"; stage: "top" | "sides"; caseId: string; hold: string };

/** The 24 ways to hold a cube (whole-cube turns from the way it was scanned). */
export const HOLDS: string[] = (() => {
  const out: string[] = [];
  for (const t of ["", "x", "x2", "x'", "z", "z'"]) for (const r of ["", "y", "y2", "y'"]) out.push(`${t} ${r}`.trim());
  return out;
})();

const corner = (h: Vec) => isCorner(h);
const bottomHome = (s: State, x: number, z: number) => piecesHome(s, (h) => corner(h) && h[1] === -1 && h[0] === x && h[2] === z);
const SLOTS: [number, number][] = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
const doneCount = (s: State) => SLOTS.filter(([x, z]) => bottomHome(s, x, z)).length;

const stage = (id: string) => cube2.stages.find((s) => s.id === id)!;
const cornerKey = (s: State) =>
  s.filter((k) => k.home.join() === "1,-1,1").map((k) => k.homeN.join() + ">" + k.pos.join() + ">" + k.n.join()).sort().join(" ");
const LAYER = new Map(stage("layer").cases!.map((c) => [cornerKey(caseState(c.algs[0])), c.id]));
const TOP = new Map(stage("top").cases!.map((c) => [ollKey(caseState(c.algs[0]), 2), c.id]));
const SIDES = new Map(stage("sides").cases!.map((c) => [pllKey(caseState(c.algs[0]), 2), c.id]));
const SOLVED_OLL = ollKey(caseState(""), 2), SOLVED_PLL = pllKey(caseState(""), 2);

/** Next step for a 2x2 (corners of `s` as the cube was held when read). */
export function findStep2(s: State): Found2 {
  const held = HOLDS.map((hold) => ({ hold, t: applyAlg(s, hold) }));
  const whole = held.find((h) => doneCount(h.t) === 4);
  if (whole) {
    const { hold, t } = whole;
    if (ollKey(t, 2) !== SOLVED_OLL) return { kind: "case", stage: "top", caseId: TOP.get(ollKey(t, 2))!, hold };
    if (pllKey(t, 2) === SOLVED_PLL) {
      for (const u of ["", "U", "U2", "U'"]) if (piecesHome(applyAlg(t, u), corner)) return u ? { kind: "turn-top", turns: u, hold } : { kind: "solved", hold };
    }
    return { kind: "case", stage: "sides", caseId: SIDES.get(pllKey(t, 2))!, hold };
  }
  // White layer not done: the hold with the most bottom corners done whose
  // front-right corner is on top (any top turn) or twisted in its gap.
  let best: { f: Found2; score: number } | null = null;
  for (const { hold, t } of held) {
    if (bottomHome(t, 1, 1)) continue;
    const done = doneCount(t);
    for (const top of ["", "U", "U2", "U'"]) {
      const id = LAYER.get(cornerKey(applyAlg(t, top)));
      if (!id) continue;
      // most corners done first; then no top turn needed; then as held (no whole-cube turn)
      const score = done * 10 - (top ? 1 : 0) - (hold ? 0.5 : 0);
      if (!best || score > best.score) best = { f: { kind: "layer", caseId: id, hold, top, done }, score };
    }
  }
  if (best) return best.f;
  const most = held.reduce((a, b) => (doneCount(b.t) > doneCount(a.t) ? b : a));
  return { kind: "layer-stuck", hold: most.hold, done: doneCount(most.t) };
}

/** Where in the app this step lives. */
export function routeFor2(f: Found2): string {
  switch (f.kind) {
    case "solved":
    case "turn-top":
    case "layer-stuck":
      return "/2x2/found";
    case "layer":
      return `/2x2/layer/c/${f.caseId}`;
    case "case":
      return `/2x2/${f.stage}/c/${f.caseId}`;
  }
}
