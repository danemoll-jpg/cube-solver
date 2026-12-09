// 2x2 — layer by layer: white layer, then 3x3-style last-layer algs.
// (GUESS from planning: Dan to confirm this is how he solves the 2x2.)
// Held yellow on top, green in front. Edit algs like in cube3.ts.
import type { Puzzle } from "./types";

export const cube2: Puzzle = {
  id: "2x2",
  name: "2x2 cube",
  twisty: "2x2x2",
  size: 2,
  method: "Layer by layer",
  hasTwoLook: false,
  finish: "Solved! If the top is off by a turn, turn it until the sides line up.",
  stages: [
    {
      id: "layer",
      label: "First layer",
      title: "White side",
      looksLike: "Turn it over: the white side on the bottom isn't finished",
      goal: "Finish the white layer on the bottom, each corner matching its neighbours.",
      picture: { setup: "R U R' F", view: "bottom", mask: "full" },
      modes: ["full"],
      tips: [
        "Hold the white corners you already have on the bottom.",
        "Find a white corner on top. Turn the top until it sits above its gap (its two other colours match the bottom corners next to it).",
        "Repeat the moves R U R' U' (right side up, top left, right side down, top right) until it drops in with white facing down.",
        "A white corner stuck in the bottom the wrong way? Do R U R' once to lift it up, then insert it again.",
      ],
    },
    {
      id: "top",
      label: "OLL",
      title: "Yellow top",
      looksLike: "White side done; top not all yellow",
      goal: "Make the whole top yellow.",
      picture: { setup: "R U2 R' U' R U' R'", view: "ll", mask: "oll" },
      modes: ["full"],
      caseView: "ll",
      caseMask: "oll",
      cases: [
        { id: "sune", label: "Sune", hint: "One yellow corner up. Hold it like the picture.", algs: ["R U R' U R U2 R'"] },
        { id: "antisune", label: "Anti-Sune", hint: "One yellow corner up (the other way). Hold it like the picture.", algs: ["R U2 R' U' R U' R'"] },
        { id: "h", label: "H", hint: "No corners up; yellow pairs on two opposite sides.", algs: ["R2 U2 R U2 R2"] },
        { id: "pi", label: "Pi", hint: "No corners up; one yellow pair on a side. Hold it like the picture.", algs: ["R U2 R2 U' R2 U' R2 U2 R"] },
        { id: "u", label: "U (headlights)", hint: "Two corners up side by side; yellow pair on one side. Hold it like the picture.", algs: ["R2 D' R U2 R' D R U2 R"] },
        { id: "t", label: "T", hint: "Two corners up side by side; yellow stickers on opposite sides. Hold it like the picture.", algs: ["R U R' U' R' F R F'"] },
        { id: "l", label: "L (bowtie)", hint: "Two corners up, across from each other. Hold it like the picture.", algs: ["F R' F' R U R U' R'"] },
      ],
    },
    {
      id: "sides",
      label: "PLL",
      title: "Match the sides",
      looksLike: "Top all yellow; sides don't match yet",
      goal: "Swap top corners so every side matches.",
      picture: { setup: "R U R' U' R' F R2 U' R' U' R U R' F'", view: "ll", mask: "pll" },
      modes: ["full"],
      caseView: "ll",
      caseMask: "pll",
      cases: [
        { id: "adjacent", label: "Adjacent swap", hint: "One side has matching corners: hold that side at the back.", algs: ["R U R' U' R' F R2 U' R' U' R U R' F'"] },
        { id: "diagonal", label: "Diagonal swap", hint: "No side matches: any side.", algs: ["F R U' R' U' R U R' F' R U R' U' R' F R F'"] },
      ],
    },
  ],
};
