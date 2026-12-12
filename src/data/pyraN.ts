// The bigger pyraminxes (Round 8). Dan has 4-, 5-, 6- and 7-layer ones.
// Dan edits this file.
//
// METHOD — OUR OWN, checked by our simulator (src/cube/pyra.ts; tests in
// src/data/pyraN.test.ts). The moves only ever touch the pieces a step is
// about ("commutators": do a few turns, a few more, then undo the first ones),
// so finished steps never get broken. The order follows Dan's videos for the
// 5-layer one where it can: tips, middles, centres, then the edges (inner
// pieces first, then outer ones). Algs found with scripts/pyra-search.ts.
//
// Notation (the same as the animation): "2U" = only the 2nd layer from the
// top corner (U), "1-2U" = layers 1 to 2 (the tip and the piece under it),
// "1U" = the tip only. L, R, B are the other corners (front left, front
// right, back). ' = the other way. A turn is clockwise looking at that
// corner from outside. Colours: front green, left red, right blue, bottom
// yellow.
import { invertAlgP } from "../cube/pyra";
import type { AlgCase, Puzzle, Stage } from "./types";

/** Middle-edge 2-flip (4 layers), from two 3-cycles; checked in pyraN.test.ts. */
const FLIP4 = "3R' 3U 3L 3B 3R 3B' 3L' 3U 3L' 3U 3L' 3B' 3L 3B 3L";

function tips(): Stage {
  return {
    id: "tips", label: "Tips", title: "Turn the tips",
    looksLike: "The little tips don't match the colours under them",
    goal: "Turn each tip so it matches the three-colour piece under it.",
    picture: { setup: "1U 1R' 1B", view: "iso", mask: "tips" }, modes: ["full"], caseMask: "tips",
    ask: "Look at a tip. Which way does it need to turn? Tap it.",
    tips: ["Tips turn on their own and never get in the way."],
    cases: [
      { id: "tip-right", label: "Tip · Turn it right", hint: "Turn the top tip once clockwise (looking down at it).", algs: ["1U"] },
      { id: "tip-left", label: "Tip · Turn it left", hint: "Turn the top tip once anticlockwise.", algs: ["1U'"] },
    ],
  };
}

function middles(): Stage {
  return {
    id: "middles", label: "Middles", title: "Line up the middles",
    looksLike: "Tips done; the three-colour pieces under the tips don't line up with each other",
    goal: "Turn each tip together with the piece under it until the colours match the other three.",
    picture: { setup: "1-2U 1-2R'", view: "iso", mask: "middles" }, modes: ["full"], caseMask: "middles",
    ask: "Look at the piece under the top tip. Which way does it need to turn? Tap it.",
    tips: ["Pick one corner as the guide; turn the other three (tip + the piece under it) to match its colours.", "These four pieces decide each side's colour."],
    cases: [
      { id: "middle-right", label: "Middles · Turn the top right", hint: "Turn the tip and the piece under it once clockwise.", algs: ["1-2U"] },
      { id: "middle-left", label: "Middles · Turn the top left", hint: "Turn the tip and the piece under it once anticlockwise.", algs: ["1-2U'"] },
    ],
  };
}

function centres4(): Stage {
  return {
    id: "centres", label: "Centres", title: "Put the centres in",
    looksLike: "Tips and middles done; some sides' single centre triangle is the wrong colour",
    goal: "Get each side's centre triangle to match its side (the edges don't matter yet).",
    picture: { setup: "3U", view: "iso", mask: "centres" }, modes: ["full"], caseMask: "centres",
    ask: "Find the side whose centre is right (if any) and hold it at the bottom. Which picture is it like?",
    tips: [
      "Each side has one centre triangle; only the 3rd layer from a corner moves them, three at a time.",
      "Edges get mixed up here — that's fine, they come next.",
    ],
    cases: [
      { id: "centres-right", label: "Centres · Three round (right)", hint: "The bottom centre is right; the other three need to go round. Turn the 3rd layer from the top once.", algs: ["3U"] },
      { id: "centres-left", label: "Centres · Three round (left)", hint: "As before, but round the other way.", algs: ["3U'"] },
      { id: "centres-swap", label: "Centres · Two pairs swapped", hint: "Every centre is wrong: two pairs need to swap.", algs: ["3U 3L'"] },
    ],
  };
}

function edges4(): Stage[] {
  const inner: AlgCase[] = [
    { id: "inner-round-a", label: "Inner edges · Three round (A)", hint: "Three middle edge pieces need to go round: on the front left edge, the back edge and the bottom left edge. Turn the whole pyraminx (and outer layers if you need to) so they sit where the picture's are; do the moves; undo those outer turns.", algs: ["3U 3L 3R' 3L 3R 3L' 3U' 3L'"] },
    { id: "inner-round-b", label: "Inner edges · Three round (B)", hint: "The same three pieces, the other way round.", algs: ["3L 3U 3L 3R' 3L' 3R 3L' 3U'"] },
    { id: "inner-flip", label: "Inner edges · Two flipped", hint: "Two middle edge pieces are in place but flipped. Hold them on the bottom front edge and the bottom right edge.", algs: [FLIP4] },
  ];
  const outer: AlgCase[] = [
    { id: "outer-round-a", label: "Outer edges · Three round (A)", hint: "Three outer edge pieces need to go round: near the top on the front left and front right edges, and near the back on the bottom left edge. Bring them there with outer turns, do the moves, undo the outer turns.", algs: ["2U 3L 2U' 3L'"] },
    { id: "outer-round-b", label: "Outer edges · Three round (B)", hint: "The same three, the other way round.", algs: ["3L 2U 3L' 2U'"] },
    { id: "outer-round-c", label: "Outer edges · Three round (C)", hint: "A different three: near the top on the front right and back edges, and near the left on the bottom front edge.", algs: ["2U 3R 2U' 3R'"] },
    { id: "outer-round-d", label: "Outer edges · Three round (D)", hint: "The same three, the other way round.", algs: ["3R 2U 3R' 2U'"] },
  ];
  const how = [
    "These moves only move the pieces in the picture: nothing you've finished gets broken.",
    "If your three pieces are somewhere else: turn the whole pyraminx, or turn outer layers (a corner with everything but its far layer) to bring them to the picture's places, do the moves, then turn those layers back.",
  ];
  return [
    {
      id: "inner", label: "Inner edges", title: "The middle edge pieces",
      looksLike: "Centres done; the middle piece of some edges is in the wrong place or flipped",
      goal: "Put the middle piece of each edge in place (Dan's videos: inner edges first).",
      picture: { setup: "3U 3L 3R' 3L 3R 3L' 3U' 3L'", view: "iso", mask: "full" }, modes: ["full"], caseMask: "full",
      ask: "Which picture is like your problem? Tap it.", tips: how, cases: inner,
    },
    {
      id: "outer", label: "Outer edges", title: "The outer edge pieces",
      looksLike: "Middle edge pieces done; some outer edge pieces are in the wrong place",
      goal: "Put the outer pieces of each edge in place, three at a time. Then it's solved.",
      picture: { setup: "2U 3L 2U' 3L'", view: "iso", mask: "full" }, modes: ["full"], caseMask: "full",
      ask: "Which picture is like your problem? Tap it.",
      tips: [...how, "Outer edge pieces never flip in place: if one looks flipped, it's in the wrong place."],
      cases: outer,
    },
  ];
}

// ---------- 5 layers (the Professor), in the order of Dan's videos ----------
// Pieces: tips; middles (3 colours, under the tips); on each edge a middle
// piece ("inner edge") and two outer pieces next to it ("outer edges"); next
// to those, inside the sides, two-colour "2nd-layer edges"; one centre
// triangle in the middle of each side and three more centre triangles around it.
// The videos do the edges first and the centres last; the middles come first
// here because they decide each side's colour (then the side centre, which
// only a whole inner layer can move).

const HOW = [
  "These moves only move the pieces in the picture: nothing you've finished gets broken.",
  "If your pieces are somewhere else: turn the whole pyraminx, or turn outer layers (a corner with everything but its far layer) to bring them to the picture's places, do the moves, then turn those layers back.",
];
const fullStage = (id: string, label: string, title: string, looksLike: string, goal: string, tipsExtra: string[], cases: AlgCase[]): Stage => ({
  id, label, title, looksLike, goal,
  picture: { setup: cases[0].algs[0], view: "iso", mask: "full" }, modes: ["full"], caseMask: "full",
  ask: "Which picture is like your problem? Tap it.", tips: [...HOW, ...tipsExtra], cases,
});

function professor(): Stage[] {
  const N = 5;
  const sideCentre: Stage = {
    id: "side-centres", label: "Side centres", title: "The centre of each side",
    looksLike: "Middles done; the single triangle in the very middle of some sides is the wrong colour",
    goal: "Get the triangle in the very middle of each side to match its side.",
    picture: { setup: `${N - 1}U`, view: "iso", mask: "full" }, modes: ["full"], caseMask: "full",
    ask: "Find the side whose middle triangle is right (if any) and hold it at the bottom. Which picture is it like?",
    tips: ["Only the 4th layer from a corner moves these, three at a time. Other pieces get mixed up now — that's fine, they all come next."],
    cases: [
      { id: "side-centres-right", label: "Side centres · Three round (right)", hint: "The bottom one is right; the other three go round. Turn the 4th layer from the top once.", algs: [`${N - 1}U`] },
      { id: "side-centres-left", label: "Side centres · Three round (left)", hint: "As before, the other way.", algs: [`${N - 1}U'`] },
      { id: "side-centres-swap", label: "Side centres · Two pairs swapped", hint: "Every one is wrong: two pairs need to swap.", algs: [`${N - 1}U ${N - 1}L'`] },
    ],
  };
  return [
    { ...middles(), looksLike: "The three-colour pieces under the tips don't line up with each other" },
    sideCentre,
    fullStage("inner", "Inner edges", "Inner edges (video part 1)", "The piece in the middle of some edges is in the wrong place or flipped",
      "Put the middle piece of each edge in place.", [],
      [
        { id: "inner-round-a", label: "Inner edges · Three round (A)", hint: "Three middle edge pieces go round: on the front left, front right and bottom left edges.", algs: ["3U 3L 3U' 3L'"] },
        { id: "inner-round-b", label: "Inner edges · Three round (B)", hint: "The same three, the other way round.", algs: ["3L 3U 3L' 3U'"] },
        { id: "inner-flip", label: "Inner edges · Two flipped", hint: "Two middle edge pieces are in place but flipped. Hold them on the front left and bottom left edges.", algs: ["3U 3L' 3B 3L 3B' 3L 3U' 3L'"] },
      ]),
    fullStage("outer", "Outer edges", "Outer edges (video part 2)", "Inner edges done; some edge pieces next to them are in the wrong place",
      "Put the two pieces beside each inner edge in place, three at a time.", ["These pieces never flip in place: if one looks flipped, it's in the wrong place."],
      [
        { id: "outer-round-a", label: "Outer edges · Three round (A)", hint: "Three outer edge pieces go round: near the top on the front left and front right edges, and near the back on the bottom left edge.", algs: ["2U 4L 2U' 4L'"] },
        { id: "outer-round-b", label: "Outer edges · Three round (B)", hint: "The same three, the other way round.", algs: ["4L 2U 4L' 2U'"] },
        { id: "outer-round-c", label: "Outer edges · Three round (C)", hint: "A different three: near the top on the front right and back edges, and near the left on the bottom front edge.", algs: ["2U 4R 2U' 4R'"] },
        { id: "outer-round-d", label: "Outer edges · Three round (D)", hint: "The same three, the other way round.", algs: ["4R 2U 4R' 2U'"] },
      ]),
    fullStage("second", "2nd-layer edges", "2nd-layer edges (video part 3)", "Edges done; some two-colour pieces inside the sides (next to the edges) are wrong",
      "Put the two-colour pieces that sit just inside the sides in place, three at a time.", ["These moves may mix up the one-colour centre triangles — those come last."],
      [
        { id: "second-round-a", label: "2nd-layer edges · Three round (A)", hint: "Three of these pieces go round.", algs: ["3U 4L 3U' 4L'"] },
        { id: "second-round-b", label: "2nd-layer edges · Three round (B)", hint: "The same three, the other way round.", algs: ["4L 3U 4L' 3U'"] },
        { id: "second-round-c", label: "2nd-layer edges · Three round (C)", hint: "A different three (see the picture).", algs: ["3U 4R 3U' 4R'"] },
        { id: "second-round-d", label: "2nd-layer edges · Three round (D)", hint: "The same three, the other way round.", algs: ["4R 3U 4R' 3U'"] },
      ]),
    fullStage("centres", "Centres", "Centres (video parts 7–14)", "Everything else done; some one-colour triangles around the side centres are wrong",
      "Put the last one-colour triangles in place, three at a time.", [],
      [
        { id: "centres-round-a", label: "Centres · Three round (A)", hint: "Three centre triangles go round.", algs: ["4U 3L 4U' 4L 4U 3L' 4U' 4L'"] },
        { id: "centres-round-b", label: "Centres · Three round (B)", hint: "The same three, the other way round.", algs: ["4L 4U 3L 4U' 4L' 4U 3L' 4U'"] },
        { id: "centres-round-c", label: "Centres · Three round (C)", hint: "A different three.", algs: ["4U 4L 4U' 3L 4U 4L' 4U' 3L'"] },
      ]),
    { ...tips(), title: "Turn the tips (video part 6)", looksLike: "Everything solved except the little tips", picture: { setup: "1U 1R' 1B", view: "iso", mask: "full" }, caseMask: "full" },
  ];
}


// ---------- 6 and 7 layers: the same order as the 5-layer ----------
// Each group of pieces has one short "three round" move list (and its undo
// for the other way round; middle edge pieces also a "two flipped"). The
// lists below are the only thing to edit; the steps are built from them.

type Group = { name: string; alg: string; flip?: string };
const BIG: Record<6 | 7, { edges: Group[]; second: Group[]; centres: Group[] }> = {
  6: {
    edges: [
      { name: "Inner edges", alg: "3U 4L 3U' 4L'" },
      { name: "Outer edges", alg: "2U 5L 2U' 5L'" },
    ],
    second: [
      { name: "Middle 2nd-layer edges", alg: "4U 4L 4U' 4L'", flip: "4U 4L' 4B 4L 4B' 4L 4U' 4L'" },
      { name: "Outer 2nd-layer edges", alg: "3U 5L 3U' 5L'" },
    ],
    centres: [
      { name: "Centres by the corners", alg: "5U 3L 5U' 5L 5U 3L' 5U' 5L'" },
      { name: "Centres by the edges", alg: "5U 4L 5U' 5L 5U 4L' 5U' 5L'" },
      { name: "Centres in the middle", alg: "4U 4L 4U' 5L 4U 4L' 4U' 5L'" },
    ],
  },
  7: {
    edges: [
      { name: "Inner edges", alg: "4U 4L 4U' 4L'", flip: "4U 4L' 4B 4L 4B' 4L 4U' 4L'" },
      { name: "Middle edges", alg: "3U 5L 3U' 5L'" },
      { name: "Outer edges", alg: "2U 6L 2U' 6L'" },
    ],
    second: [
      { name: "Inner 2nd-layer edges", alg: "4U 5L 4U' 5L'" },
      { name: "Outer 2nd-layer edges", alg: "3U 6L 3U' 6L'" },
    ],
    centres: [
      { name: "Centres by the corners", alg: "6U 3L 6U' 6L 6U 3L' 6U' 6L'" },
      { name: "Centres by the edges", alg: "6U 4L 6U' 6L 6U 4L' 6U' 6L'" },
      { name: "Centres between (A)", alg: "4U 5L 4U' 6L 4U 5L' 4U' 6L'" },
      { name: "Centres between (B)", alg: "5U 4L 5U' 6L 5U 4L' 5U' 6L'" },
      { name: "Centres round the middle", alg: "5U 5L 5U' 6L 5U 5L' 5U' 6L'" },
    ],
  },
};

const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function groupCases(gs: Group[]): AlgCase[] {
  return gs.flatMap((g) => [
    { id: `${slug(g.name)}-round-a`, label: `${g.name} · Three round`, hint: `Three of these pieces go round (${g.name.toLowerCase()}).`, algs: [g.alg] },
    { id: `${slug(g.name)}-round-b`, label: `${g.name} · Three round, other way`, hint: "The same three, the other way round.", algs: [invertAlgP(g.alg)] },
    ...(g.flip ? [{ id: `${slug(g.name)}-flip`, label: `${g.name} · Two flipped (looks like parity)`, hint: "Two of these pieces are in their place but flipped. It looks like the parity on big cubes, but it's just this one move list.", algs: [g.flip] }] : []),
  ]);
}

function sideCentres(N: number): Stage {
  const k = Math.round((2 * N + 1) / 3); // the layer that holds the very middle triangle of each side
  return {
    id: "side-centres", label: "Side centres", title: "The centre of each side",
    looksLike: "Middles done; the single triangle in the very middle of some sides is the wrong colour",
    goal: "Get the triangle in the very middle of each side to match its side.",
    picture: { setup: `${k}U`, view: "iso", mask: "full" }, modes: ["full"], caseMask: "full",
    ask: "Find the side whose middle triangle is right (if any) and hold it at the bottom. Which picture is it like?",
    tips: [`Only the ${k}th layer from a corner moves these, three at a time. Other pieces get mixed up now — that's fine, they all come next.`],
    cases: [
      { id: "side-centres-right", label: "Side centres · Three round (right)", hint: `The bottom one is right; the other three go round. Turn the ${k}th layer from the top once.`, algs: [`${k}U`] },
      { id: "side-centres-left", label: "Side centres · Three round (left)", hint: "As before, the other way.", algs: [`${k}U'`] },
      { id: "side-centres-swap", label: "Side centres · Two pairs swapped", hint: "Every one is wrong: two pairs need to swap.", algs: [`${k}U ${k}L'`] },
    ],
  };
}

function bigOrder(N: 6 | 7): Stage[] {
  const t = BIG[N];
  return [
    { ...middles(), looksLike: "The three-colour pieces under the tips don't line up with each other" },
    ...(N % 2 ? [sideCentres(N)] : []),
    fullStage("edges", "Edges", "Edges (video parts 1–2)", "Some pieces on the edges are in the wrong place or flipped",
      "Put the pieces on each edge in place, from the middle of the edge outwards.", ["Pieces next to the middle of an edge never flip in place: if one looks flipped, it's in the wrong place."],
      groupCases(t.edges)),
    fullStage("second", "2nd-layer edges", "2nd-layer edges (video part 3)", "Edges done; some two-colour pieces inside the sides are wrong",
      "Put the two-colour pieces that sit inside the sides in place, three at a time.", ["These moves may mix up the one-colour centre triangles — those come last."],
      groupCases(t.second)),
    fullStage("centres", "Centres", "Centres (video parts 7–14)", "Everything else done; some one-colour triangles are wrong",
      "Put the one-colour triangles in place, three at a time.", [],
      groupCases(t.centres)),
    { ...tips(), title: "Turn the tips (video part 6)", looksLike: "Everything solved except the little tips", picture: { setup: "1U 1R' 1B", view: "iso", mask: "full" }, caseMask: "full" },
  ];
}

export function bigPyraminx(N: 4 | 5 | 6 | 7): Puzzle {
  if (N === 6 || N === 7) return {
    id: `pyraminx${N}`, name: `Pyraminx ${N} layers`, twisty: "pyraminx", shape: "pyraminx", size: N,
    method: "Middles, edges, centres (like Dan's 5-layer videos)", hasTwoLook: false, finish: "Solved! 🎉",
    stages: bigOrder(N),
  };
  if (N === 5) return {
    id: "pyraminx5", name: "Pyraminx 5 layers", twisty: "pyraminx", shape: "pyraminx", size: 5,
    method: "Middles, edges, centres (Dan's videos)", hasTwoLook: false, finish: "Solved! 🎉",
    stages: professor(),
  };
  return {
    id: `pyraminx${N}`,
    name: `Pyraminx ${N} layers`,
    twisty: "pyraminx",
    shape: "pyraminx",
    size: N,
    method: "Tips, middles, centres, edges",
    hasTwoLook: false,
    finish: "Solved! 🎉",
    stages: [tips(), middles(), centres4(), ...edges4()],
  };
}

export const pyraminx4 = bigPyraminx(4);
export const pyraminx5 = bigPyraminx(5);
export const pyraminx6 = bigPyraminx(6);
export const pyraminx7 = bigPyraminx(7);
