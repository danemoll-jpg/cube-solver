// From five straight-on face scans to a cube. Dan shows the yellow side first
// (green towards the bottom of the picture), then the four sides with yellow
// on top, in any order: each side is known by its middle colour.
//
// The rule that matters (Round 2b): the cube-solving step never overrides a
// clearly coloured sample. If the clear samples can't make a real cube, the
// screen shows exactly what was read with red rings, and offers to scan that
// side again — never a different cube.
import type { Face, Vec } from "../cube/sim";
import { CLEAR_P, hsv, makeFaceClassifier, type Kind } from "./classify";
import { median, type RGB } from "./colour";
import { fitCube, type Fit, type Probs } from "./fit";
import { FACELETS } from "./geometry";

/** The five scans, by the middle colour seen. Warm (orange/red) ones are told apart later. */
export type Slot = "yellow" | "green" | "blue" | "warmA" | "warmB";
export const SLOTS: Slot[] = ["yellow", "green", "blue", "warmA", "warmB"];

export interface Scan {
  /** 9 colours as the camera saw them: row by row, top-left first. */
  samples: RGB[];
  /** per cell: the patch was uneven (glare across part of it, or an edge) */
  uneven?: boolean[];
  /** small JPEG of what the camera saw (for the check screen and "send what the app saw") */
  jpeg?: string;
  /** where the grid sat (analysis-picture pixels), for debugging */
  grid?: { cx: number; cy: number; size: number; rot: number };
  manual?: boolean;
}
export type Scans = Partial<Record<Slot, Scan>>;

type Side = "U" | "F" | "R" | "B" | "L";
const N: Record<Side, Vec> = { U: [0, 1, 0], F: [0, 0, 1], R: [1, 0, 0], B: [0, 0, -1], L: [-1, 0, 0] };
/** Which way is "up" in the picture: yellow for the sides; green at the bottom for the yellow side. */
const UP: Record<Side, Vec> = { U: [0, 0, -1], F: [0, 1, 0], R: [0, 1, 0], B: [0, 1, 0], L: [0, 1, 0] };
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const same = (a: Vec, b: Vec) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

/** CELL[side][k] = facelet index of picture cell k (row * 3 + column). */
export const CELL: Record<Side, number[]> = (() => {
  const out = {} as Record<Side, number[]>;
  for (const s of Object.keys(N) as Side[]) {
    const n = N[s], up = UP[s], right = cross(up, n);
    out[s] = [...Array(9).keys()].map((k) => {
      const r = Math.floor(k / 3), c = k % 3;
      const pos = [0, 1, 2].map((a) => n[a] + right[a] * (c - 1) + up[a] * (1 - r)) as Vec;
      return FACELETS.find((f) => same(f.n, n) && same(f.pos, pos))!.i;
    });
  }
  return out;
})();
/** Picture cell of a facelet: [side, cell]. */
export const CELL_OF: [Side, number][] = (() => {
  const out: [Side, number][] = [];
  for (const s of Object.keys(CELL) as Side[]) CELL[s].forEach((i, k) => (out[i] = [s, k]));
  return out;
})();

/** Cell k of a grid turned a quarter turn `t` times. */
const turnCell = (k: number, t: number) => { let r = Math.floor(k / 3), c = k % 3; for (let i = 0; i < t; i++) [r, c] = [c, 2 - r]; return r * 3 + c; };

/**
 * How the scans fit on the cube: how far the yellow side was turned in the
 * picture (0 = green at the bottom, as asked), and which warm scan is orange.
 */
export interface Layout { turn: number; warmAIsOrange: boolean }

export interface FaceReading {
  layout: Layout;
  /** Per facelet (0–44): the sample, how it looks, and the colour shown. */
  samples: RGB[];
  kinds: Kind[];
  probs: Probs;
  fit: Fit;
  /** What the screen shows: Dan's fixes, else clear samples as read, else the fit's guess. */
  shown: Face[];
  /** Red rings: unsure samples, and clear samples the pieces don't agree with. */
  doubtful: number[];
  /** Clear samples that can't belong to a real cube with the others. */
  conflicts: number[];
  /** null = fine; "check" = a few red rings to look at; "unreadable" = not a real cube as read. */
  problem: null | "check" | "unreadable";
  /** Slots with a red ring (offer "scan this side again"). */
  rescan: Slot[];
}

const CENTRE_SET = new Set([4, 13, 22, 31, 40]);
const ONE_HOT = (f: Face) => ({ U: 0, D: 0, F: 0, B: 0, R: 0, L: 0, [f]: 1 }) as Record<Face, number>;
const argmax = (q: Record<Face, number>) => (Object.keys(q) as Face[]).reduce((a, b) => (q[b] > q[a] ? b : a));

function slotOf(side: Side, layout: Layout): Slot {
  if (side === "U") return "yellow";
  if (side === "F") return "green";
  if (side === "B") return "blue";
  return (side === "R") === layout.warmAIsOrange ? "warmA" : "warmB";
}

function readWith(scans: Scans, layout: Layout, fixed: Record<number, Face>): FaceReading {
  const samples: RGB[] = [], sideMax: number[] = [], uneven: boolean[] = [];
  const centres: Partial<Record<Face, RGB>> = {};
  for (const s of Object.keys(CELL) as Side[]) {
    const scan = scans[slotOf(s, layout)]!;
    const max = Math.max(...scan.samples.map((c) => Math.max(...c)));
    CELL[s].forEach((i, k) => {
      const kk = s === "U" ? turnCell(k, layout.turn) : k;
      samples[i] = scan.samples[kk];
      uneven[i] = !!scan.uneven?.[kk];
      sideMax[i] = max;
    });
    centres[s] = sideColour(scan);
  }
  const pass = (refs: Partial<Record<Face, RGB>>) => {
    const cls = makeFaceClassifier(refs);
    const kinds = samples.map((c, i) => cls.kind(c, sideMax[i], uneven[i]));
    const probs: Probs = samples.map((c, i) => (fixed[i] ? ONE_HOT(fixed[i]) : cls.probs(c, sideMax[i], uneven[i])));
    for (const s of Object.keys(CELL) as Side[]) probs[CELL[s][4]] = ONE_HOT(s);
    const clear = probs.map((q, i) => !!fixed[i] || (kinds[i] !== "bad" && q[argmax(q)] >= CLEAR_P));
    return { kinds, probs, clear };
  };
  // Pass 1: each side's middle is the reference. Pass 2: a middle can catch
  // glare or a lamp's tint, so use the typical look of every sticker clearly
  // read as that colour (with its own middle) and read again.
  const p1 = pass(centres);
  const refs: Partial<Record<Face, RGB>> = { ...centres };
  for (const s of [...Object.keys(CELL), "D"] as Face[]) {
    const got = samples.filter((_, i) => p1.clear[i] && !uneven[i] && argmax(p1.probs[i]) === s && !CENTRE_SET.has(i));
    if (got.length >= 2) refs[s] = median(centres[s] ? [...got, centres[s]!] : got);
  }
  const { kinds, probs, clear } = pass(refs);
  const fit = fitCube(probs);
  const read = probs.map(argmax);
  const conflicts = FACELETS.filter((f) => clear[f.i] && fit.colours[f.i] !== read[f.i]).map((f) => f.i);
  const unsure = FACELETS.filter((f) => !clear[f.i]).map((f) => f.i);
  // Never show a cube other than what was clearly read.
  const shown = FACELETS.map((f) => (clear[f.i] ? read[f.i] : fit.colours[f.i]));
  const doubtful = [...new Set([...unsure, ...conflicts])].sort((a, b) => a - b);
  const problem = conflicts.length || !fit.legal ? "unreadable" : doubtful.length ? "check" : null;
  const rescan = [...new Set(doubtful.map((i) => slotOf(CELL_OF[i][0], layout)))];
  return { layout, samples, kinds, probs, fit, shown, doubtful, conflicts, problem, rescan };
}

/**
 * The cube from five scans. With no layout given, it tries the four ways the
 * yellow side could have been turned and both ways round for orange/red, and
 * keeps the one where the clear samples make a real cube (ties: as asked,
 * then the redder warm middle is red).
 */
export function readFaces(scans: Scans, fixed: Record<number, Face> = {}, layout?: Layout): FaceReading {
  if (SLOTS.some((s) => !scans[s])) throw new Error("need all five sides");
  if (layout) return readWith(scans, layout, fixed);
  const redderA = warmHue(scans.warmA!.samples[4]) < warmHue(scans.warmB!.samples[4]);
  let best: FaceReading | null = null, bestScore = Infinity;
  for (const turn of [0, 1, 2, 3])
    for (const warmAIsOrange of [!redderA, redderA]) {
      const r = readWith(scans, { turn, warmAIsOrange }, fixed);
      const loglik = r.fit.colours.reduce((a, f, i) => a + Math.log(Math.max(1e-6, r.probs[i][f])), 0);
      const score = (r.fit.legal ? 0 : 1000) + 100 * r.conflicts.length - loglik + (turn ? 0.5 : 0) + (warmAIsOrange === !redderA ? 0 : 0.3);
      if (score < bestScore) { bestScore = score; best = r; }
    }
  return best!;
}

/**
 * The reference colour of a side: the median of the stickers on that side
 * with the same hue as its middle (±8°; red and orange are ~15° apart). A
 * shine washes a sticker's colour but keeps its hue, so one shiny middle no
 * longer spoils the whole side.
 */
function sideColour(scan: Scan): RGB {
  const c = hsv(scan.samples[4]);
  const like = scan.samples.filter((x, k) => {
    if (k !== 4 && scan.uneven?.[k]) return false;
    const h = hsv(x);
    const dh = Math.abs(((h.h - c.h + 540) % 360) - 180);
    return h.s >= 0.25 && dh <= 8;
  });
  return like.length >= 3 ? median(like) : scan.samples[4];
}

/** Hue of a warm colour, red = 0 (wraps purple-red to below 0). */
function warmHue([r, g, b]: RGB): number {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx === mn) return 0;
  let h = mx === r ? 60 * (((g - b) / (mx - mn)) % 6) : mx === g ? 60 * ((b - r) / (mx - mn) + 2) : 60 * ((r - g) / (mx - mn) + 4);
  if (h > 180) h -= 360;
  return h;
}

/** Fixed facelets Dan tapped are stored by facelet index, so the layout is kept with them. */
export const cellOf = (i: number) => CELL_OF[i];
export const sideSlot = slotOf;
export type { Side };

/** Sticker number (0–44) shown at each camera cell of a slot's scan, for drawing it as the camera saw it. */
export function faceletsOfSlot(slot: Slot, layout: Layout): number[] {
  const side = (["U", "F", "R", "B", "L"] as Side[]).find((s) => slotOf(s, layout) === slot)!;
  if (side !== "U") return CELL[side];
  const out: number[] = [];
  CELL.U.forEach((i, k) => (out[turnCell(k, layout.turn)] = i));
  return out;
}
