// 2x2 — layer by layer: white layer, then 3x3-style last-layer algs.
// Confirmed by Dan 2026-12-10: "white layer first", then the top.
// Held yellow on top, green in front. Edit algs like in cube3.ts.
import type { Puzzle } from "./types";

export const cube2: Puzzle = {
  id: "2x2",
  name: "2x2 cube",
  twisty: "2x2x2",
  size: 2,
  method: "White layer first",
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
      caseView: "iso",
      caseMask: "layer",
      cases: [
        { id: "corner-right", label: "White corner · White faces right", hint: "The white corner is on top, above its gap (front right), white facing right. Repeat the Sexy move until it drops in: here once.", algs: ["R U R' U'", "R U R'"] },
        { id: "corner-front", label: "White corner · White faces you", hint: "The white corner is on top, above its gap, white facing you. Repeat the Sexy move until it drops in: here 5 times (or the short way).", algs: ["R U R' U' R U R' U' R U R' U' R U R' U' R U R' U'", "F' U' F"] },
        { id: "corner-up", label: "White corner · White faces up", hint: "The white corner is on top, above its gap, white facing up. Repeat the Sexy move until it drops in: here 3 times.", algs: ["R U R' U' R U R' U' R U R' U'", "R U2 R' U' R U R'"] },
        { id: "twisted-right", label: "White corner · In its gap, white faces right", hint: "The corner is in its gap but twisted (white facing right). Repeat the Sexy move: here twice.", algs: ["R U R' U' R U R' U'", "R U R' U' R U R'"] },
        { id: "twisted-front", label: "White corner · In its gap, white faces you", hint: "The corner is in its gap but twisted (white facing you). Repeat the Sexy move: here 4 times.", algs: ["R U R' U' R U R' U' R U R' U' R U R' U'", "F' U' F U F' U' F"] },
      ],
      tips: [
        "Hold the white corners you already have on the bottom.",
        "Find a white corner on top. Turn the top until it sits above its gap (its two other colours match the bottom corners next to it).",
        "Hold the gap at the front, on the right. Repeat the Sexy move, R U R' U' (right side up, top left, right side down, top right), until the corner drops in with white facing down: up to 5 times.",
        "A white corner stuck in the wrong gap? Hold that gap at the front right and do the Sexy move once to lift it out, then insert it again.",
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
        { id: "sune", label: "OLL · Sune", hint: "One yellow corner up: hold it at the front left. The corner next to it, at the front right, shows yellow at the front.", algs: ["R U R' U R U2 R'"] },
        { id: "antisune", label: "OLL · Anti-Sune", hint: "One yellow corner up (the other way): hold it at the back right. The corner at the front left shows yellow at the front.", algs: ["R U2 R' U' R U' R'"] },
        { id: "h", label: "OLL · H (double headlights)", hint: "No corners up; yellow pairs on two opposite sides: hold them at the front and back.", algs: ["R2 U2 R U2 R2"] },
        { id: "pi", label: "OLL · Pi", hint: "No corners up; only one side has a yellow pair: hold it on the left.", algs: ["R U2 R2 U' R2 U' R2 U2 R"] },
        { id: "u", label: "OLL · U (headlights)", hint: "Two corners up side by side; one side has a yellow pair: hold it at the back.", algs: ["R2 D' R U2 R' D R U2 R"] },
        { id: "t", label: "OLL · T", hint: "Two corners up side by side: hold them on the right. The other two yellows face the front and the back.", algs: ["R U R' U' R' F R F'"] },
        { id: "l", label: "OLL · L (bowtie)", hint: "Two corners up, across from each other: hold them at the back left and front right.", algs: ["F R' F' R U R U' R'"] },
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
        { id: "adjacent", label: "PLL · Adjacent swap", hint: "Find the side where both top corners are the same colour. Hold that side on the left.", algs: ["R U R' U' R' F R2 U' R' U' R U R' F'"] },
        { id: "diagonal", label: "PLL · Diagonal swap", hint: "No side has two top corners of the same colour: hold it any way round.", algs: ["F R U' R' U' R U R' F' R U R' U' R' F R F'"] },
      ],
    },
  ],
};
