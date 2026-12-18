// Finding one straight-on side of any puzzle in the live camera picture
// (Round 12: pyraminx, megaminx family, Square-1…). The same idea as the
// cube's square grid (grid.ts), for any shape: a side is a list of sticker
// cells (polygons in "side units", the side's outline 1 unit across) and an
// outline. We search around the guide (size, position, a little tilt) for the
// spot where every cell is an even patch of sticker colour and the outline
// has a clear change just outside it (the puzzle's black body / the table).
import { hsv, kindOf, type Kind } from "./classify";
import { sameSide } from "./auto";
import { median, pixel, type Img, type RGB } from "./colour";

export type Pt = [number, number];
/** One side's drawing in side units, picture axes (x right, y down), centred on (0, 0). */
export interface Layout {
  cells: Pt[][];
  outline: Pt[];
  /** each cell's middle (where its dot goes) */
  mids: Pt[];
  /** half-width of the patch read around each middle */
  r: number;
  /** dark stickers are real colours here (megaminx: dark blue, purple, dark green) */
  darkOk?: boolean;
  /** size of the square picture to read it from (default SHAPE_SIZE); more pixels for many small stickers */
  px?: number;
}
/** Where the side is in the picture: middle, size of one side unit in pixels, tilt. */
export interface Place { cx: number; cy: number; size: number; rot: number }
export interface ShapeCell { rgb: RGB; spread: number; slope: number; kind: Kind }
export interface ShapeRead { place: Place; cells: ShapeCell[]; score: number; /** share of the outline with a clear change across it (0–1) */ edge: number; /** share of the lines between stickers that can be seen (0–1) */ lines: number; /** few big stickers (a 2x2's side): fewer lines to tell it from a room, so all of them must show */ few?: boolean }

/** Analysis picture size (the middle square of the camera picture), as the cube scans. */
export const SHAPE_SIZE = 200;
/** The guide's size: one side unit is this share of the picture. */
export const SHAPE_GUIDE = 0.62;

export const centroid = (pts: Pt[]): Pt => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
/** A layout from cell polygons and an outline: recentred on the outline and scaled to 1 unit across. */
export function makeLayout(cells: Pt[][], outline: Pt[], rShare = 0.45): Layout {
  const c = centroid(outline);
  const xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]);
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const f = (p: Pt): Pt => [(p[0] - c[0]) / span, (p[1] - c[1]) / span];
  const cs = cells.map((poly) => poly.map(f)), ol = outline.map(f);
  const mids = cs.map(centroid);
  // the patch: a share of the smallest cell's inner radius (distance from middle to its nearest side)
  const inner = Math.min(...cs.map((poly, k) => Math.min(...poly.map((a, i) => distToSeg(mids[k], a, poly[(i + 1) % poly.length])))));
  return { cells: cs, outline: ol, mids, r: inner * rShare };
}
function distToSeg(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

export const nominalPlace = (S = SHAPE_SIZE): Place => ({ cx: S / 2, cy: S / 2, size: S * SHAPE_GUIDE, rot: 0 });
/** Picture point of a side-unit point. */
export function toPic(pl: Place, [u, v]: Pt): Pt {
  const cs = Math.cos(pl.rot), sn = Math.sin(pl.rot);
  return [pl.cx + pl.size * (u * cs - v * sn), pl.cy + pl.size * (u * sn + v * cs)];
}
export const dotsOf = (L: Layout, pl: Place): Pt[] => L.mids.map((m) => toPic(pl, m));

const P = [-1, -1 / 3, 1 / 3, 1];
function patch(img: Img, pl: Place, m: Pt, r: number): { rgb: RGB; spread: number; slope: number } {
  const px: RGB[] = [];
  const quad = [0, 1, 2, 3].map(() => [0, 0, 0]);
  P.forEach((a, ai) => P.forEach((b, bi) => {
    const c = pixel(img, ...toPic(pl, [m[0] + a * r, m[1] + b * r]));
    px.push(c);
    const q = quad[(ai >> 1) * 2 + (bi >> 1)];
    q[0] += c[0] / 4; q[1] += c[1] / 4; q[2] += c[2] / 4;
  }));
  const md = median(px);
  let d = 0;
  for (const p of px) d += Math.abs(p[0] - md[0]) + Math.abs(p[1] - md[1]) + Math.abs(p[2] - md[2]);
  let slope = 0;
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++)
    slope = Math.max(slope, (Math.abs(quad[i][0] - quad[j][0]) + Math.abs(quad[i][1] - quad[j][1]) + Math.abs(quad[i][2] - quad[j][2])) / 3);
  return { rgb: md, spread: d / px.length / 3, slope };
}

const diff = (a: RGB, b: RGB) => {
  const sa = a[0] + a[1] + a[2] + 12, sb = b[0] + b[1] + b[2] + 12;
  const chroma = Math.abs(a[0] / sa - b[0] / sb) + Math.abs(a[1] / sa - b[1] / sb) + Math.abs(a[2] / sa - b[2] / sb);
  return chroma * 3 + Math.abs(sa - sb) / 255 * 0.5;
};

/** Points just inside and just outside the outline, in pairs (side units). */
function borderPairs(L: Layout): [Pt, Pt][] {
  const c = centroid(L.outline), out: [Pt, Pt][] = [];
  const n = L.outline.length, per = Math.max(2, Math.round(12 / n));
  for (let i = 0; i < n; i++) {
    const a = L.outline[i], b = L.outline[(i + 1) % n];
    for (let k = 1; k <= per; k++) {
      const t = k / (per + 1), p: Pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      // outward normal
      let nx = b[1] - a[1], ny = -(b[0] - a[0]);
      const l = Math.hypot(nx, ny); nx /= l; ny /= l;
      if ((p[0] - c[0]) * nx + (p[1] - c[1]) * ny < 0) { nx = -nx; ny = -ny; }
      // inside: the nearest cell middle (a sticker); outside: past the body's rim
      const near = L.mids.reduce((best, m) => (Math.hypot(m[0] - p[0], m[1] - p[1]) < Math.hypot(best[0] - p[0], best[1] - p[1]) ? m : best));
      out.push([near, [p[0] + nx * 0.07, p[1] + ny * 0.07]]);
    }
  }
  return out;
}
const BORDER = new WeakMap<Layout, [Pt, Pt][]>();
/** The lines between stickers (black plastic, or a groove): each cell's side middles, with the cell. */
const GAPS = new WeakMap<Layout, [number, Pt][]>();
function gapsOf(L: Layout): [number, Pt][] {
  let g = GAPS.get(L);
  if (!g) { g = L.cells.flatMap((poly, k) => poly.map((a, i): [number, Pt] => { const b = poly[(i + 1) % poly.length]; return [k, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]]; })); GAPS.set(L, g); }
  return g;
}
/** Two stickers side by side, and where the line between them runs. */
const INNER = new WeakMap<Layout, [number, number, Pt][]>();
function innerOf(L: Layout): [number, number, Pt][] {
  let g = INNER.get(L);
  if (!g) {
    const all = gapsOf(L), tol = L.r * 0.7;
    g = all.flatMap(([a, p], i): [number, number, Pt][] => { const j = all.findIndex(([b, q], jj) => jj > i && b !== a && Math.hypot(p[0] - q[0], p[1] - q[1]) < tol); return j < 0 ? [] : [[a, all[j][0], [(p[0] + all[j][1][0]) / 2, (p[1] + all[j][1][1]) / 2]]]; });
    INNER.set(L, g);
  }
  return g;
}
/** Share of the lines between stickers that show: a darker groove, or a different colour either side. */
function linesSeen(img: Img, L: Layout, pl: Place, cells: ShapeCell[]): number {
  const inner = innerOf(L);
  if (!inner.length) return 1;
  let seen = 0;
  for (const [a, b, p] of inner) {
    const lo = Math.min(lum(cells[a].rgb), lum(cells[b].rgb)), d = L.r * 0.35;
    const l = Math.min(...[[0, 0], [d, 0], [-d, 0], [0, d], [0, -d]].map(([x, y]) => lum(pixel(img, ...toPic(pl, [p[0] + x, p[1] + y])))));
    if ((lo - l) / (lo * 0.25 + 4) > 0.3 || diff(cells[a].rgb, cells[b].rgb) > 0.2) seen++;
  }
  return seen / inner.length;
}
const lum = (c: RGB) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
/** Weight of "the lines between stickers are darker than the stickers" (lines the dots up on small stickers). */
export const GAP_WEIGHT = 1.0;

/** Score of one placement (lower = better) and its cells. */
export function scorePlace(img: Img, L: Layout, pl: Place, nominal: Place): ShapeRead {
  const raw = L.mids.map((m) => patch(img, pl, m, L.r));
  const max = Math.max(...raw.map((c) => Math.max(...c.rgb)));
  const cells: ShapeCell[] = raw.map((c) => { const k = kindOf(c.rgb, max); return { ...c, kind: k === "bad" && L.darkOk && hsv(c.rgb).v > 0.08 * max ? "colour" : k }; });
  const n = cells.length;
  let s = 0;
  for (const c of cells) {
    s += (Math.min(1, c.spread / (hsv(c.rgb).v * 0.1 + 9)) * 0.5 * 9) / n; // even patches
    if (c.kind === "bad") s += (0.6 * 9) / n; // grey/dark is table or body, not a sticker
  }
  let pairs = BORDER.get(L);
  if (!pairs) { pairs = borderPairs(L); BORDER.set(L, pairs); }
  let edge = 0;
  for (const [i, o] of pairs) edge += Math.min(1, diff(pixel(img, ...toPic(pl, i)), pixel(img, ...toPic(pl, o))) / 0.35);
  const edgeShare = edge / pairs.length;
  s += (1 - edgeShare) * 2.5;
  if (GAP_WEIGHT) {
    const gaps = gapsOf(L);
    let dark = 0;
    for (const [k, p] of gaps) { const c = lum(cells[k].rgb); dark += Math.max(0, Math.min(1, (c - lum(pixel(img, ...toPic(pl, p)))) / (c * 0.35 + 4))); }
    s += (1 - dark / gaps.length) * GAP_WEIGHT;
  }
  s += 0.6 * (Math.abs(Math.log(pl.size / nominal.size)) + (Math.abs(pl.cx - nominal.cx) + Math.abs(pl.cy - nominal.cy)) / nominal.size + Math.abs(pl.rot) / 0.4);
  return { place: pl, cells, score: s, edge: edgeShare, few: L.cells.length <= 4, get lines() { return linesSeen(img, L, pl, cells); } };
}

/** Best placement near the guide (and near last frame's, if any). */
/** Polish a placement: nudge one thing at a time (size, left/right, up/down, tilt), smaller and smaller. */
function polish(img: Img, L: Layout, start: ShapeRead, nom: Place): ShapeRead {
  let cur = start, step = { s: 0.05, x: 0.05 * nom.size, r: 0.07 };
  for (let round = 0; round < 4; round++) {
    let moved = true;
    for (let it = 0; moved && it < 6; it++) {
      moved = false;
      const b = cur.place;
      for (const pl of [
        { ...b, size: b.size * (1 + step.s) }, { ...b, size: b.size * (1 - step.s) },
        { ...b, cx: b.cx + step.x }, { ...b, cx: b.cx - step.x },
        { ...b, cy: b.cy + step.x }, { ...b, cy: b.cy - step.x },
        { ...b, rot: b.rot + step.r }, { ...b, rot: b.rot - step.r },
      ]) { const r = scorePlace(img, L, pl, nom); if (r.score < cur.score) { cur = r; moved = true; } }
    }
    step = { s: step.s / 2, x: step.x / 2, r: step.r / 2 };
  }
  return cur;
}

/** Best placement near the guide (and near last frame's, if any). */
export function findShape(img: Img, L: Layout, prev?: Place): ShapeRead {
  const nom = nominalPlace(img.width);
  // live: start from last frame's spot; if that still fits well, that's it (fast)
  if (prev) {
    const r = polish(img, L, scorePlace(img, L, prev, nom), nom);
    if (r.score < MAX_SHAPE_SCORE * 0.6 && r.edge >= MIN_SHAPE_EDGE && r.lines >= MIN_SHAPE_LINES) return r;
  }
  const D = nom.size;
  const coarse: ShapeRead[] = [];
  // many small stickers (bigger megaminxes) make the score bumpier still: a finer grid and more starts
  const many = L.cells.length > 20;
  const offs = many ? [-0.2, -0.15, -0.1, -0.05, 0, 0.05, 0.1, 0.15, 0.2] : [-0.2, -0.1, 0, 0.1, 0.2];
  const sizes = many ? [0.8, 0.88, 0.96, 1.04, 1.12, 1.2] : [0.82, 0.94, 1.06, 1.2];
  for (const ds of sizes)
    for (const dx of offs)
      for (const dy of offs)
        for (const rot of [-0.12, 0, 0.12]) coarse.push(scorePlace(img, L, { ...nom, cx: nom.cx + dx * D, cy: nom.cy + dy * D, size: nom.size * ds, rot }, nom));
  coarse.sort((x, y) => x.score - y.score);
  // small stickers (a pyraminx's) make the score bumpy: polish the best few, not just one
  let best = coarse[0];
  // many small stickers: the score has dips one ring of stickers in or out, so also start from where the outline fits best
  const starts = many ? [...new Set([...coarse.slice(0, 10), ...[...coarse].sort((x, y) => y.edge - x.edge || x.score - y.score).slice(0, 6)])] : coarse.slice(0, 6);
  for (const start of starts) { const r = polish(img, L, start, nom); if (r.score < best.score) best = r; }
  return best;
}

/** Auto-capture gate (lower is better); measured on the fake scans of each puzzle (see its *.test.ts). */
export const MAX_SHAPE_SCORE = 2.0;
/** …and the outline must stand out from what's around it this much (a side half on the table doesn't). */
export const MIN_SHAPE_EDGE = 0.85;
/** …and this share of the lines between its stickers must show: a messy room has no grooves in the right places (v6.2, auto.test.ts). */
export const MIN_SHAPE_LINES = 0.7;

/** The live scan's judgement of one frame (any shape): take it when the dots are clear, steady, and not the side just taken. */
export interface JudgeShape { ok: boolean; clear: boolean; /** the side is there (it may be taken even with some stickers unsure, see auto.ts) */ found: boolean; same: boolean; say: string }
export function judgeShape(r: ShapeRead, last?: RGB[], what = "one side of the puzzle", maxScore = MAX_SHAPE_SCORE): JudgeShape {
  const clear = r.cells.every((c) => c.kind !== "bad" && !isUnevenS(c));
  if (r.score > maxScore || r.edge < MIN_SHAPE_EDGE || r.lines < (r.few ? 1 : MIN_SHAPE_LINES)) return { ok: false, clear, found: false, same: false, say: `Fill the outline with ${what}.` };
  if (sameSide(r.cells.map((c) => c.rgb), last, r.cells.map((c) => c.kind === "bad" || isUnevenS(c)))) return { ok: false, clear, found: false, same: true, say: "Got that side ✓ Now turn it as the words above say." };
  if (!clear) return { ok: false, clear, found: true, same: false, say: "Some stickers are hard to see (a shine, or too dark). Tilt it a little, or find more light." };
  return { ok: true, clear, found: true, same: false, say: "Hold still…" };
}
/** Same rule as the cubes (grid.ts): a shine or an edge in the patch makes it unsure. */
export const isUnevenS = (c: { rgb: RGB; spread: number; slope: number }) => c.slope > 15 || c.spread > 0.5 * (0.16 * hsv(c.rgb).v + 10);
