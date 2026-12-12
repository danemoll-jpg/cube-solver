// Skewb (v6.4). Dan edits this file.
//
// METHOD — A GUESS until Dan says how he solves it: the common beginner method, layer first:
//   white side (middle + four corners) → yellow corners up → yellow middle on top → the last four middles.
// After the white side everything is made of one move, the Sledgehammer ("UR' F UR F'": the same shape as
// the 3x3's R' F R F'), its reverse, and turning the whole skewb in between (y). Found with
// scripts/skewb-search.ts, checked sticker by sticker in skewb.test.ts (src/data). Another method = other stages here.
//
// Letters (the animation's): a turn takes half the skewb round one corner, a third of the way.
//   top corners: F = front right, UL = front left, UR = back right, U = back left
//   bottom corners: D = front right, L = front left, R = back right, B = back left
// Clockwise as you look at that corner; ' = the other way. y = the whole skewb, like turning a 3x3's top.
// Hold: yellow on top, white underneath, green in front, orange right.
import type { Puzzle } from "./types";

const S = "UR' F UR F'", H = "F UR' F' UR";

export const skewb: Puzzle = {
  id: "skewb",
  name: "Skewb",
  twisty: "skewb",
  shape: "skewb",
  size: 3,
  method: "White side first",
  hasTwoLook: false,
  finish: "Solved! 🎉",
  letters: "Each letter turns the half round one top corner: F = front right, UR = back right, UL = front left. Clockwise as you look at that corner; ' = the other way.",
  stages: [
    {
      id: "layer", label: "First layer", title: "White side",
      looksLike: "The white side isn't finished yet",
      goal: "Put the four white corners round the white middle, with their side colours matching each other.",
      picture: { setup: "F'", view: "iso", mask: "layer" },
      modes: ["full"], caseView: "iso", caseMask: "layer",
      ask: "White middle underneath, the gap for your next white corner at the front right. Where is that corner?",
      cases: [
        { id: "left-a", label: "White corner · Front left, white on the left", hint: "The corner is on top at the front left, its white on the left side. One turn drops it in.", algs: ["F'"] },
        { id: "right-a", label: "White corner · Back right, white at the back", hint: "The corner is on top at the back right, its white on the back side. One turn drops it in.", algs: ["F"] },
        { id: "left-b", label: "White corner · Front left, white facing you", hint: "The corner is on top at the front left, its white facing you.", algs: ["UL F' UL'"] },
        { id: "right-b", label: "White corner · Back right, white on the right", hint: "The corner is on top at the back right, its white on the right side.", algs: ["UR' F UR"] },
        { id: "left-up", label: "White corner · Front left, white up", hint: "The corner is on top at the front left, its white facing up.", algs: ["F UR' F UR"] },
        { id: "right-up", label: "White corner · Back right, white up", hint: "The corner is on top at the back right, its white facing up.", algs: ["F' UL F' UL'"] },
        { id: "in-right", label: "White corner · In its gap, white on the right", hint: "The corner is in its gap but twisted, its white on the right side.", algs: ["UR' F' UR F"] },
        { id: "in-front", label: "White corner · In its gap, white facing you", hint: "The corner is in its gap but twisted, its white facing you.", algs: ["F' UR' F UR"] },
      ],
      tips: [
        "Start: hold the white middle underneath. Any white corner can be the first one.",
        "Two white corners next to each other must show the same colour on the side they share.",
        "The letters: F turns the half round the top front right corner; UR the top back right corner; UL the top front left corner. Clockwise as you look at the corner; ' = the other way. Watch the animation once and it's clear.",
        "The white corner you need is in the bottom but in the wrong place? Hold that corner at the front right and turn F once: now it's on top.",
      ],
    },
    {
      id: "twist", label: "Top corners", title: "Yellow corners up",
      looksLike: "White side done; the top corners aren't all yellow on top",
      goal: "Make the four top corners show yellow on top. The middles don't matter yet.",
      picture: { setup: H, view: "ll", mask: "twist" },
      modes: ["full"], caseView: "ll", caseMask: "twist",
      ask: "White side underneath. Look only at the yellow on the four top corners (picture: top in the middle, front below). Turn the whole skewb until one matches.",
      cases: [
        { id: "one", label: "Top corners · One Sledgehammer", hint: "No yellow on top. Find the side with two yellows along its top edge and hold it at the back. The front corners' yellows face left and right.", algs: [S] },
        { id: "two", label: "Top corners · Two Sledgehammers", hint: "Two yellow corners up, across from each other: hold them at the back left and front right, so the front left corner's yellow faces you.", algs: [`${S} y ${S} y'`] },
      ],
    },
    {
      id: "top", label: "Yellow middle", title: "Yellow middle on top",
      looksLike: "All corners done; the yellow middle isn't on top",
      goal: "Bring the yellow middle to the top. The corners stay done.",
      picture: { setup: `y2 ${H} y2 ${H}`, view: "iso", mask: "yellow" },
      modes: ["full"], caseView: "ll", caseMask: "yellow",
      ask: "All corners are done. Turn the whole skewb until the yellow middle is where the picture shows it.",
      cases: [{ id: "up", label: "Yellow middle · Bring it up", hint: "Find the yellow middle on one of the sides. Hold that side on the left.", algs: [`${S} y2 ${S} y2`] }],
    },
    {
      id: "sides", label: "Last middles", title: "Last four middles",
      looksLike: "Only the middles round the sides are wrong",
      goal: "Put the last four middles on their sides.",
      picture: { setup: `${S} y2 ${H} y2 ${S}`, view: "iso", mask: "full" },
      modes: ["full"], caseView: "ll", caseMask: "full",
      ask: "Only the middles round the sides are left. Each middle belongs on the side whose corners have its colour. Which picture is it?",
      cases: [
        { id: "opposite", label: "Last middles · Opposite swap", hint: "Every middle has swapped with the one across from it. Hold it any way round.", algs: [`${S} y2 ${H} y2 ${S}`] },
        { id: "round-a", label: "Last middles · Three go round (A)", hint: "One side is already right: hold it on the left. The front's middle has the back side's colour.", algs: [`${S} y ${S} y2 ${S} y ${H}`] },
        { id: "round-b", label: "Last middles · Three go round (B)", hint: "One side is already right: hold it on the left. The front's middle has the right side's colour.", algs: [`${S} y' ${S} y2 ${S} y' ${H}`] },
        { id: "next-door", label: "Last middles · Neighbours swap", hint: "The middles have swapped in pairs of neighbours: hold it so front and left have swapped (and back and right).", algs: [`${S} y ${S} y' ${S} y ${H} y' ${S}`] },
      ],
    },
  ],
};
