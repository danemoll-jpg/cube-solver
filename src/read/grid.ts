// Finding one straight-on face in the live camera picture. The guide is a
// big square; Dan only has to roughly fill it, so we search around it:
// size ±25%, position ±22% of the square, tilt about ±10°. A good grid has nine
// even patches that look like stickers, and a clear change in colour just
// outside its edge (the cube's border against the table) — that pins the
// size even on a stickerless cube, where same-coloured stickers merge.
import { hsv, kindOf, type Kind } from "./classify";
import { median, pixel, type Img, type RGB } from "./colour";

/** Analysis picture size (square, the middle of the camera picture). */
export const SCAN_SIZE = 200;
/** The guide square, as a share of the picture. */
export const GUIDE = 0.6;

/** n: stickers along a side (3 for the 3x3, 2 for the 2x2; 3 when missing). */
export interface Grid { cx: number; cy: number; size: number; rot: number; n?: number }
const nOf = (g: Grid) => g.n ?? 3;
export interface Cell { rgb: RGB; spread: number; slope: number; kind: Kind }
export interface GridRead {
  grid: Grid; cells: Cell[]; score: number;
  /** share of the lines between stickers that can be seen: a darker groove, or a different colour either side (0–1) */
  lines: number;
  /** the least clear of the four outer edges (0–1) */
  rim: number;
}

export const nominalGrid = (S = SCAN_SIZE, n = 3): Grid => ({ cx: S / 2, cy: S / 2, size: S * GUIDE, rot: 0, ...(n !== 3 ? { n } : {}) });

/** Picture point at face coordinates (u, v) in -n/2..n/2 cells (v down). */
function at(g: Grid, u: number, v: number): [number, number] {
  const c = g.size / nOf(g), cs = Math.cos(g.rot), sn = Math.sin(g.rot);
  return [g.cx + c * (u * cs - v * sn), g.cy + c * (u * sn + v * cs)];
}
/** Face coordinates of cell k's middle. */
const mid = (g: Grid, k: number): [number, number] => { const n = nOf(g), h = (n - 1) / 2; return [(k % n) - h, Math.floor(k / n) - h]; };
export const cellCentres = (g: Grid): [number, number][] => [...Array(nOf(g) ** 2).keys()].map((k) => at(g, ...mid(g, k)));

const P = [-0.27, -0.09, 0.09, 0.27];
function patch(img: Img, g: Grid, u: number, v: number): { rgb: RGB; spread: number; slope: number } {
  const px: RGB[] = [];
  const quad = [0, 1, 2, 3].map(() => [0, 0, 0]);
  P.forEach((a, ai) => P.forEach((b, bi) => {
    const [x, y] = at(g, u + a, v + b);
    const c = pixel(img, x, y);
    px.push(c);
    const q = quad[(ai >> 1) * 2 + (bi >> 1)];
    q[0] += c[0] / 4; q[1] += c[1] / 4; q[2] += c[2] / 4;
  }));
  const m = median(px);
  let d = 0;
  for (const p of px) d += Math.abs(p[0] - m[0]) + Math.abs(p[1] - m[1]) + Math.abs(p[2] - m[2]);
  // a shine is a smooth slope across the sticker: the four quarters differ (noise mostly averages out)
  let slope = 0;
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++)
    slope = Math.max(slope, (Math.abs(quad[i][0] - quad[j][0]) + Math.abs(quad[i][1] - quad[j][1]) + Math.abs(quad[i][2] - quad[j][2])) / 3);
  return { rgb: m, spread: d / px.length / 3, slope };
}

const diff = (a: RGB, b: RGB) => {
  // brightness-independent-ish difference: colour plus a weaker brightness part
  const sa = a[0] + a[1] + a[2] + 12, sb = b[0] + b[1] + b[2] + 12;
  const chroma = Math.abs(a[0] / sa - b[0] / sb) + Math.abs(a[1] / sa - b[1] / sb) + Math.abs(a[2] / sa - b[2] / sb);
  return chroma * 3 + Math.abs(sa - sb) / 255 * 0.5;
};

const lumOf = (c: RGB) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
/** Weight of "there is a dark groove between the stickers". */
const LINE_WEIGHT = 0.5;
/** A cube side shows at least this share of its lines, and all four outer edges this much (v6.2; measured in auto.test.ts). */
export const MIN_LINES = 0.7, MIN_RIM = 0.5;
export const isSide = (r: GridRead) => r.score <= MAX_GRID_SCORE && r.lines >= MIN_LINES && r.rim >= MIN_RIM;

/** Score of one grid (lower = better) and its cells. */
export function scoreGrid(img: Img, g: Grid, nominal: Grid): GridRead {
  const n = nOf(g), h = n / 2;
  const raw = [...Array(n * n).keys()].map((k) => patch(img, g, ...mid(g, k)));
  const max = Math.max(...raw.map((c) => Math.max(...c.rgb)));
  const cells: Cell[] = raw.map((c) => ({ ...c, kind: kindOf(c.rgb, max) }));
  let s = 0;
  for (const c of cells) {
    s += (Math.min(1, c.spread / (hsv(c.rgb).v * 0.1 + 9)) * 0.5 * 9) / (n * n); // even patches
    if (c.kind === "bad") s += (0.6 * 9) / (n * n); // grey/dark is table, not cube
  }
  // the border: just outside the face should differ from just inside
  let edge = 0;
  const sides = [0, 0, 0, 0];
  const e = h - 0.5; // middle of the outer cells
  for (let k = 0; k < n; k++) {
    const m = k - e;
    ([[m, -e, 0, -1], [m, e, 0, 1], [-e, m, -1, 0], [e, m, 1, 0]] as const).forEach(([u, v, du, dv], si) => {
      const inside = pixel(img, ...at(g, u + du * 0.3, v + dv * 0.3));
      const outside = pixel(img, ...at(g, u + du * 0.85, v + dv * 0.85));
      const d = Math.min(1, diff(inside, outside) / 0.35);
      edge += d; sides[si] += d / n;
    });
  }
  s += (1 - edge / (4 * n)) * 2.5;
  // the lines between stickers (v6.2): a darker groove under every one of them. Keeps the dots from settling a
  // row off, and tells a cube from a messy room (patches of table don't have grooves in the right places)
  const at2 = (u: number, v: number) => lumOf(pixel(img, ...at(g, u, v)));
  let dark = 0, seen = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n - 1; j++) for (const flip of [false, true]) {
    const a = cells[flip ? j * n + i : i * n + j], b = cells[flip ? (j + 1) * n + i : i * n + j + 1];
    const along = i - e, across = j - e + 0.5, lo = Math.min(lumOf(a.rgb), lumOf(b.rgb));
    let l = Infinity;
    for (const o of [-0.05, 0, 0.05]) for (const q of [-0.15, 0.15]) l = Math.min(l, flip ? at2(along + q, across + o) : at2(across + o, along + q));
    const d = Math.max(0, Math.min(1, (lo - l) / (lo * 0.25 + 4)));
    dark += d;
    if (d > 0.3 || (n > 2 && diff(a.rgb, b.rgb) > 0.2)) seen++; // a 2x2 has only four: each must be a real groove
  }
  const nl = 2 * n * (n - 1);
  s += (1 - dark / nl) * LINE_WEIGHT;
  // a grid one row off still has three good sides; every side must show the face's edge (Round 13; v6.2: every size)
  s += (1 - Math.min(...sides)) * (n >= 6 ? 2 : 1.5);
  // stay near the guide
  s += 0.6 * (Math.abs(Math.log(g.size / nominal.size)) + (Math.abs(g.cx - nominal.cx) + Math.abs(g.cy - nominal.cy)) / nominal.size + Math.abs(g.rot) / 0.4);
  return { grid: g, cells, score: s, lines: seen / nl, rim: Math.min(...sides) };
}

/** Best grid near the guide. Live: start from last frame's grid; if that still fits well, that's it (fast). */
export function findGrid(img: Img, prev?: Grid, n = 3): GridRead {
  const nom = nominalGrid(img.width, n), D = nom.size;
  // 6x6/7x7: a big side with a one-colour middle also "fits" a smaller grid: keep near the guide's size (Dan fills the outline)
  const sizeOk = (g: Grid) => n < 6 || (g.size > D * 0.84 && g.size < D * 1.2);
  if (prev && sizeOk(prev)) {
    const r = polishGrid(img, nom, scoreGrid(img, prev, nom), D, sizeOk);
    if (isSide(r) && r.score < MAX_GRID_SCORE * 0.6 && r.rim >= 0.7) return r;
  }
  const coarse: GridRead[] = [];
  for (const ds of [0.78, 0.89, 1, 1.12, 1.25])
    for (const dx of [-0.22, -0.11, 0, 0.11, 0.22])
      for (const dy of [-0.22, -0.11, 0, 0.11, 0.22])
        for (const rot of [-0.15, 0, 0.15]) { const g = { ...nom, cx: nom.cx + dx * D, cy: nom.cy + dy * D, size: D * ds, rot }; if (sizeOk(g)) coarse.push(scoreGrid(img, g, nom)); }
  coarse.sort((x, y) => x.score - y.score);
  // small stickers make the score bumpy: polish the best few starts, not just one (v6.2: for every size;
  // a 4x4 or 5x5 in the hand settled a row off half the time)
  let best = coarse[0];
  for (const start of coarse.slice(0, n === 2 ? 4 : n === 3 ? 6 : 8)) { const r = polishGrid(img, nom, start, D, sizeOk); if (r.score < best.score) best = r; }
  return best;
}

/** Nudge one thing at a time (size, left/right, up/down, tilt), smaller and smaller. */
function polishGrid(img: Img, nom: Grid, start: GridRead, D: number, sizeOk: (g: Grid) => boolean): GridRead {
  let cur = start, step = { s: 0.04, x: 0.04 * D, r: 0.06 };
  for (let round = 0; round < 4; round++) {
    let moved = true;
    for (let it = 0; moved && it < 6; it++) {
      moved = false;
      const b = cur.grid;
      for (const g of [{ ...b, size: b.size * (1 + step.s) }, { ...b, size: b.size * (1 - step.s) }, { ...b, cx: b.cx + step.x }, { ...b, cx: b.cx - step.x }, { ...b, cy: b.cy + step.x }, { ...b, cy: b.cy - step.x }, { ...b, rot: b.rot + step.r }, { ...b, rot: b.rot - step.r }]) {
        if (!sizeOk(g)) continue;
        const r = scoreGrid(img, g, nom);
        if (r.score < cur.score) { cur = r; moved = true; }
      }
    }
    step = { s: step.s / 2, x: step.x / 2, r: step.r / 2 };
  }
  return cur;
}

/**
 * Fit score gate for auto-capture (lower is better), from the fake scans in
 * src/read/scan.test.ts: right grids score up to ~1.4 (dim/glare), an empty
 * table ~2.5 and up.
 */
export const MAX_GRID_SCORE = 2.0;

/**
 * A patch this uneven is unsure: a shine across part of the sticker, or the
 * dot on an edge. "slope" = the biggest difference between the patch's four
 * quarters (0–255). Fake scans: normal stickers ≤ 6, dim and noisy ≤ 13,
 * stickers with a shine 9–83 (median 32).
 */
export const MAX_SLOPE = 15;
export const isUneven = (c: { rgb: RGB; spread: number; slope: number }) => c.slope > MAX_SLOPE || c.spread > 0.5 * (0.16 * hsv(c.rgb).v + 10);
