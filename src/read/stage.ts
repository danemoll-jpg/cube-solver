// From a read cube to "the next step": which stage, which case, and how to
// hold the cube. The bottom can't be seen in the photos, so the white cross
// counts as done when every bottom-row side sticker matches its centre.
import { applyAlg, colourAt, isEdge, piecesHome, reHold, solved, turnAndRename, type Face, type State, type Vec } from "../cube/sim";
import { f2lKey, ollKey, pllKey } from "../cube/ll";
import { caseState } from "../cube/sim";
import { cube3 } from "../data/cube3";
import type { Mode } from "../store";

export type Found =
  | { kind: "solved" }
  | { kind: "turn-top"; turns: string } // only the top is off by a turn
  | { kind: "cross" }
  | { kind: "f2l"; caseId: string; hold: string; front: Face; right: Face; slotsLeft: number }
  | { kind: "f2l-stuck"; slotsLeft: number }
  | { kind: "case"; stage: string; caseId: string };

const home = (s: State, which: (h: Vec) => boolean) => piecesHome(s, which);

/** Bottom edges show their side colour under the matching centre. */
function crossDone(s: State) {
  return home(s, (h) => h[1] === -1 && isEdge(h));
}
const slotDone = (s: State, x: number, z: number) => home(s, (h) => h[0] === x && h[2] === z && h[1] <= 0);
const SLOTS: [number, number][] = [[1, 1], [-1, 1], [-1, -1], [1, -1]];

const stage = (id: string) => cube3.stages.find((s) => s.id === id)!;
const keyed = <K>(id: string, fn: (s: State) => K) => new Map(stage(id).cases!.map((c) => [fn(caseState(c.algs[0])), c.id]));
const F2L = keyed("f2l", f2lKey);
const OLL = keyed("oll", (s) => ollKey(s, 3));
const PLL = keyed("pll", (s) => pllKey(s, 3));
const EO = keyed("oll-eo", (s) => ollKey(s, 3, "edges"));
const CO = keyed("oll-co", (s) => ollKey(s, 3));
const CP = keyed("pll-cp", (s) => pllKey(s, 3, "corners"));
const EP = keyed("pll-ep", (s) => pllKey(s, 3));

export function findStep(cube: State, mode: Mode = "full"): Found {
  const s = reHold(cube); // centres in the standard hold (some algs turn the whole cube)
  if (!crossDone(s)) return { kind: "cross" };
  const left = SLOTS.filter(([x, z]) => !slotDone(s, x, z)).length;
  if (left) {
    for (const hold of ["", "y", "y2", "y'"]) {
      const t = hold ? turnAndRename(s, hold) : s;
      if (slotDone(t, 1, 1)) continue;
      const id = F2L.get(f2lKey(t));
      if (id) {
        const phys = hold ? applyAlg(s, hold) : s;
        return { kind: "f2l", caseId: id, hold, front: colourAt(phys, [0, 0, 1], [0, 0, 1]), right: colourAt(phys, [1, 0, 0], [1, 0, 0]), slotsLeft: left };
      }
    }
    return { kind: "f2l-stuck", slotsLeft: left };
  }
  const solvedOll = ollKey(solved(), 3);
  if (ollKey(s, 3) !== solvedOll) {
    if (mode === "2look") {
      if (ollKey(s, 3, "edges") !== ollKey(solved(), 3, "edges")) return byKey("oll-eo", EO, ollKey(s, 3, "edges"));
      return byKey("oll-co", CO, ollKey(s, 3));
    }
    return byKey("oll", OLL, ollKey(s, 3));
  }
  if (pllKey(s, 3) === pllKey(solved(), 3)) {
    for (const t of ["", "U", "U2", "U'"]) if (home(applyAlg(s, t), () => true)) return t ? { kind: "turn-top", turns: t } : { kind: "solved" };
  }
  if (mode === "2look") {
    if (pllKey(s, 3, "corners") !== pllKey(solved(), 3, "corners")) return byKey("pll-cp", CP, pllKey(s, 3, "corners"));
    return byKey("pll-ep", EP, pllKey(s, 3));
  }
  return byKey("pll", PLL, pllKey(s, 3));
}

function byKey(stageId: string, map: Map<string, string>, k: string): Found {
  const id = map.get(k);
  if (!id) throw new Error(`no ${stageId} case for this cube`);
  return { kind: "case", stage: stageId, caseId: id };
}

/** Where in the app this step lives. */
export function routeFor(f: Found): string {
  switch (f.kind) {
    case "solved":
    case "turn-top":
      return "/3x3/pll";
    case "cross":
      return "/3x3/cross";
    case "f2l":
      return `/3x3/f2l/c/${f.caseId}`;
    case "f2l-stuck":
      return "/3x3/f2l";
    case "case":
      return `/3x3/${f.stage}/c/${f.caseId}`;
  }
}

