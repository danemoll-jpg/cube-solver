// The bigger megaminxes (Round 9). Dan edits this file.
//
// METHOD: reduction, like the big cubes. First the centres (each side's
// centre pieces around its fixed middle), then pair the edges (the pieces
// along each edge must match the edge's middle piece), then solve it like a
// megaminx, turning only the outer layer of each side (an inner layer would
// break the centres: checked in minxN.test.ts). Every move list here only
// moves pieces of its own step (and, in the first step, pieces of later
// steps), checked by our simulator = cubing.js's own puzzle
// (src/data/minxN.test.ts). Move lists found with scripts/minx-comm.ts.
//
// Notation (cubing.js): R = the outer layer of the right side, 2R = the 2nd
// layer only, 3R = the 3rd; ' = the other way, 2 = two fifths. Faces as on the
// megaminx: U top, F front, R / L right / left of F, BR / BL at the back.
// Bigger ones start white on top, as the animation shows them.
import { invertAlgM } from "../cube/minx";
import type { AlgCase, Puzzle, Stage } from "./types";

type Group = { id: string; name: string; orbit: string; alg: string; what: string };

const HOW = [
  "These moves only move three of these pieces: the ones in the picture.",
  "If your three are somewhere else: first turn sides to bring them to the picture's places (for centres also 2nd layers, like 2R), do the moves, then turn those back.",
];

function groupStage(g: Group, looksLike: string, goal: string, extra: string[], show = g.orbit): Stage {
  const cases: AlgCase[] = [
    { id: `${g.id}-a`, label: `${g.name} · Three round`, hint: `Three ${g.what} go round.`, algs: [g.alg] },
    { id: `${g.id}-b`, label: `${g.name} · Three round, other way`, hint: "The same three, the other way round.", algs: [invertAlgM(g.alg)] },
  ];
  return {
    id: g.id, label: g.name, title: g.name, looksLike, goal,
    picture: { setup: g.alg, view: "iso", mask: `o:${show}` }, modes: ["full"], caseMask: `o:${g.orbit}`,
    ask: "Which picture is like your puzzle? Tap it.", tips: [...HOW, ...extra], cases,
  };
}

function likeMegaminx(): Stage {
  return {
    id: "like-megaminx", label: "Megaminx stage", title: "Solve it like a megaminx",
    looksLike: "Centres and edges done: it looks like a big megaminx",
    goal: `Now solve it like the megaminx: white star, white corners, the rings, then the grey face. Turn only the outer layer of a side (U, R…), never an inner one, or the centres break.`,
    picture: { setup: "R U F' L2 BR", view: "iso", mask: "full" }, modes: ["full"],
    link: { route: "/megaminx", text: "Open the megaminx steps" },
    tips: [
      "Each side's centre is now one big piece, and each edge (its middle piece with the pieces beside it) is one edge.",
      "Hold it grey on top, white at the bottom, like on the megaminx pages.",
    ],
  };
}

/** Gigaminx: 5 layers. */
export const gigaminx: Puzzle = {
  id: "gigaminx", name: "Gigaminx", twisty: "gigaminx", shape: "megaminx", size: 5,
  method: "Centres, edges, then like a megaminx", hasTwoLook: false, finish: "Solved! 🎉",
  stages: [
    groupStage({ id: "t-centres", name: "Centres at the middle's points", orbit: "CENTERS2", alg: "2R U 2R' U'", what: "centre pieces at the points of a side's middle (the star)" },
      "Some centre pieces at the points of a side's fixed middle (a star shape) are the wrong colour",
      "Make the five pieces at the points of each side's middle match it: a star of one colour.",
      ["These moves may mix up the other centre pieces and the edges — they come next."]),
    groupStage({ id: "x-centres", name: "Centres between the points", orbit: "CENTERS", alg: "U 2F U' 2L U 2F' U' 2L'", what: "centre pieces between the star's points" },
      "Stars done; some centre pieces between the star's points are wrong",
      "Finish each side's centre: the five pieces between the points of its star.", []),
    groupStage({ id: "edges", name: "Pair the edges", orbit: "EDGES", alg: "U F U' 2F U F' U' 2F'", what: "edge pieces beside the edges' middle pieces" },
      "Centres done; on some edges the pieces beside the middle piece don't match it",
      "Make each edge one colour pair all along: the two pieces beside each edge's middle piece must match it.",
      ["The middle piece of an edge doesn't have to be in its right place yet: just make the pieces beside it match it."], "EDGES,EDGES2,CENTERS,CENTERS2"),
    likeMegaminx(),
  ],
};

/** Teraminx: 7 layers (cubing.js draws it from its puzzle-geometry description). */
const c = (n: number, alg: string, what: string, looksLike: string, extra: string[] = []) =>
  groupStage({ id: `centres-${n}`, name: `Centres ${n} of 6`, orbit: n === 1 ? "CENTERS3" : n === 2 ? "CENTERS6" : n === 3 ? "CENTERS" : n === 4 ? "CENTERS2" : n === 5 ? "CENTERS4" : "CENTERS5", alg, what },
    looksLike, "Make these centre pieces (the coloured ones in the picture) match their side's middle.", extra);
const LATER = ["These moves may mix up the centre pieces of later steps and the edges — they come next."];
export const teraminx: Puzzle = {
  id: "teraminx", name: "Teraminx", twisty: "teraminx", shape: "megaminx", size: 7,
  method: "Centres, edges, then like a megaminx", hasTwoLook: false, finish: "Solved! 🎉",
  stages: [
    c(1, "2R U 2R' U'", "centre pieces of this group", "Some centre pieces of the first group (see the picture) are the wrong colour", LATER),
    c(2, "3R U 3R' U'", "centre pieces of this group", "Group 1 done; some of group 2 are wrong", LATER),
    c(3, "U 2R U' 2F U 2R' U' 2F'", "centre pieces of this group", "Groups 1–2 done; some of group 3 are wrong"),
    c(4, "U 2F U' 3F U 2F' U' 3F'", "centre pieces of this group", "Groups 1–3 done; some of group 4 are wrong"),
    c(5, "U 3F U' 2F U 3F' U' 2F'", "centre pieces of this group", "Groups 1–4 done; some of group 5 are wrong"),
    c(6, "U 3R U' 3F U 3R' U' 3F'", "centre pieces of this group", "Groups 1–5 done; some of group 6 are wrong"),
    groupStage({ id: "edges-inner", name: "Pair the edges (next to the middle)", orbit: "EDGES2", alg: "U F U' 3F U F' U' 3F'", what: "edge pieces right next to an edge's middle piece" },
      "Centres done; on some edges the pieces right next to the middle piece don't match it",
      "Make the two pieces right next to each edge's middle piece match it.",
      ["The middle piece of an edge doesn't have to be in its right place yet: just make the pieces beside it match it."], "EDGES2,EDGES3,CENTERS,CENTERS2,CENTERS3,CENTERS4,CENTERS5,CENTERS6"),
    groupStage({ id: "edges-outer", name: "Pair the edges (outer pieces)", orbit: "EDGES", alg: "U F U' 2F U F' U' 2F'", what: "outer edge pieces" },
      "Inner edge pieces done; some outer ones don't match",
      "Finish each edge: the outer pieces must match too.", [], "EDGES,EDGES2,EDGES3,CENTERS,CENTERS2,CENTERS3,CENTERS4,CENTERS5,CENTERS6"),
    likeMegaminx(),
  ],
};
