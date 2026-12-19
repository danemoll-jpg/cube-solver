// Square-1 (Round 10). Dan edits this file.
//
// METHOD: Dan's video, Tingman "HOW TO SOLVE A SQUARE-1 (Explained As Clearly As
// Possible!)" (read as text: its step list and moves, 2026-12-11):
//   1 cube shape (star → scallop/scallop → barrel/barrel → kite/kite → cube),
//   2a corners yellow up / white down, 2b edges the same,
//   3a corners into place (5 cases), 3b edges into place (the "magical" alg),
//   then the two-edge parity alg and the middle layer.
// Every move list is checked by our simulator (= cubing.js's Square-1, see
// src/cube/sq1.test.ts and src/data/sq1.test.ts). Notes on what differs from
// the video's list:
//   - The video's list leaves out the last "/" of the Adj/diag corner alg, and
//     has an extra "/" at the end of the middle-layer alg; fixed here (checked).
//   - Adj/solved and Diag/solved end with the top a quarter round: "(3,0)" added.
//   - The cube-shape moves, and the corner moves of step 2a (the video does
//     that step by feel), come from scripts/sq1-search.ts and src/cube/sq1.ts.
//
// Notation (WCA): (a,b) = turn the top a twelfths clockwise (looking at the top)
// and the bottom b twelfths clockwise (looking at the bottom); "/" = turn the
// right half over. Hold it with red in front: the colours are cubing.js's,
// which match the animation.
import { invertSq1 } from "../cube/sq1";
import type { Puzzle } from "./types";

const HOLD = "Hold it with the cut (dashed line) running from front to back, just left of the front edge, as in the pictures.";

export const square1: Puzzle = {
  id: "square1", name: "Square-1", twisty: "square1", shape: "square1", size: 3,
  method: "Tingman's beginner method", hasTwoLook: false, finish: "Solved! 🎉",
  stages: [
    {
      id: "shape", label: "Cube shape", title: "Get it into a cube",
      looksLike: "It isn't a cube shape",
      goal: "Get it back to a cube shape (colours don't matter yet).",
      picture: { setup: "/ (2,2) / (-1,-2) / (-3,-3) /", view: "iso", mask: "shape" },
      modes: ["full"], caseMask: "shape",
      ask: "Turn the top and bottom until one of these shapes matches yours exactly (cut line too). Tap it.",
      tips: [
        "First, by feel: get six corners into one layer (a star). Slice, turn, slice: move corners across until one layer has six. Hold it with the six on top.",
        "Then follow the chain: star → scallop/scallop → barrel/barrel → kite/kite → cube. Each picture's moves take it all the way to a cube (the star moves come from our own search, not the video).",
        "Only the shape matters here, so the pictures are grey.",
        HOLD,
      ],
      cases: [
        { id: "star-4", label: "Shape · Star, 4 and 4", hint: "Six corners on top (a star); the bottom's two corners have four edges on each side.", algs: ["/ (2,2) / (-1,-2) / (-3,-3) /"] },
        { id: "star-0", label: "Shape · Star, corners together", hint: "Six corners on top; the bottom's two corners are next to each other.", algs: ["/ (4,2) / (-1,-2) / (-3,-3) /"] },
        { id: "star-2", label: "Shape · Star, 2 and 6", hint: "Six corners on top; the bottom's corners have two edges on one side, six on the other.", algs: ["/ (-2,-4) / (1,-4) / (3,0) / (5,4)"] },
        { id: "star-3", label: "Shape · Star, 3 and 5", hint: "Six corners on top; the bottom's corners have three edges on one side, five on the other.", algs: ["/ (4,-4) / (3,4) / (4,-3) / (1,2) / (3,0) / (5,4)"] },
        { id: "star-1", label: "Shape · Star, 1 and 7", hint: "Six corners on top; the bottom's corners have one edge between them on one side.", algs: ["/ (4,-6) / (3,4) / (4,-3) / (1,2) / (3,0) / (5,4)"] },
        { id: "scallop", label: "Shape · Scallop / scallop", hint: "Both layers: four corners in a row, four edges in a row.", algs: ["/ (-1,-2) / (-3,-3) /"] },
        { id: "barrel", label: "Shape · Barrel / barrel", hint: "Both layers: two corners, two edges, two corners, two edges.", algs: ["/ (-3,-3) /"] },
        { id: "kite", label: "Shape · Kite / kite", hint: "Both layers look like a kite: one slice away from a cube.", algs: ["/"] },
      ],
    },
    {
      id: "corners-ud", label: "Corner colours", title: "Yellow corners up, white down",
      looksLike: "Cube shape; some white corners are on top",
      goal: "Get all four yellow corners on top and the four white ones on the bottom.",
      picture: { setup: "(0,-1) / (-3,0) / (0,1)", view: "iso", mask: "cud" },
      modes: ["full"], caseMask: "cud",
      ask: "How many white corners are on top? Turn top and bottom to match a picture, then tap it.",
      tips: [
        "In the video this step is done by feel; these moves do it too.",
        "Edges may go to the wrong layer: the next step fixes them.",
        "Three or four white corners on top: do the two-corner moves, then look again.",
        HOLD,
      ],
      cases: [
        { id: "corner-one", label: "Corners · One each", hint: "One white corner on top (hold it at the front left), one yellow corner on the bottom (front right).", algs: ["(0,-1) / (-3,0) / (0,1)"] },
        { id: "corner-two", label: "Corners · Two each", hint: "Two white corners on top (front left and back right), two yellow on the bottom (front right and back left).", algs: ["(0,-1) / (-2,-2) / (-1,0)"] },
      ],
    },
    {
      id: "edges-ud", label: "Edge colours", title: "Yellow edges up, white down",
      looksLike: "Corners done; some white edges are on top",
      goal: "Make the top all yellow and the bottom all white.",
      picture: { setup: "(1,0) / (-1,-1) / (0,1)", view: "iso", mask: "ud" },
      modes: ["full"], caseMask: "ud",
      ask: "Turn top and bottom so the wrong edges sit where the picture's are, then tap it.",
      tips: ["Corners may swap places on the way: that's fine, the colours stay right.", HOLD],
      cases: [
        { id: "edge-one", label: "Edges · One each (EO swap)", hint: "One white edge on top (at the back), one yellow edge on the bottom (at the front).", algs: ["(0,-1) / (-3,0) / (4,1) / (-4,-1) / (3,0) / (0,1)"] },
        { id: "edge-two", label: "Edges · Two each (M2)", hint: "Two white edges on top (front and back), two yellow on the bottom (front and back).", algs: ["(1,0) / (-1,-1) / (0,1)"] },
      ],
    },
    {
      id: "cp", label: "CP", title: "Corners into place",
      looksLike: "Top all yellow, bottom all white; corners in the wrong places",
      goal: "Put the corners in their places on both layers (edges can stay wrong).",
      picture: { setup: "/ (3,-3) / (-3,3) /", view: "iso", mask: "cp" },
      modes: ["full"], caseMask: "cp",
      ask: "Each picture: top layer above, bottom layer below. Adj = two matching corners on one side (the arrow joins two corners side by side); diag = none match (the arrow goes across). Tap the one like yours.",
      tips: ["Adj: two corners on one side with the same colour, so two side-by-side corners need to swap. Diag: no side matches, two corners across need to swap. Done: all four corners in place.", "Labels: the first line is the top layer, the second the bottom one.", HOLD],
      cases: [
        { id: "adj-adj", label: "CP · adj\nadj", hint: "Matching corners (adj) on both layers: hold both at the back.", algs: ["/ (-3,0) / (3,3) / (0,-3) /"] },
        { id: "diag-adj", label: "CP · adj\ndiag", hint: "Matching corners (adj) on the top layer: hold them on the left. The bottom has none.", algs: ["/ (0,3) / (0,-3) / (0,3) / (0,-3) /"] },
        { id: "adj-diag", label: "CP · diag\nadj", hint: "Matching corners (adj) on the bottom layer: hold them on the left. The top has none.", algs: ["/ (3,0) / (-3,0) / (3,0) / (-3,0) /"] },
        { id: "diag-diag", label: "CP · diag\ndiag", hint: "No matching corners (diag) on either layer.", algs: ["/ (3,-3) / (-3,3) /"] },
        { id: "adj-solved", label: "CP · adj\ndone", hint: "Matching corners (adj) on the top layer: hold them at the back. The bottom is done.", algs: ["/ (3,-3) / (3,0) / (-3,0) / (0,3) / (-3,0) / (3,0)"] },
        { id: "solved-adj", label: "CP · done\nadj", hint: "Matching corners (adj) on the bottom layer: hold them at the front. The top is done.", algs: ["/ (-3,3) / (0,3) / (0,-3) / (3,0) / (0,-3) / (0,3)"] },
        { id: "diag-solved", label: "CP · diag\ndone", hint: "No matching corners (diag) on the top layer; the bottom is done.", algs: ["/ (3,3) / (3,0) / (3,3) / (3,0) / (3,3) / (3,0)"] },
        { id: "solved-diag", label: "CP · done\ndiag", hint: "No matching corners (diag) on the bottom layer; the top is done.", algs: ["/ (3,3) / (0,3) / (3,3) / (0,3) / (3,3) / (0,3)"] },
      ],
    },
    {
      id: "ep", label: "EP", title: "Edges into place",
      looksLike: "Corners done; some edges in the wrong places",
      goal: "Put the edges in their places.",
      picture: { setup: "(1,0) / (0,3) / (-1,-1) / (1,-2) / (-1,0)", view: "iso", mask: "nomid" },
      modes: ["full"], caseMask: "nomid",
      ask: "Which picture is like yours? Tap it.",
      tips: [
        "The magical alg swaps two edges next to each other on top AND two on the bottom. Almost every case is solved by doing it a few times, turning the layers in between.",
        "If at the very end only two edges are swapped (and nothing fixes it): that's parity, the next step.",
        HOLD,
      ],
      cases: [
        { id: "adj-adj-edges", label: "EP · The magical adj/adj alg", hint: "Top: front and right edges swapped. Bottom: front and left edges swapped.", algs: ["(1,0) / (0,3) / (-1,-1) / (1,-2) / (-1,0)"] },
      ],
    },
    {
      id: "parity", label: "Parity", title: "Two edges swapped",
      looksLike: "Everything done except two edges swapped",
      goal: "Swap the last two edges (the long parity moves).",
      picture: { setup: "/ (-3,0) / (0,3) / (0,-3) / (0,3) / (2,0) / (0,2) / (-2,0) / (4,0) / (0,-2) / (0,2) / (-1,4) / (0,-3) / (0,3)", view: "iso", mask: "nomid" },
      modes: ["full"], caseMask: "nomid",
      ask: "Hold the two swapped edges at the front and right of the top. Tap the picture.",
      tips: ["It happens half the time; it isn't a mistake.", "The middle layer may come out turned: the next step fixes it."],
      cases: [
        { id: "parity-swap", label: "Parity · Two edges", hint: "Top front and top right edges swapped; everything else done.", algs: ["/ (-3,0) / (0,3) / (0,-3) / (0,3) / (2,0) / (0,2) / (-2,0) / (4,0) / (0,-2) / (0,2) / (-1,4) / (0,-3) / (0,3)"] },
      ],
    },
    {
      id: "middle", label: "Middle", title: "Fix the middle layer",
      looksLike: "Top and bottom done; the middle layer's right half is the wrong way round",
      goal: "Turn the middle layer's right half back (the equator flip).",
      picture: { setup: "/ (6,0) / (6,0) / (6,0)", view: "iso", mask: "full" },
      modes: ["full"],
      ask: "The bar under the picture is the middle layer seen from the front. Tap the picture if yours looks like it.",
      tips: ["If the middle is already right, you're done."],
      cases: [
        { id: "equator-flip", label: "Middle · Equator flip", hint: "The middle layer's right half shows the back colour at the front.", algs: ["/ (6,0) / (6,0) / (6,0)"] },
      ],
    },
  ],
};

// Each stage's own picture: its first case (the moves undone from a solved puzzle).
for (const st of square1.stages) st.picture.setup = invertSq1(st.cases![0].algs[0]);
