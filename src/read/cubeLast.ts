// The last layer of a 3x3 or 2x2 from three photos (v6.7, Dan: "just take a picture of the last side and
// fill in the rest"). Yellow on top, everything under it taken as done. Photos: the top (looking down, the
// side facing you at the bottom of the picture), the side facing you, then the whole cube a quarter to the
// left: the side facing you again. The top alone can't tell which way a corner is twisted or which pieces
// are swapped; the top rows of two sides next to each other can, with the rules every real cube keeps
// (twists add up, flips are even, swaps match): the hidden back-left stickers follow.
// Any side may face you: the middles (3x3) or the lower rows (2x2) tell which. Every possible last layer
// is tried (62,208 on a 3x3, 648 on a 2x2), held each of the four ways; the clear stickers are never
// overridden, and if what's under the top isn't done it says so.
import { applyAlg, faceOf, solved, type Face, type State, type Vec } from "../cube/sim";
import type { RGB } from "./colour";
import { makeLayout, type Layout, type Pt } from "./shapes";
import { sixColours, type ColSq } from "./sq1Scan";

export const SLOTS_L = ["top", "front", "right"] as const;
export type SlotL = (typeof SLOTS_L)[number];
export const COL_OF: Record<Face, ColSq> = { U: "Y", D: "W", F: "G", B: "B", R: "O", L: "R" };
export const HOLDS_L = ["", "y", "y2", "y'"];
const key = (p: Vec, n: Vec) => `${p.join()}|${n.join()}`;
const coords = (n: 2 | 3) => (n === 3 ? [-1, 0, 1] : [-1, 1]);

/** Where each photo cell is on the cube as held (yellow up, the side you showed in front). */
export function cellsL(n: 2 | 3): { slot: SlotL; pos: Vec; n: Vec }[] {
  const c = coords(n), out: { slot: SlotL; pos: Vec; n: Vec }[] = [];
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) out.push({ slot: "top", pos: [c[k], 1, c[r]], n: [0, 1, 0] });
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) out.push({ slot: "front", pos: [c[k], c[n - 1 - r], 1], n: [0, 0, 1] });
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) out.push({ slot: "right", pos: [1, c[n - 1 - r], c[n - 1 - k]], n: [1, 0, 0] });
  return out;
}
const LAYOUTS = new Map<number, Layout>();
export function layoutL(n: 2 | 3): Layout {
  if (!LAYOUTS.has(n)) {
    const cells: Pt[][] = [];
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) cells.push([[k, r], [k + 1, r], [k + 1, r + 1], [k, r + 1]]);
    LAYOUTS.set(n, makeLayout(cells, [[0, 0], [n, 0], [n, n], [0, n]]));
  }
  return LAYOUTS.get(n)!;
}

// ---------- every last layer ----------
const det = (a: Vec, b: Vec, c: Vec) => a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
const UPN: Vec = [0, 1, 0];
/** A top corner's sides, yellow first, then round the same way on every corner. */
function cornerNormals(p: Vec): Vec[] {
  const a: Vec = [p[0], 0, 0], b: Vec = [0, 0, p[2]];
  return det(UPN, a, b) > 0 ? [UPN, a, b] : [UPN, b, a];
}
const CORNER_SLOTS: Vec[] = [[1, 1, 1], [-1, 1, 1], [-1, 1, -1], [1, 1, -1]];
const EDGE_SLOTS: Vec[] = [[0, 1, 1], [-1, 1, 0], [0, 1, -1], [1, 1, 0]];
const edgeNormals = (p: Vec): Vec[] => [UPN, [p[0], 0, p[2]]];
const perms = (k: number): number[][] => (k <= 1 ? [[0]] : perms(k - 1).flatMap((q) => Array.from({ length: k }, (_, i) => [...q.slice(0, i), k - 1, ...q.slice(i)])));
const odd = (p: number[]) => p.reduce((s, a, i) => s + p.slice(i + 1).filter((b) => b < a).length, 0) % 2;
export interface LL { cp: number[]; co: number[]; ep: number[]; eo: number[] }
const ALL = new Map<number, LL[]>();
/** Every last layer a real cube can have (3x3: twists add up, flips even, swaps match; 2x2: corners only). */
export function allLL(n: 2 | 3): LL[] {
  if (ALL.has(n)) return ALL.get(n)!;
  const P = perms(4), tw: number[][] = [], fl: number[][] = [];
  for (let i = 0; i < 81; i++) { const t = [i % 3, Math.floor(i / 3) % 3, Math.floor(i / 9) % 3, Math.floor(i / 27)]; if (t.reduce((a, b) => a + b) % 3 === 0) tw.push(t); }
  for (let i = 0; i < 16; i++) { const f = [i & 1, (i >> 1) & 1, (i >> 2) & 1, (i >> 3) & 1]; if (f.reduce((a, b) => a + b) % 2 === 0) fl.push(f); }
  const out: LL[] = [];
  for (const cp of P) for (const co of tw) {
    if (n === 2) { out.push({ cp, co, ep: [0, 1, 2, 3], eo: [0, 0, 0, 0] }); continue; }
    for (const ep of P) if (odd(ep) === odd(cp)) for (const eo of fl) out.push({ cp, co, ep, eo });
  }
  ALL.set(n, out);
  return out;
}
/** The whole cube for a last layer (everything else solved). */
export function stateOfLL(ll: LL): State {
  const out: State = solved().filter((k) => k.pos[1] !== 1 || (k.pos[0] === 0 && k.pos[2] === 0));
  CORNER_SLOTS.forEach((s, i) => { const h = CORNER_SLOTS[ll.cp[i]], sn = cornerNormals(s), hn = cornerNormals(h); sn.forEach((nn, j) => out.push({ pos: s, n: nn, home: h, homeN: hn[(j + ll.co[i]) % 3] })); });
  EDGE_SLOTS.forEach((s, i) => { const h = EDGE_SLOTS[ll.ep[i]], sn = edgeNormals(s), hn = edgeNormals(h); sn.forEach((nn, j) => out.push({ pos: s, n: nn, home: h, homeN: hn[(j + ll.eo[i]) % 2] })); });
  return out;
}

/** Held hold k: which sticker of the cube (as solved, yellow up green front) is at each held place. */
const HELD = new Map<number, Map<string, string>>();
function heldMap(k: number): Map<string, string> {
  if (!HELD.has(k)) HELD.set(k, new Map(applyAlg(solved(), HOLDS_L[k]).map((s) => [key(s.pos, s.n), key(s.home, s.homeN)])));
  return HELD.get(k)!;
}
/** For tests: the colour each photo cell shows, the cube held with HOLDS_L[k] (k = which side you showed in front). */
export function truthL(s: State, n: 2 | 3, k = 0): ColSq[] {
  const at = new Map(s.map((t) => [key(t.pos, t.n), faceOf(t.homeN)])), m = heldMap(k);
  return cellsL(n).map((c) => COL_OF[at.get(m.get(key(c.pos, c.n))!)!]);
}

// ---------- reading ----------
export interface ReadingL {
  shown: ColSq[]; doubtful: number[]; conflicts: number[];
  problem: null | "check" | "unreadable"; rescan: SlotL[];
  /** the cube, yellow up green front (as the app's steps want it) */
  state: State; hold: number;
  /** stickers under the top that aren't their side's colour: more than the last layer is left */
  below: number[];
}

export function readLast(n: 2 | 3, scans: Partial<Record<string, { samples: RGB[]; uneven?: boolean[] }>>, fixed: Record<number, ColSq> = {}): ReadingL {
  if (SLOTS_L.some((s) => !scans[s])) throw new Error("need all three photos");
  const samples: RGB[] = [], uneven: boolean[] = [], sideMax: number[] = [];
  for (const s of SLOTS_L) {
    const sc = scans[s]!, mx = Math.max(...sc.samples.map((c) => Math.max(...c)));
    sc.samples.forEach((c, k) => { samples.push(c); uneven.push(!!sc.uneven?.[k]); sideMax.push(mx); });
  }
  const { probs, clear, lp, argmax } = sixColours(samples, uneven, sideMax, fixed);
  const cells = cellsL(n), read = probs.map(argmax), all = cells.map((_, i) => i);
  const top = (i: number) => cells[i].pos[1] === 1;
  const lls = allLL(n);
  // per hold: each place's score for each piece and turn (so a last layer's score is 8 lookups)
  type Best = { v: number; k: number; ll: number };

  const holds = HOLDS_L.map((_, k) => {
    const m = heldMap(k), cellAt = new Map<string, number>();
    cells.forEach((c, i) => cellAt.set(m.get(key(c.pos, c.n))!, i));
    const lpAt = (p: Vec, nn: Vec, f: Face) => { const i = cellAt.get(key(p, nn)); return i === undefined ? 0 : lp(i, COL_OF[f]); };
    // the rest (middles, lower rows): as solved
    let rest = 0;
    cells.forEach((c, i) => { if (!top(i) || (c.pos[0] === 0 && c.pos[2] === 0)) { const abs = m.get(key(c.pos, c.n))!.split("|")[1].split(",").map(Number) as Vec; rest += lp(i, COL_OF[faceOf(abs)]); } });
    const cs = CORNER_SLOTS.map((s) => CORNER_SLOTS.map((h) => [0, 1, 2].map((t) => cornerNormals(s).reduce((a, nn, j) => a + lpAt(s, nn, faceOf(cornerNormals(h)[(j + t) % 3])), 0))));
    const es = EDGE_SLOTS.map((s) => EDGE_SLOTS.map((h) => [0, 1].map((f) => (n === 2 ? 0 : edgeNormals(s).reduce((a, nn, j) => a + lpAt(s, nn, faceOf(edgeNormals(h)[(j + f) % 2])), 0)))));
    return { rest, cs, es };
  });
  let best: Best = { v: -Infinity, k: 0, ll: 0 };
  holds.forEach((h, k) => {
    let bk: Best = { v: -Infinity, k, ll: 0 };
    lls.forEach((ll, j) => {
      let v = h.rest;
      for (let i = 0; i < 4; i++) v += h.cs[i][ll.cp[i]][ll.co[i]] + h.es[i][ll.ep[i]][ll.eo[i]];
      if (v > bk.v) bk = { v, k, ll: j };
      if (v > best.v) best = { v, k, ll: j };
    });

  });
  // the runner-up: the best other last layer (any hold); two holds of one cube look different, so that's "other" too
  let second = -Infinity;
  holds.forEach((h, k) => lls.forEach((ll, j) => {
    if (k === best.k && j === best.ll) return;
    let v = h.rest;
    for (let i = 0; i < 4; i++) v += h.cs[i][ll.cp[i]][ll.co[i]] + h.es[i][ll.ep[i]][ll.eo[i]];
    if (v > second) second = v;
  }));
  const state = stateOfLL(lls[best.ll]), fit = truthL(state, n, best.k);
  const below = all.filter((i) => !top(i) && clear[i] && read[i] !== fit[i]);
  const conflicts = all.filter((i) => top(i) && clear[i] && read[i] !== fit[i]);
  const shown = all.map((i) => (clear[i] ? read[i] : fit[i]));
  let doubtful = [...new Set([...all.filter((i) => !clear[i]), ...conflicts, ...below])].sort((a, b) => a - b);
  let problem: ReadingL["problem"] = conflicts.length ? "unreadable" : doubtful.length ? "check" : null;
  // nearly as good another way: don't guess (the top's stickers are what decide)
  if (!problem && best.v - second < 4) { problem = "check"; doubtful = all.filter((i) => top(i)); }
  return { shown, doubtful, conflicts, problem, rescan: [...new Set(doubtful.map((i) => cells[i].slot))], state, hold: best.k, below };
}
