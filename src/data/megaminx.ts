// Megaminx, 3 layers (Round 9). Dan edits this file.
//
// METHOD: beginner, in the order of J Perm's "How to Solve a Megaminx!
// [Beginner Tutorial]" (the video Dan learned from): white star, white
// corners, then the rest of the puzzle ring by ring with 3x3-style inserts,
// then the last (grey) face: star, edges, corners in place, corners turned.
// Hold: white on the bottom, grey on top (cubing.js "x2"; its colours).
// Every alg is checked by our simulator (= cubing.js's own pieces):
// src/data/megaminx.test.ts. Algs found with scripts/minx-search.ts.
//
// Notation (cubing.js): U top, F front, R / L the upper sides right / left of
// F, BR / BL the back ones. Lower sides: FR (under F and R), FL (under F and
// L), DR (under R and BR), DL, B; D bottom. "R" = a fifth clockwise (looking
// at that side), "R2" = two fifths, "R'" / "R2'" the other way.
import type { AlgCase, Puzzle, Stage } from "./types";

const STUCK = "If the piece is stuck in the wrong place below: do any of these move lists to bring it up, then look again.";
const TOP = "Turn the top (U) first until the piece sits where the picture shows it.";

function st(id: string, label: string, title: string, step: number, looksLike: string, goal: string, tips: string[], cases: AlgCase[]): Stage {
  return {
    id, label, title, looksLike, goal,
    picture: { setup: cases[0].algs[0], view: "iso", mask: `m${step}` }, modes: ["full"], caseMask: `m${step}`,
    ask: "Which picture is like your puzzle? Tap it.", tips, cases,
  };
}

const TWIST = "R' FR' R FR";
export const megaminx: Puzzle = {
  id: "megaminx",
  name: "Megaminx",
  twisty: "megaminx",
  shape: "megaminx",
  size: 3,
  method: "Beginner (J Perm's video)",
  hasTwoLook: false,
  finish: "Solved! 🎉",
  stages: [
    st("star", "Star", "White star", 1,
      "The white edges around the white middle aren't all in",
      "Make a white star: the five white edges around the white middle, each matching the side above it.",
      ["Pictures show the white face at the bottom right; the piece goes to the front-right edge of it.", STUCK],
      [
        { id: "star-top-a", label: "Star · Edge on top (A)", hint: "The white edge is on the top, at the front, white facing front.", algs: ["F2 FR2'"] },
        { id: "star-top-b", label: "Star · Edge on top (B)", hint: "On the top at the front, white facing up.", algs: ["F R' FR2"] },
        { id: "star-side-a", label: "Star · Edge between front and right (A)", hint: "The white edge sits between the front and right sides, white on the front.", algs: ["F FR2'"] },
        { id: "star-side-b", label: "Star · Edge between front and right (B)", hint: "Between the front and right sides, white on the right side.", algs: ["R' FR2"] },
        { id: "star-flipped", label: "Star · In place but flipped", hint: "The edge is in its place with white facing out.", algs: ["FR2' R F FR2'"] },
      ]),
    st("corners", "White corners", "White corners", 2,
      "White star done; some white corners aren't in",
      "Put the five white corners in, so the whole white face is done.",
      ["The corner goes to the front-right corner of the white face (under the right side).", STUCK],
      [
        { id: "corner-above-a", label: "Corners · Above its place (A)", hint: "The corner is right above its place, white on the lower front-right side (FR).", algs: ["FR' R' FR"] },
        { id: "corner-above-b", label: "Corners · Above its place (B)", hint: "Above its place, white on the lower right side (DR).", algs: ["DR R DR'"] },
        { id: "corner-above-c", label: "Corners · Above its place, white on the right side", hint: "Above its place, white on the upper right side (R).", algs: ["R' DR2' FR DR2 FR'"] },
        { id: "corner-top-a", label: "Corners · On top (A)", hint: "On the top face, front right, white facing front.", algs: ["FR' R2' FR"] },
        { id: "corner-top-b", label: "Corners · On top (B)", hint: "On the top face, front right, white facing up.", algs: ["DR R2' DR'"] },
        { id: "corner-twisted-a", label: "Corners · In place, twisted (A)", hint: "In its place but turned.", algs: ["FR' R2' U R2' FR"] },
        { id: "corner-twisted-b", label: "Corners · In place, twisted (B)", hint: "In its place, turned the other way.", algs: ["FR' R2 U' R2 FR"] },
      ]),
    st("edges2", "2nd-layer edges", "Edges next to the white face", 3,
      "White face done; some edges between two lower sides are wrong",
      "Put in the five edges that stand between two sides next to the white face.",
      ["The edge goes between the front-right and right-bottom sides; it comes from the right side (R).", "Turn R first until the edge is where the picture shows it.", STUCK],
      [
        { id: "e2-front-a", label: "2nd-layer edges · From the front (A)", hint: "The edge is between the front and the right side.", algs: ["FR' DR' R' DR FR"] },
        { id: "e2-front-b", label: "2nd-layer edges · From the front (B)", hint: "Same place, the other way round.", algs: ["DR FR R2' FR' DR'"] },
        { id: "e2-back-a", label: "2nd-layer edges · From the back (A)", hint: "The edge is between the right side and the back-right side.", algs: ["FR' DR' R2 DR FR"] },
        { id: "e2-back-b", label: "2nd-layer edges · From the back (B)", hint: "Same place, the other way round.", algs: ["DR FR R FR' DR'"] },
      ]),
    st("corners2", "Next corners", "Corners of the next ring", 4,
      "Some corners touching two lower sides (and one upper side) are wrong",
      "Put in the five corners that touch two lower sides: they sit on the upper sides, so one turn of that side often does it.",
      ["Only the upper side (R) moves; the edges around it don't matter yet.", TOP],
      [
        { id: "c4-right", label: "Next corners · One turn right", hint: "The corner is on the right side (R), at its lower back.", algs: ["R"] },
        { id: "c4-left", label: "Next corners · One turn left", hint: "The corner is on the right side (R), at its front.", algs: ["R'"] },
        { id: "c4-top-a", label: "Next corners · From the top (A)", hint: "The corner is on top, front right.", algs: ["R2'"] },
        { id: "c4-top-b", label: "Next corners · From the top (B)", hint: "On top, back right.", algs: ["R2"] },
        { id: "c4-turned-a", label: "Next corners · Turned wrong (A)", hint: "On the right side (R), at its lower back, but turned: take it up and back.", algs: ["R' U R2'"] },
        { id: "c4-turned-b", label: "Next corners · Turned wrong (B)", hint: "On the right side (R), at its front, but turned.", algs: ["R2 U R2'"] },
      ]),
    st("edges5", "Next edges", "Edges of the next ring", 5,
      "Next corners done; some edges between a lower side and an upper side are wrong",
      "Put in the ten edges between the lower and upper sides, from the top.",
      ["The edge goes into the right side (R), on its left or right.", TOP, STUCK],
      [
        { id: "e5-left-a", label: "Next edges · Into the left of R (A)", hint: "Edge on top at the front; it goes down the left of the right side.", algs: ["R2' U' R U R2"] },
        { id: "e5-left-b", label: "Next edges · Into the left of R (B)", hint: "Edge on top at the back right, the other way round.", algs: ["R' BR' R BR R"] },
        { id: "e5-right-a", label: "Next edges · Into the right of R (A)", hint: "Edge on top at the back right; it goes down the right of the right side.", algs: ["R2 U R' U' R2'"] },
        { id: "e5-right-b", label: "Next edges · Into the right of R (B)", hint: "Edge on top at the front, the other way round.", algs: ["R F R' F' R'"] },
      ]),
    st("corners6", "Upper corners", "Corners under the top", 6,
      "Lower sides done; some corners between the front-right side and two upper sides are wrong",
      "Put in the five corners that touch one lower side and two upper sides, like the 3x3's first corners.",
      ["The corner goes between front (F) and right (R), just under the top.", TOP, STUCK],
      [
        { id: "c6-right", label: "Upper corners · Right insert", hint: "Corner on top, front right, the lower side's (FR) colour facing right.", algs: ["R U R'"] },
        { id: "c6-front", label: "Upper corners · Front insert", hint: "Corner on top, front right, the lower side's (FR) colour facing front.", algs: ["F' U' F"] },
        { id: "c6-far-right", label: "Upper corners · From the front left", hint: "Corner on top at the front left.", algs: ["R U' R'"] },
        { id: "c6-far-front", label: "Upper corners · From the back right", hint: "Corner on top at the back right.", algs: ["F' U F"] },
        { id: "c6-grey-out", label: "Upper corners · Lower colour facing up", hint: "Corner on top at the back right, the lower side's (FR) colour facing up.", algs: ["F' U2 F R U R'"] },
      ]),
    st("edges7", "Upper edges", "Edges under the top", 7,
      "Upper corners done; some edges between two upper sides are wrong",
      "Put in the five edges between two upper sides, like the 3x3's middle layer.",
      ["The edge goes between front (F) and right (R).", TOP, STUCK],
      [
        { id: "e7-right", label: "Upper edges · Into the right", hint: "Edge on top at the back right.", algs: ["F' U F U R U' R'"] },
        { id: "e7-left", label: "Upper edges · The other way", hint: "Edge on top at the left.", algs: ["R U' R' F R' F' R"] },
      ]),
    st("star-top", "Grey star", "Grey star", 9,
      "Everything done except the grey face; not all grey edges have grey on top",
      "Turn the grey edges so all five show grey on top (a star).",
      ["Corners don't matter yet. Hold the puzzle like the picture."],
      [
        { id: "gs-next", label: "Grey star · Two next to each other", hint: "Two edges next to each other aren't grey on top: hold them at the front and right.", algs: ["F U R U' R' F'"] },
        { id: "gs-apart", label: "Grey star · Two apart", hint: "Two edges apart aren't grey on top: hold them at the front and back right.", algs: ["F R U R' U' F'"] },
        { id: "gs-four", label: "Grey star · Four", hint: "Only one edge shows grey on top: hold it at the back left.", algs: ["F R U R' U' F' U2 F R U R' U' F'"] },
      ]),
    st("edges-top", "Grey edges", "Grey edges in place", 9,
      "Grey star done; the edges don't match the sides",
      "Swap the grey edges round until each matches its side.",
      ["Corners don't matter yet.", "If no picture fits, do either one and look again."],
      [
        // Dan's own (2026-12-17, from memory "R2 U2 R2' U R2 U2'"; the clean one is this, checked on cubing.js's megaminx): the case the app was missing
        { id: "ge-apart", label: "Grey edges · Three round, two done ones apart", hint: "Two edges are already right but not next to each other: hold them at the front and the back right. The other three (left, right and back left) go round.", algs: ["R2 U2 R2' U R2 U2 R2'"] },
        { id: "ge-apart-back", label: "Grey edges · Three round, apart, other way", hint: "Same hold, the two right ones at the front and the back right; the three go round the other way.", algs: ["R2 U2' R2' U' R2 U2' R2'"] },
        { id: "ge-sune", label: "Grey edges · Three round (Sune)", hint: "Three edges go round: right, back right and back left. Hold the two that are already right at the front and left.", algs: ["R U R' U R U2' R'"] },
        { id: "ge-antisune", label: "Grey edges · Three round, other way (Anti-Sune)", hint: "The same three go round the other way. Hold the two that are already right at the front and left.", algs: ["R U2 R' U' R U' R'"] },
      ]),
    st("corners-place", "Grey corners in place", "Grey corners in place", 9,
      "Grey edges done; some grey corners are in the wrong place (turned doesn't matter)",
      "Move the grey corners to their places; whether they're turned right doesn't matter yet.",
      ["A corner is in place when it has the right three colours, even if turned.", "If no picture fits, do one and look again."],
      [
        { id: "gc-right", label: "Grey corners · Three round", hint: "Three corners go round: front right, right back and the one at the very back.", algs: ["R U2' L' U2 R' U2' L U2"] },
        { id: "gc-left", label: "Grey corners · Three round, other way", hint: "The same three, the other way round.", algs: ["U2' L' U2 R U2' L U2 R'"] },
      ]),
    st("corners-turn", "Grey corners turned", "Turn the grey corners", 9,
      "Every grey corner is in place, some are turned",
      "Turn each grey corner so grey is on top.",
      [
        "Hold a turned corner at the front right of the top. Do the moves 2 or 4 times until its grey is on top.",
        "Then turn only the top (U) to bring the next turned corner to the front right, and do the same.",
        "The rest of the puzzle looks broken in between: don't worry, it comes back when the last corner is done.",
      ],
      [
        { id: "gt-twice", label: "Grey corners · Grey facing right (four-move trick ×2)", hint: "Do the four moves twice.", algs: ["R' FR' R FR R' FR' R FR"] },
        { id: "gt-four", label: "Grey corners · Grey facing front (four-move trick ×4)", hint: "Do the four moves four times.", algs: ["R' FR' R FR R' FR' R FR R' FR' R FR R' FR' R FR"] },
      ]),
  ],
};

// the overview picture for the last step: two corners turned, nothing else broken
const turn = megaminx.stages.find((x) => x.id === "corners-turn")!;
turn.picture = { ...turn.picture, setup: `${TWIST} ${TWIST} ${TWIST} ${TWIST} U ${TWIST} ${TWIST} U'` };
