// Square-2 (Round 10). Dan edits this file.
//
// The Square-2 is a Square-1 with every corner cut in half: each layer is 12
// thin pieces, so it never changes shape and "/" is always possible. cubing.js
// can't show it, so there is NO animation: the moves are shown as text only.
//
// METHOD (ours; Dan hasn't said how he solves it): pair each corner's two
// halves so every layer looks like a Square-1 square, then solve it exactly
// like the Square-1 (same steps and moves; on paired halves every Square-1
// move does the same thing, checked in src/data/sq2.test.ts).
// The pairing moves are commutators found with scripts/sq2-search.ts and
// checked on our simulator (src/cube/sq1.ts, applySq2): each moves exactly
// three pieces. Same notation and colours as the Square-1 (red in front).
import type { Puzzle, Stage } from "./types";
import { square1 } from "./sq1";

const fromSq1 = (id: string): Stage => {
  const st = square1.stages.find((s) => s.id === id)!;
  return { ...st, tips: [...(st.tips ?? []), "Same moves as on the Square-1 (no animation for the Square-2: do the moves from the list)."] };
};

export const square2: Puzzle = {
  id: "square2", name: "Square-2", twisty: "square2", shape: "square2", size: 3,
  method: "Pair the halves, then like a Square-1", hasTwoLook: false, finish: "Solved! 🎉",
  stages: [
    {
      id: "pair", label: "Corner halves", title: "Put the corner halves together",
      looksLike: "Corner halves apart",
      goal: "Put each corner's two halves side by side, so both layers go corner, edge, corner, edge… all the way round.",
      picture: { setup: "", view: "iso", mask: "full" },
      modes: ["full"],
      ask: "Turn the top and bottom so the pieces you want to move sit where the picture's moved pieces are. Tap it.",
      tips: [
        "A corner's two halves must sit in the right order, like a real corner (its two side colours as on a solved puzzle). Either layer is fine for now.",
        "Each of these moves only three pieces, so finished pairs stay put if you keep them out of the way.",
        "When both layers are corner, edge, corner, edge… it is a Square-1 in a cube shape: carry on like a Square-1.",
        "No animation for the Square-2: do the moves from the list, one at a time.",
      ],
      cases: [
        { id: "down", label: "Pieces · Top piece down", hint: "The top's front piece goes into the bottom (back right); that bottom piece comes up at the top's front left.", algs: ["/ (-1,0) / (0,1) / (1,0) / (1,0) / (-1,0) / (0,-1) / (1,0) / (-1,0)"] },
        { id: "up", label: "Pieces · Bottom piece up", hint: "The bottom's back-right piece comes up to the top's front; the top's front piece moves to its left.", algs: ["(1,0) / (-1,0) / (0,1) / (1,0) / (-1,0) / (-1,0) / (0,-1) / (1,0) /"] },
        { id: "top3", label: "Pieces · Three on top", hint: "Three pieces at the top's front (left, middle, right) go round; nothing else moves.", algs: ["/ (-1,0) / (0,1) / (1,0) / (1,0) / (-1,0) / (0,-1) / (1,0) / (1,0) / (-1,0) / (0,1) / (1,0) / (-2,0) / (-1,0) / (0,-1) / (1,0) /"] },
      ],
    },
    fromSq1("corners-ud"), fromSq1("edges-ud"), fromSq1("cp"), fromSq1("ep"), fromSq1("parity"), fromSq1("middle"),
  ],
};
// Each stage's own picture: its first case (the moves undone from a solved puzzle).
import { invertSq1 } from "../cube/sq1";
square2.stages[0].picture.setup = invertSq1(square2.stages[0].cases![0].algs[0]);
