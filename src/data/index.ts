import type { Puzzle } from "./types";
import { cube3 } from "./cube3";
import { cube2 } from "./cube2";

export const PUZZLES: Puzzle[] = [cube3, cube2];

/** Puzzles Dan owns that have no data yet (shown greyed out on the home screen). */
export const LATER: { name: string; icon: string }[] = [
  { name: "4x4 – 7x7", icon: "big" },
  { name: "Megaminx family", icon: "minx" },
  { name: "Pyraminx", icon: "pyra" },
  { name: "Square-1", icon: "sq1" },
];

export function findPuzzle(id: string) {
  return PUZZLES.find((p) => p.id === id);
}
