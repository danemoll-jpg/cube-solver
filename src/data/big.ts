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
/** Back and right edges swapped: PLL parity, then a U-perm turns it into front↔right. Checked in big.test.ts. */
const swapNext = (k: number) => `${swap(k)} U R U' R U R U R U' R' U' R2 U'`;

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
      id: "oll-parity", label: "OLL parity · One edge flipped",
      hint: "Yellow top: one edge looks flipped — an odd number of yellow edges up, and no 3x3 shape matches. Hold that edge at the front.",
      algs: N === 4 ? [flip(2), "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'"] : [flip(2)],
    },
  ];
  if (N === 6) cases.push({ id: "oll-parity-inner", label: "Parity · OLL parity (inner halves)", hint: "As OLL parity, but it's the two halves next to the middle of the edge that are flipped. Hold it at the front.", algs: [flip(3)] });
  const k = N === 4 ? 2 : 3;
  cases.push({
      id: "pll-parity", label: "PLL parity · Two edges swapped across",
      hint: "Corners done, but the front and back edges need to swap: none of the 3x3 pictures match. Hold them at the front and back. No picture matches at all? Put two wrong edges at the front and back, do this, then look again.",
      algs: [swap(k)],
  });
  // (4x4 only: on the 6x6 the parity moves swap only the inner halves, and a
  // U-perm would move the outer ones too.) Every way the four top edges can
  // be wrong with the corners done, each fixed by PLL parity then a 3x3 step;
  // all checked sticker by sticker in big.test.ts. Dan's own case
  // (2026-12-11) is the criss-cross one.
  const Ua = "R U' R U R U R U' R' U' R2";
  if (N === 4) cases.push(
    {
      id: "pll-parity-next", label: "PLL parity · Two edges swapped next to each other",
      hint: "Corners done, two edges side by side need to swap. Hold it like the picture. 1. PLL parity. 2. Then a U-perm (all in the moves below).",
      algs: [swapNext(k)],
    },
    {
      id: "pll-parity-cross", label: "PLL parity · Four edges criss-cross",
      hint: "Corners done, but all four edges are wrong: two go across, two go to the side (e.g. green edge on the blue side, red edge on the green side). Hold it like the picture. 1. PLL parity. 2. Then a U-perm (all in the moves below).",
      algs: [`${k}R2 U2 ${k}R2 ${k}Uw2 ${k}R2 ${k}Uw2 ${Ua} U2`], // (parity's last U2 and the next U2 cancel)
    },
    {
      id: "pll-parity-round", label: "PLL parity · Four edges one step round",
      hint: "Corners done, but every edge is one side round from its place. Hold it like the picture. 1. PLL parity. 2. Then two U-perms (a Z-perm; all in the moves below).",
      algs: [`${swap(k)} ${Ua} U' ${Ua} U`],
    },
    {
      id: "pll-parity-round-back", label: "PLL parity · Four edges one step round (other way)",
      hint: "As the one before, but the edges went round the other way. Hold it like the picture. 1. PLL parity. 2. Then two U-perms.",
      algs: [`${swap(k)} U ${Ua} U' ${Ua}`],
    },
  );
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
    tips: [
      "If no picture matches: put two wrong edges at the front and back, do PLL parity, then look again (the 3x3 pictures will match then).",
      "One yellow edge flipped on top = OLL parity. Corners done but edges wrong in a way no 3x3 picture shows = PLL parity.",
      ...(N === 6 ? ["The 6x6 can also have PLL parity on the outer halves of the edges; that one isn't in the app yet."] : []),
    ],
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
