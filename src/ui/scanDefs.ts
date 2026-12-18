// What each non-cube puzzle's camera scan needs (Round 12): its sides in the
// order shown, how each side looks, how to read it and which step it is.
import { PCOLOURS } from "../cube/drawP";
import type { Side } from "../cube/pyra";
import { findStepP3, findStepPN, layoutP, readPyra, SLOTSP, type ScansP } from "../read/pyraScan";
import type { Puzzle } from "../data/types";
import { COLOURS } from "../cube/draw";
import { isoSvgS } from "../cube/drawS";
import { faceOf, type State } from "../cube/sim";
import { applyAlgS } from "../cube/skewb";
import { skewb } from "../data/skewb";
import { findStepK, LAYOUT_K, readSkewb, SLOTS_K, type FoundK, type ReadingK, type ScansK, type SlotK } from "../read/skewbScan";
import type { ScanDef } from "./scanflowX";
import * as store from "../store";
import { layoutL, readLast, SLOTS_L, type ReadingL as ReadingL3, type SlotL } from "../read/cubeLast";
import { findStep, routeFor } from "../read/stage";
import { findStep2, routeFor2 } from "../read/stage2";
import { noteFor } from "./scanflow";
import { noteFor2 } from "./scanflow2";
import { findStepSq1, firstIndexSq, layoutSq, readSq1, SLOTS_SQ, type ColSq, type ReadingSq, type ScansSq, type SlotSq } from "../read/sq1Scan";
import { findStepLast, geoLast, readMinxLast, type ReadingL } from "../read/minxLast";
import { cellsPerSide, findStepMega, findStepMinxN, layoutM, readMinx, SLOT_IDS, type ReadingM, type ScansM } from "../read/minxScan";

const PYRA_ASK: Record<string, string> = {
  front: "Hold it with a <b>tip pointing up</b> and show me the side facing you, straight on.",
  right: "Turn the whole pyraminx <b>a third of a turn to the left</b> (tip still up). Show me the new side facing you.",
  left: "Turn it <b>a third to the left again</b>. Show me the side facing you.",
  bottom: "Turn it a third to the left once more (the first side is back in front). Then <b>tip it backwards</b>, top going away from you, until the <b>bottom</b> faces the camera, pointing down.",
};
const STEP_TEXT: Record<string, string> = {
  tips: "Your next step: <b>the tips</b>. Turn each little tip until it matches the colours under it.",
  middles: "The tips are done ✓. Next: <b>the middles</b> (the three-colour pieces under the tips).",
  bottom: "Tips and middles done ✓. Next: <b>the bottom layer</b>. Hold it with the yellow side on the bottom.",
  last: "The bottom layer is done ✓. Next: <b>the last three edges</b> on top.",
};

export function pyraDef(p: Puzzle, N: number): ScanDef {
  const pid = p.id;
  return {
    pid, noun: "pyraminx", slots: SLOTSP,
    slotName: { front: "First side", right: "Second side", left: "Third side", bottom: "Bottom" },
    layout: (slot) => layoutP(slot as never, N),
    index: (slot, k) => SLOTSP.indexOf(slot as never) * N * N + k,
    ask: (slot, redo) => (redo ? `Hold it the same way as before for this side. ${PYRA_ASK[slot]}` : PYRA_ASK[slot]),
    read: (scans, fixed) => readPyra(scans as ScansP, N, fixed as Record<number, Side>),
    palette: { F: PCOLOURS.F, L: PCOLOURS.L, R: PCOLOURS.R, D: PCOLOURS.D },
    step: (r) => {
      const st = (r as ReturnType<typeof readPyra>).state;
      const f = N === 3 ? findStepP3(st) : findStepPN(st, N, p.stages);
      if (f.kind === "solved") return { route: `/${pid}/found`, text: "Your pyraminx is <b>solved</b> 🎉" };
      const stage = p.stages.find((x) => x.id === f.stage);
      const i = stage ? p.stages.indexOf(stage) : 0;
      const text = N === 3 ? STEP_TEXT[f.stage] ?? "" : `${i ? `${p.stages.slice(0, i).map((x) => x.title).join(", ")} done ✓. ` : ""}Your next step: <b>${(stage?.title ?? f.stage).toLowerCase()}</b>.`;
      return { route: `/${pid}/${f.stage}`, text };
    },
  };
}

// ---------- megaminx family (Round 13) ----------

const MINX_ASK = (noun: string, top = "grey", bottom = "white"): Record<string, string> => ({
  s0: `Hold it with the <b>${top} side on top</b> (${bottom} at the bottom). Look down on the ${top} side, straight on: the side facing you at the <b>bottom</b> of the picture.`,
  s1: `Now show me the <b>side facing you</b>, straight on, ${top} at the top.`,
  s2: `Turn the whole ${noun} <b>a fifth of a turn to the left</b> (${top} still on top). Show me the side facing you.`,
  s3: "A fifth to the left again. The side facing you.",
  s4: "A fifth to the left again.",
  s5: "One more fifth to the left.",
  s6: `Turn it over: <b>${bottom} on top</b>. Look down on the ${bottom} side, straight on: the side facing you at the <b>bottom</b> of the picture.`,
  s7: `Now show me the <b>side facing you</b>, ${bottom} at the top.`,
  s8: `A fifth to the left (${bottom} still on top). The side facing you.`,
  s9: "A fifth to the left again.",
  s10: "A fifth to the left again.",
  s11: "Last one: a fifth to the left.",
});
const MEGA_TEXT: Record<string, string> = {
  star: "Your next step: <b>the white star</b> (the white edges round the white middle).",
  corners: "The white star is done ✓. Next: <b>the white corners</b>.",
  edges2: "The white face is done ✓. Next: <b>the edges next to the white face</b>.",
  corners2: "Next: <b>the corners of the next ring</b>.",
  edges5: "Next: <b>the edges of the next ring</b>.",
  corners6: "Next: <b>the corners under the top</b>.",
  edges7: "Next: <b>the edges under the top</b>.",
  "star-top": "Everything under the grey face is done ✓. Next: <b>the grey star</b>.",
  "edges-top": "Grey star done ✓. Next: <b>put the grey edges in place</b>.",
  "corners-place": "Grey edges done ✓. Next: <b>put the grey corners in place</b>.",
  "corners-turn": "Grey corners in place ✓. Last step: <b>turn the grey corners</b>.",
};

export function minxDef(p: Puzzle): ScanDef {
  const pid = p.id, P = p.twisty, C = cellsPerSide(P), mega = P === "megaminx";
  // the megaminx is held grey on top; the bigger ones as cubing.js starts them, white on top
  const [top, bottom] = mega ? ["grey", "white"] : ["white", "grey"], Top = top[0].toUpperCase() + top.slice(1), Bottom = bottom[0].toUpperCase() + bottom.slice(1);
  const asks = MINX_ASK(p.name.toLowerCase(), top, bottom);
  const names: Record<string, string> = Object.fromEntries(SLOT_IDS.map((s, n) => [s, n === 0 ? `${Top} side` : n === 6 ? `${Bottom} side` : n < 6 ? `${Top} half, side ${n}` : `${Bottom} half, side ${n - 6}`]));
  return {
    pid, noun: p.name.toLowerCase(), slots: SLOT_IDS, slotName: names,
    layout: (slot) => layoutM(P, slot),
    index: (slot, k) => SLOT_IDS.indexOf(slot) * C + k,
    ask: (slot, redo) => (redo ? `Hold it the same way as before for this side. ${asks[slot]}` : asks[slot]),
    read: (scans, fixed) => readMinx(P, scans as ScansM, fixed),
    palette: (r) => Object.fromEntries(Object.entries((r as ReadingM).middleRgb ?? {}).map(([k, c]) => [k, `rgb(${c.join(",")})`])),
    step: (r) => {
      if (!mega) {
        const g = findStepMinxN(P, (r as ReadingM).state, p.stages);
        if (g.kind === "solved") return { route: `/${pid}/found`, text: `Your ${p.name.toLowerCase()} is <b>solved</b> 🎉` };
        const i = p.stages.findIndex((x) => x.id === g.stage), done = p.stages.slice(0, i).filter((x) => x.id !== "parity").map((x) => x.title);
        return { route: `/${pid}/${g.stage}`, text: `${done.length ? `${done.join(", ")} done ✓. ` : ""}Your next step: <b>${p.stages[i].title}</b>.` };
      }
      return megaStep(pid, p.name, findStepMega((r as ReadingM).state));
    },
    last: {
      lead: `Show me the <b>grey side</b> in one photo and I'll show you the next step. I take everything under it as done; if more is left, scan the whole ${p.name.toLowerCase()}.`,
      button: "Show me the grey side",
      slots: ["last"], slotName: { last: "Grey side and the five round it" },
      layout: () => geoLast(P).layout, index: (_s, k) => k,
      ask: () => `Hold it with the <b>grey side facing you</b>, any way round, and look straight down on it: the grey side in the middle and the five sides round it filling the outline.`,
      read: (scans, fixed) => readMinxLast(P, scans.last.samples, scans.last.uneven, fixed),
      palette: (r) => Object.fromEntries(Object.entries((r as ReadingL).middleRgb ?? {}).map(([k, c]) => [k, `rgb(${c.join(",")})`])),
      step: (r) => {
        const f = findStepLast(P, r as ReadingL, p.stages);
        if (f.kind === "below") return { route: `/${pid}/found`, text: `Not everything under the grey side is done (the red rings), so one photo isn't enough. <a href="#/${pid}/scan/all">Scan the whole ${p.name.toLowerCase()}</a>, or pick your step from pictures.` };
        if (f.kind === "own") {
          if (f.found.kind === "solved") return { route: `/${pid}/found`, text: `Your ${p.name.toLowerCase()} is <b>solved</b> 🎉` };
          const st = p.stages.find((x) => x.id === (f.found as { stage: string }).stage)!;
          return { route: `/${pid}/${st.id}`, text: `Your next step: <b>${st.title}</b>.` };
        }
        if (mega) return megaStep(pid, p.name, f.found);
        const m = megaStep("megaminx", p.name, f.found);
        return { route: m.route, text: `It's like a megaminx now, with everything under the grey side done ✓. ${m.text} <small>(The megaminx's steps: turn only the outer layers.)</small>` };
      },
    },
  };
}

function megaStep(pid: string, name: string, f: ReturnType<typeof findStepMega>): { route: string; text: string } {
  if (f.kind === "solved") return { route: `/${pid}/found`, text: `Your ${name.toLowerCase()} is <b>solved</b> 🎉` };
  if (f.kind === "turn-top") return { route: `/${pid}/found`, text: "Everything is done ✓: just <b>turn the grey top</b> until it lines up." };
  return { route: `/${pid}/${f.stage}`, text: MEGA_TEXT[f.stage] ?? "" };
}

// ---------- Square-1 (Round 13): cube shape only ----------
const SQ_ASK: Record<string, string> = {
  top: "This works when it's in <b>cube shape</b> (if it isn't, go back and pick your step by picture). Look down on the top, straight on, with a side facing you at the <b>bottom</b> of the picture.",
  front: "Now show me the <b>side facing you</b>, straight on, top up.",
  right: "Turn the whole puzzle <b>a quarter turn to the left</b> (top still up). Show me the side facing you.",
  back: "A quarter to the left again. The side facing you.",
  left: "A quarter to the left again.",
  bottom: "One more quarter to the left (the first side faces you again), then <b>tip it backwards</b> (top away from you) until the <b>bottom</b> faces the camera.",
};
const SQ_TEXT: Record<string, string> = {
  "corners-ud": "Your next step: <b>yellow corners up, white down</b>.",
  "edges-ud": "Corner colours done ✓. Next: <b>yellow edges up, white down</b>.",
  cp: "Top and bottom colours done ✓. Next: <b>corners into place</b>.",
  ep: "Corners done ✓. Next: <b>edges into place</b>.",
  parity: "Corners done ✓. Two edges are swapped: <b>the parity step</b>.",
  middle: "Everything but the middle is done ✓. Last step: <b>fix the middle layer</b>.",
};
export function sq1Def(p: Puzzle): ScanDef {
  const pid = p.id;
  return {
    pid, noun: "square-1", slots: [...SLOTS_SQ],
    slotName: { top: "Top", front: "Front side", right: "Right side", back: "Back side", left: "Left side", bottom: "Bottom" },
    layout: (slot) => layoutSq(slot as SlotSq),
    index: (slot, k) => firstIndexSq(slot as SlotSq) + k,
    ask: (slot, redo) => (redo ? `Hold it the same way as before for this side. ${SQ_ASK[slot]}` : SQ_ASK[slot]),
    read: (scans, fixed) => readSq1(scans as ScansSq, fixed as Record<number, ColSq>),
    palette: { Y: "#f4d03f", W: "#ffffff", R: "#d62828", O: "#f77f00", B: "#1d4ed8", G: "#16a34a" },
    step: (r) => {
      const f = findStepSq1((r as ReadingSq).state);
      if (f.kind === "solved") return { route: `/${pid}/found`, text: "Your square-1 is <b>solved</b> 🎉" };
      return { route: `/${pid}/${f.stage}`, text: SQ_TEXT[f.stage] ?? "" };
    },
  };
}

// ---------- Skewb (v6.5) ----------
const SKEWB_ASK: Record<string, string> = {
  top: "Hold it any way you like. Look down on the top, straight on, with a side facing you at the <b>bottom</b> of the picture.",
  front: "Now show me the <b>side facing you</b>, straight on, top still up.",
  right: "Turn the whole skewb <b>a quarter turn to the left</b> (top still up). Show me the side facing you.",
  back: "A quarter to the left again. The side facing you.",
  left: "A quarter to the left once more. The last side.",
};
const WORD_K: Record<string, string> = { U: "yellow", D: "white", F: "green", B: "blue", R: "orange", L: "red" };
/** What to say about a step, with the skewb drawn the way to hold it. */
export function skewbNote(f: FoundK, s: State): { route: string; text: string; extra?: string } {
  const held = applyAlgS(s, f.hold), extra = isoSvgS(held, "full", "top", 110);
  const colour = (pos: string, n: string) => WORD_K[faceOf(held.find((k) => k.pos.join() === pos && k.n.join() === n)!.homeN)];
  const other = " <small>The pictures below may show other colours: match the pattern.</small>";
  if (f.kind === "solved") return { route: "/skewb/found", text: "Your skewb is <b>solved</b> 🎉", extra };
  const white = `Hold it with the <b>white middle underneath</b>, turned like this picture.`;
  if (f.kind === "stuck") return { route: "/skewb/found", text: `${white} The white corner at the bottom front right is in the wrong place. Turn the half round the <b>top front right corner</b> once clockwise (F): that lifts it to the top. Then show me the skewb again.`, extra };
  const route = `/skewb/${f.stage}/c/${f.caseId}`;
  if (f.stage === "layer") {
    const goes = applyAlgS(held, skewb.stages[0].cases!.find((c) => c.id === f.caseId)!.algs[0]).filter((k) => k.pos.join() === "1,-1,1" && k.homeN[1] !== -1).map((k) => WORD_K[faceOf(k.homeN)]);
    return { route, text: `From your scan: ${f.done ? `${f.done} of 4 white corners are in.` : "start with the first white corner."} ${white} These moves put the <b>white–${goes.join("–")}</b> corner in at the bottom front right.${other}`, extra };
  }
  const done = { twist: "the white side is done ✓", top: "all the corners are done ✓", sides: "only the middles round the sides are left" }[f.stage];
  return { route, text: `From your scan: ${done}. Hold it with the <b>white side underneath</b> and the side whose bottom corners are <b>${colour("1,-1,1", "0,0,1")}</b> facing you (like this), then do the moves below.${other}`, extra };
}
export function skewbDef(p: Puzzle): ScanDef {
  return {
    pid: p.id, noun: "skewb", slots: [...SLOTS_K],
    slotName: { top: "Top", front: "Front side", right: "Right side", back: "Back side", left: "Left side" },
    layout: () => LAYOUT_K,
    index: (slot, k) => SLOTS_K.indexOf(slot as SlotK) * 5 + k,
    ask: (slot, redo) => (redo ? `Hold it the same way as before for this side. ${SKEWB_ASK[slot]}` : SKEWB_ASK[slot]),
    read: (scans, fixed) => readSkewb(scans as ScansK, fixed as Record<number, ColSq>),
    palette: { Y: COLOURS.U, W: COLOURS.D, R: COLOURS.L, O: COLOURS.R, B: COLOURS.B, G: COLOURS.F },
    step: (r) => { const s = (r as ReadingK).state; return skewbNote(findStepK(s), s); },
  };
}

// ---------- 3x3 and 2x2: the last layer from three photos (v6.7) ----------
const CUBE_ASK = (n: 2 | 3): Record<string, string> => ({
  top: `Hold the cube <b>yellow on top</b>${n === 2 ? " (white layer underneath)" : ""} and look straight down on it, with any side facing you at the <b>bottom</b> of the picture.`,
  front: "Now show me the <b>side facing you</b>, straight on, yellow still on top.",
  right: "Turn the whole cube <b>a quarter turn to the left</b> (yellow still on top). Show me the side facing you.",
});
export function cubeLastDef(n: 2 | 3): ScanDef {
  const pid = n === 3 ? "3x3" : "2x2", asks = CUBE_ASK(n), N = n * n;
  return {
    pid: `${pid}/last`, noun: "cube", slots: [...SLOTS_L],
    slotName: { top: "Top", front: "Side facing you", right: "Next side (a quarter to the left)" },
    layout: () => layoutL(n), index: (slot, k) => SLOTS_L.indexOf(slot as SlotL) * N + k,
    ask: (slot, redo) => (redo ? `Hold it the same way as before for this side. ${asks[slot]}` : asks[slot]),
    read: (scans, fixed) => readLast(n, scans, fixed as Record<number, ColSq>),
    palette: { Y: COLOURS.U, G: COLOURS.F, O: COLOURS.R, B: COLOURS.B, R: COLOURS.L, W: COLOURS.D },
    step: (r) => {
      const R = r as ReadingL3;
      if (R.below.length) return { route: `/${pid}/last/found`, text: `Not everything under the top is done (the red rings), so these photos aren't enough. <a href="#/${pid}/scan/new">Scan the whole cube</a>, or pick your step from pictures.` };
      if (n === 3) {
        const f = findStep(R.state, store.getMode("3x3"));
        return { route: ["solved", "turn-top", "f2l-stuck"].includes(f.kind) ? "/3x3/found" : routeFor(f), ...noteFor(f, R.state) };
      }
      const f = findStep2(R.state);
      return { route: routeFor2(f), ...noteFor2(f, R.state) };
    },
  };
}
