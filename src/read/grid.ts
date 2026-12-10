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

export interface Grid { cx: number; cy: number; size: number; rot: number }
export interface Cell { rgb: RGB; spread: number; slope: number; kind: Kind }
export interface GridRead { grid: Grid; cells: Cell[]; score: number }

export const nominalGrid = (S = SCAN_SIZE): Grid => ({ cx: S / 2, cy: S / 2, size: S * GUIDE, rot: 0 });

/** Picture point at face coordinates (u, v) in -1.5..1.5 cells (v down). */
function at(g: Grid, u: number, v: number): [number, number] {
  const c = g.size / 3, cs = Math.cos(g.rot), sn = Math.sin(g.rot);
  return [g.cx + c * (u * cs - v * sn), g.cy + c * (u * sn + v * cs)];
}
export const cellCentres = (g: Grid): [number, number][] => [...Array(9).keys()].map((k) => at(g, (k % 3) - 1, Math.floor(k / 3) - 1));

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

/** Score of one grid (lower = better) and its cells. */
export function scoreGrid(img: Img, g: Grid, nominal: Grid): GridRead {
  const raw = [...Array(9).keys()].map((k) => patch(img, g, (k % 3) - 1, Math.floor(k / 3) - 1));
  const max = Math.max(...raw.map((c) => Math.max(...c.rgb)));
  const cells: Cell[] = raw.map((c) => ({ ...c, kind: kindOf(c.rgb, max) }));
  let s = 0;
  for (const c of cells) {
    s += Math.min(1, c.spread / (hsv(c.rgb).v * 0.1 + 9)) * 0.5; // even patches
    if (c.kind === "bad") s += 0.6; // grey/dark is table, not cube
  }
  // the border: just outside the face should differ from just inside
  let edge = 0;
  for (let k = 0; k < 3; k++)
    for (const [u, v, du, dv] of [[k - 1, -1, 0, -1], [k - 1, 1, 0, 1], [-1, k - 1, -1, 0], [1, k - 1, 1, 0]] as const) {
      const inside = pixel(img, ...at(g, u + du * 0.3, v + dv * 0.3));
      const outside = pixel(img, ...at(g, u + du * 0.85, v + dv * 0.85));
      edge += Math.min(1, diff(inside, outside) / 0.35);
    }
  s += (1 - edge / 12) * 2.5;
  // stay near the guide
  s += 0.6 * (Math.abs(Math.log(g.size / nominal.size)) + (Math.abs(g.cx - nominal.cx) + Math.abs(g.cy - nominal.cy)) / nominal.size + Math.abs(g.rot) / 0.4);
  return { grid: g, cells, score: s };
}

/** Best grid near the guide (and near last frame's grid, if any). */
export function findGrid(img: Img, prev?: Grid): GridRead {
  const nom = nominalGrid(img.width);
  let best: GridRead | null = null;
  const tryG = (g: Grid) => { const r = scoreGrid(img, g, nom); if (!best || r.score < best.score) best = r; };
  const D = nom.size;
  for (const ds of [0.78, 0.89, 1, 1.12, 1.25])
    for (const dx of [-0.22, -0.11, 0, 0.11, 0.22])
      for (const dy of [-0.22, -0.11, 0, 0.11, 0.22])
        for (const rot of [-0.15, 0, 0.15]) tryG({ cx: nom.cx + dx * D, cy: nom.cy + dy * D, size: nom.size * ds, rot });
  if (prev) tryG(prev);
  // refine: shrink the steps around the best
  let step = { s: 0.05, x: 0.05 * D, r: 0.07 };
  for (let round = 0; round < 3; round++) {
    const b: Grid = best!.grid;
    for (const a of [-1, 0, 1])
      for (const bx of [-1, 0, 1])
        for (const by of [-1, 0, 1])
          for (const c of [-1, 0, 1])
            if (a || bx || by || c) tryG({ cx: b.cx + bx * step.x, cy: b.cy + by * step.x, size: b.size * (1 + a * step.s), rot: b.rot + c * step.r });
    step = { s: step.s / 2, x: step.x / 2, r: step.r / 2 };
  }
  return best!;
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
