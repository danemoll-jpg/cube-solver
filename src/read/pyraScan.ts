// Reading a pyraminx from four straight-on photos (Round 12; Dan: "I meant to
// be able to take the pic"). Any number of layers.
//
// The sides are known by the order shown: the front (a tip pointing up),
// then — turning the whole pyraminx a third of a turn to the left each time —
// the right side and the left side, then the bottom (tipped towards the
// camera, the edge that was at the front on top). All four sides are seen, so
// every sticker is read.
//
// Colours: each sticker named by its own look (yellow, green, blue, red),
// those groups become the references for a careful second reading (the same
// classifier as the cubes). The pieces are then fitted: the corner pieces
// (tips and the three-colour pieces under them) only turn in place; the
// others swap with pieces of their own kind. The puzzle may be held any way
// round (the fit tries all 12). As on the cubes a clearly read sticker is
// never overridden: if the clear stickers can't make a real pyraminx, the
// check screen shows red rings and offers a rescan.
import { applyAlgP, CORNER, kindP, layerOf, pieceOfP, sideTriangles, solvedP, SIDE_CORNERS, type Corner, type PState, type Side, type V3 } from "../cube/pyra";
import { CLEAR_P, makeFaceClassifier, seenCentre, type Kind } from "./classify";
import { median, type RGB } from "./colour";
import { hungarian } from "./fit";
import { makeLayout, type Layout, type Pt } from "./shapes";
import type { Face } from "../cube/sim";

export type SlotP = "front" | "right" | "left" | "bottom";
export const SLOTSP: SlotP[] = ["front", "right", "left", "bottom"];
const SIDE_OF: Record<SlotP, Side> = { front: "F", right: "R", left: "L", bottom: "D" };
export const SIDES: Side[] = ["F", "L", "R", "D"];
export interface ScanP { samples: RGB[]; uneven?: boolean[]; jpeg?: string; manual?: boolean }
export type ScansP = Partial<Record<SlotP, ScanP>>;

const sub = (a: number[], b: number[]) => a.map((v, i) => v - b[i]);
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const avg = (ps: number[][]) => [0, 1, 2].map((k) => ps.reduce((s, p) => s + p[k], 0) / ps.length);

export interface FaceletP { i: number; slot: SlotP; k: number; pos: V3; side: Side }

/** How each side looks to the camera: its small triangles in picture coordinates. */
function project(side: Side, N: number): { cells: Pt[][]; outline: Pt[]; pos: V3[] } {
  const cs = SIDE_CORNERS[side].map((c) => CORNER[c]);
  const mid = avg(cs);
  const normal = (() => { const v = cross(sub(cs[1], cs[0]), sub(cs[2], cs[0])); return dot(v, mid) < 0 ? v.map((x) => -x) : v; })();
  // up: towards the top tip (sides), or for the bottom towards its front edge (L–R)
  const upTo = side === "D" ? avg([CORNER.L, CORNER.R]) : CORNER.U;
  let up = sub(upTo, mid);
  const nn = Math.hypot(...normal), nu = normal.map((x) => x / nn);
  up = sub(up, nu.map((x) => x * dot(up, nu)));
  const ul = Math.hypot(...up); up = up.map((x) => x / ul);
  const right = cross(up, nu);
  const to2 = (p: number[]): Pt => { const d = sub(p, mid); return [dot(d, right), -dot(d, up)]; };
  const tris = sideTriangles(side, N);
  const cells = tris.map((t) => t.bary.map(([a, b, c]) => to2([0, 1, 2].map((k) => (a * cs[0][k] + b * cs[1][k] + c * cs[2][k]) / N))));
  return { cells, outline: cs.map(to2), pos: tris.map((t) => t.pos) };
}

const LAYOUTS = new Map<string, Layout>();
export function layoutP(slot: SlotP, N: number): Layout {
  const k = `${slot}${N}`;
  if (!LAYOUTS.has(k)) { const p = project(SIDE_OF[slot], N); LAYOUTS.set(k, makeLayout(p.cells, p.outline)); }
  return LAYOUTS.get(k)!;
}
const FACELETS = new Map<number, FaceletP[]>();
export function faceletsP(N: number): FaceletP[] {
  if (!FACELETS.has(N)) FACELETS.set(N, SLOTSP.flatMap((slot, si) => project(SIDE_OF[slot], N).pos.map((pos, k) => ({ i: si * N * N + k, slot, k, pos, side: SIDE_OF[slot] }))));
  return FACELETS.get(N)!;
}
const keyP = (pos: V3, side: Side) => `${pos.join(",")}|${side}`;

// ---------- colours ----------
/** The cube classifier's names for the pyraminx colours. */
const AS_CUBE: Record<Side, Face> = { D: "U", F: "F", R: "B", L: "L" };
const firstLook = (c: RGB, max: number): Side | null => {
  const s = seenCentre(c, max);
  return s === "yellow" ? "D" : s === "green" ? "F" : s === "blue" ? "R" : s === "warm" ? "L" : null;
};
export type ProbsP = Record<Side, number>[];

export interface ReadingP {
  N: number;
  samples: RGB[];
  kinds: Kind[];
  probs: ProbsP;
  /** the pyraminx as read (as held for the first photo) */
  state: PState;
  fitColours: Side[];
  shown: Side[];
  doubtful: number[];
  conflicts: number[];
  problem: null | "check" | "unreadable";
  rescan: SlotP[];
}

export function readPyra(scans: ScansP, N: number, fixed: Record<number, Side> = {}): ReadingP {
  if (SLOTSP.some((s) => !scans[s])) throw new Error("need all four sides");
  const F = faceletsP(N);
  const samples: RGB[] = [], sideMax: number[] = [], uneven: boolean[] = [];
  for (const f of F) {
    const sc = scans[f.slot]!;
    samples[f.i] = sc.samples[f.k];
    uneven[f.i] = !!sc.uneven?.[f.k];
    sideMax[f.i] = Math.max(...sc.samples.map((c) => Math.max(...c)));
  }
  const look = samples.map((c, i) => (uneven[i] ? null : firstLook(c, sideMax[i])));
  const refs: Partial<Record<Face, RGB>> = {};
  for (const s of SIDES) { const got = samples.filter((_, i) => look[i] === s); if (got.length) refs[AS_CUBE[s]] = median(got); }
  const cls = makeFaceClassifier({ U: [238, 205, 12], F: [55, 165, 60], B: [35, 95, 150], L: [228, 52, 38], ...refs });
  const kinds = samples.map((c, i) => cls.kind(c, sideMax[i], uneven[i]));
  const probs: ProbsP = samples.map((c, i) => {
    if (fixed[i]) return Object.fromEntries(SIDES.map((s) => [s, s === fixed[i] ? 1 : 0])) as Record<Side, number>;
    const q = cls.probs(c, sideMax[i], uneven[i]);
    const tot = SIDES.reduce((a, s) => a + q[AS_CUBE[s]], 0);
    return Object.fromEntries(SIDES.map((s) => [s, q[AS_CUBE[s]] / tot])) as Record<Side, number>;
  });
  const best = (q: Record<Side, number>) => SIDES.reduce((a, b) => (q[b] > q[a] ? b : a));
  const clear = probs.map((q, i) => !!fixed[i] || (kinds[i] !== "bad" && q[best(q)] >= CLEAR_P));
  const fit = fitPyra(probs, N);
  const read = probs.map(best);
  const conflicts = F.filter((f) => clear[f.i] && fit.colours[f.i] !== read[f.i]).map((f) => f.i);
  const unsure = F.filter((f) => !clear[f.i]).map((f) => f.i);
  const shown = F.map((f) => (clear[f.i] ? read[f.i] : fit.colours[f.i]));
  const doubtful = [...new Set([...unsure, ...conflicts])].sort((a, b) => a - b);
  const problem = conflicts.length ? "unreadable" : doubtful.length ? "check" : null;
  const rescan = [...new Set(doubtful.map((i) => F[i].slot))];
  return { N, samples, kinds, probs, state: fit.state, fitColours: fit.colours, shown, doubtful, conflicts, problem, rescan };
}

// ---------- the pieces ----------
interface Piece { id: string; sig: string; kind: string; places: { pos: V3; side: Side }[]; corner?: Corner; layer?: number }
const PIECES = new Map<number, Piece[]>();
/** Every piece of an N-layer pyraminx, with its sticker places (solved). */
export function piecesP(N: number): Piece[] {
  if (PIECES.has(N)) return PIECES.get(N)!;
  const by = new Map<string, Piece>();
  for (const k of solvedP(N)) {
    const id = pieceOfP(k.pos, N);
    if (!by.has(id)) {
      const kind = kindP(k.pos, N);
      const p: Piece = { id, sig: [...id].sort().join(""), kind, places: [] };
      if (kind === "tip" || kind === "middle") { const ci = [...id].findIndex((l) => l !== String(N)); p.corner = (["U", "L", "R", "B"] as Corner[])[ci]; p.layer = +id[ci]; }
      by.set(id, p);
    }
    by.get(id)!.places.push({ pos: k.pos, side: k.side });
  }
  const out = [...by.values()];
  PIECES.set(N, out);
  return out;
}

/** The 12 ways to hold it: which colour each side has when solved (even swaps of the four). */
export const HOLDS: Record<Side, Side>[] = [];
{
  const perm = (a: Side[]): Side[][] => (a.length <= 1 ? [a] : a.flatMap((x, i) => perm([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r])));
  for (const p of perm(SIDES)) {
    let inv = 0;
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (SIDES.indexOf(p[i]) > SIDES.indexOf(p[j])) inv++;
    if (inv % 2 === 0) HOLDS.push(Object.fromEntries(SIDES.map((s, i) => [s, p[i]])) as Record<Side, Side>);
  }
}

export function fitPyra(probs: ProbsP, N: number): { state: PState; colours: Side[]; hold: Record<Side, Side> } {
  const F = faceletsP(N), at = new Map(F.map((f) => [keyP(f.pos, f.side), f.i]));
  const lp = (pos: V3, side: Side, colour: Side) => Math.log(Math.max(1e-6, probs[at.get(keyP(pos, side))!][colour]));
  const pieces = piecesP(N);
  const colour = new Map<string, Side>(); // place → fitted colour (as a side name)
  // pieces that swap with their own kind (and turn): one assignment per kind (doesn't depend on the hold)
  const orbits = new Map<string, Piece[]>();
  for (const p of pieces) if (!p.corner) orbits.set(p.sig, [...(orbits.get(p.sig) ?? []), p]);
  for (const group of orbits.values()) {
    // a piece's ways to sit in a slot: its colours turned round the slot's places
    const ways = (slot: Piece, piece: Piece) => {
      const cols = piece.places.map((q) => q.side);
      return cols.length === 1 ? [cols] : cols.length === 2 ? [cols, [cols[1], cols[0]]] : [0, 1, 2].map((r) => cols.map((_, k) => cols[(k + r) % 3]));
    };
    const score = (slot: Piece, cols: Side[]) => slot.places.reduce((s, q, k) => s + lp(q.pos, q.side, cols[k]), 0);
    const cost = group.map((slot) => group.map((piece) => -Math.max(...ways(slot, piece).map((c) => score(slot, c)))));
    const a = hungarian(cost);
    group.forEach((slot, si) => {
      const piece = group[a[si]];
      const wbest = ways(slot, piece).reduce((b, c) => (score(slot, c) > score(slot, b) ? c : b));
      slot.places.forEach((q, k) => colour.set(keyP(q.pos, q.side), wbest[k]));
    });
  }
  // corner pieces (tips and the pieces under them) turn in place; their colours depend on how it's held
  const corners = pieces.filter((p) => p.corner);
  const turned = corners.map((p) => [0, 1, 2].map((t) => {
    const s = t ? applyAlgP(solvedP(N), `${p.layer}${p.corner}${t === 2 ? "'" : ""}`, N) : solvedP(N);
    return p.places.map((q) => s.find((k) => k.pos.join() === q.pos.join() && k.side === q.side)!.home);
  }));
  let bestHold = HOLDS[0], bestScore = -Infinity, bestPick: number[] = [];
  for (const h of HOLDS) {
    let tot = 0;
    const pick: number[] = [];
    corners.forEach((p, i) => {
      let b = -Infinity, bt = 0;
      turned[i].forEach((cols, t) => { const v = p.places.reduce((s, q, k) => s + lp(q.pos, q.side, h[cols[k]]), 0); if (v > b) { b = v; bt = t; } });
      tot += b; pick.push(bt);
    });
    if (tot > bestScore) { bestScore = tot; bestHold = h; bestPick = pick; }
  }
  corners.forEach((p, i) => p.places.forEach((q, k) => colour.set(keyP(q.pos, q.side), bestHold[turned[i][bestPick[i]][k]])));
  const state: PState = solvedP(N).map((k) => ({ pos: k.pos, side: k.side, home: colour.get(keyP(k.pos, k.side))! }));
  return { state, colours: F.map((f) => colour.get(keyP(f.pos, f.side))!), hold: bestHold };
}

/** For tests: what each of the stickers is on a known pyraminx. */
export function truthP(s: PState, N: number): Side[] {
  const m = new Map(s.map((k) => [keyP(k.pos, k.side), k.home]));
  return faceletsP(N).map((f) => m.get(keyP(f.pos, f.side))!);
}

// ---------- the step ----------
export type FoundP = { kind: "solved" } | { kind: "stage"; stage: string; note: string };
const colourAt = (s: PState) => { const m = new Map(s.map((k) => [keyP(k.pos, k.side), k.home])); return (pos: V3, side: Side) => m.get(keyP(pos, side))!; };
const OPP: Record<Side, Corner> = { F: "B", L: "R", R: "L", D: "U" };
const WORD: Record<Side, string> = { F: "green", L: "red", R: "blue", D: "yellow" };

/** The 3-layer pyraminx, Dan's order: tips, middles, the yellow bottom, the last edges. */
export function findStepP3(s: PState): FoundP {
  const N = 3, col = colourAt(s), pieces = piecesP(N);
  const placesOn = (p: Piece, side: Side) => p.places.find((q) => q.side === side);
  const mids = pieces.filter((p) => p.kind === "middle");
  const solved = SIDES.every((side) => s.filter((k) => k.side === side).every((k, _, a) => k.home === a[0].home));
  if (solved) return { kind: "solved" };
  const tipsOk = pieces.filter((p) => p.kind === "tip").every((t) => {
    const m = mids.find((x) => x.corner === t.corner)!;
    return t.places.every((q) => col(q.pos, q.side) === col(placesOn(m, q.side)!.pos, q.side));
  });
  if (!tipsOk) return { kind: "stage", stage: "tips", note: "the little <b>tips</b> don't all match the colours under them" };
  // middles: on every side, the three-colour pieces show one colour
  const sideColour = (side: Side) => { const cs = mids.flatMap((m) => m.places.filter((q) => q.side === side).map((q) => col(q.pos, q.side))); return cs.every((c) => c === cs[0]) ? cs[0] : null; };
  if (SIDES.some((side) => !sideColour(side))) return { kind: "stage", stage: "middles", note: "the tips are done ✓; the <b>middles</b> (three-colour pieces) don't line up yet" };
  const yellow = SIDES.find((side) => sideColour(side) === "D")!;
  const far = OPP[yellow];
  const bottomOk = s.every((k) => (k.side === yellow ? k.home === "D" : layerOf(k.pos, far, N) < N || k.home === sideColour(k.side)));
  if (!bottomOk) return { kind: "stage", stage: "bottom", note: "tips and middles done ✓; hold it with the <b>yellow side on the bottom</b> and finish the bottom layer" };
  return { kind: "stage", stage: "last", note: "the yellow bottom layer is done ✓; only the <b>last three edges</b> on top are left" };
}
export { WORD as COLOUR_WORD };

/**
 * Bigger pyraminxes (Dan's video order: middles first, tips last). Each side's
 * colour comes from its three-colour middles; until those line up, that's the
 * step. After that a step is where Dan is if a piece it finishes is wrong — a
 * kind of piece its moves change and no later step's moves change.
 */
export function findStepPN(s: PState, N: number, stages: { id: string; cases?: { algs: string[] }[] }[]): FoundP {
  const col = colourAt(s), pieces = piecesP(N);
  if (SIDES.every((side) => s.filter((k) => k.side === side).every((k, _, a) => k.home === a[0].home))) return { kind: "solved" };
  const mids = pieces.filter((p) => p.kind === "middle");
  const sideColour = {} as Record<Side, Side>;
  for (const side of SIDES) {
    const cs = mids.flatMap((m) => m.places.filter((q) => q.side === side).map((q) => col(q.pos, q.side)));
    if (cs.some((c) => c !== cs[0])) return { kind: "stage", stage: stages.find((x) => x.id === "middles")?.id ?? stages[0].id, note: "" };
    sideColour[side] = cs[0];
  }
  const moves = stages.map((st) => {
    const set = new Set<string>();
    for (const c of st.cases ?? []) for (const k of applyAlgP(solvedP(N), c.algs[0], N)) if (k.home !== k.side) set.add([...pieceOfP(k.pos, N)].sort().join(""));
    return set;
  });
  for (let i = 0; i < stages.length; i++) {
    const finished = [...moves[i]].filter((x) => !moves.slice(i + 1).some((m) => m.has(x)));
    if (pieces.some((p) => finished.includes(p.sig) && p.places.some((q) => col(q.pos, q.side) !== sideColour[q.side]))) return { kind: "stage", stage: stages[i].id, note: "" };
  }
  // nothing a step finishes is wrong but it isn't solved: shouldn't happen on a real pyraminx
  return { kind: "stage", stage: stages[stages.length - 1].id, note: "" };
}
