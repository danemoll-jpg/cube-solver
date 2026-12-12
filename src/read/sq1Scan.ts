// Square-1 camera scan (Round 13): only in cube shape, where every corner and
// edge sits at a fixed spot. Five photos like the 3x3: the top (looking down,
// front at the bottom of the picture), then the four sides with the top up,
// turning the whole puzzle a quarter to the left each time, then the bottom
// (tipped backwards). The bottom is needed: when both edges of one colour are
// in the bottom layer, only it says which is the yellow one.
//
// The cut decides the front, so how it's held is fitted: as told, turned half
// round, tipped over, or both. The middle layer's left half never turns over
// (red front, blue left, orange back), which tells them apart.
import { isCorner, PIECE, type Sq1 } from "../cube/sq1";
import { CLEAR_P, hsv, makeFaceClassifier, seenCentre } from "./classify";
import { median, type RGB } from "./colour";
import { hungarian } from "./fit";
import { makeLayout, type Layout, type Pt } from "./shapes";
import type { Face } from "../cube/sim";

export type ColSq = "Y" | "W" | "R" | "O" | "B" | "G";
export const COLS_SQ: ColSq[] = ["Y", "W", "R", "O", "B", "G"];
const AS_CUBE: Record<ColSq, Face> = { Y: "U", W: "D", G: "F", O: "R", R: "L", B: "B" };
export const SLOTS_SQ = ["top", "front", "right", "back", "left", "bottom"] as const;
export type SlotSq = (typeof SLOTS_SQ)[number];
export type ScansSq = Partial<Record<string, { samples: RGB[]; uneven?: boolean[] }>>;

// ---------- where things are (top view: x right, y towards you, angles on screen) ----------
const rad = (d: number) => (d * Math.PI) / 180;
const norm = (d: number) => ((d % 360) + 360) % 360;
const hit = (deg: number, r: number): Pt => { const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)), t = r / Math.max(Math.abs(c), Math.abs(s)); return [c * t, s * t]; };
function wedgePoly(a: number, b: number): Pt[] {
  while (a < 0) { a += 360; b += 360; } // the square's corners are looked for from 45° up
  const pts: Pt[] = [[0, 0], hit(a, 1)];
  for (let c = 45; c < 45 + 720; c += 90) if (c > a + 1e-6 && c < b - 1e-6) pts.push(hit(c, 1));
  pts.push(hit(b, 1));
  return pts;
}
/** Angles of wedge i (0–11 top, 12–23 bottom seen through the top), as the simulator's pictures. */
const angles = (i: number): [number, number] => (i < 12 ? [105 + 30 * i, 135 + 30 * i] : [75 - 30 * (i - 12), 105 - 30 * (i - 12)]);
const CORNER_SLOTS = [[0, 1], [3, 4], [6, 7], [9, 10], [13, 14], [16, 17], [19, 20], [22, 23]];
const EDGE_SLOTS = [2, 5, 8, 11, 12, 15, 18, 21];
const FACE_DIR: Record<Exclude<SlotSq, "top" | "bottom">, number> = { front: 90, right: 0, back: 270, left: 180 };
type Half = "L" | "R";
/** Rows of a side: top layer, middle, bottom layer (the middle is thinner). */
const ROWS: [number, number][] = [[-1, -0.26], [-0.26, 0.26], [0.26, 1]];

type Obs = { t: "ud"; w: number[] } | { t: "side"; w: number } | { t: "mid"; half: Half; face: number };
interface CellSq { poly: Pt[]; obs: Obs }

function cellsOf(slot: SlotSq): CellSq[] {
  if (slot === "top") {
    // looking down, front at the bottom of the picture: the top view itself
    const out: CellSq[] = [];
    for (const [a, b] of CORNER_SLOTS.slice(0, 4)) out.push({ poly: wedgePoly(angles(a)[0], angles(b)[1]), obs: { t: "ud", w: [a, b] } });
    for (const e of EDGE_SLOTS.slice(0, 4)) out.push({ poly: wedgePoly(...angles(e)), obs: { t: "ud", w: [e] } });
    return out;
  }
  if (slot === "bottom") {
    // tipped backwards: the bottom faces the camera, front at the top of the picture (the top view upside down)
    const flip = (q: Pt[]): Pt[] => q.map(([x, y]) => [x, -y]);
    const out: CellSq[] = [];
    for (const [a, b] of CORNER_SLOTS.slice(4)) out.push({ poly: flip(wedgePoly(angles(b)[0], angles(a)[1])), obs: { t: "ud", w: [a, b] } });
    for (const e of EDGE_SLOTS.slice(4)) out.push({ poly: flip(wedgePoly(...angles(e))), obs: { t: "ud", w: [e] } });
    return out;
  }
  const phi = FACE_DIR[slot], xOf = (th: number) => -Math.tan(rad(norm(th - phi + 180) - 180));
  const inFace = (a: number) => { const d = norm(a + 15 - phi + 180) - 180; return d > -45 && d < 45; }; // the wedge's middle
  const out: CellSq[] = [];
  const rect = (x0: number, x1: number, [y0, y1]: [number, number]): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  for (const [row, base] of [[0, 0], [2, 12]] as const)
    for (let i = base; i < base + 12; i++) {
      const [a, b] = angles(i);
      if (!inFace(a)) continue;
      const x0 = xOf(b), x1 = xOf(a); // larger angle is further left on every side
      out.push({ poly: rect(Math.min(x0, x1), Math.max(x0, x1), ROWS[row]), obs: { t: "side", w: i } });
    }
  // middle layer: the cut runs at 105° / 285°; the left half is 105°…285° through 180°
  if (slot === "left") out.push({ poly: rect(-1, 1, ROWS[1]), obs: { t: "mid", half: "L", face: phi } });
  else if (slot === "right") out.push({ poly: rect(-1, 1, ROWS[1]), obs: { t: "mid", half: "R", face: phi } });
  else {
    const cutX = xOf(slot === "front" ? 105 : 285);
    out.push({ poly: rect(-1, cutX, ROWS[1]), obs: { t: "mid", half: slot === "front" ? "L" : "R", face: phi } });
    out.push({ poly: rect(cutX, 1, ROWS[1]), obs: { t: "mid", half: slot === "front" ? "R" : "L", face: phi } });
  }
  return out;
}

const CELLS = Object.fromEntries(SLOTS_SQ.map((s) => [s, cellsOf(s)])) as Record<SlotSq, CellSq[]>;
export const cellCountSq = (slot: SlotSq) => CELLS[slot].length;
/** Sticker index = the slot's first index + cell. */
export const firstIndexSq = (slot: SlotSq) => SLOTS_SQ.slice(0, SLOTS_SQ.indexOf(slot)).reduce((a, s) => a + CELLS[s].length, 0);
export const STICKERS_SQ = SLOTS_SQ.reduce((a, s) => a + CELLS[s].length, 0);
export function layoutSq(slot: SlotSq): Layout {
  const square: Pt[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  return makeLayout(CELLS[slot].map((c) => c.poly), square);
}

// ---------- how it's held ----------
interface Hold { w: (i: number) => number; half: (h: Half) => Half; face: (f: number) => number }
const yaw: Hold = { w: (i) => (i < 12 ? (i + 6) % 12 : 12 + ((i - 12 + 6) % 12)), half: (h) => (h === "L" ? "R" : "L"), face: (f) => norm(f + 180) };
const pitch: Hold = { w: (i) => (i < 12 ? 12 + ((7 + i) % 12) : (i - 12 + 5) % 12), half: (h) => h, face: (f) => (f === 90 ? 270 : f === 270 ? 90 : f) };
const ident: Hold = { w: (i) => i, half: (h) => h, face: (f) => f };
const both: Hold = { w: (i) => yaw.w(pitch.w(i)), half: (h) => yaw.half(pitch.half(h)), face: (f) => yaw.face(pitch.face(f)) };
const HOLDS = [ident, yaw, pitch, both];

/** What the middle layer shows: the left half never turns over; the right half does at each "/". */
function midColour(half: Half, face: number, mid: 0 | 1): ColSq {
  if (half === "L") return face === 90 ? "R" : face === 270 ? "O" : "B";
  if (face === 0) return "G";
  return (face === 90) === (mid === 0) ? "R" : "O";
}

/** How sure each sticker is of each of the six colours (also the Skewb's, skewbScan.ts). The references come from the clear stickers of this very puzzle. */
export function sixColours(samples: RGB[], uneven: boolean[], sideMax: number[], fixed: Record<number, ColSq>) {
  const look = samples.map((c, i) => (uneven[i] ? null : seenCentre(c, sideMax[i])));
  const refs: Partial<Record<Face, RGB>> = {};
  for (const [seen, f] of [["yellow", "U"], ["green", "F"], ["blue", "B"], ["white", "D"]] as const) { const got = samples.filter((_, i) => look[i] === seen); if (got.length >= 2) refs[f] = median(got); }
  // red and orange: both "warm"; split them by hue if both are there
  const warm = samples.filter((_, i) => look[i] === "warm").map((c) => ({ c, h: (hsv(c).h + 60) % 360 })).sort((x, y) => x.h - y.h);
  if (warm.length >= 4 && warm[warm.length - 1].h - warm[0].h > 12) {
    let cut = 1, gap = -1;
    for (let k = 1; k < warm.length; k++) if (warm[k].h - warm[k - 1].h > gap) { gap = warm[k].h - warm[k - 1].h; cut = k; }
    if (gap > 6) { refs.L = median(warm.slice(0, cut).map((x) => x.c)); refs.R = median(warm.slice(cut).map((x) => x.c)); }
  }
  const cls = makeFaceClassifier({ U: [238, 205, 12], D: [235, 235, 230], F: [55, 165, 60], B: [35, 95, 150], L: [210, 40, 35], R: [245, 125, 25], ...refs });
  const kinds = samples.map((c, i) => cls.kind(c, sideMax[i], uneven[i]));
  const probs = samples.map((c, i) => {
    if (fixed[i]) return Object.fromEntries(COLS_SQ.map((x) => [x, x === fixed[i] ? 1 : 0])) as Record<ColSq, number>;
    const q = cls.probs(c, sideMax[i], uneven[i]), tot = COLS_SQ.reduce((a, x) => a + q[AS_CUBE[x]], 0);
    return Object.fromEntries(COLS_SQ.map((x) => [x, q[AS_CUBE[x]] / tot])) as Record<ColSq, number>;
  });
  const lp = (i: number, c: ColSq) => Math.log(Math.max(1e-6, probs[i][c]));
  const argmax = (q: Record<ColSq, number>) => COLS_SQ.reduce((a, b) => (q[b] > q[a] ? b : a));
  const clear = probs.map((q, i) => !!fixed[i] || (kinds[i] !== "bad" && q[argmax(q)] >= CLEAR_P));
  return { probs, clear, lp, argmax };
}

// ---------- reading ----------
export interface ReadingSq {
  shown: ColSq[]; doubtful: number[]; conflicts: number[];
  problem: null | "check" | "unreadable"; rescan: SlotSq[];
  state: Sq1; hold: number; margin: number;
}

export function readSq1(scans: ScansSq, fixed: Record<number, ColSq> = {}): ReadingSq {
  if (SLOTS_SQ.some((s) => !scans[s])) throw new Error("need all six photos");
  const samples: RGB[] = [], uneven: boolean[] = [], sideMax: number[] = [], obs: Obs[] = [];
  for (const s of SLOTS_SQ) {
    const sc = scans[s]!, mx = Math.max(...sc.samples.map((c) => Math.max(...c)));
    CELLS[s].forEach((c, k) => { samples.push(sc.samples[k]); uneven.push(!!sc.uneven?.[k]); sideMax.push(mx); obs.push(c.obs); });
  }
  const { probs, clear, lp, argmax } = sixColours(samples, uneven, sideMax, fixed);

  const tried: { total: number; state: string; r: ReadingSq }[] = [];
  HOLDS.forEach((h, hi) => {
    // what was seen at each wedge of the puzzle (as the simulator holds it)
    const side: number[] = [], ud: number[][] = Array.from({ length: 24 }, () => []), mids: { i: number; half: Half; face: number }[] = [];
    obs.forEach((o, i) => {
      if (o.t === "side") side[h.w(o.w)] = i;
      else if (o.t === "ud") o.w.forEach((w) => ud[h.w(w)].push(i));
      else mids.push({ i, half: h.half(o.half), face: h.face(o.face) });
    });
    const at = (w: number, colours: { side: ColSq; ud: ColSq }) => (side[w] !== undefined ? lp(side[w], colours.side) : 0) + ud[w].reduce((a, i) => a + lp(i, colours.ud) / ud[w].length, 0);
    const cornerScore = (slot: number[], k: number) => at(slot[0], { side: PIECE[k].sides[0], ud: PIECE[k].ud }) + at(slot[1], { side: PIECE[k].sides[1], ud: PIECE[k].ud });
    const edgeScore = (slot: number, k: number) => at(slot, { side: PIECE[16 + k].sides[0], ud: PIECE[16 + k].ud });
    const ca = hungarian(CORNER_SLOTS.map((s) => Array.from({ length: 8 }, (_, k) => -cornerScore(s, k))));
    const ea = hungarian(EDGE_SLOTS.map((s) => Array.from({ length: 8 }, (_, k) => -edgeScore(s, k))));
    const midScore = (m: 0 | 1) => mids.reduce((a, x) => a + lp(x.i, midColour(x.half, x.face, m)), 0);
    const mid: 0 | 1 = midScore(0) >= midScore(1) ? 0 : 1;
    const w: number[] = new Array(24);
    CORNER_SLOTS.forEach((s, j) => { w[s[0]] = 2 * ca[j]; w[s[1]] = 2 * ca[j] + 1; });
    EDGE_SLOTS.forEach((s, j) => (w[s] = 16 + ea[j]));
    const total = CORNER_SLOTS.reduce((a, s, j) => a + cornerScore(s, ca[j]), 0) + EDGE_SLOTS.reduce((a, s, j) => a + edgeScore(s, ea[j]), 0) + midScore(mid);
    // the colour each sticker should have, as fitted
    const fitCol: ColSq[] = [];
    obs.forEach((o, i) => {
      if (o.t === "side") { const sw = h.w(o.w), code = w[sw], p = PIECE[isCorner(code) ? code >> 1 : code]; fitCol[i] = p.sides[isCorner(code) ? code & 1 : 0]; }
      else if (o.t === "ud") fitCol[i] = PIECE[(c => (isCorner(c) ? c >> 1 : c))(w[h.w(o.w[0])])].ud;
      else fitCol[i] = midColour(h.half(o.half), h.face(o.face), mid);
    });
    const read = probs.map(argmax), all = samples.map((_, i) => i);
    const conflicts = all.filter((i) => clear[i] && fitCol[i] !== read[i]);
    const shown = all.map((i) => (clear[i] ? read[i] : fitCol[i]));
    const doubtful = [...new Set([...all.filter((i) => !clear[i]), ...conflicts])].sort((a, b) => a - b);
    const problem = conflicts.length ? "unreadable" : doubtful.length ? "check" : null;
    const rescan = [...new Set(doubtful.map((i) => slotOfIndex(i)))];
    const state: Sq1 = { w, mid };
    tried.push({ total, state: JSON.stringify(state), r: { shown, doubtful, conflicts, problem: problem as ReadingSq["problem"], rescan, state, hold: hi, margin: 0 } });
  });
  tried.sort((a, b) => b.total - a.total);
  const best = tried[0];
  const margin = Math.min(Infinity, ...tried.filter((t) => t.state !== best.state).map((t) => best.total - t.total));
  const out = { ...best.r, margin };
  if (margin < 6 && !out.problem) { out.problem = "check"; out.doubtful = obs.map((_, i) => i).filter((i) => obs[i].t === "mid"); out.rescan = [...new Set(out.doubtful.map(slotOfIndex))]; }
  return out;
}

function slotOfIndex(i: number): SlotSq {
  for (const s of SLOTS_SQ) { if (i < CELLS[s].length) return s; i -= CELLS[s].length; }
  return "bottom";
}

/** For tests: the colour each photo cell should show for a known puzzle, held one of the four ways. */
export function truthSq(s: Sq1, hold = 0): ColSq[] {
  const h = HOLDS[hold], out: ColSq[] = [];
  const codeAt = (w: number) => s.w[h.w(w)];
  for (const slot of SLOTS_SQ) for (const c of CELLS[slot]) {
    const o = c.obs;
    if (o.t === "side") { const code = codeAt(o.w); out.push(PIECE[isCorner(code) ? code >> 1 : code].sides[isCorner(code) ? code & 1 : 0]); }
    else if (o.t === "ud") { const code = codeAt(o.w[0]); out.push(PIECE[isCorner(code) ? code >> 1 : code].ud); }
    else out.push(midColour(h.half(o.half), h.face(o.face), s.mid));
  }
  return out;
}

/** Is it in cube shape (both layers square, lined up with the middle)? Corners only at the corner spots. */
export function cubeShape(s: Sq1): boolean {
  return CORNER_SLOTS.every(([a, b]) => isCorner(s.w[a]) && isCorner(s.w[b]) && s.w[a] >> 1 === s.w[b] >> 1 && (s.w[a] & 1) === 0);
}

// ---------- the step (cube shape, Dan's method: corner colours, edge colours, corners, edges, parity, middle) ----------
const SOLVED_W = [0, 1, 16, 2, 3, 17, 4, 5, 18, 6, 7, 19, 20, 8, 9, 21, 10, 11, 22, 12, 13, 23, 14, 15];
const turnW = (w: number[], a: number, b: number) => w.map((_, i) => (i < 12 ? w[(((i - a) % 12) + 12) % 12] : w[12 + ((((i - 12 - b) % 12) + 12) % 12)]));
export function findStepSq1(s: Sq1): { kind: "solved" } | { kind: "stage"; stage: string } {
  const top = (codes: number[]) => codes.every((c) => PIECE[isCorner(c) ? c >> 1 : c].ud === "Y");
  if (!top(CORNER_SLOTS.slice(0, 4).map(([a]) => s.w[a]))) return { kind: "stage", stage: "corners-ud" };
  if (!top(EDGE_SLOTS.slice(0, 4).map((e) => s.w[e]))) return { kind: "stage", stage: "edges-ud" };
  // turn each layer (quarter turns) so the corners are in place, if they can be
  for (const a of [0, 3, 6, 9]) for (const b of [0, 3, 6, 9]) {
    const w = turnW(s.w, a, b);
    if (!CORNER_SLOTS.every(([x, y]) => w[x] === SOLVED_W[x] && w[y] === SOLVED_W[y])) continue;
    if (EDGE_SLOTS.every((e) => w[e] === SOLVED_W[e])) return s.mid ? { kind: "stage", stage: "middle" } : { kind: "solved" };
    // edges: an odd swap can't be done by the edge algs: parity
    const perm = EDGE_SLOTS.map((e) => EDGE_SLOTS.indexOf(SOLVED_W.indexOf(w[e])));
    let odd = 0; const seen = new Set<number>();
    for (let i = 0; i < 8; i++) if (!seen.has(i)) { let j = i, len = 0; while (!seen.has(j)) { seen.add(j); j = perm[j]; len++; } odd += len - 1; }
    return { kind: "stage", stage: odd % 2 ? "parity" : "ep" };
  }
  return { kind: "stage", stage: "cp" };
}
