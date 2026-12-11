// Big cubes, 4x4 to 7x7 — reduction: build the middles (centres), pair up
// the edges, then solve it like a 3x3 with the usual steps, fixing "parity"
// if it shows up. Held yellow on top, green in front, like the 3x3.
// (Method: reduction is the default; the coordinator is confirming with Dan.)
//
// Notation: R = outer layer, Rw = outer two layers, 3Rw = outer three,
// 2R = only the second layer (an inner slice). Every alg here is checked by
// our big-cube simulator (src/cube/simN.ts) in npm test — see big.test.ts
// for what each one is checked to do.
import type { AlgCase, Puzzle, Stage } from "./types";

/** Swaps the two halves of the front-top edge at depth k (one "flipped" edge): pure, checked on 4x4–7x7. */
const flip = (k: number) => `${k}R2 B2 U2 ${k}L U2 ${k}R' U2 ${k}R U2 F2 ${k}R F2 ${k}L' B2 ${k}R2`;
/** Swaps the front-top and back-top edges at depth k (even cubes): pure, checked on 4x4 (k=2) and 6x6 (k=3). */
const swap = (k: number) => `${k}R2 U2 ${k}R2 ${k}Uw2 ${k}R2 ${k}Uw2 U2`;

function centres(): Stage {
  return {
    id: "centres",
    label: "Centres",
    title: "Middles",
    looksLike: "The middles of the sides aren't one colour yet",
    goal: "Make the middle of every side one solid colour: white and yellow first (opposite each other), then the four around them.",
    picture: { setup: "Rw U Rw' Fw R' Fw' Uw2 Rw2", view: "iso", mask: "centres" },
    modes: ["full"],
    caseView: "iso",
    caseMask: "centres",
    ask: "Hold the side you're building at the front. Find a bar of its colour on top: which picture is it like?",
    cases: [
      { id: "bar-top", label: "Middles · Bar from the top", hint: "A bar of the front middle's colour lies on top, right above the gap: drop it in.", algs: ["Rw U Rw'"] },
      { id: "bar-back", label: "Middles · Bar from the far side", hint: "The bar lies on the far side of the top: bring it over and drop it in.", algs: ["Rw U2 Rw'"] },
      { id: "bar-flip", label: "Middles · Bar the wrong way", hint: "The bar on top points the wrong way: turn the top first, then drop it in.", algs: ["Rw U' Rw'"] },
    ],
    tips: [
      "White middle first, on the bottom; then yellow on top. Make bars of two (or three) and drop them in.",
      "For the last four middles, keep white and yellow where they are: only turn the top and use Rw moves.",
      "Check the colour order of the four side middles: green, orange, blue, red going round (yellow on top).",
    ],
  };
}

function edges(N: number): Stage {
  const cases: AlgCase[] = [
    { id: "slice", label: "Edges · Slice, flip, slice", hint: "Two halves of the same edge, one at the front left and one at the front right of the middle: line them up, then do the moves to pair them.", algs: ["Uw' R U' R' Uw"] },
    { id: "flip-pair", label: "Edges · Flip a finished pair out", hint: "Bring an unfinished edge to the front right first: this swaps a finished pair into its place.", algs: ["R U R' F R' F' R"] },
    { id: "last-two", label: "Edges · Last two edges", hint: "Only two edges left: put them at the front left and front right of the middle layer.", algs: ["Dw R F' U R' F Dw'"] },
  ];
  if (N % 2 === 1) {
    // odd cubes: the last edge can have its two outer halves swapped round
    cases.push({ id: "l2e-parity", label: "Parity · Last edge flipped", hint: "The last edge's two outer halves are the wrong way round (its middle is fine). Hold it at the front, on top.", algs: [flip(2)] });
    if (N >= 7) cases.push({ id: "l2e-parity-inner", label: "Parity · Last edge flipped (inner halves)", hint: "As above, but it's the halves next to the middle piece that are swapped. Hold it at the front, on top.", algs: [flip(3)] });
  }
  return {
    id: "edges",
    label: "Edges",
    title: "Pair the edges",
    looksLike: "Middles done; the edge pieces don't match their neighbours",
    goal: "Pair up the edge pieces so each edge is one colour pair all along, like a 3x3's edge.",
    picture: { setup: "Uw R U' R' Uw' Dw' L' F L Dw", view: "iso", mask: "edges" },
    modes: ["full"],
    caseView: "iso",
    caseMask: "edges",
    ask: "Which picture is most like your cube? Tap it.",
    cases,
    tips: [
      "Pair edges in the middle layer: find the matching halves, line them up at front left and front right, then slice–flip–slice.",
      "After every pairing, the middles must come back: the moves always undo the first slice.",
      N % 2 === 1 ? "The middle piece of each edge decides which colours belong there: pair the outer halves to it." : "Do 8 edges with the middle layer, then the last 4 with 'Last two edges'.",
    ],
  };
}

function solve3(): Stage {
  return {
    id: "solve3",
    label: "3x3 stage",
    title: "Solve it like a 3x3",
    looksLike: "Middles and edges done: it looks like a big 3x3",
    goal: "Now solve it like a 3x3: white cross, first two layers, yellow top, then match the sides. Turn only the outer layers.",
    picture: { setup: "R U F' L2 D B", view: "iso", mask: "full" },
    modes: ["full"],
    link: { route: "/3x3/pick", text: "Open the 3x3 steps" },
    tips: [
      "Treat each middle (centre) as one big piece and each paired edge as one edge piece.",
      "Turn only the outer layers (R, U, F…), never the inner ones, or the pairs break.",
    ],
  };
}

function parity(N: number): Stage {
  const cases: AlgCase[] = [
    {
      id: "oll-parity", label: "Parity · OLL parity",
      hint: "Yellow top: one edge looks flipped — an odd number of yellow edges up, and no 3x3 shape matches. Hold that edge at the front.",
      algs: N === 4 ? [flip(2), "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'"] : [flip(2)],
    },
  ];
  if (N === 6) cases.push({ id: "oll-parity-inner", label: "Parity · OLL parity (inner halves)", hint: "As OLL parity, but it's the two halves next to the middle of the edge that are flipped. Hold it at the front.", algs: [flip(3)] });
  cases.push({
    id: "pll-parity", label: "Parity · PLL parity",
    hint: "Top all yellow, but two edges need to swap (often front and back) and no 3x3 move set fixes it. Hold them at the front and back.",
    algs: N === 4 ? [swap(2)] : [swap(3)],
  });
  return {
    id: "parity",
    label: "Parity",
    title: "Parity (a big-cube surprise)",
    looksLike: "At the yellow top or the last step, it can't be solved like a 3x3",
    goal: "Fix the parity, then carry on with the 3x3 steps (yellow top or match the sides).",
    picture: { setup: flip(2), view: "ll", mask: "full" },
    modes: ["full"],
    caseView: "ll",
    caseMask: "full",
    ask: "Look at the top. Which of these is it like? Tap it.",
    cases,
    tips: N === 6 ? ["The 6x6 can also have PLL parity on the outer halves of the edges; that one isn't in the app yet."] : undefined,
  };
}

export function bigCube(N: 4 | 5 | 6 | 7): Puzzle {
  return {
    id: `${N}x${N}`,
    name: `${N}x${N} cube`,
    twisty: `${N}x${N}x${N}` as Puzzle["twisty"],
    size: N,
    method: "Middles, edges, then 3x3",
    hasTwoLook: false,
    finish: "Solved! If the top is off by a turn, turn it until the sides line up.",
    stages: [centres(), edges(N), solve3(), ...(N % 2 === 0 ? [parity(N)] : [])],
  };
}

export const cube4 = bigCube(4), cube5 = bigCube(5), cube6 = bigCube(6), cube7 = bigCube(7);
