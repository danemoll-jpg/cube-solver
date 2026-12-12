// Pyraminx (3 layers), Round 7. Dan edits this file.
//
// METHOD — A GUESS: Dan learned the pyraminx family from Brent Richter's
// "Yuxin 5x5 Pyraminx" videos (they're about the 5-layer one). For the
// 3-layer one this is the common beginner method, layer first:
//   tips → middles → the yellow bottom layer → the last three edges.
// Every alg is checked sticker by sticker by our pyraminx simulator
// (src/cube/pyra.ts, tests in src/data/pyraminx.test.ts); the first alg of
// each case also makes its picture, so a picture can't disagree with its alg.
//
// Notation (WCA, same as the animation): U L R B turn a corner's two
// layers clockwise (looking at that corner from outside); u l r b turn only
// its tip; ' = the other way. Colours: front green, left red, right blue,
// bottom yellow. Pictures show the pyramid opened out flat: the front side
// in the middle, left and right sides beside it, the bottom below.
import type { Puzzle } from "./types";

export const pyraminx: Puzzle = {
  id: "pyraminx",
  name: "Pyraminx",
  twisty: "pyraminx",
  shape: "pyraminx",
  size: 3,
  method: "Tips, middles, bottom, last edges",
  hasTwoLook: false,
  finish: "Solved! 🎉",
  stages: [
    {
      id: "tips",
      label: "Tips",
      title: "Turn the tips",
      looksLike: "The little tips don't match the colours under them",
      goal: "Turn each tip so its colours match the middle piece under it.",
      picture: { setup: "u r' b", view: "iso", mask: "tips" },
      modes: ["full"],
      caseMask: "tips",
      ask: "Look at a tip. Which way does it need to turn? Tap it.",
      tips: ["Tips turn on their own and never get in the way: you can fix them first or last.", "Each tip matches the three-colour middle piece just under it."],
      cases: [
        { id: "tip-right", label: "Tip · Turn it right", hint: "Turn the top tip once clockwise (looking down at it).", algs: ["u"] },
        { id: "tip-left", label: "Tip · Turn it left", hint: "Turn the top tip once anticlockwise (looking down at it).", algs: ["u'"] },
      ],
    },
    {
      id: "middles",
      label: "Middles",
      title: "Line up the middles",
      looksLike: "Tips done; the three-colour middles don't line up with each other",
      goal: "Turn each corner (two layers) until its middle piece's colours match the other middles.",
      picture: { setup: "U R' L", view: "iso", mask: "middles" },
      modes: ["full"],
      caseMask: "middles",
      ask: "Look at the middle piece under the top tip. Which way does it need to turn? Tap it.",
      tips: ["The middles never move off their corners: each one only needs turning until its colours match the sides.", "Pick one middle as the guide; turn the other three to match it."],
      cases: [
        { id: "middle-right", label: "Middles · Turn the top right", hint: "Turn the top two layers once clockwise (looking down).", algs: ["U"] },
        { id: "middle-left", label: "Middles · Turn the top left", hint: "Turn the top two layers once anticlockwise (looking down).", algs: ["U'"] },
      ],
    },
    {
      id: "bottom",
      label: "Bottom layer",
      title: "Finish the yellow bottom",
      looksLike: "Tips and middles done; the yellow bottom side isn't finished",
      goal: "Put the three yellow edges into the bottom layer, one at a time.",
      picture: { setup: "R U R' U' L' U' L", view: "iso", mask: "bottom" },
      modes: ["full"],
      caseMask: "bottom",
      ask: "Hold yellow on the bottom, with the gap for the next edge at the front, at the bottom. Find that edge (yellow + the front colour). Where is it? Tap the picture.",
      tips: ["Hold yellow on the bottom. The gap is the front side's bottom edge.", "Find the edge with yellow and the front side's colour on it."],
      cases: [
        { id: "right-yellow-front", label: "Bottom · Top right, yellow facing you", hint: "The edge is between the top and the right corner, its yellow facing you.", algs: ["U R U' R'", "R' L R L'"] },
        { id: "right-yellow-side", label: "Bottom · Top right, yellow on the right side", hint: "The edge is between the top and the right corner, its yellow on the right side.", algs: ["L' U L U'"] },
        { id: "left-yellow-front", label: "Bottom · Top left, yellow facing you", hint: "The edge is between the top and the left corner, its yellow facing you.", algs: ["U' L' U L"] },
        { id: "left-yellow-side", label: "Bottom · Top left, yellow on the left side", hint: "The edge is between the top and the left corner, its yellow on the left side.", algs: ["R U' R' U"] },
        { id: "back-yellow-right", label: "Bottom · At the back, yellow on the right", hint: "The edge is at the back of the top (between the top and the back corner), its yellow on the right side.", algs: ["R U R' U'"] },
        { id: "back-yellow-left", label: "Bottom · At the back, yellow on the left", hint: "The edge is at the back of the top, its yellow on the left side.", algs: ["L' U' L U"] },
        { id: "flipped-in-place", label: "Bottom · In place but flipped", hint: "The edge is already in the gap but the wrong way round (yellow facing you).", algs: ["R U' R' L' U' L U'"] },
      ],
    },
    {
      id: "last",
      label: "Last edges",
      title: "The last three edges",
      looksLike: "Only the three top edges are wrong",
      goal: "Move the last three edges into place.",
      picture: { setup: "R U R' U R U R'", view: "iso", mask: "full" },
      modes: ["full"],
      caseMask: "full",
      ask: "Hold yellow on the bottom. Turn the whole pyraminx until one of these matches, then tap it.",
      tips: ["Turn the whole pyraminx (yellow stays on the bottom) until the picture matches: there are only five cases."],
      cases: [
        { id: "cycle-right", label: "Last edges · Three round (right)", hint: "No top edge is flipped; they need to go round: the front left one to the front right, that one to the back. (Our name.)", algs: ["R U R' U R U R'"] },
        { id: "cycle-left", label: "Last edges · Three round (left)", hint: "No top edge is flipped; they need to go round the other way: the front right one to the front left, that one to the back. (Our name.)", algs: ["R U' R' U' R U' R'"] },
        { id: "flip", label: "Last edges · Flip", hint: "The two front top edges are in place but flipped. Hold them at the front.", algs: ["R' L R L' U L' U' L"] },
        { id: "cycle-flip-a", label: "Last edges · Round and flipped (A)", hint: "The edges need to go round (the front right one to the front left, that one to the back) and two of them are flipped. (Our name.)", algs: ["R U B U' B' R'"] },
        { id: "cycle-flip-b", label: "Last edges · Round and flipped (B)", hint: "The edges need to go round the other way (the front left one to the front right, that one to the back) and two are flipped. (Our name.)", algs: ["R B U B' U' R'"] },
      ],
    },
  ],
};
