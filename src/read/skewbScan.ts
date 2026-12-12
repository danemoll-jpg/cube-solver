// Skewb camera scan (v6.5): five photos like the 2x2's: the top (front at the bottom of the picture), then
// the front, then the whole skewb a quarter to the left each time for the right, back and left sides. Each
// side is a middle square standing on its point and four corner triangles. The bottom is never shown: every
// corner shows at least two stickers and the sixth middle is whatever is left. No middle is fixed, so the
// sides are known only by the order shown, and how it was held doesn't matter.
import { applyAlgS, allDone, CORNER_OF, cornersDone, layerDone, solvedS, topDone } from "../cube/skewb";
import { faceOf, FACE_N, isCentre, isCorner, piecesHome, type Face, type State, type Vec } from "../cube/sim";
import { skewb } from "../data/skewb";
import type { RGB } from "./colour";
import { hungarian } from "./fit";
import { makeLayout, type Layout, type Pt } from "./shapes";
import { sixColours, type ColSq } from "./sq1Scan";
import { HOLDS } from "./stage2";

export const SLOTS_K = ["top", "front", "right", "back", "left"] as const;
export type SlotK = (typeof SLOTS_K)[number];
export type ScansK = Partial<Record<string, { samples: RGB[]; uneven?: boolean[] }>>;
const FACE_OF: Record<SlotK, Face> = { top: "U", front: "F", right: "R", back: "B", left: "L" };
const COL: Record<Face, ColSq> = { U: "Y", D: "W", F: "G", B: "B", R: "O", L: "R" };
/** Cells of a side as photographed: the middle, then the corners from the top left clockwise. */
const CORNER_XY: Pt[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
export const LAYOUT_K: Layout = makeLayout(
  [[[0, -1], [1, 0], [0, 1], [-1, 0]], ...CORNER_XY.map(([x, y]): Pt[] => [[x, y], [0, y], [x, 0]])],
  [[-1, -1], [1, -1], [1, 1], [-1, 1]]);
/** Where a photo's cell is on the skewb: picture right / down → place. */
const AXES: Record<SlotK, [Vec, Vec]> = { top: [[1, 0, 0], [0, 0, 1]], front: [[1, 0, 0], [0, -1, 0]], right: [[0, 0, -1], [0, -1, 0]], back: [[-1, 0, 0], [0, -1, 0]], left: [[0, 0, 1], [0, -1, 0]] };
const add = (...v: Vec[]): Vec => v.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
const mul = (v: Vec, k: number): Vec => [v[0] * k + 0, v[1] * k + 0, v[2] * k + 0];
export const PLACES: { slot: SlotK; pos: Vec; n: Vec }[] = SLOTS_K.flatMap((slot) => {
  const n = FACE_N[FACE_OF[slot]], [r, d] = AXES[slot];
  return [{ slot, pos: n, n }, ...CORNER_XY.map(([x, y]) => ({ slot, pos: add(n, mul(r, x), mul(d, y)), n }))];
});
const key = (p: Vec, n: Vec) => `${p.join()}|${n.join()}`;
const INDEX = new Map(PLACES.map((p, i) => [key(p.pos, p.n), i]));
/** For tests: the colour each photo cell shows (the skewb as held). */
export function truthK(s: State): ColSq[] {
  const at = new Map(s.map((k) => [key(k.pos, k.n), COL[faceOf(k.homeN)]]));
  return PLACES.map((p) => at.get(key(p.pos, p.n))!);
}

// ---------- what can be on a real skewb ----------
const tetraA = (p: Vec) => p[0] * p[1] * p[2] === 1; // corners of one kind always stay among themselves
const oddPerm = (p: number[]) => p.reduce((n, a, i) => n + p.slice(i + 1).filter((b) => b < a).length, 0) % 2 === 1;
const UP: Vec[] = [[0, 1, 0], [0, -1, 0]];
/** How far a corner is turned, in clockwise thirds, by where its yellow or white sticker is. */
const twist = (k: State[number]) => (k.n[1] ? 0 : applyAlgS([{ ...k, n: UP[k.pos[1] > 0 ? 0 : 1] }], Object.keys(CORNER_OF).find((c) => CORNER_OF[c].join() === k.pos.join())!)[0].n.join() === k.n.join() ? 1 : 2);
/** Held so one kind of corner is in place: the other kind's order, and both kinds' twists. null: no way to hold it like that. */
function shapeOfS(s: State): { perm: string; a: number; b: number; ok: boolean } | null {
  for (const h of HOLDS) {
    const q = applyAlgS(s, h);
    if (!piecesHome(q.map((k) => ({ ...k, n: k.homeN })), (p) => isCorner(p) && tetraA(p))) continue;
    const ud = q.filter((k) => isCorner(k.home) && k.homeN[1]), mids = q.filter((k) => isCentre(k.home));
    const sum = (a: boolean) => ud.filter((k) => tetraA(k.home) === a).reduce((n, k) => n + twist(k), 0) % 3;
    const bs = ud.filter((k) => !tetraA(k.home)).sort((x, y) => (x.home.join() < y.home.join() ? -1 : 1)), order = bs.map((k) => bs.findIndex((m) => m.home.join() === k.pos.join()));
    const mid = mids.map((k) => mids.findIndex((m) => m.home.join() === k.pos.join()));
    return { perm: order.join(""), a: sum(true), b: sum(false), ok: !order.includes(-1) && !mid.includes(-1) && !oddPerm(order) && !oddPerm(mid) };
  }
  return null;
}
let twistOf: Map<string, number> | null = null;
/** Can this be reached by turning? (Even orders, and the twists that go with them; checked in scanK.test.ts.) */
export function possible(s: State): boolean {
  if (!twistOf) {
    twistOf = new Map();
    let todo = [solvedS()];
    while (todo.length) todo = todo.flatMap((t) => { const f = shapeOfS(t)!; if (twistOf!.has(f.perm)) return []; twistOf!.set(f.perm, f.a); return Object.keys(CORNER_OF).map((m) => applyAlgS(t, m)); });
  }
  const f = shapeOfS(s);
  return !!f && f.ok && f.b === 0 && twistOf.get(f.perm) === f.a;
}

// ---------- reading ----------
export interface ReadingK {
  shown: ColSq[]; doubtful: number[]; conflicts: number[];
  problem: null | "check" | "unreadable"; rescan: SlotK[];
  state: State;
}
const CORNERS = Object.values(CORNER_OF), CENTRES = Object.values(FACE_N);
const PIECES = CORNERS.map((c) => solvedS().filter((k) => k.home.join() === c.join()));
/** A corner piece put at a place, turned one of three ways: its stickers. */
const CORNER_WAYS = CORNERS.map((at) => PIECES.map((piece) => {
  // the piece's colours clockwise, laid on the place's sides clockwise
  const round = (c: Vec) => { const n0: Vec = [0, c[1], 0], name = Object.keys(CORNER_OF).find((x) => CORNER_OF[x].join() === c.join())!, st = (n: Vec) => applyAlgS([{ pos: c, n, home: c, homeN: n }], name)[0].n; return [n0, st(n0), st(st(n0))]; };
  const from = round(piece[0].home), to = round(at);
  return [0, 1, 2].map((t): State => from.map((homeN, i) => ({ pos: at, n: to[(i + t) % 3], home: piece[0].home, homeN })));
}));

export function readSkewb(scans: ScansK, fixed: Record<number, ColSq> = {}): ReadingK {
  if (SLOTS_K.some((s) => !scans[s])) throw new Error("need all five photos");
  const samples: RGB[] = [], uneven: boolean[] = [], sideMax: number[] = [];
  for (const s of SLOTS_K) {
    const sc = scans[s]!, mx = Math.max(...sc.samples.map((c) => Math.max(...c)));
    sc.samples.forEach((c, k) => { samples.push(c); uneven.push(!!sc.uneven?.[k]); sideMax.push(mx); });
  }
  const { probs, clear, lp, argmax } = sixColours(samples, uneven, sideMax, fixed);
  const score = (st: State) => st.reduce((a, k) => { const i = INDEX.get(key(k.pos, k.n)); return i === undefined ? a : a + lp(i, COL[faceOf(k.homeN)]); }, 0);
  const ways = CORNER_WAYS.map((row) => row.map((w) => w.map((st) => ({ st, v: score(st) })).sort((x, y) => y.v - x.v)));
  const mid = (at: Vec, home: Vec): State => [{ pos: at, n: at, home, homeN: home }];
  const ca = hungarian(ways.map((row) => row.map((w) => -w[0].v))), ma = hungarian(CENTRES.map((at) => CENTRES.map((h) => -score(mid(at, h)))));
  type Fit = { c: number[]; t: number[]; m: number[] };
  const build = (f: Fit): State => [...f.c.flatMap((p, i) => ways[i][p][f.t[i]].st), ...f.m.flatMap((h, i) => mid(CENTRES[i], CENTRES[h]))];
  const worth = (f: Fit) => f.c.reduce((a, p, i) => a + ways[i][p][f.t[i]].v, 0) + f.m.reduce((a, h, i) => a + score(mid(CENTRES[i], CENTRES[h])), 0);
  const best: Fit = { c: ca, t: ca.map(() => 0), m: ma };
  let state = build(best), real = possible(state);
  if (!real) {
    // not a real skewb: the nearest real one, one or two changes away (a corner turned, two corners or two middles swapped)
    const near = (f: Fit): Fit[] => {
      const out: Fit[] = [];
      const swap = (a: number[], i: number, j: number) => a.map((v, k) => (k === i ? a[j] : k === j ? a[i] : v));
      for (let i = 0; i < 8; i++) { for (const t of [1, 2]) if (f.t[i] !== t) out.push({ ...f, t: f.t.map((v, k) => (k === i ? t : v)) }); for (let j = 0; j < i; j++) out.push({ ...f, c: swap(f.c, i, j), t: f.t.map((v, k) => (k === i || k === j ? 0 : v)) }); }
      for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) out.push({ ...f, m: swap(f.m, i, j) });
      return out;
    };
    const one = near(best).map((f) => ({ f, v: worth(f) })).sort((x, y) => y.v - x.v), two = one.slice(0, 12).flatMap(({ f }) => near(f).map((g) => ({ f: g, v: worth(g) })));
    const hit = [...one, ...two].sort((x, y) => y.v - x.v).slice(0, 400).find(({ f }) => possible(build(f)));
    if (hit) { state = build(hit.f); real = true; }
  }
  const fit = truthK(state), read = probs.map(argmax), all = samples.map((_, i) => i);
  const conflicts = all.filter((i) => clear[i] && fit[i] !== read[i]); // never change a clearly read sticker: show it, ringed
  const shown = all.map((i) => (clear[i] ? read[i] : fit[i]));
  let doubtful = [...new Set([...all.filter((i) => !clear[i]), ...conflicts])].sort((a, b) => a - b);
  const problem = conflicts.length || !real ? "unreadable" : doubtful.length ? "check" : null;
  if (problem && !doubtful.length) doubtful = all;
  return { shown, doubtful, conflicts, problem, rescan: [...new Set(doubtful.map((i) => PLACES[i].slot))], state };
}

// ---------- the step ----------
export type FoundK =
  | { kind: "solved"; hold: string }
  /** hold: the whole-puzzle turn from how it was scanned to how the card needs it */
  | { kind: "case"; stage: string; caseId: string; hold: string; done: number }
  /** a white corner in the wrong place underneath, now at the front right: F lifts it out */
  | { kind: "stuck"; hold: string; done: number };
const Y = ["", "y", "y2", "y'"], BACK: Record<string, string> = { "": "", y: "y'", y2: "y2", "y'": "y" };
const join = (...a: string[]) => a.filter(Boolean).join(" ");
const CARDS = (stage: string) => skewb.stages.find((s) => s.id === stage)!.cases!;
const GOAL: Record<string, (s: State) => boolean> = { twist: cornersDone, top: topDone, sides: allDone };
const whiteHome = (s: State) => piecesHome(s, (h) => h[1] === -1 && isCentre(h));
const home4 = (s: State) => CORNERS.filter((c) => c[1] === -1 && piecesHome(s, (h) => h.join() === c.join()));

export function findStepK(s: State): FoundK {
  const held = HOLDS.map((hold) => ({ hold, t: applyAlgS(s, hold) })).filter(({ t }) => whiteHome(t));
  const whole = held.find(({ t }) => layerDone(t));
  if (whole) {
    const { hold, t } = whole;
    if (allDone(t)) return { kind: "solved", hold };
    const stage = !cornersDone(t) ? "twist" : !topDone(t) ? "top" : "sides";
    for (const y of Y) for (const c of CARDS(stage)) if (GOAL[stage](applyAlgS(t, join(y, c.algs[0], BACK[y])))) return { kind: "case", stage, caseId: c.id, hold: join(hold, y), done: 4 };
    throw new Error(`no ${stage} card for this skewb`);
  }
  // the hold with the most white corners already in; then a card that puts in one more
  const sorted = held.map((h) => ({ ...h, done: home4(h.t) })).sort((a, b) => b.done.length - a.done.length);
  let stuck: FoundK | null = null;
  for (const { hold, t, done } of sorted) for (const y of Y) {
    for (const c of CARDS("layer")) {
      const u = applyAlgS(t, join(y, c.algs[0], BACK[y])), now = home4(u).map(String);
      if (whiteHome(u) && now.length === done.length + 1 && done.every((d) => now.includes(String(d)))) {
        if (stuck && stuck.done > done.length) return stuck;
        return { kind: "case", stage: "layer", caseId: c.id, hold: join(hold, y), done: done.length };
      }
    }
    const at = applyAlgS(t, y).find((k) => k.pos.join() === "1,-1,1")!;
    if (!stuck && at.home[1] === -1 && !done.some((d) => d.join() === at.home.join())) stuck = { kind: "stuck", hold: join(hold, y), done: done.length };
  }
  if (!stuck) throw new Error("no white corner to put in");
  return stuck;
}
