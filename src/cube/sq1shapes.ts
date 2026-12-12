// Square-1 shapes (v6.0): every top/bottom shape pair and the quickest way
// back to a cube, worked out from the shape alone (colours don't matter).
//
// A layer is 12 wedges of 30°, read clockwise as the simulator numbers them
// (top from wedge 0, bottom from wedge 12): "a" = a corner's first half, "b" =
// its second half, "e" = an edge. Turning a layer turns the string round;
// "/" swaps wedges 6–11 of the top with wedges 0–5 of the bottom, exactly as
// `applySq1` does (checked in sq1shapes.test.ts), and is only possible when no
// corner sits across the cut.

export type Layer = string; // 12 letters of a / b / e
export interface ShapeNode {
  /** top and bottom, each turned to its first spelling (smallest string) */
  top: Layer; bottom: Layer;
  key: string;
  /** slices to a cube (0 = cube shape) */
  dist: number;
  /** how far to turn top and bottom (twelfths, as "(a,b)") from the drawn position before slicing; null at the cube */
  turn: [number, number] | null;
  /** the shape after that slice */
  next: string | null;
}

const rot = (s: Layer, a: number): Layer => { const n = ((a % 12) + 12) % 12; return n ? s.slice(12 - n) + s.slice(0, 12 - n) : s; };
/** First spelling of a layer, and how far it was turned to get it. */
export function canon(s: Layer): { s: Layer; by: number } {
  let best = s, by = 0;
  for (let a = 1; a < 12; a++) { const r = rot(s, a); if (r < best) { best = r; by = a; } }
  return { s: best, by };
}
export const keyOf = (top: Layer, bottom: Layer) => `${canon(top).s}/${canon(bottom).s}`;
const canSlash = (t: Layer, b: Layer) => t[11] !== "a" && t[5] !== "a" && b[11] !== "a" && b[5] !== "a";
export function slashShape(t: Layer, b: Layer): [Layer, Layer] { return slash(t, b); }
function slash(t: Layer, b: Layer): [Layer, Layer] {
  return [t.slice(0, 6) + b.slice(0, 6), t.slice(6, 12) + b.slice(6, 12)];
}
/** (a,b) turns the top a twelfths and the bottom b twelfths, as the simulator does. */
export const turnShape = (t: Layer, b: Layer, a: number, c: number): [Layer, Layer] => [rot(t, a), rot(b, c)];

// the simulator's solved layers: top 0–1 corner, 2 edge, …; bottom 12 edge, 13–14 corner, …
export const SOLVED_TOP: Layer = "abeabeabeabe";
export const SOLVED_BOTTOM: Layer = "eabeabeabeab";

/** Every shape pair a Square-1 can reach, with its distance and next move. */
export function shapeMap(): Map<string, ShapeNode> {
  const nodes = new Map<string, ShapeNode>();
  const start = keyOf(SOLVED_TOP, SOLVED_BOTTOM);
  const at = (k: string) => k.split("/") as [Layer, Layer];
  // breadth-first from the cube; a slice is its own undo, so distances from the cube are distances to it
  nodes.set(start, { top: at(start)[0], bottom: at(start)[1], key: start, dist: 0, turn: null, next: null });
  let frontier = [start];
  for (let d = 1; frontier.length; d++) {
    const nextF: string[] = [];
    for (const k of frontier) {
      const [t0, b0] = at(k);
      for (let a = 0; a < 12; a++) for (let c = 0; c < 12; c++) {
        const [t, b] = turnShape(t0, b0, a, c);
        if (!canSlash(t, b)) continue;
        const [t2, b2] = slash(t, b), k2 = keyOf(t2, b2);
        if (nodes.has(k2)) continue;
        nodes.set(k2, { top: canon(t2).s, bottom: canon(b2).s, key: k2, dist: d, turn: null, next: null });
        nextF.push(k2);
      }
    }
    frontier = nextF;
  }
  // each shape's move: the smallest turns (from its drawn position) whose slice gets one closer
  const cost = (a: number, c: number) => Math.min(a, 12 - a) + Math.min(c, 12 - c);
  for (const n of nodes.values()) {
    if (!n.dist) continue;
    let best: { a: number; c: number; k: string } | null = null;
    for (let a = 0; a < 12; a++) for (let c = 0; c < 12; c++) {
      const [t, b] = turnShape(n.top, n.bottom, a, c);
      if (!canSlash(t, b)) continue;
      const [t2, b2] = slash(t, b), k2 = keyOf(t2, b2);
      if (nodes.get(k2)!.dist !== n.dist - 1) continue;
      if (!best || cost(a, c) < cost(best.a, best.c)) best = { a, c, k: k2 };
    }
    n.turn = [best!.a > 6 ? best!.a - 12 : best!.a, best!.c > 6 ? best!.c - 12 : best!.c];
    n.next = best!.k;
  }
  return nodes;
}

/** The same shape seen in a mirror (both layers spelled backwards, corners still a-then-b). */
export function mirrorKey(k: string): string {
  const flip = (s: Layer) => s.split("").reverse().join("").replace(/ba/g, "AB").replace(/A/g, "a").replace(/B/g, "b");
  const [t, b] = k.split("/"); // first spellings never start with b, so no corner wraps round the ends
  return keyOf(flip(canon(t).s), flip(canon(b).s));
}

/** Layer name in plain words (corners and edges), for labels. */
export function layerWords(s: Layer): string {
  const c = (s.match(/a/g) ?? []).length;
  return c === 6 ? "6 corners (star)" : `${c} corner${c === 1 ? "" : "s"}, ${12 - 2 * c} edge${12 - 2 * c === 1 ? "" : "s"}`;
}

const signed = (a: number) => { const n = ((a % 12) + 12) % 12; return n > 6 ? n - 12 : n; };
/** Real moves from this shape (as drawn, top and bottom in their first spelling) all the way to a cube. */
export function pathAlg(m: Map<string, ShapeNode>, n: ShapeNode): string {
  const out: string[] = [];
  let t = n.top, b = n.bottom, x = n;
  while (x.dist) {
    const [a, c] = x.turn!;
    [t, b] = slash(...turnShape(t, b, a, c));
    const ct = canon(t), cb = canon(b);
    out.push(`(${a},${c}) /`);
    if (ct.by || cb.by) out.push(`(${signed(ct.by)},${signed(cb.by)})`);
    t = ct.s; b = cb.s; x = m.get(x.next!)!;
  }
  return out.join(" ");
}
/** Moves from a solved puzzle that make this shape exactly as drawn (for the animation). */
export function setupAlg(m: Map<string, ShapeNode>, n: ShapeNode): string {
  const inv = pathAlg(m, n).split(/\s+(?=[(/])/).reverse().map((mv) => mv.replace(/\((-?\d+),(-?\d+)\)/g, (_, a, c) => `(${signed(-a)},${signed(-c)})`)).join(" ");
  const k = canon(SOLVED_BOTTOM).by; // solved bottom → its first spelling
  return `(0,${signed(k)}) ${inv}`.replace(/\(0,0\)\s*/g, "").trim();
}
