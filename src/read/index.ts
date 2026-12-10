// The whole photo reading: two photos in, a cube (and how sure we are) out.
import type { Face } from "../cube/sim";
import { alignCandidates, hsv, topColours, topDisagreement, sampleStickers, stickerKinds, yellowish, type FitQuality } from "./align";
import { makeClassifier, median, type Img, type RGB } from "./colour";
import { fitCube, type Fit, type Probs } from "./fit";
import { CENTRE_INDEX, FACELETS, type Cam } from "./geometry";

export interface Reading {
  cams: [Cam, Cam];
  /** How well the outline fitted each photo (lower = better; see align.ts). */
  alignScores: [number, number];
  /** Median colour of each sticker per photo (top stickers appear in both). Kept for "share what the app saw". */
  samples: { 1: Record<number, RGB>; 2: Record<number, RGB> };
  probs: Probs;
  fit: Fit;
  /**
   * Something looks wrong:
   * - "unclear": the outline didn't find a cube (poor fit, no yellow middle on
   *   top, or too many grey patches) — no reading is shown;
   * - "hold": the cube is clearly seen but held another way round (`advice` says how);
   * - "unreadable": the colours don't make a real cube.
   */
  problem: null | "unclear" | "hold" | "unreadable";
  /** Plain-words advice for "hold". */
  advice?: string;
  /** How much the two photos disagree about the top, which both see (0 = same; see topDisagreement). */
  topMismatch: number;
  /** Fit details per photo (only right after reading, not from saved samples). */
  quality?: [FitQuality, FitQuality];
}

/**
 * The gate on the fit score (edges + colours + outside the guide; lower is
 * better), set from measured scores (npm test prints them):
 * - fake photos, right fits: normal median 0.04 (max 0.19), hard 0.05 (max
 *   0.25), dim desk scenes 0.23 (max 0.33);
 * - Dan's dim real photo (dan-01) once the outline sat on the cube: 0.24 / 0.31;
 * - the old outline on his keyboard: 0.44 / 0.48; empty desks: median 0.47.
 */
export const MAX_FIT_SCORE = 0.4;
/** Least share of a photo's stickers that must look like real stickers (coloured or bright white). */
export const MIN_CLEAR = 0.75;
/** Weight of "the two photos see the same top" when picking the fits. */
const W_AGREE = 0.6;

const ONE_HOT = (f: Face) => ({ U: 0, D: 0, F: 0, B: 0, R: 0, L: 0, [f]: 1 }) as Record<Face, number>;

export function readPhotos(img1: Img, img2: Img, opts: { wide?: boolean } = {}): Reading {
  void opts;
  // Each photo's best few fits; keep the pair whose tops (seen in both) agree.
  const c1 = alignCandidates(img1, 1), c2 = alignCandidates(img2, 2);
  const tops1 = c1.cands.map((c) => topColours(img1, c.cam, 1)), tops2 = c2.cands.map((c) => topColours(img2, c.cam, 2));
  let pick = [0, 0], best = Infinity;
  c1.cands.forEach((x, i) => c2.cands.forEach((y, j) => {
    const v = x.score + y.score + W_AGREE * topDisagreement(tops1[i], tops2[j]);
    if (v < best) { best = v; pick = [i, j]; }
  }));
  const a1 = c1.finish(c1.cands[pick[0]].cam), a2 = c2.finish(c2.cands[pick[1]].cam);
  const s1 = sampleStickers(img1, a1.cam, 1);
  const s2 = sampleStickers(img2, a2.cam, 2);
  const m1: Record<number, RGB> = {}, m2: Record<number, RGB> = {};
  s1.forEach((v, k) => (m1[k] = median(v)));
  s2.forEach((v, k) => (m2[k] = median(v)));
  return { ...fromSamples({ 1: m1, 2: m2 }, [a1.cam, a2.cam], [a1.score, a2.score]), quality: [a1.quality, a2.quality] };
}

type WhiteLook = Record<1 | 2, Record<number, "colour" | "white" | "bad">>;
/** Each sampled sticker: clearly coloured, bright white, or grey/dark ("bad"). */
function lookOf(samples: Reading["samples"]): WhiteLook {
  const out = { 1: {}, 2: {} } as WhiteLook;
  for (const p of [1, 2] as const) {
    const idx = FACELETS.filter((f) => f.photos.includes(p)).map((f) => f.i);
    const kinds = stickerKinds(idx.map((i) => samples[p][i]), idx.map(() => 0), idx.map((i) => Math.floor(i / 9)));
    idx.forEach((i, k) => (out[p][i] = kinds[k]));
  }
  return out;
}

export function fromSamples(samples: Reading["samples"], cams: [Cam, Cam], alignScores: [number, number], fixed: Record<number, Face> = {}): Reading {
  const look = lookOf(samples);
  // Pass 1: the centre stickers are the colour references.
  let refs: Refs = {
    1: { U: samples[1][CENTRE_INDEX.U], F: samples[1][CENTRE_INDEX.F], R: samples[1][CENTRE_INDEX.R] },
    2: { U: samples[2][CENTRE_INDEX.U], B: samples[2][CENTRE_INDEX.B], L: samples[2][CENTRE_INDEX.L] },
  };
  let probs = classify(samples, refs, fixed, look);
  let fit = fitCube(probs);
  // Pass 2: a centre can catch glare, so use the typical look of every
  // sticker the first pass gave that colour, and read again.
  refs = refsFromFit(samples, fit.colours, refs);
  probs = classify(samples, refs, fixed, look);
  fit = fitCube(probs);
  // A grey sticker is a doubtful one, never a confident white.
  const grey = FACELETS.filter((f) => !fixed[f.i] && f.photos.some((p) => look[p][f.i] === "bad")).map((f) => f.i);
  fit = { ...fit, doubtful: [...new Set([...fit.doubtful, ...grey])].sort((a, b) => a - b) };
  const top = (p: 1 | 2) => [...Array(9).keys()].map((i) => samples[p][i]);
  const topMismatch = topDisagreement(top(1), top(2));
  const base = { cams, alignScores, samples, probs, fit, topMismatch };
  if (Object.keys(fixed).length) return { ...base, problem: !fit.legal ? "unreadable" : null }; // Dan fixed colours: trust him
  const hold = holdCheck(samples, look);
  const clear = ([1, 2] as const).map((p) => Object.values(look[p]).filter((k) => k !== "bad").length / Object.keys(look[p]).length);
  const fitOk = Math.max(...alignScores) <= MAX_FIT_SCORE;
  if (fitOk && hold.clearlyWrong) return { ...base, problem: "hold", advice: hold.advice };
  if (!fitOk || !hold.yellowTop || hold.slipped || Math.min(...clear) < MIN_CLEAR) return { ...base, problem: "unclear" };
  if (!fit.legal || fit.doubtful.length >= 4) return { ...base, problem: "unreadable" };
  return { ...base, problem: null };
}

type Seen = "yellow" | "white" | "green" | "blue" | "orange or red" | "?";
const WORD: Record<Seen, string> = { yellow: "yellow", white: "white", green: "green", blue: "blue", "orange or red": "orange or red", "?": "?" };
/** A centre's colour in plain terms, only when it's clear. */
function seen(c: RGB, kind: "colour" | "white" | "bad"): Seen {
  if (kind === "bad") return "?";
  if (yellowish(c)) return "yellow";
  if (kind === "white") return "white";
  const { h } = hsv(c);
  if (h < 0) return "?";
  if (h < 30 || h >= 320) return "orange or red";
  if (h >= 100 && h < 175) return "green";
  if (h >= 185 && h < 260) return "blue";
  return "?";
}

/** Top sticker index after a quarter turn of the top (U index = (x+1)*3 + (z+1)). */
const quarter = (i: number) => { const x = Math.floor(i / 3) - 1, z = (i % 3) - 1; return (-z + 1) * 3 + (x + 1); };
/**
 * How far photo 2 is turned from where it should be (0 = half way round, as
 * asked; 1 or 3 = a quarter turn off; 2 = not turned at all), judged by
 * matching the top pattern, which both photos see. null = the top looks the
 * same every way round, so it can't tell.
 */
function extraTurn(samples: Reading["samples"]): number | null {
  const t1 = [...Array(9).keys()].map((i) => samples[1][i]);
  const d = [0, 1, 2, 3].map((k) => {
    const t2 = [...Array(9).keys()].map((i) => { let j = i; for (let n = 0; n < k; n++) j = quarter(j); return samples[2][j]; });
    return topDisagreement(t1, t2);
  });
  const best = d.indexOf(Math.min(...d));
  const others = d.filter((_, k) => k !== best);
  return Math.min(...others) - d[best] > 0.08 ? best : null;
}

const OPPOSITE: Partial<Record<Seen, Seen>> = { green: "blue", blue: "green", "orange or red": "orange or red" };

/** A side's middle (yellow is on top): warm light can push orange up to ~45°, so judge it with wider ranges. */
function seenSide(c: RGB, kind: "colour" | "white" | "bad"): Seen {
  if (kind === "bad") return "?";
  if (kind === "white") return "white";
  const { h } = hsv(c);
  if (h < 0) return "?";
  if (h < 48 || h >= 320) return "orange or red";
  if (h < 80) return "yellow";
  if (h < 180) return "green";
  if (h < 270) return "blue";
  return "?";
}

/**
 * Is the cube held the right way: yellow on top, green on the left in photo 1,
 * blue on the left in photo 2? It only says "held wrong" when the middles are
 * clearly seen AND fit one real cube across both photos; middles that can't
 * belong together mean the outline slipped (→ "couldn't see clearly"), not a
 * wrong hold. The advice says what it saw and what to do.
 */
function holdCheck(samples: Reading["samples"], look: WhiteLook): { yellowTop: boolean; clearlyWrong: boolean; slipped?: boolean; advice?: string } {
  const c = (p: 1 | 2, i: number) => seen(samples[p][i], look[p][i]);
  const top1 = c(1, CENTRE_INDEX.U), top2 = c(2, CENTRE_INDEX.U);
  const yellowTop = top1 === "yellow" && top2 === "yellow";
  const cs = (p: 1 | 2, i: number) => (yellowTop ? seenSide : seen)(samples[p][i], look[p][i]);
  const left1 = cs(1, CENTRE_INDEX.F), right1 = cs(1, CENTRE_INDEX.R), left2 = cs(2, CENTRE_INDEX.B), right2 = cs(2, CENTRE_INDEX.L);
  if (!yellowTop) {
    if (top1 === top2 && top1 !== "?" && top1 !== "yellow")
      return { yellowTop, clearlyWrong: true, advice: `I saw <b>${WORD[top1]}</b> in the middle of the top. Hold the cube with <b>yellow on top</b>, then take both photos again.` };
    return { yellowTop, clearlyWrong: false };
  }
  const sides = [left1, right1, left2, right2];
  // With yellow on top, a side's middle can't be yellow or white: the outline slipped.
  if (sides.some((x) => x === "yellow" || x === "white")) return { yellowTop, clearlyWrong: false, slipped: true };
  if (sides.includes("?")) return { yellowTop, clearlyWrong: false };
  if (left1 === "green" && left2 === "blue") return { yellowTop, clearlyWrong: false };
  const turn = extraTurn(samples);
  if (turn === 1 || turn === 3)
    return { yellowTop, clearlyWrong: true, advice: `Photo 2 looks only a quarter of the way round. Between the photos, turn the whole cube <b>half way round</b> (yellow stays on top) so <b>blue is on the left</b> and red on the right.` };
  if (turn === 2)
    return { yellowTop, clearlyWrong: true, advice: `The two photos look the same way round. For photo 2, turn the whole cube <b>half way round</b> (yellow stays on top) so <b>blue is on the left</b> and red on the right.` };
  // Photo 2 is half way round from photo 1 (or the top can't tell): the sides must be opposites.
  const oneCube = OPPOSITE[left1] === left2 && OPPOSITE[right1] === right2;
  if (!oneCube) return { yellowTop, clearlyWrong: false, slipped: true };
  if (left1 === "blue")
    return { yellowTop, clearlyWrong: true, advice: `The two photos are the other way round. Take <b>photo 1 with green on the left</b> and orange on the right, then photo 2 with blue on the left.` };
  return { yellowTop, clearlyWrong: true, advice: `In photo 1 I saw <b>${WORD[left1]}</b> on the left and <b>${WORD[right1]}</b> on the right. Keep yellow on top and turn the whole cube until <b>green is on the left</b> and orange on the right, then take both photos again.` };
}

type Refs = { 1: Partial<Record<Face, RGB>>; 2: Partial<Record<Face, RGB>> };

function classify(samples: Reading["samples"], refs: Refs, fixed: Record<number, Face>, white: WhiteLook): Probs {
  const cls = makeClassifier(refs);
  const probs: Probs = FACELETS.map((f) => {
    if (fixed[f.i]) return ONE_HOT(fixed[f.i]);
    const parts = f.photos.map((p) => {
      const q = cls.probs(samples[p][f.i], p); // top stickers: both photos vote
      // white is bright and colourless; anything else is not white
      const w = white[p][f.i];
      if (w !== "white") q.D *= w === "colour" ? 0.01 : 0.05;
      return q;
    });
    const out = {} as Record<Face, number>;
    let sum = 0;
    for (const k of ["U", "D", "F", "B", "R", "L"] as Face[]) {
      out[k] = parts.reduce((acc, q) => acc * q[k], 1);
      sum += out[k];
    }
    for (const k in out) out[k as Face] /= sum;
    return out;
  });
  for (const [f, i] of Object.entries(CENTRE_INDEX)) probs[i] = ONE_HOT(f as Face);
  return probs;
}

function refsFromFit(samples: Reading["samples"], colours: Face[], fallback: Refs): Refs {
  const out: Refs = { 1: { ...fallback[1] }, 2: { ...fallback[2] } };
  for (const p of [1, 2] as const)
    for (const f of ["U", "D", "F", "B", "R", "L"] as Face[]) {
      const got = FACELETS.filter((x) => x.photos.includes(p) && colours[x.i] === f).map((x) => samples[p][x.i]);
      if (got.length >= 2) out[p][f] = median(got);
    }
  return out;
}

/** Fixed colours Dan tapped in, on top of a reading. */
export function withFixes(r: Reading, fixed: Record<number, Face>): Reading {
  return fromSamples(r.samples, r.cams, r.alignScores, fixed);
}
