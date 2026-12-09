// Last-layer and F2L "shape" helpers: read the top-down grid of a state, and
// compute keys that say whether two pictures show the same case. Used for the
// picture grouping questions and by the data tests.
import { applyAlg, colourAt, isCorner, isEdge, stickerAt, type Face, type State, type Vec } from "./sim";

export type Cell = { colour: Face; pos: Vec; n: Vec; kind: "corner" | "edge" | "centre" } | null;

const coords = (size: 2 | 3) => (size === 3 ? [-1, 0, 1] : [-1, 1]);

/** Top-down grid (size+2 square): U face in the middle, top-row side stickers around it. */
export function llGrid(s: State, size: 2 | 3): Cell[][] {
  const c = coords(size);
  const N = size + 2;
  const g: Cell[][] = Array.from({ length: N }, () => Array<Cell>(N).fill(null));
  const kindOf = (p: Vec) => (isCorner(p) ? "corner" : isEdge(p) ? "edge" : "centre") as "corner" | "edge" | "centre";
  const put = (i: number, j: number, pos: Vec, n: Vec) => {
    g[i][j] = { colour: colourAt(s, pos, n), pos, n, kind: kindOf(pos) };
  };
  c.forEach((z, i) => c.forEach((x, j) => put(i + 1, j + 1, [x, 1, z], [0, 1, 0])));
  c.forEach((x, j) => put(0, j + 1, [x, 1, -1], [0, 0, -1])); // back
  c.forEach((x, j) => put(N - 1, j + 1, [x, 1, 1], [0, 0, 1])); // front
  c.forEach((z, i) => put(i + 1, 0, [-1, 1, z], [-1, 0, 0])); // left
  c.forEach((z, i) => put(i + 1, N - 1, [1, 1, z], [1, 0, 0])); // right
  return g;
}

function rotateGrid<T>(g: T[][]): T[][] {
  const N = g.length;
  return g.map((_, i) => g.map((_, j) => g[N - 1 - j][i]));
}

const SIDE_ORDER: Face[] = ["F", "L", "B", "R"]; // order a U turn moves stickers in

export type LLFocus = "all" | "edges" | "corners";
const keep = (c: Cell, f: LLFocus) => c && (f === "all" || (f === "edges" ? c.kind !== "corner" : c.kind !== "edge"));

/** Same key = same orientation case (any U turn of the picture). */
export function ollKey(s: State, size: 2 | 3, focus: LLFocus = "all"): string {
  let g = llGrid(s, size).map((r) => r.map((c) => (keep(c, focus) ? (c!.colour === "U" ? "1" : "0") : ".")));
  const keys: string[] = [];
  for (let r = 0; r < 4; r++) { keys.push(g.map((x) => x.join("")).join("/")); g = rotateGrid(g); }
  return keys.sort()[0];
}

/** Same key = same permutation case (any view side, any U turn after). */
export function pllKey(s: State, size: 2 | 3, focus: LLFocus = "all"): string {
  const base = llGrid(s, size).map((r) =>
    r.map((c) => {
      if (!keep(c, focus) || c!.n[1] === 1) return -1;
      const side = SIDE_ORDER.indexOf(faceOfN(c!.n));
      const col = SIDE_ORDER.indexOf(c!.colour);
      if (col < 0) return 9; // a yellow sticker on the side: not a PLL state
      return (col - side + 4) % 4;
    }),
  );
  const keys: string[] = [];
  for (let k = 0; k < 4; k++) {
    let g = base.map((r) => r.map((v) => (v < 0 || v === 9 ? v : (v + k) % 4)));
    for (let r = 0; r < 4; r++) { keys.push(g.map((x) => x.join(",")).join("/")); g = rotateGrid(g); }
  }
  return keys.sort()[0];
}

function faceOfN(n: Vec): Face {
  return n[0] === 1 ? "R" : n[0] === -1 ? "L" : n[2] === 1 ? "F" : n[2] === -1 ? "B" : n[1] === 1 ? "U" : "D";
}

/** Number and shape of top edges already showing yellow: dot / line / L / cross. */
export function ollEdgeShape(s: State): "dot" | "line" | "L" | "cross" {
  const g = llGrid(s, 3);
  const up = [g[1][2], g[2][3], g[3][2], g[2][1]].map((c) => c!.colour === "U");
  const n = up.filter(Boolean).length;
  if (n === 4) return "cross";
  if (n === 0) return "dot";
  return (up[0] && up[2]) || (up[1] && up[3]) ? "line" : "L";
}

/** How many sides have matching corner stickers ("headlights"). */
export function headlights(s: State, size: 2 | 3): number {
  const g = llGrid(s, size);
  const N = size + 2, L = N - 2;
  const sides = [
    [g[0][1], g[0][L]], [g[N - 1][1], g[N - 1][L]], [g[1][0], g[L][0]], [g[1][N - 1], g[L][N - 1]],
  ];
  return sides.filter(([a, b]) => a!.colour === b!.colour).length;
}

// --- F2L (front-right slot) ---------------------------------------------
const FR_CORNER: Vec = [1, -1, 1];
const FR_EDGE: Vec = [1, 0, 1];
const sameV = (a: Vec, b: Vec) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

function pairPlaces(s: State) {
  const c = s.find((k) => sameV(k.home, FR_CORNER) && k.homeN[1] === -1)!; // its white sticker
  const e = s.find((k) => sameV(k.home, FR_EDGE) && k.homeN[2] === 1)!; // its green sticker
  return { c, e };
}

export function f2lKeyRaw(s: State): string {
  const { c, e } = pairPlaces(s);
  return [c.pos, c.n, e.pos, e.n].map((v) => v.join(",")).join("|");
}

/** Same key = same F2L case (any U turn before). */
export function f2lKey(s: State): string {
  return ["", "U", "U2", "U'"].map((a) => f2lKeyRaw(applyAlg(s, a))).sort()[0];
}

export type F2LGroup = "top-white-up" | "top-white-side" | "corner-top-edge-slot" | "corner-slot-edge-top" | "both-slot";
export function f2lGroup(s: State): F2LGroup {
  const { c, e } = pairPlaces(s);
  const cTop = c.pos[1] === 1;
  const eTop = e.pos[1] === 1;
  if (cTop && eTop) return c.n[1] === 1 ? "top-white-up" : "top-white-side";
  if (cTop) return "corner-top-edge-slot";
  if (eTop) return "corner-slot-edge-top";
  return "both-slot";
}

export { stickerAt };
