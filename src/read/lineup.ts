// "Turn the top once to the right first" (v6.3). The case cards show the cube turned so that the moves
// work; the scan knows how Dan's cube is turned, so it can say exactly which turn of the top comes
// first, and which one finishes the cube. Found by doing the moves on the simulator, never by rule.
// Dan, 2026-12-12: on the 2x2 the scan put the matching side at the back, the moves need it on the left.
import { applyAlg, isCorner, isEdge, piecesHome, reHold, type State, type Vec } from "../cube/sim";

export type Turn = "" | "U" | "U'" | "U2";
export const TURNS: Turn[] = ["", "U", "U'", "U2"];
/** pre: turn the top like this first; post: and like this at the very end (last step only). */
export interface LineUp { pre: Turn; post: Turn }

/** The first turn for every alg of a case (an alg that doesn't fit is left out). */
export function lineUps(stage: string, algs: string[], cube: State, size: 2 | 3): Record<string, LineUp> {
  return Object.fromEntries(algs.flatMap((a) => { const t = lineUp(stage, a, cube, size); return t ? [[a, t]] : []; }));
}
/** The moves with the first and last turn of the top put in: what the animation plays. */
export const withTurns = (alg: string, t?: { pre: string; post: string }) => [t?.pre, alg, t?.post].filter(Boolean).join(" ");

const lower = (h: Vec) => h[1] <= 0;
const up = (s: State, which: (h: Vec) => boolean) => s.every((k) => !(k.homeN[1] === 1 && which(k.home)) || k.n[1] === 1);
/** What a step's moves must leave behind. */
const GOAL: Record<string, (s: State) => boolean> = {
  oll: (s) => piecesHome(s, lower) && up(s, () => true),
  "oll-co": (s) => piecesHome(s, lower) && up(s, () => true),
  "oll-eo": (s) => piecesHome(s, lower) && up(s, isEdge),
  pll: (s) => piecesHome(s, () => true),
  "pll-ep": (s) => piecesHome(s, () => true),
  "pll-cp": (s) => piecesHome(s, (h) => lower(h) || isCorner(h)),
  f2l: (s) => piecesHome(s, (h) => h[1] <= 0 && h[0] === 1 && h[2] === 1), // the front-right gap; the other three and the cross are compared below
  // the 2x2: only its corners count
  top: (s) => piecesHome(s, (h) => isCorner(h) && h[1] === -1) && up(s, isCorner),
  sides: (s) => piecesHome(s, isCorner),
};
const LAST = new Set(["pll", "pll-ep", "pll-cp", "sides"]);

/**
 * The turn of the top before these moves (and after, when they finish the cube) for a cube held yellow
 * on top, green in front (a first-two-layers gap: at the front, on the right). null: the moves don't fit.
 */
export function lineUp(stage: string, alg: string, cube: State, size: 2 | 3): LineUp | null {
  const goal = GOAL[stage];
  if (!goal) return null;
  for (const pre of TURNS) {
    let t = applyAlg(applyAlg(cube, pre), alg);
    if (size === 3) t = reHold(t);
    if (stage === "f2l" && !piecesHome(t, (h) => h[1] <= 0 && piecesHome(cube, (g) => g.join() === h.join()))) continue;
    for (const post of LAST.has(stage) ? TURNS : ([""] as Turn[])) if (goal(applyAlg(t, post))) return { pre, post: stage === "pll-cp" ? "" : post };
  }
  return null;
}

/** "once to the left (U)": U moves the front of the top to the left. */
export const topWords = (t: Turn | string) => (t === "U2" ? "twice (half way round)" : t === "U" ? "once to the left" : "once to the right");
