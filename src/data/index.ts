import type { Puzzle } from "./types";
import { cube3 } from "./cube3";
import { cube2 } from "./cube2";
import { cube4, cube4yau, cube5, cube5yau, cube6, cube7 } from "./big";
import { pyraminx } from "./pyraminx";
import { megaminx } from "./megaminx";
import { eliteKilominx, gigaminx, masterKilominx, teraminx } from "./minxN";
import { square1 } from "./sq1";
import { square2 } from "./sq2";
import { skewb } from "./skewb";
import { pyraminx4, pyraminx5, pyraminx6, pyraminx7 } from "./pyraN";

export const PUZZLES: Puzzle[] = [cube3, cube2, cube4, cube5, cube6, cube7, pyraminx, pyraminx5, megaminx, masterKilominx, gigaminx, eliteKilominx, teraminx, square1, square2, skewb];

/** Built and tested but not on the home screen: Dan doesn't own these (2026-12-11). Their links still open. */
export const HIDDEN: Puzzle[] = [pyraminx4, pyraminx6, pyraminx7];

/** Puzzles Dan owns that have no data yet (shown greyed out on the home screen). */
export const LATER: { name: string; icon: string }[] = [
];

/** The home screen's groups (Dan, 2026-12-11: "group it by type then you drill down"). */
export const GROUPS: { id: string; name: string; puzzles: Puzzle[] }[] = [
  { id: "cubes", name: "Cubes", puzzles: [cube2, cube3, cube4, cube5, cube6, cube7, skewb] },
  { id: "minx", name: "Megaminx family", puzzles: [megaminx, masterKilominx, gigaminx, eliteKilominx, teraminx] },
  { id: "pyra", name: "Pyraminx", puzzles: [pyraminx, pyraminx5] },
  { id: "square", name: "Square-1 and Square-2", puzzles: [square1, square2] },
];
/** Where a puzzle's Back goes: its group on the home screen. */
export const groupRoute = (id: string) => { const base = Object.keys(METHODS).find((k) => METHODS[k].some((m) => m.id === id)) ?? id; const g = GROUPS.find((x) => x.puzzles.some((p) => p.id === base)); return g ? `/g/${g.id}` : "/"; };

/** Other methods for a puzzle (Round 11: Yau for the 4x4), picked with the "Method" switch on its page. */
export const METHODS: Record<string, { id: string; name: string }[]> = {
  "4x4": [{ id: "4x4", name: "Reduction" }, { id: "4x4yau", name: "Yau" }],
  "5x5": [{ id: "5x5", name: "Reduction" }, { id: "5x5yau", name: "Yau" }],
};
const ALT: Puzzle[] = [cube4yau, cube5yau];

export function findPuzzle(id: string) {
  return PUZZLES.find((p) => p.id === id) ?? HIDDEN.find((p) => p.id === id) ?? ALT.find((p) => p.id === id);
}
