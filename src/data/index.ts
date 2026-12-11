import type { Puzzle } from "./types";
import { cube3 } from "./cube3";
import { cube2 } from "./cube2";
import { cube4, cube5, cube6, cube7 } from "./big";
import { pyraminx } from "./pyraminx";
import { megaminx } from "./megaminx";
import { eliteKilominx, gigaminx, masterKilominx, teraminx } from "./minxN";
import { pyraminx4, pyraminx5, pyraminx6, pyraminx7 } from "./pyraN";

export const PUZZLES: Puzzle[] = [cube3, cube2, cube4, cube5, cube6, cube7, pyraminx, pyraminx5, megaminx, masterKilominx, gigaminx, eliteKilominx, teraminx];

/** Built and tested but not on the home screen: Dan doesn't own these (2026-12-11). Their links still open. */
export const HIDDEN: Puzzle[] = [pyraminx4, pyraminx6, pyraminx7];

/** Puzzles Dan owns that have no data yet (shown greyed out on the home screen). */
export const LATER: { name: string; icon: string }[] = [
  { name: "Square-1", icon: "sq1" },
];

export function findPuzzle(id: string) {
  return PUZZLES.find((p) => p.id === id) ?? HIDDEN.find((p) => p.id === id);
}
