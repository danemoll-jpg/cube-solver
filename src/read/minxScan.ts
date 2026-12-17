// Reading a megaminx-family puzzle from 12 straight-on photos (Round 13).
//
// Order shown: the grey side from above (the side facing you at the bottom
// of the picture), then the five sides around it, turning the whole puzzle a
// fifth to the left each time (grey at the top of each picture); then turned
// over: the white side from above, and the five sides around it the same
// way. Which side faced you after turning it over isn't known, so all five
// ways are fitted and the clearly best one is used (if none is clearly best,
// Dan is asked to check).
//
// Colours: no colour scheme is assumed. Each side's own middle (it never
// moves) is the reference for "this side's colour"; every sticker is named
// by the middle it looks most like. Then the pieces are fitted (corners turn
// three ways, edges two; the bigger ones' centre pieces just swap), and a
// clearly read sticker is never overridden (red rings + "scan again" if the
// clear stickers can't make a real puzzle).
import { applyAlgM, changedM, coloursM, facesOf, geoOf, solvedM, stepOfPlace, type MState } from "../cube/minx";
import { CLEAR_P } from "./classify";
import { linToLab, toLinear, type RGB } from "./colour";
import { hungarian } from "./fit";
import { centroid, makeLayout, type Layout, type Pt } from "./shapes";

export interface ScanM { samples: RGB[]; uneven?: boolean[]; jpeg?: string }
export type ScansM = Record<string, ScanM>;

const pts = (s: string): Pt[] => { const a = s.trim().split(/\s+/).map(Number); const o: Pt[] = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
function hull(ps: Pt[]): Pt[] {
  const p = [...ps].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: Pt[] = [], up: Pt[] = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 1e-9) lo.pop(); lo.push(q); }
  for (const q of [...p].reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 1e-9) up.pop(); up.push(q); }
  const h = [...lo.slice(0, -1), ...up.slice(0, -1)];
  // drop corners that are hardly corners (points along a straight side, rounded): the outline's middle must be the shape's middle
  return h.filter((q, i) => { const a = h[(i + h.length - 1) % h.length], b = h[(i + 1) % h.length]; const t = Math.abs(cr(a, q, b)) / (Math.hypot(q[0] - a[0], q[1] - a[1]) * Math.hypot(b[0] - q[0], b[1] - q[1]) + 1e-12); return t > 0.05; });
}

/** One sticker the camera reads: a piece's stickers on one side (a middle's five pieces of picture are one). */
export interface CellM { face: string; orbit: string; i: number; fs: number[]; poly: Pt[]; mid: Pt }
interface FaceGeo { cells: CellM[]; outline: Pt[]; centre: Pt; nbAngle: Record<string, number> }

const GEO = new Map<string, Map<string, FaceGeo>>();
export function faceGeo(puzzle: string): Map<string, FaceGeo> {
  if (GEO.has(puzzle)) return GEO.get(puzzle)!;
  const g = geoOf(puzzle), { piece } = facesOf(puzzle);
  const out = new Map<string, FaceGeo>();
  for (const face of g.faces) {
    const groups = new Map<string, CellM>();
    for (const p of g.polys.filter((x) => x.face === face)) {
      const m = p.id.match(/^(\w+)-l(\d+)-o(\d+)$/)!;
      const k = `${m[1]}:${m[2]}`;
      if (!groups.has(k)) groups.set(k, { face, orbit: m[1], i: +m[2], fs: [], poly: [], mid: [0, 0] });
      const c = groups.get(k)!;
      c.fs.push(+m[3]); c.poly.push(...pts(p.points));
    }
    const cells = [...groups.values()].map((c) => { const poly = c.fs.length > 1 ? hull(c.poly) : c.poly; return { ...c, poly, mid: centroid(poly) }; });
    const all = cells.flatMap((c) => c.poly);
    const outline = hull(all);
    const centre = centroid(outline);
    // which way each neighbouring side is: through the edge pieces it shares
    const sum: Record<string, Pt> = {};
    for (const c of cells) {
      if (c.fs.length !== 1) continue;
      const fs = piece(c.orbit, c.i);
      if (fs.length !== 2) continue;
      const other = fs.find((x) => x !== face)!;
      const v = sum[other] ?? [0, 0];
      sum[other] = [v[0] + c.mid[0] - centre[0], v[1] + c.mid[1] - centre[1]];
    }
    const nbAngle: Record<string, number> = Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, Math.atan2(v[1], v[0])]));
    out.set(face, { cells, outline, centre, nbAngle });
  }
  GEO.set(puzzle, out);
  return out;
}

/** The 12 photos: which side, and which neighbour points which way (picture angle, y down). */
export interface SlotM { id: string; face: string; nb: string; at: number }
const DOWN = Math.PI / 2, UP = -Math.PI / 2;
/** The next side when the whole puzzle turns a fifth to the left: the neighbour 72° round (picture of the top side, front at the bottom). */
function ring(puzzle: string, top: string, front: string): string[] {
  const nb = faceGeo(puzzle).get(top)!.nbAngle;
  const norm = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const out = [front];
  while (out.length < 5) {
    const want = norm(nb[out[out.length - 1]] - (2 * Math.PI) / 5);
    out.push(Object.keys(nb).reduce((b, k) => (Math.abs(norm(nb[k] - want)) < Math.abs(norm(nb[b] - want)) ? k : b)));
  }
  return out;
}
const TOP = "U", BOTTOM = "D";
/** The photos for hypothesis k (which lower side faced you after turning it over). */
export function slotsM(puzzle: string, k = 0): SlotM[] {
  const upper = ring(puzzle, TOP, "F");
  const lowerAll = Object.keys(faceGeo(puzzle).get(BOTTOM)!.nbAngle);
  const lower = ring(puzzle, BOTTOM, ring(puzzle, BOTTOM, lowerAll[0])[k]);
  return [
    { id: "s0", face: TOP, nb: upper[0], at: DOWN },
    ...upper.map((f, n) => ({ id: `s${n + 1}`, face: f, nb: TOP, at: UP })),
    { id: "s6", face: BOTTOM, nb: lower[0], at: DOWN },
    ...lower.map((f, n) => ({ id: `s${n + 7}`, face: f, nb: BOTTOM, at: UP })),
  ];
}
export const SLOT_IDS = Array.from({ length: 12 }, (_, i) => `s${i}`);

/** A side as the camera sees it: cells turned so the slot's neighbour points the right way. */
function slotCells(puzzle: string, s: SlotM): { cells: CellM[]; layout: Layout } {
  const fg = faceGeo(puzzle).get(s.face)!;
  const th = s.at - fg.nbAngle[s.nb];
  const r = (p: Pt): Pt => { const x = p[0] - fg.centre[0], y = p[1] - fg.centre[1]; return [x * Math.cos(th) - y * Math.sin(th), x * Math.sin(th) + y * Math.cos(th)]; };
  const cells = fg.cells.map((c) => ({ ...c, poly: c.poly.map(r), mid: r(c.mid) }));
  return { cells, layout: { ...makeLayout(cells.map((c) => c.poly), fg.outline.map(r)), darkOk: true, px: fg.cells.length > 40 ? 360 : fg.cells.length > 20 ? 280 : undefined } };
}
const LAYOUTS = new Map<string, { cells: CellM[]; layout: Layout }>();
const slotGeo = (puzzle: string, s: SlotM) => {
  const key = `${puzzle}|${s.face}|${s.nb}|${s.at}`;
  if (!LAYOUTS.has(key)) LAYOUTS.set(key, slotCells(puzzle, s));
  return LAYOUTS.get(key)!;
};
/** What the guide shows for photo `id` (the lower photos look the same whichever side faced you). */
export const layoutM = (puzzle: string, id: string): Layout => slotGeo(puzzle, slotsM(puzzle, 0)[+id.slice(1)]).layout;
export const cellsPerSide = (puzzle: string) => faceGeo(puzzle).get(TOP)!.cells.length;

/** The cells (stickers) of photo n under hypothesis k, in the order the camera read them (hypothesis 0's layout). */
export function cellsAs(puzzle: string, n: number, k: number): CellM[] {
  const base = slotGeo(puzzle, slotsM(puzzle, 0)[n]), real = slotGeo(puzzle, slotsM(puzzle, k)[n]);
  if (k === 0 || n < 6) return real.cells;
  // same picture, other labels: match by where each sticker is (normalised layout positions)
  return base.layout.mids.map((m) => real.cells[real.layout.mids.reduce((bi, q, i) => (Math.hypot(q[0] - m[0], q[1] - m[1]) < Math.hypot(real.layout.mids[bi][0] - m[0], real.layout.mids[bi][1] - m[1]) ? i : bi), 0)]);
}

/** The 12 middles no outer-layer turn moves (each side's own colour), if the puzzle has them. */
export function fixedMiddles(puzzle: string): string | undefined {
  const g = geoOf(puzzle);
  return g.orbits.find((o) => o.n === 12 && o.name.startsWith("CENTERS") && Object.entries(g.moves).every(([m, mv]) => !/^[A-Z]+$/.test(m) || mv[o.name][0].every((x, i) => x === i)))?.name;
}

// ---------- colours ----------
const labOf = (c: RGB, max: number): RGB => { const k = 255 / Math.max(60, max); return linToLab(toLinear([Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)])); };
const dist = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * 1.3, (a[2] - b[2]) * 1.3);

export interface ReadingM {
  shown: string[]; doubtful: number[]; conflicts: number[];
  problem: null | "check" | "unreadable"; rescan: string[];
  state: MState; hypothesis: number; margin: number;
  /** colour of each side's middle as the camera saw it (for the check screen) */
  middleRgb: Record<string, RGB>;
}

/** Sticker index = photo × cells per side + cell. */
export function readMinx(puzzle: string, scans: ScansM, fixed: Record<number, string> = {}): ReadingM {
  if (SLOT_IDS.some((s) => !scans[s])) throw new Error("need all 12 sides");
  const C = cellsPerSide(puzzle);
  const fixedOrbit = fixedMiddles(puzzle);
  if (!fixedOrbit) throw new Error("no fixed middles");
  const samples: RGB[] = [], uneven: boolean[] = [], maxOf: number[] = [];
  SLOT_IDS.forEach((s, n) => {
    const sc = scans[s], mx = Math.max(...sc.samples.map((c) => Math.max(...c)));
    sc.samples.forEach((c, k) => { samples[n * C + k] = c; uneven[n * C + k] = !!sc.uneven?.[k]; maxOf[n * C + k] = mx; });
  });
  const labs = samples.map((c, i) => labOf(c, maxOf[i]));
  const logY = samples.map((c) => { const l = toLinear(c); return Math.log(Math.max(1e-4, 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2])); });
  let best: { k: number; total: number; r: Omit<ReadingM, "hypothesis" | "margin"> } | null = null;
  const tried: { total: number; state: string }[] = [];
  for (let k = 0; k < 5; k++) {
    const slots = slotsM(puzzle, k);
    const cellOf = slots.map((_, n) => cellsAs(puzzle, n, k));
    // references: each side's middle (photo n's fixed middle cell)
    const refs: Record<string, RGB> = {}, middleRgb: Record<string, RGB> = {};
    slots.forEach((s, n) => { const ci = cellOf[n].findIndex((c) => c.orbit === fixedOrbit); refs[s.face] = labs[n * C + ci]; middleRgb[s.face] = samples[n * C + ci]; });
    const faces = Object.keys(refs);
    // colour alone (each photo's brightness divided out)
    const hue = labs.map((l) => faces.map((x) => { const v = dist(l, refs[x]); return Math.exp(-(v * v) / (2 * 9 * 9)) + 1e-9; }));
    // …but white and grey differ only in brightness. Each photo's brightness (exposure) is worked out from
    // stickers whose colour is clear and not one of a look-alike pair, plus every photo's own middle; then
    // each sticker's brightness for its photo is compared with each colour's.
    const lookAlike = new Set(faces.filter((x) => faces.some((y) => y !== x && dist(refs[x], refs[y]) < 30)));
    const eq: { i: number; n: number; f: string }[] = [];
    slots.forEach((s, n) => eq.push({ i: n * C + cellOf[n].findIndex((c) => c.orbit === fixedOrbit), n, f: s.face }));
    hue.forEach((w, i) => { if (uneven[i]) return; const tot = w.reduce((a, b) => a + b, 0), j = w.indexOf(Math.max(...w)); if (w[j] / tot >= CLEAR_P && !lookAlike.has(faces[j])) eq.push({ i, n: Math.floor(i / C), f: faces[j] }); });
    const gain = new Array(12).fill(0), bright: Record<string, number> = {};
    for (let it = 0; it < 8; it++) {
      const sf: Record<string, [number, number]> = {};
      for (const e of eq) { const a = (sf[e.f] ??= [0, 0]); a[0] += logY[e.i] - gain[e.n]; a[1]++; }
      for (const f of faces) bright[f] = sf[f][0] / sf[f][1];
      const sn = Array.from({ length: 12 }, () => [0, 0]);
      for (const e of eq) { sn[e.n][0] += logY[e.i] - bright[e.f]; sn[e.n][1]++; }
      sn.forEach(([a, b], n) => (gain[n] = a / b));
    }
    // colours again, now each photo evened out by its worked-out exposure rather than by its brightest sticker
    // (a photo whose brightest sticker is grey would otherwise make that grey look white)
    const top = Math.max(...gain.map((g, n) => Math.max(...samples.slice(n * C, n * C + C).map((c) => Math.max(...toLinear(c)) * Math.exp(-g)))));
    const labs2 = samples.map((c, i) => { const k = Math.exp(-gain[Math.floor(i / C)]) / top, l = toLinear(c); return linToLab([Math.min(1, l[0] * k), Math.min(1, l[1] * k), Math.min(1, l[2] * k)]); });
    const refs2: Record<string, RGB> = {};
    eq.slice(0, 12).forEach((e) => (refs2[e.f] = labs2[e.i]));
    const hue2 = labs2.map((l) => faces.map((x) => { const v = dist(l, refs2[x]); return Math.exp(-(v * v) / (2 * 9 * 9)) + 1e-9; }));
    const probs = labs.map((_, i) => {
      const f = fixed[i];
      if (f) return Object.fromEntries(faces.map((x) => [x, x === f ? 1 : 0])) as Record<string, number>;
      const w = hue2[i].map((h, j) => { const d = logY[i] - gain[Math.floor(i / C)] - bright[faces[j]]; return h * (Math.exp(-(d * d) / (2 * 0.3 * 0.3)) + 1e-6); });
      const tot = w.reduce((a, b) => a + b, 0);
      return Object.fromEntries(faces.map((x, j) => [x, w[j] / tot])) as Record<string, number>;
    });
    const argmax = (q: Record<string, number>) => faces.reduce((a, b) => (q[b] > q[a] ? b : a));
    const clear = probs.map((q, i) => !!fixed[i] || (!uneven[i] && q[argmax(q)] >= CLEAR_P));
    // where each place's stickers were seen
    const seen = new Map<string, number>(); // `${orbit}:${i}:${f}` → sticker index
    slots.forEach((_, n) => cellOf[n].forEach((c, ci) => c.fs.forEach((f) => seen.set(`${c.orbit}:${c.i}:${f}`, n * C + ci))));
    const { state, total } = fitM(puzzle, probs, seen, fixedOrbit);
    const fitted = colourOfStickers(puzzle, state);
    const fitCol: string[] = [];
    for (const [key, i] of seen) fitCol[i] = fitted.get(key)!;
    const read = probs.map(argmax);
    const all = samples.map((_, i) => i);
    const conflicts = all.filter((i) => clear[i] && fitCol[i] !== read[i]);
    const unsure = all.filter((i) => !clear[i]);
    const shown = all.map((i) => (clear[i] ? read[i] : fitCol[i]));
    const doubtful = [...new Set([...unsure, ...conflicts])].sort((a, b) => a - b);
    const problem = conflicts.length ? "unreadable" : doubtful.length ? "check" : null;
    const rescan = [...new Set(doubtful.map((i) => SLOT_IDS[Math.floor(i / C)]))];
    const r = { shown, doubtful, conflicts, problem: problem as ReadingM["problem"], rescan, state, middleRgb };
    tried.push({ total, state: JSON.stringify(state) });
    if (!best || total > best.total) best = { k, total, r };
  }
  // ways that fit nearly as well but give a different puzzle (the same puzzle = no doubt: e.g. a solved white half looks the same every way)
  const bestState = JSON.stringify(best!.r.state);
  const margin = Math.min(Infinity, ...tried.filter((t) => t.state !== bestState).map((t) => best!.total - t.total));
  const out: ReadingM = { ...best!.r, hypothesis: best!.k, margin };
  // not clearly one way after turning it over: don't guess
  if (margin < 8 && !out.problem) { out.problem = "check"; out.doubtful = SLOT_IDS.slice(6).flatMap((_, n) => Array.from({ length: C }, (_, c) => (n + 6) * C + c)); out.rescan = SLOT_IDS.slice(6); }
  return out;
}

/** The side whose colour each sticker of a state has (by where that sticker sits when solved). */
export function colourOfStickers(puzzle: string, s: MState): Map<string, string> {
  const g = geoOf(puzzle), S0 = solvedM(puzzle);
  const face = new Map(g.polys.map((p) => [p.id, p.face]));
  const out = new Map<string, string>();
  for (const o of g.orbits) {
    const inv = new Map(S0[o.name].p.map((j, i0) => [j, i0]));
    s[o.name].p.forEach((j, i) => {
      for (let f = 0; f < o.ori; f++) {
        const ps = (o.ori - s[o.name].o[i] + f) % o.ori, i0 = inv.get(j)!, f0 = (ps + S0[o.name].o[i0]) % o.ori;
        const fc = face.get(`${o.name}-l${i0}-o${f0}`);
        if (fc) out.set(`${o.name}:${i}:${f}`, fc);
      }
    });
  }
  return out;
}

function fitM(puzzle: string, probs: Record<string, number>[], seen: Map<string, number>, fixedOrbit: string): { state: MState; total: number } {
  const g = geoOf(puzzle), S0 = solvedM(puzzle), face = new Map(g.polys.map((p) => [p.id, p.face]));
  const state: MState = {};
  let total = 0;
  const lp = (key: string, colour: string | undefined) => { const i = seen.get(key); return i === undefined || !colour ? 0 : Math.log(Math.max(1e-6, probs[i][colour] ?? 0)); };
  for (const o of g.orbits) {
    if (o.name === fixedOrbit) { state[o.name] = { p: [...S0[o.name].p], o: [...S0[o.name].o] }; continue; }
    const inv = new Map(S0[o.name].p.map((j, i0) => [j, i0]));
    const pieces = S0[o.name].p;
    // the colour sticker f of slot i shows when piece j sits there turned t
    const col = (i: number, j: number, t: number, f: number) => { const ps = (o.ori - t + f) % o.ori, i0 = inv.get(j)!, f0 = (ps + S0[o.name].o[i0]) % o.ori; return face.get(`${o.name}-l${i0}-o${f0}`); };
    const score = (i: number, j: number, t: number) => { let v = 0; for (let f = 0; f < o.ori; f++) v += lp(`${o.name}:${i}:${f}`, col(i, j, t, f)); return v; };
    // a middle's turn doesn't show; pieces with one sticker don't turn
    const turns = o.ori === 1 || (o.name.startsWith("CENTERS") && o.n === 12) ? [0] : [...Array(o.ori).keys()];
    const bestT = (i: number, j: number) => turns.reduce((b, t) => (score(i, j, t) > score(i, j, b) ? t : b), 0);
    const cost = pieces.map((_, i) => pieces.map((j) => -score(i, j, bestT(i, j))));
    const a = hungarian(cost);
    state[o.name] = { p: a.map((jj) => pieces[jj]), o: a.map((jj, i) => bestT(i, pieces[jj])) };
    a.forEach((jj, i) => (total -= cost[i][jj]));
  }
  return { state, total };
}

/** For tests: what the camera should see (fill colours) and the side-colour of each sticker, for a known puzzle shown with hypothesis k. */
export function truthM(puzzle: string, s: MState, k: number): { fills: string[]; sides: string[] } {
  const fills: string[] = [], sides: string[] = [];
  const fillOf = coloursM(s, puzzle), side = colourOfStickers(puzzle, s), C = cellsPerSide(puzzle);
  for (let n = 0; n < 12; n++) cellsAs(puzzle, n, k).forEach((c, ci) => { fills[n * C + ci] = fillOf.get(`${c.orbit}-l${c.i}-o${c.fs[0]}`)!; sides[n * C + ci] = side.get(`${c.orbit}:${c.i}:${c.fs[0]}`)!; });
  return { fills, sides };
}

// ---------- the megaminx's step (grey on top) ----------
export type FoundM = { kind: "solved" } | { kind: "turn-top" } | { kind: "stage"; stage: string };
const STEP_STAGE: Record<number, string> = { 1: "star", 2: "corners", 3: "edges2", 4: "corners2", 5: "edges5", 6: "corners6", 7: "edges7" };
export function findStepMega(s: MState): FoundM {
  const P = "megaminx";
  const wrong = changedM(s, P);
  if (!wrong.length) return { kind: "solved" };
  const step = Math.min(...wrong.map((w) => { const [o, i] = w.split(":"); return stepOfPlace(o, +i); }));
  if (step < 9) return { kind: "stage", stage: STEP_STAGE[step] };
  // the grey face: star, edges in place, corners in place, corners turned (any turn of the top)
  const col = colourOfStickers(P, s), top = new Set(geoOf(P).polys.filter((p) => p.face === "U").map((p) => p.id));
  const topEdges = [...top].filter((id) => id.startsWith("EDGES"));
  if (topEdges.some((id) => { const m = id.match(/^EDGES-l(\d+)-o(\d+)$/)!; return col.get(`EDGES:${m[1]}:${m[2]}`) !== "U"; })) return { kind: "stage", stage: "star-top" };
  const lastOf = (orbit: string) => [...new Set([...top].filter((id) => id.startsWith(orbit + "-")).map((id) => +id.match(/-l(\d+)-/)![1]))];
  const S0 = solvedM(P), turns = ["", "U", "U2", "U2'", "U'"].map((t) => (t ? applyAlgM(s, t, P) : s));
  const edgesOk = (x: MState) => lastOf("EDGES").every((i) => x.EDGES.p[i] === S0.EDGES.p[i] && x.EDGES.o[i] === S0.EDGES.o[i]);
  const cornersIn = (x: MState) => lastOf("CORNERS").every((i) => x.CORNERS.p[i] === S0.CORNERS.p[i]);
  const t = turns.find(edgesOk);
  if (!t) return { kind: "stage", stage: "edges-top" };
  if (!cornersIn(t)) return { kind: "stage", stage: "corners-place" };
  if (changedM(t, P).length) return { kind: "stage", stage: "corners-turn" };
  return { kind: "turn-top" };
}

/**
 * The bigger ones (Gigaminx, Teraminx, Master / Elite Kilominx): their steps
 * each finish one kind of piece (the data file's "o:KIND" pictures), in
 * order. Centre pieces are finished when they show their side's colour; edge
 * pieces when they match the rest of their edge (the edge's middle piece, if
 * it has one, and the edge pieces of earlier steps) — outer turns move whole
 * edges about and that's for later. After those: "solve it like a megaminx".
 */
export function findStepMinxN(puzzle: string, s: MState, stages: { id: string; caseMask?: string; picture: { mask: string } }[]): { kind: "solved" } | { kind: "stage"; stage: string } {
  const g = geoOf(puzzle), col = colourOfStickers(puzzle, s), { piece } = facesOf(puzzle);
  const polys = g.polys.map((p) => { const m = p.id.match(/^(\w+)-l(\d+)-o(\d+)$/)!; return { face: p.face, orbit: m[1], i: +m[2], colour: col.get(`${m[1]}:${m[2]}:${m[3]}`)! }; });
  if (polys.every((p) => p.colour === p.face)) return { kind: "solved" };
  // edge pieces grouped by the edge they're on and the side they show
  const group = (p: { face: string; orbit: string; i: number }) => `${[...piece(p.orbit, p.i)].sort().join("")}|${p.face}`;
  const midge = g.orbits.find((o) => o.name.startsWith("EDGES") && o.n === 30)?.name;
  const edgeOrbitsDone: string[] = midge ? [midge] : [];
  for (const st of stages) {
    const mask = st.caseMask ?? st.picture.mask;
    if (!mask.startsWith("o:")) continue;
    const orbits = mask.slice(2).split(",").filter(Boolean);
    for (const o of orbits) {
      if (o.startsWith("EDGES")) {
        const use = new Set([...edgeOrbitsDone, o]), groups = new Map<string, Set<string>>();
        for (const p of polys) if (use.has(p.orbit)) { const k = group(p); if (!groups.has(k)) groups.set(k, new Set()); groups.get(k)!.add(p.colour); }
        if ([...groups.values()].some((cs) => cs.size > 1)) return { kind: "stage", stage: st.id };
        edgeOrbitsDone.push(o);
      } else if (polys.some((p) => p.orbit === o && p.colour !== p.face)) return { kind: "stage", stage: st.id };
    }
  }
  // parity: whole edges swapped an odd number of times (outer turns never do that)
  const par = stages.find((x) => x.id === "parity"), outer = edgeOrbitsDone.find((o) => o !== midge) ?? edgeOrbitsDone[0];
  if (par && outer) {
    const at = new Map<string, Set<string>>();
    for (const p of polys) if (p.orbit === outer) { const k = [...piece(p.orbit, p.i)].sort().join(","); if (!at.has(k)) at.set(k, new Set()); at.get(k)!.add(p.colour); }
    const keys = [...at.keys()], idx = new Map(keys.map((k, i) => [k, i]));
    const perm = keys.map((k) => idx.get([...at.get(k)!].sort().join(",")) ?? -1);
    if (perm.every((x) => x >= 0) && new Set(perm).size === perm.length) {
      let odd = 0; const seen = new Set<number>();
      for (let i = 0; i < perm.length; i++) if (!seen.has(i)) { let j = i, len = 0; while (!seen.has(j)) { seen.add(j); j = perm[j]; len++; } odd += len - 1; }
      if (odd % 2) return { kind: "stage", stage: par.id };
    }
  }
  return { kind: "stage", stage: stages.find((x) => x.id === "like-megaminx")?.id ?? stages[stages.length - 1].id };
}
