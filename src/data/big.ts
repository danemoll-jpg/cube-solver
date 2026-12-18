// Big cubes, 4x4 to 7x7 — reduction: build the middles (centres), pair up
// the edges, then solve it like a 3x3 with the usual steps, fixing "parity"
// if it shows up. Held yellow on top, green in front, like the 3x3.
// (Method: reduction is the default; the coordinator is confirming with Dan.)
//
// Notation: R = outer layer, Rw = outer two layers, 3Rw = outer three,
// 2R = only the second layer (an inner slice). Every alg here is checked by
// our big-cube simulator (src/cube/simN.ts) in npm test — see big.test.ts
// for what each one is checked to do.
import { invertAlgN } from "../cube/simN";
import type { AlgCase, Puzzle, Stage } from "./types";

/** Swaps the two halves of the front-top edge at depth k (one "flipped" edge): pure, checked on 4x4–7x7. */
const flip = (k: number) => `${k}R2 B2 U2 ${k}L U2 ${k}R' U2 ${k}R U2 F2 ${k}R F2 ${k}L' B2 ${k}R2`;
/** Swaps the front-top and back-top edges at depth k (even cubes): pure, checked on 4x4 (k=2) and 6x6 (k=3). */
const swap = (k: number) => `${k}R2 U2 ${k}R2 ${k}Uw2 ${k}R2 ${k}Uw2 U2`;
/** The 6x6: both pairs of halves at once, so the whole (paired) edge flips / the whole edges swap. Checked in big.test.ts. */
/**
 * OLL parity with no turns of the back side (Dan, 2026-12-18: "the move I normally do does not have a turn on the
 * back side"): the well-known 4x4 one, "x" = tip the whole cube back. On bigger cubes the wide turns get wider:
 * width w flips the front-top edge's halves at depth w-1 and deeper (5x5 3Rw: outer halves; 6x6 3Rw: the whole edge,
 * 4Rw: outer halves only; 7x7 4Rw: the whole edge, 5Rw: outer halves). Everything under the top and every middle
 * stays put; other top pieces may move (the next steps fix those). Checked on our simulator and cubing.js (big.test.ts).
 */
/**
 * Dan's own OLL parity (2026-12-18, from a video he learned it from, in three parts): r' U2 l F2 l' F2 | r2 U2 r U2 r' U2 |
 * F2 r2 F2, where r and l are the inner slices only (written 2R / 2L here: in cubing.js a lower-case r is a wide turn).
 * Pure: only the front-top edge's halves at depth k swap, nothing else moves (checked in big.test.ts on 4x4–7x7 and
 * cubing.js). Depth 2 = the outer halves; on a 6x6/7x7 depth 3 = the halves next to the middle.
 */
export const danFlip = (k: number | number[]) => {
  const ks = Array.isArray(k) ? k : [k], m = (s: string) => ks.map((d) => `${d}${s}`).join(" ");
  return `${m("R'")} U2 ${m("L")} F2 ${m("L'")} F2 ${m("R2")} U2 ${m("R")} U2 ${m("R'")} U2 F2 ${m("R2")} F2`;
};
export const noBackFlip = (w: number) => {
  const r = w === 2 ? "Rw" : `${w}Rw`, l = w === 2 ? "Lw" : `${w}Lw`;
  return `${r} U2 x ${r} U2 ${r} U2 ${r}' U2 ${l} U2 ${r}' U2 ${r} U2 ${r}' U2 ${r}'`;
};
const FLIP6 = "2R2 3R2 B2 U2 2L 3L U2 2R' 3R' U2 2R 3R U2 F2 2R 3R F2 2L' 3L' B2 2R2 3R2";
const SWAP6 = "2R2 3R2 U2 2R2 3R2 3Uw2 2R2 3R2 3Uw2 U2";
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
    ask: "Hold the side you're building at the front, its gap in the right-hand column. Find a bar of its colour on top: which picture is it like?",
    cases: [
      { id: "bar-left", label: "Middles · Bar on the left", hint: "The gap is the front's right-hand column. The bar on top is the left-hand column, pointing away from you: do the moves.", algs: ["Rw U2 Rw'"] },
      { id: "bar-back", label: "Middles · Bar at the back", hint: "The gap is the front's right-hand column. The bar on top lies across the back: the moves turn it, then drop it in.", algs: ["U' Rw U2 Rw'"] },
      { id: "bar-front", label: "Middles · Bar at the front", hint: "The gap is the front's right-hand column. The bar on top lies across the front: the moves turn it, then drop it in.", algs: ["U Rw U2 Rw'"] },
      { id: "bar-right", label: "Middles · Bar on the right", hint: "The gap is the front's right-hand column. The bar on top is the right-hand column: the moves turn it, then drop it in.", algs: ["U2 Rw U2 Rw'"] },
    ],
    tips: [
      "White middle first, on the bottom; then yellow on top. Make bars of two (or three) and drop them in.",
      "For the last four middles, tip the cube so white and yellow are on the left and right (not top and bottom): then the bar moves (like Rw U2 Rw') bring a bar from the top into the front without breaking them (checked on the simulator).",
      "Check the colour order of the four side middles: green, orange, blue, red going round (yellow on top).",
    ],
  };
}

function edges(N: number): Stage {
  const cases: AlgCase[] = [
    { id: "slice", label: "Edges · Slice, flip, slice", hint: "Two halves of the same edge: one at the front left (the upper one of its edge), one at the front right (the lower one). They belong together when the left one's front colour is the right one's side colour.", algs: ["Uw' R U' R' Uw"] },
    { id: "flip-pair", label: "Edges · Flip the front-right edge", hint: "The two halves don't fit because one is the wrong way round: hold that edge at the front right. These moves turn it over in its place.", algs: ["R U R' F R' F' R"] },
    { id: "last-two", label: "Edges · Last two edges", hint: "Only two edges left: put them at the front left and front right of the middle layer.", algs: ["Dw R F' U R' F Dw'"] },
  ];
  if (N % 2 === 1) {
    // odd cubes: the last edge can have its two outer halves swapped round
    cases.push({ id: "l2e-parity", label: "Parity · Last edge flipped", hint: "The last edge's two outer halves are the wrong way round (its middle is fine). Hold it at the front, on top.", algs: [danFlip(2), flip(2), noBackFlip(N === 5 ? 3 : 5)] });
    if (N >= 7) cases.push({ id: "l2e-parity-inner", label: "Parity · Last edge flipped (inner halves)", hint: "As above, but it's the halves next to the middle piece that are swapped. Hold it at the front, on top.", algs: [danFlip(3), flip(3)] });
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
      algs: N === 4 ? [danFlip(2), flip(2), noBackFlip(2)] : N === 6 ? [danFlip([2, 3]), FLIP6, noBackFlip(3)] : [danFlip(2), flip(2)],
    },
  ];
  if (N === 6) cases.push({ id: "oll-parity-outer", label: "Parity · Only the outer halves flipped", hint: "One edge's two outer halves are flipped, but the two in the middle are fine. Hold it at the front.", algs: [danFlip(2), flip(2), noBackFlip(4)] });
  if (N === 6) cases.push({ id: "oll-parity-inner", label: "Parity · OLL parity (inner halves)", hint: "One edge's two middle halves are flipped, but the two outer ones are fine. Hold it at the front.", algs: [danFlip(3), flip(3)] });
  const k = 2;
  cases.push({
      id: "pll-parity", label: "PLL parity · Two edges swapped across",
      hint: "Corners done, but the front and back edges need to swap: none of the 3x3 pictures match. Hold them at the front and back. No picture matches at all? Put two wrong edges at the front and back, do this, then look again.",
      algs: [N === 6 ? SWAP6 : swap(k)],
  });
  // (4x4 only.) Every way the four top edges can
  // be wrong with the corners done, each fixed by PLL parity then a 3x3 step;
  // all checked sticker by sticker in big.test.ts. Dan's own case
  // (2026-12-11) is the criss-cross one.
  const Ua = "R U' R U R U R U' R' U' R2";
  if (N === 4) cases.push(
    {
      id: "pll-parity-next", label: "PLL parity · Two edges swapped next to each other",
      hint: "Corners done, two edges side by side need to swap: hold them at the back and on the right. 1. PLL parity. 2. Then a U-perm (all in the moves below).",
      algs: [swapNext(k)],
    },
    {
      id: "pll-parity-cross", label: "PLL parity · Four edges criss-cross",
      hint: "Corners done, but all four edges are wrong: two go across, two go to the side (e.g. green edge on the blue side, red edge on the green side). Hold it so the left side's edge is at the front, and the front side's edge is at the back. 1. PLL parity. 2. Then a U-perm (all in the moves below).",
      algs: [`${k}R2 U2 ${k}R2 ${k}Uw2 ${k}R2 ${k}Uw2 ${Ua} U2`], // (parity's last U2 and the next U2 cancel)
    },
    {
      id: "pll-parity-round", label: "PLL parity · Four edges one step round",
      hint: "Corners done, but every edge is one side round from its place (the left side's edge is at the front). Hold it any way round. 1. PLL parity. 2. Then two U-perms (a Z-perm; all in the moves below).",
      algs: [`${swap(k)} ${Ua} U' ${Ua} U`],
    },
    {
      id: "pll-parity-round-back", label: "PLL parity · Four edges one step round (other way)",
      hint: "As the one before, but the edges went round the other way (the right side's edge is at the front). Hold it any way round. 1. PLL parity. 2. Then two U-perms.",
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
      "OLL parity moves: r and l (written 2R and 2L) are only the inner slice next to the outer side, never the outer side itself. The third version (no back turns either) can also swap other top pieces: then just carry on with the 3x3 steps.",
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

// ---------- Yau (Round 11; Dan: "go ahead and do the 5x5 and yau") ----------
// The 4x4 and 5x5 the Yau way: white and yellow middles, three white cross edges,
// the last four middles, the last cross edge, pair the other eight edges
// (keeping the cross), then the 3x3 steps from the first two layers on, with
// parity. Reduction stays the default; a switch on the 4x4 page picks.
// Every alg is checked in big.test.ts to keep what's already done (the cross
// on the bottom, the middles).
/** Tip the cube so white (with the cross) is on the right, do the moves, tip it back. */
const onRight = (a: string) => `z' ${a} z`;
const YAU_PAIR = "Uw' R U' R' Uw", YAU_FLIP = "R U R' F R' F' R", YAU_LAST2 = "Uw R U R' F R' F' R Uw'";
export function yau(N: 4 | 5): Puzzle {
  const odd = N === 5;
  const cross = (id: string, title: string, looksLike: string, goal: string, n: string): Stage => ({
    id, label: "Cross", title, looksLike, goal,
    picture: { setup: "", view: "bottom", mask: "edges" },
    modes: ["full"], caseView: "bottom", caseMask: "edges",
    ask: "The pictures show the cube from below (white side up, front still at the front). Which is like yours?",
    cases: [
      { id: `${id}-pair`, label: "Cross · Pair a white edge", hint: `The two halves of a white edge: one at the front left (the upper one of its edge), one at the front right (the lower one). They belong together when the left one's front colour is the right one's side colour. The moves pair them (and keep ${n}).`, algs: [YAU_PAIR] },
      { id: `${id}-drop`, label: "Cross · Drop it in", hint: "A finished white edge is on top at the front, white facing up, right above the gap in the cross: turn the front twice.", algs: ["F2"] },
    ],
    tips: ["Keep white on the bottom. Put each white edge next to the ones already in the cross so their side colours will line up with the middles later."],
  });
  const centresLast: Stage = {
    id: "centres4", label: "Centres", title: "The last four middles",
    looksLike: "White and yellow middles and three cross edges done; four middles to go",
    goal: "Build the four side middles without breaking white, yellow or the three cross edges.",
    picture: { setup: "", view: "iso", mask: "centres" },
    modes: ["full"], caseView: "iso", caseMask: "centres",
    ask: "Hold it with white on the bottom and the gap in the cross at the front. Which picture is it like?",
    cases: [
      { id: "y-bar-left", label: "Middles · Bar on the left", hint: "Tip the cube so white is on the right (the moves start with that turn, z', and end by tipping it back). Then the gap is the front's right-hand column. The bar on top is the left-hand column, pointing away from you: do the moves.", algs: [onRight("Rw U2 Rw'")] },
      { id: "y-bar-back", label: "Middles · Bar at the back", hint: "After tipping: the gap is the front's right-hand column. The bar on top lies across the back: the moves turn it, then drop it in.", algs: [onRight("R U' 2R U2 Rw'")] },
      { id: "y-bar-front", label: "Middles · Bar at the front", hint: "After tipping: the gap is the front's right-hand column. The bar on top lies across the front: the moves turn it, then drop it in.", algs: [onRight("R U 2R U2 Rw'")] },
      { id: "y-bar-right", label: "Middles · Bar on the right", hint: "After tipping: the gap is the front's right-hand column. The bar on top is the right-hand column: the moves turn it, then drop it in.", algs: [onRight("R U2 2R U2 Rw'")] },
    ],
    tips: ["With white on the right, Rw moves never touch the cross edges or the white and yellow middles (checked on the simulator).", "Order going round (yellow on top): green, orange, blue, red."],
  };
  const edges: Stage = {
    id: "edges", label: "Edges", title: "Pair the other eight edges",
    looksLike: "Middles and the white cross done; the other edges aren't paired",
    goal: "Pair the eight edges that aren't in the cross, keeping the cross on the bottom: three, then two, then three (3-2-3).",
    picture: { setup: `${YAU_PAIR} ${YAU_LAST2}`, view: "iso", mask: "edges" },
    modes: ["full"], caseView: "iso", caseMask: "edges",
    ask: "Which picture is most like your cube? Tap it.",
    cases: [
      { id: "y-slice", label: "Edges · Slice, flip, slice", hint: "Two halves of the same edge: one at the front left (the upper one of its edge), one at the front right (the lower one). They belong together when the left one's front colour is the right one's side colour.", algs: [YAU_PAIR] },
      { id: "y-flip-pair", label: "Edges · Flip the front-right edge", hint: "The two halves don't fit because one is the wrong way round: hold that edge at the front right. These moves turn it over in its place.", algs: [YAU_FLIP] },
      { id: "y-last-two", label: "Edges · Last two edges", hint: "Only two edges left: put them at the front right and back right of the middle layer.", algs: [YAU_LAST2] },
    ],
    tips: ["All these moves keep the white cross and the middles (checked).", odd ? "The middle piece of each edge decides its colours: pair the outer halves to it." : "Odd one left with its halves flipped? Carry on: it shows up as OLL parity on the yellow top."],
  };
  // the 5x5's last edge can have its outer halves swapped: same moves as Reduction (they keep the cross)
  if (odd) edges.cases!.push({ id: "l2e-parity", label: "Parity · Last edge flipped", hint: "The last edge's two outer halves are the wrong way round (its middle is fine). Hold it at the front, on top.", algs: [danFlip(2), flip(2), noBackFlip(3)] });
  const f2l: Stage = {
    id: "solve3", label: "3x3 stage", title: "Solve it like a 3x3 (cross done)",
    looksLike: "Middles, edges and the white cross done",
    goal: "The white cross is done: carry on with the first two layers, then the yellow top and the last step. Turn only the outer layers.",
    picture: { setup: "R U R' U' F' U F", view: "iso", mask: "full" },
    modes: ["full"],
    link: { route: "/3x3/pick", text: "Open the 3x3 steps" },
    tips: ["Turn only the outer layers (R, U, F…), never the inner ones, or the pairs break.", odd ? "A paired 5x5 has no parity left: it solves exactly like a 3x3." : "Parity can still show up on the yellow top or at the very end: see the next step."],
  };
  return {
    id: `${N}x${N}yau`, name: `${N}x${N} cube (Yau)`, twisty: `${N}x${N}x${N}` as Puzzle["twisty"], size: N,
    method: "Yau: middles, cross, middles, edges, 3x3",
    hasTwoLook: false,
    finish: "Solved! If the top is off by a turn, turn it until the sides line up.",
    stages: [
      { ...centres(), id: "centres2", title: "White and yellow middles", looksLike: "White and yellow middles not done yet", goal: "Make the white middle (bottom), then the yellow one opposite it (top).", tips: [odd ? "White first, on the bottom; then yellow on top. Make bars of three and drop them in, around the fixed middle piece." : "White first, on the bottom; then yellow on top. Make bars of two and drop them in."] },
      cross("cross3", "Three white cross edges", "White and yellow middles done; the white cross isn't", odd ? "Pair three white edges (both outer halves to the edge's middle piece) and put them in the cross on the bottom, leaving the front one for later." : "Pair three white edges and put them in the cross on the bottom, leaving the front one for later.", "the white and yellow middles"),
      centresLast,
      cross("cross4", "The last cross edge", "All six middles and three cross edges done", "Pair the last white edge and drop it into the gap at the front.", "all the middles"),
      edges, f2l, ...(odd ? [] : [parity(4)]),
    ],
  };
}
export const cube4yau = yau(4), cube5yau = yau(5);
// each Yau stage's own picture: its first case (the moves undone from a solved cube)
for (const y of [cube4yau, cube5yau]) for (const st of y.stages) if (!st.picture.setup && st.cases) st.picture.setup = invertAlgN(st.cases[0].algs[0]);
