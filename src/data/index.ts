import type { Puzzle } from "./types";
import { cube3 } from "./cube3";
import { cube2 } from "./cube2";
import { cube4, cube5, cube6, cube7 } from "./big";
import { pyraminx } from "./pyraminx";
import { pyraminx4, pyraminx5, pyraminx6 } from "./pyraN";

export const PUZZLES: Puzzle[] = [cube3, cube2, cube4, cube5, cube6, cube7, pyraminx, pyraminx4, pyraminx5, pyraminx6];

/** Puzzles Dan owns that have no data yet (shown greyed out on the home screen). */
export const LATER: { name: string; icon: string }[] = [
  { name: "Megaminx family", icon: "minx" },
  { name: "Pyraminx 7 layers", icon: "pyra" },
  { name: "Square-1", icon: "sq1" },
];

export function findPuzzle(id: string) {
  return PUZZLES.find((p) => p.id === id);
}
