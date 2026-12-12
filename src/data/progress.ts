// The "where are you?" pictures (v5.3; Dan: "little complicated to decide where
// we are based on the descriptions. Would like to set up pics"). Each step is
// shown as the solved puzzle with only what is already DONE in colour and the
// rest grey. This table says, per puzzle and step, which pieces are done:
//   a mask name  → draw the solved puzzle with that mask
//   "keep"       → keep the step's example picture (shape steps, parity)
//   { conj }     → worked out on the simulator: every sticker that a move list
//                  of this step or a later one changes is grey (each list also
//                  tried after each of these turns, so every place counts)
// `src/data/progress.test.ts` checks on the simulators that nothing coloured
// here is ever changed by the moves of that step.
import { geoOf } from "../cube/minx";
import { applyAlgP, changedP, pieceOfP, solvedP } from "../cube/pyra";
import type { Mask, Puzzle, Stage } from "./types";

export type Done = Mask | "keep" | { conj: [string, string][] };

const U5: [string, string][] = [["", ""], ["U", "U'"], ["U2", "U2'"], ["U2'", "U2"], ["U'", "U"]];
const BIG = { centres: "none", edges: "centres", solve3: "edges", parity: "keep" } as const;
const YAU = { centres2: "none", cross3: "ud", centres4: "ud3", cross4: "c3", edges: "cc", solve3: "edges", parity: "keep" } as const;
const SQ = { shape: "keep", pair: "keep", "corners-ud": "shape", "edges-ud": "cud", cp: "ud", ep: "corners", parity: "keep", middle: "nomid" } as const;

const TABLE: Record<string, Record<string, Done>> = {
  "3x3": { cross: "none", f2l: "cross", oll: "f2l", "oll-eo": "f2l", "oll-co": "eo", pll: "oll", "pll-cp": "oll", "pll-ep": "pll-corners" },
  "2x2": { layer: "none", top: "layer", sides: "oll" },
  "4x4": BIG, "5x5": BIG, "6x6": BIG, "7x7": BIG,
  "4x4yau": YAU, "5x5yau": YAU,
  megaminx: {
    star: "m0", corners: "m1", edges2: "m2", corners2: "m3", edges5: "m4", corners6: "m5", edges7: "m6", "star-top": "m7",
    "edges-top": { conj: U5 }, "corners-place": { conj: U5 }, "corners-turn": "keep", // its moves break the lower layers until the last corner is done, so they can't say what's done
  },
  pyraminx: { tips: "none", middles: "tips", bottom: "middles", last: "bottom" }, // tips go with their middles, so they stay done
  square1: SQ, square2: SQ,
  skewb: { layer: "none", twist: "layer", top: "corners", sides: "yellow" },
};

/** Bigger megaminxes: each step's done pieces = every kind of piece the steps before it showed. */
function minxDone(p: Puzzle, stages: Stage[], st: Stage): Done {
  if (st.id === "parity") return "keep";
  // the fixed middle of each side (the only 12-piece centre kind) never moves: always done
  const kinds = new Set<string>(geoOf(p.twisty).orbits.filter((o) => o.name.startsWith("CENTERS") && o.n === 12).map((o) => o.name));
  for (const s of stages.slice(0, stages.indexOf(st))) if (s.picture.mask.startsWith("o:")) for (const k of s.picture.mask.slice(2).split(",")) if (k) kinds.add(k);
  return `o:${[...kinds].join(",")}` as Mask;
}

/** Bigger pyraminxes: a kind of piece (its layers from the four corners, in any order) is done if no later move list moves one like it. */
const sig = (pos: [number, number, number], N: number) => [...pieceOfP(pos, N)].sort().join("");
function pyraDone(p: Puzzle, stages: Stage[], st: Stage): Done {
  const N = p.size, all = new Set(solvedP(N).map((k) => sig(k.pos, N))), moved = new Set<string>();
  for (const s of stages.slice(stages.indexOf(st))) for (const c of s.cases ?? []) for (const k of changedP(applyAlgP(solvedP(N), c.algs[0], N))) moved.add(sig(k.pos, N));
  return `p:${[...all].filter((x) => !moved.has(x)).join(",")}` as Mask;
}

/** What's done when you're at this step (null: not set; the example picture is kept). */
export function doneFor(p: Puzzle, stages: Stage[], st: Stage): Done | null {
  const t = TABLE[p.id];
  if (t) return t[st.id] ?? null;
  if (p.shape === "megaminx") return minxDone(p, stages, st);
  if (p.shape === "pyraminx") return pyraDone(p, stages, st);
  return null;
}
