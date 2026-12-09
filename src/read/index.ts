// The whole photo reading: two photos in, a cube (and how sure we are) out.
import type { Face } from "../cube/sim";
import { align, sampleStickers } from "./align";
import { makeClassifier, median, type Img, type RGB } from "./colour";
import { fitCube, type Fit, type Probs } from "./fit";
import { CENTRE_INDEX, FACELETS, type Cam } from "./geometry";

export interface Reading {
  cams: [Cam, Cam];
  alignScores: [number, number];
  /** Median colour of each sticker per photo (top stickers appear in both). Kept for "share what the app saw". */
  samples: { 1: Record<number, RGB>; 2: Record<number, RGB> };
  probs: Probs;
  fit: Fit;
  /** Simple sanity checks, in plain words, when something looks wrong. */
  problem: null | "hold" | "unreadable";
}

const ONE_HOT = (f: Face) => ({ U: 0, D: 0, F: 0, B: 0, R: 0, L: 0, [f]: 1 }) as Record<Face, number>;

export function readPhotos(img1: Img, img2: Img, opts: { wide?: boolean } = {}): Reading {
  const a1 = align(img1, 1, opts.wide);
  const a2 = align(img2, 2, opts.wide);
  const s1 = sampleStickers(img1, a1.cam, 1);
  const s2 = sampleStickers(img2, a2.cam, 2);
  const m1: Record<number, RGB> = {}, m2: Record<number, RGB> = {};
  s1.forEach((v, k) => (m1[k] = median(v)));
  s2.forEach((v, k) => (m2[k] = median(v)));
  return fromSamples({ 1: m1, 2: m2 }, [a1.cam, a2.cam], [a1.score, a2.score]);
}

export function fromSamples(samples: Reading["samples"], cams: [Cam, Cam], alignScores: [number, number], fixed: Record<number, Face> = {}): Reading {
  // Pass 1: the centre stickers are the colour references.
  let refs: Refs = {
    1: { U: samples[1][CENTRE_INDEX.U], F: samples[1][CENTRE_INDEX.F], R: samples[1][CENTRE_INDEX.R] },
    2: { U: samples[2][CENTRE_INDEX.U], B: samples[2][CENTRE_INDEX.B], L: samples[2][CENTRE_INDEX.L] },
  };
  let probs = classify(samples, refs, fixed);
  let fit = fitCube(probs);
  // Pass 2: a centre can catch glare, so use the typical look of every
  // sticker the first pass gave that colour, and read again.
  refs = refsFromFit(samples, fit.colours, refs);
  probs = classify(samples, refs, fixed);
  fit = fitCube(probs);
  let problem: Reading["problem"] = null;
  if (!holdLooksRight(refsFromFit(samples, fit.colours, refs))) problem = "hold";
  else if (!fit.legal || fit.doubtful.length > 4) problem = "unreadable";
  return { cams, alignScores, samples, probs, fit, problem };
}

type Refs = { 1: Partial<Record<Face, RGB>>; 2: Partial<Record<Face, RGB>> };

function classify(samples: Reading["samples"], refs: Refs, fixed: Record<number, Face>): Probs {
  const cls = makeClassifier(refs);
  const probs: Probs = FACELETS.map((f) => {
    if (fixed[f.i]) return ONE_HOT(fixed[f.i]);
    const parts = f.photos.map((p) => cls.probs(samples[p][f.i], p)); // top stickers: both photos vote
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

/** Yellow on top and green on the left in photo 1, checked with plain colour rules. */
function holdLooksRight(refs: Refs): boolean {
  const hue = (c: RGB) => {
    const [r, g, b] = c.map((v) => v / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d < 0.04) return { h: -1, s: 0 };
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
    return { h, s: d / mx };
  };
  const top = hue(refs[1].U!);
  const front = hue(refs[1].F!);
  const yellowTop = top.h >= 25 && top.h <= 90 && top.s > 0.3;
  const greenFront = front.h >= 70 && front.h <= 200 && front.s > 0.2;
  return yellowTop && greenFront;
}

/** Fixed colours Dan tapped in, on top of a reading. */
export function withFixes(r: Reading, fixed: Record<number, Face>): Reading {
  return fromSamples(r.samples, r.cams, r.alignScores, fixed);
}
