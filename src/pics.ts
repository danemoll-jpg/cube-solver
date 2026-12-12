// Every picture of a puzzle (moved out of main.ts in v5.3 so tests can draw them).
import { isoSvg, llSvg, type Mask as Mask3 } from "./cube/draw";
import { isoSvgN, llSvgN, type MaskN } from "./cube/drawN";
import { netSvgP, type MaskP } from "./cube/drawP";
import { netSvgM, type MaskM } from "./cube/drawM";
import { netSvgSq1, type MaskSq1 } from "./cube/drawSq1";
import { isoSvgS, netSvgS, type MaskS } from "./cube/drawS";
import { applyAlgS, caseStateS, solvedS } from "./cube/skewb";
import { applySq1, applySq2, invertSq1, solvedSq1 } from "./cube/sq1";
import { applyAlgM, caseStateM, solvedM } from "./cube/minx";
import { applyAlgP, caseStateP, solvedP } from "./cube/pyra";
import { applyAlgN, caseStateN, solvedN, type StateN } from "./cube/simN";
import { applyAlg, caseState, solved, type State } from "./cube/sim";
import type { AlgCase, Mask, Puzzle, Stage, View } from "./data/types";
import { doneFor } from "./data/progress";

export const small = (p: Puzzle) => p.size <= 3 && !p.shape?.match(/pyraminx|megaminx|square|skewb/);
export const skew = (p: Puzzle) => p.shape === "skewb";
const drawS = (s: State, view: View, mask: Mask, px: number) => (view === "ll" ? netSvgS(s, mask as MaskS, px * 1.15) : isoSvgS(s, mask as MaskS, view === "bottom" ? "bottom" : "top", px));
export const sq1 = (p: Puzzle) => p.shape === "square1" || p.shape === "square2";
export const sq2 = (p: Puzzle) => p.shape === "square2";
export const applySq = (p: Puzzle, alg: string) => (sq2(p) ? applySq2 : applySq1)(solvedSq1(), alg);
export const minx = (p: Puzzle) => p.shape === "megaminx";
export const pyra = (p: Puzzle) => p.shape === "pyraminx";
export function draw(p: Puzzle, s: State, view: View, mask: Mask, px: number) {
  const size = p.size as 2 | 3, m = mask as Mask3;
  if (view === "ll") return llSvg(s, size, m, px);
  if (view === "bottom") return llSvg(applyAlg(s, "z2"), size, m, px); // cube turned over, front still facing you
  return isoSvg(s, size, m, "top", px);
}
/** Big cubes (4x4–7x7): drawn from the big-cube simulator. */
export function drawBig(p: Puzzle, s: StateN, view: View, mask: Mask, px: number) {
  if (view === "bottom") return isoSvgN(applyAlgN(s, "z2", p.size), p.size, mask as MaskN, px); // turned over, front still at the front
  return view === "ll" ? llSvgN(s, p.size, mask as MaskN, px) : isoSvgN(s, p.size, mask as MaskN, px);
}
export const stagePic = (p: Puzzle, st: Stage, px = 96) =>
  skew(p) ? drawS(applyAlgS(solvedS(), st.picture.setup), st.picture.view, st.picture.mask, px) :
  sq1(p) ? netSvgSq1(applySq(p, st.picture.setup), st.picture.mask as MaskSq1, px * 1.7, sq2(p)) :
  minx(p) ? netSvgM(applyAlgM(solvedM(p.twisty), st.picture.setup, p.twisty), st.picture.mask as MaskM, px * 1.7, p.twisty) :
  pyra(p) ? netSvgP(applyAlgP(solvedP(p.size), st.picture.setup, p.size), p.size, st.picture.mask as MaskP, px * 1.15) :
  small(p)
    ? draw(p, applyAlg(solved(), st.picture.setup), st.picture.view, st.picture.mask, px)
    : drawBig(p, applyAlgN(solvedN(p.size), st.picture.setup, p.size), st.picture.view, st.picture.mask, px);
export const casePic = (p: Puzzle, st: Stage, c: AlgCase, px = 96, mask?: Mask) =>
  skew(p) ? drawS(caseStateS(c.algs[0]), st.caseView ?? "iso", mask ?? st.caseMask ?? "full", px) :
  sq1(p) ? netSvgSq1(applySq(p, invertSq1(c.algs[0])), (mask ?? st.caseMask ?? "full") as MaskSq1, px * 1.7, sq2(p)) :
  minx(p) ? netSvgM(caseStateM(c.algs[0], p.twisty), (mask ?? st.caseMask ?? "full") as MaskM, px * 1.7, p.twisty) :
  pyra(p) ? netSvgP(caseStateP(c.algs[0], p.size), p.size, (mask ?? st.caseMask ?? "full") as MaskP, px * 1.15) :
  small(p)
    ? draw(p, caseState(c.algs[0]), st.caseView ?? "ll", mask ?? st.caseMask ?? "full", px)
    : drawBig(p, caseStateN(c.algs[0], p.size), st.caseView ?? "ll", mask ?? st.caseMask ?? "full", px);
/** A solved puzzle, for the home screen. */
export const solvedPic = (p: Puzzle, px: number) => (skew(p) ? isoSvgS(solvedS(), "full", "top", px) : sq1(p) ? netSvgSq1(solvedSq1(), "full", px * 1.3, sq2(p)) : minx(p) ? netSvgM(solvedM(p.twisty), "full", px * 1.3, p.twisty) : pyra(p) ? netSvgP(solvedP(p.size), p.size, "full", px) : small(p) ? isoSvg(solved(), p.size as 2 | 3, "full", "top", px) : isoSvgN(solvedN(p.size), p.size, "full", px));


// ---------- "where are you?" pictures (v5.3) ----------
// Dan: "little complicated to decide where we are based on the descriptions".
// Each step is drawn as the solved puzzle with only what is already done in
// colour and the rest grey. What's done is worked out from the simulator: a
// sticker is grey if any move list of this step or a later one changes it
// (later steps never undo earlier ones, so whatever none of them touches is
// already done). Cubes get two views, from above and from below, so the white
// side shows too. Stages can set it by hand (picture.done) or keep their
// example picture (picture.keep).

/** The grey each drawing uses for "doesn't matter / not done yet". */
const greyOf = (p: Puzzle) => (minx(p) ? "#334155" : pyra(p) || sq1(p) ? "#9aa0a6" : "#9ca3af");
type Drawer = (alg: string, mask: Mask) => string;
/** Ways to draw the puzzle after some moves from solved: one per view. */
export function viewsOf(p: Puzzle, px: number): Drawer[] {
  if (skew(p)) return (["top", "bottom"] as const).map((v): Drawer => (a, m) => isoSvgS(applyAlgS(solvedS(), a), m as MaskS, v, px));
  if (sq1(p)) return [(a, m) => netSvgSq1(applySq(p, a), m as MaskSq1, px * 1.7, sq2(p))];
  if (minx(p)) return [(a, m) => netSvgM(applyAlgM(solvedM(p.twisty), a, p.twisty), m as MaskM, px * 1.7, p.twisty)];
  if (pyra(p)) return [(a, m) => netSvgP(applyAlgP(solvedP(p.size), a, p.size), p.size, m as MaskP, px * 1.15)];
  if (small(p)) {
    const size = p.size as 2 | 3;
    return [(a, m) => isoSvg(applyAlg(solved(), a), size, m as Mask3, "top", px), (a, m) => isoSvg(applyAlg(solved(), a), size, m as Mask3, "bottom", px)];
  }
  return [(a, m) => drawBig(p, applyAlgN(solvedN(p.size), a, p.size), "iso", m, px), (a, m) => drawBig(p, applyAlgN(solvedN(p.size), a, p.size), "bottom", m, px)];
}

const TAG = /<(polygon|rect)\b[^>]*?\/>/g;
const keyOf = (tag: string) => tag.match(/points="([^"]*)"/)?.[1] ?? (tag.match(/ x="([^"]*)" y="([^"]*)" width="([^"]*)"/)?.slice(1).join(",") ?? "");
const fillOf = (tag: string) => tag.match(/fill="([^"]*)"/)?.[1] ?? "";
/** Every shape of a picture: where it is → its colour. */
export function fillsOf(svg: string): Map<string, string> {
  const m = new Map<string, string>();
  for (const t of svg.match(TAG) ?? []) { const k = keyOf(t); if (!m.has(k)) m.set(k, fillOf(t)); }
  return m;
}

const cache = new Map<string, Set<string>[]>();
/** For each view: the shapes any move list of these stages changes (from solved; each list also tried inside each pair of turns). */
function changedBy(p: Puzzle, stages: Stage[], views: Drawer[], conj: [string, string][], tag: string): Set<string>[] {
  const id = `${p.id}|${tag}|${stages.map((s) => s.id).join(",")}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const out = views.map((draw) => {
    const base = fillsOf(draw("", "full")), set = new Set<string>();
    for (const st of stages) for (const c of st.cases ?? []) for (const [pre, post] of conj) {
      const now = fillsOf(draw(`${pre} ${c.algs[0]} ${post}`.trim(), "full"));
      for (const [k, f] of base) if (now.get(k) !== f) set.add(k);
    }
    return set;
  });
  cache.set(id, out);
  return out;
}
/** Replace the colour of these shapes with grey. */
function greyed(svg: string, keys: Set<string>, grey: string): string {
  return svg.replace(TAG, (t) => {
    if (!keys.has(keyOf(t))) return t;
    const f = fillOf(t);
    return t.split(`"${f}"`).join(`"${grey}"`); // fill (and a stroke drawn in the same colour)
  });
}

/** The pictures (one per view) of the puzzle at this step: done in colour, the rest grey (src/data/progress.ts). */
export function progressSvgs(p: Puzzle, stages: Stage[], st: Stage, px = 96): string[] {
  const done = doneFor(p, stages, st);
  if (!done || done === "keep") return [stagePic(p, st, px)];
  const views = viewsOf(p, px);
  if (typeof done === "string") return views.map((d) => d("", done));
  const later = stages.slice(stages.indexOf(st)).filter((x) => doneFor(p, stages, x) !== "keep"); // (a kept step's moves may break things on the way)
  const changed = changedBy(p, later, views, done.conj, "v" + px);
  return views.map((d, i) => greyed(d("", "full"), changed[i], greyOf(p)));
}
