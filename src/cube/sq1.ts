// Square-1 simulator (Round 10). The puzzle is 24 wedges of 30°: top 0–11,
// bottom 12–23, exactly as cubing.js's Square-1 (tested equal in sq1.test.ts):
// (a,b) turns the top a twelfths clockwise (looking at the top) and the bottom
// b twelfths clockwise (looking at the bottom); "/" turns the right half over
// (top wedges 6–11 swap with bottom 12–17) and flips the right half of the
// middle layer. A corner is two wedges, an edge one; "/" is only possible
// when no corner sits across the cut.
//
// Where the wedges are (looking down at the top, front towards you): the cut
// runs just left of the front edge and just right of the back edge. Top wedge
// 11 = front edge, then clockwise (as seen from above: front → left → back →
// right): 0–1 front-left corner, 2 left edge, 3–4 back-left, 5 back edge,
// 6–7 back-right, 8 right edge, 9–10 front-right. Bottom wedge 12 = front
// edge, then front → right → back → left: 13–14 front-right corner, 15 right
// edge, 16–17 back-right, 18 back edge, 19–20 back-left, 21 left edge, 22–23
// front-left.
// Colours as cubing.js's Square-1 (so pictures and animation agree): yellow
// top, white bottom, red front, blue left, orange back, green right — Dan's
// colours, held with red in front (on a Square-1 the cut decides the front).

export type SideC = "G" | "O" | "R" | "B";
export type Sq1 = { w: number[]; mid: 0 | 1 };

/** Piece codes: corner k half h = k*2+h (k 0–7, h 0/1); edge k = 16 + k (k 0–7). */
export const isCorner = (code: number) => code < 16;
export const pieceOf = (code: number) => (code < 16 ? code >> 1 : code);

// solved layout: wedge -> piece code
const TOP = [0, 1, 16, 2, 3, 17, 4, 5, 18, 6, 7, 19]; // 0-1 FL corner(c0), 2 L edge, 3-4 BL(c1), 5 B edge, 6-7 BR(c2), 8 R edge, 9-10 FR(c3), 11 F edge
const BOT = [20, 8, 9, 21, 10, 11, 22, 12, 13, 23, 14, 15]; // 12 F edge, 13-14 FR(c4), 15 R, 16-17 BR(c5), 18 B, 19-20 BL(c6), 21 L, 22-23 FL(c7)

/** Each piece's colours: top/bottom sticker, then side stickers in wedge order (corners: one per half). */
export const PIECE: Record<number, { ud: "Y" | "W"; sides: SideC[] }> = {
  0: { ud: "Y", sides: ["R", "B"] }, 1: { ud: "Y", sides: ["B", "O"] }, 2: { ud: "Y", sides: ["O", "G"] }, 3: { ud: "Y", sides: ["G", "R"] },
  4: { ud: "W", sides: ["R", "G"] }, 5: { ud: "W", sides: ["G", "O"] }, 6: { ud: "W", sides: ["O", "B"] }, 7: { ud: "W", sides: ["B", "R"] },
  16: { ud: "Y", sides: ["B"] }, 17: { ud: "Y", sides: ["O"] }, 18: { ud: "Y", sides: ["G"] }, 19: { ud: "Y", sides: ["R"] },
  20: { ud: "W", sides: ["R"] }, 21: { ud: "W", sides: ["G"] }, 22: { ud: "W", sides: ["O"] }, 23: { ud: "W", sides: ["B"] },
};
/** The middle layer: left half shows red at the front and orange at the back; the right half the same until a "/" flips it. */
export const MID = { front: "R" as SideC, back: "O" as SideC };

export const solvedSq1 = (): Sq1 => ({ w: [...TOP, ...BOT], mid: 0 });

/** Can "/" be done: no corner across the cut (between wedges 11|0, 5|6 on top, 23|12, 17|18 below). */
export function canSlash(s: Sq1): boolean {
  const same = (a: number, b: number) => isCorner(s.w[a]) && s.w[a] >> 1 === s.w[b] >> 1 && isCorner(s.w[b]);
  return !same(11, 0) && !same(5, 6) && !same(23, 12) && !same(17, 18);
}

function turn(s: Sq1, a: number, b: number): Sq1 {
  const w = s.w.slice();
  for (let i = 0; i < 12; i++) {
    w[(((i + a) % 12) + 12) % 12] = s.w[i];
    w[12 + ((((i + b) % 12) + 12) % 12)] = s.w[12 + i];
  }
  return { w, mid: s.mid };
}

function slash(s: Sq1, sq2 = false): Sq1 {
  if (!sq2 && !canSlash(s)) throw new Error("Square-1: a corner is across the cut, / is not possible here");
  const w = s.w.slice();
  for (let k = 0; k < 6; k++) { w[6 + k] = s.w[12 + k]; w[12 + k] = s.w[6 + k]; }
  return { w, mid: (1 - s.mid) as 0 | 1 };
}

/** Moves: "(a,b)" and "/" in any spacing, e.g. "/ (3,0) / (-3,0) /" or "(1,0)/(-1,-1)". */
export function parseSq1(alg: string): (["t", number, number] | ["/"])[] {
  const out: (["t", number, number] | ["/"])[] = [];
  const re = /\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)|\//g;
  const rest = alg.replace(re, "").trim();
  if (rest) throw new Error(`Square-1: can't read "${rest}" in ${alg}`);
  for (const m of alg.matchAll(re)) out.push(m[0] === "/" ? ["/"] : ["t", +m[1], +m[2]]);
  return out;
}

export function applySq1(s: Sq1, alg: string): Sq1 {
  for (const m of parseSq1(alg)) s = m[0] === "/" ? slash(s) : turn(s, m[1], m[2]);
  return s;
}

// Square-2 (Round 10): the same puzzle with every corner cut in half, so each
// 30° wedge is its own piece (one side colour) and "/" is always possible.
// Same wedge numbers and colours as the Square-1 above; a corner half is just
// a piece now.
export function applySq2(s: Sq1, alg: string): Sq1 {
  for (const m of parseSq1(alg)) s = m[0] === "/" ? slash(s, true) : turn(s, m[1], m[2]);
  return s;
}
export const caseStateSq2 = (alg: string) => applySq2(solvedSq1(), invertSq1(alg));

/** The moves done backwards. */
export function invertSq1(alg: string): string {
  return parseSq1(alg).reverse().map((m) => (m[0] === "/" ? "/" : `(${-m[1] || 0},${-m[2] || 0})`)).join(" ");
}

export const caseStateSq1 = (alg: string) => applySq1(solvedSq1(), invertSq1(alg));

/** Layer shape as a string of c (corner) and e (edge), from wedge 0 (top) or 12 (bottom). */
export function shapeOf(s: Sq1, layer: "top" | "bottom"): string {
  const base = layer === "top" ? 0 : 12;
  let out = "";
  for (let i = 0; i < 12; i++) {
    const c = s.w[base + i];
    if (!isCorner(c)) out += "e";
    else if (i === 0 || pieceOf(s.w[base + i - 1]) !== pieceOf(c) || !isCorner(s.w[base + i - 1])) out += "c";
  }
  return out;
}

/** Same pieces in the same places (the middle layer too). */
/**
 * Corners into place, one layer (Dan, 2026-12-19: "adj" or "diag"): "solved" = the corners are in order (maybe
 * turned), "adj" = two side-by-side corners need to swap (two matching corners on one side = the "headlights"),
 * "diag" = two corners across need to swap. Only the corners' order round the layer counts.
 */
function cornerRing(s: Sq1, layer: "top" | "bottom") {
  const ws = layer === "top" ? [...Array(12).keys()] : [...Array(12).keys()].map((i) => i + 12);
  const at: number[] = [], wedge: number[] = [];
  for (const w of ws) { const c = s.w[w]; if (isCorner(c) && !(c & 1)) { at.push(c >> 1); wedge.push(w); } }
  return { at, wedge };
}
const inOrder = (a: number[]) => a.every((p, i) => ((a[(i + 1) % 4] - p + 4) % 4) === 1);
export function cpKind(s: Sq1, layer: "top" | "bottom"): "solved" | "adj" | "diag" {
  const { at } = cornerRing(s, layer);
  if (at.length !== 4) throw new Error("not a cube shape with four corners");
  if (inOrder(at.map((c) => c % 4))) return "solved";
  return cpSwap(s, layer)![2] ? "adj" : "diag";
}
/** The two corners (their first wedges) whose swap puts the layer's corners in order; [w1, w2, side by side?]. */
export function cpSwap(s: Sq1, layer: "top" | "bottom"): [number, number, boolean] | null {
  const { at, wedge } = cornerRing(s, layer), a = at.map((c) => c % 4);
  if (a.length !== 4 || inOrder(a)) return null;
  // prefer a side-by-side swap (adj); a layer needs one only if no such swap works
  for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]]) {
    const b = [...a]; [b[i], b[j]] = [b[j], b[i]];
    if (inOrder(b)) return [wedge[i], wedge[j], (j - i + 4) % 4 !== 2];
  }
  return null;
}
export const sameSq1 = (a: Sq1, b: Sq1) => a.mid === b.mid && a.w.every((x, i) => x === b.w[i]);
