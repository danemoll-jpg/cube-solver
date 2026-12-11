// Our own Pyraminx sticker simulator, any number of layers (Round 7), so
// every pyraminx alg in the data files is checked sticker by sticker.
//
// The pyramid's four corners sit at alternate corners of a cube:
//   U (top) = (1,1,1), L (front left) = (-1,-1,1), R (front right) = (1,-1,-1), B (back) = (-1,1,-1).
// Each side is named after the corner it faces away from: F (front, U-L-R),
// L (U-L-B), R (U-R-B), D (bottom, L-R-B). A side of an N-layer pyraminx is
// cut into N² small triangles; each sticker is stored at its centre, scaled
// by 3N so every number is a whole number. A turn of a corner by 120° is a
// signed swap of the coordinates, so the sums stay exact.
//
// Notation (WCA): U L R B turn everything but the far layer (on the 3-layer
// one: the corner's two layers); u l r b turn only the tip. A turn is
// clockwise looking at that corner from outside. Bigger ones (SiGN-like):
// "2U" = only the 2nd layer from the U tip, "3Uw" = the 3 layers nearest U.
export type Corner = "U" | "L" | "R" | "B";
export type Side = "F" | "L" | "R" | "D";
export type V3 = [number, number, number];
export interface PSticker { pos: V3; side: Side; home: Side }
export type PState = PSticker[];

export const CORNER: Record<Corner, V3> = { U: [1, 1, 1], L: [-1, -1, 1], R: [1, -1, -1], B: [-1, 1, -1] };
/** The three corners of each side, in drawing order (top/apex first, then left, then right as you look at it). */
export const SIDE_CORNERS: Record<Side, [Corner, Corner, Corner]> = {
  F: ["U", "L", "R"],
  L: ["U", "B", "L"],
  R: ["U", "R", "B"],
  D: ["R", "L", "B"],
};
const OPP: Record<Side, Corner> = { F: "B", L: "R", R: "L", D: "U" };

/** A side's small triangles: their corners as grid points (a+b+c = N) and their centres ×3N. */
export function sideTriangles(side: Side, N: number): { pos: V3; bary: [number, number, number][] }[] {
  const [A, B, C] = SIDE_CORNERS[side].map((c) => CORNER[c]);
  const pt = ([a, b, c]: [number, number, number]) => [0, 1, 2].map((k) => a * A[k] + b * B[k] + c * C[k]) as V3; // ×N
  const out: { pos: V3; bary: [number, number, number][] }[] = [];
  const add = (bary: [number, number, number][]) => out.push({ pos: sum(bary.map(pt)), bary });
  for (let a = 0; a < N; a++)
    for (let b = 0; a + b < N; b++) {
      const c = N - 1 - a - b;
      add([[a + 1, b, c], [a, b + 1, c], [a, b, c + 1]]); // pointing the same way as the side
      if (c > 0) add([[a + 1, b + 1, c - 1], [a + 1, b, c], [a, b + 1, c]]); // pointing the other way
    }
  return out;
}
const sum = (ps: V3[]): V3 => [0, 1, 2].map((k) => ps.reduce((s, p) => s + p[k], 0)) as V3;

export function solvedP(N: number): PState {
  return (["F", "L", "R", "D"] as Side[]).flatMap((side) => sideTriangles(side, N).map((t) => ({ pos: t.pos, side, home: side })));
}

/** Which layer (1 = the tip) a point is in, counted from corner c. */
export function layerOf(pos: V3, c: Corner, N: number): number {
  const v = CORNER[c];
  // height along the corner: 3 at the tip, -1 on the far side (pos is ×3N, so work in whole numbers)
  const d = v[0] * pos[0] + v[1] * pos[1] + v[2] * pos[2];
  return Math.min(N, Math.floor((9 * N - d) / 12) + 1); // the far side itself belongs to the last layer
}

/** Clockwise 120° looking at corner c from outside. */
function rot(p: V3, c: Corner): V3 {
  const s = CORNER[c];
  const q: V3 = [p[0] * s[0], p[1] * s[1], p[2] * s[2]];
  const r: V3 = s[0] * s[1] * s[2] > 0 ? [q[1], q[2], q[0]] : [q[2], q[0], q[1]];
  return [r[0] * s[0], r[1] * s[1], r[2] * s[2]];
}
function rotSide(side: Side, c: Corner): Side {
  // the side whose far corner is rot(far corner)
  const far = CORNER[OPP[side]];
  const t = rot(far, c).join();
  return (Object.keys(OPP) as Side[]).find((s) => CORNER[OPP[s]].join() === t)!;
}

export interface PMove { corner: Corner; from: number; to: number; turns: 1 | 2 }

export function parseAlgP(alg: string, N: number): PMove[] {
  return alg.replace(/[()[\]]/g, " ").trim().split(/\s+/).filter(Boolean).map((tok) => {
    const range = tok.match(/^(\d+)-(\d+)([ULRB])('|2'?|)$/); // "1-2U": layers 1 to 2 (cubing.js writes it the same)
    if (range) {
      const [, a, b, letter, suf] = range;
      if (+a < 1 || +b > N - 1 || +a > +b) throw new Error(`"${tok}" doesn't fit a ${N}-layer pyraminx`);
      return { corner: letter as Corner, from: +a, to: +b, turns: suf === "" ? 1 : 2 };
    }
    const m = tok.match(/^(\d*)([ULRBulrb])(w?)('|2'?|)$/);
    if (!m) throw new Error(`Can't read move "${tok}" in "${alg}"`);
    const [, num, letter, w, suf] = m;
    const corner = letter.toUpperCase() as Corner;
    const tip = letter === letter.toLowerCase();
    const k = num ? +num : 0;
    let from = 1, to: number;
    if (tip) { if (num || w) throw new Error(`Can't read "${tok}"`); to = 1; }
    else if (w) to = k || 2;
    else if (num) { from = to = k; }
    else to = N - 1; // WCA: U = everything but the far layer
    if (to > N - 1 || from < 1) throw new Error(`"${tok}" doesn't fit a ${N}-layer pyraminx`);
    // ' = anticlockwise = two clockwise turns (a "2" means the same on a pyraminx)
    return { corner, from, to, turns: suf === "" ? 1 : 2 };
  });
}

export function applyAlgP(s: PState, alg: string, N: number): PState {
  let cur = s;
  for (const mv of parseAlgP(alg, N)) {
    for (let t = 0; t < mv.turns; t++)
      cur = cur.map((k) => {
        const L = layerOf(k.pos, mv.corner, N);
        return L >= mv.from && L <= mv.to ? { ...k, pos: rot(k.pos, mv.corner), side: rotSide(k.side, mv.corner) } : k;
      });
  }
  return cur;
}

export function invertAlgP(alg: string): string {
  return alg.replace(/[()[\]]/g, " ").trim().split(/\s+/).filter(Boolean).reverse()
    .map((t) => (t.endsWith("'") ? t.slice(0, -1) : t.endsWith("2") ? t.slice(0, -1) : t + "'")).join(" ");
}
/** The state a case's first alg solves. */
export const caseStateP = (alg: string, N: number, setup = "") => applyAlgP(applyAlgP(solvedP(N), setup, N), invertAlgP(alg), N);

const keyP = (pos: V3, side: Side) => `${pos.join(",")}|${side}`;
/** Colour (home side) of each sticker place. */
export function coloursP(s: PState): Map<string, Side> {
  return new Map(s.map((k) => [keyP(k.pos, k.side), k.home]));
}
export function colourAtP(s: PState, pos: V3, side: Side): Side {
  return s.find((k) => k.side === side && k.pos.join() === pos.join())!.home;
}
/** Stickers not at home colour. */
export const changedP = (s: PState) => s.filter((k) => k.home !== k.side);

/** A sticker's piece: its layer counted from each corner (U L R B). Stickers of one piece share it. */
export function pieceOfP(pos: V3, N: number): string {
  return (Object.keys(CORNER) as Corner[]).map((c) => layerOf(pos, c, N)).join("");
}
/**
 * Kind of piece: tip (layer 1 of a corner), middle (the 3-colour piece just
 * under a tip), edge (on an edge of the pyramid: two stickers) or centre
 * (inside a side: one sticker). Works for any number of layers.
 */
export function kindP(pos: V3, N: number): "tip" | "middle" | "edge" | "centre" {
  const ls = pieceOfP(pos, N).split("").map(Number);
  if (ls.includes(1)) return "tip";
  const far = ls.filter((l) => l === N).length;
  if (far === 3) return "middle";
  return far === 2 ? "edge" : "centre";
}

/** The whole pyraminx turned 120° about corner c (held another way; for tests and the scan). */
export const wholeP = (s: PState, c: Corner): PState => s.map((k) => ({ ...k, pos: rot(k.pos, c), side: rotSide(k.side, c) }));
