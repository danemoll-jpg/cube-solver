// Sticker colours from the face scans. Each scanned side's middle sticker is
// the reference for that colour (in this light); white has no middle we can
// see, so it is "bright and colourless". A sample that is grey, dark or far
// from every reference is "unsure" (red ring) — never forced into a colour.
import type { Face } from "../cube/sim";
import { CANON, linToLab, toLinear, type RGB } from "./colour";

export type Kind = "colour" | "white" | "bad";

export function hsv([r, g, b]: RGB): { h: number; s: number; v: number } {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = -1;
  if (d > 0) {
    if (mx === r) h = 60 * (((g - b) / d) % 6);
    else if (mx === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
    if (h < 0) h += 360;
  }
  return { h, s: mx ? d / mx : 0, v: mx };
}

/**
 * Thresholds, measured on Dan's real stickers (dan-01, dan-02) — see
 * src/read/classify.test.ts:
 * - real yellow: hue 49–51, saturation 0.61–1.0, brightness 224–244 (the
 *   brightest sticker in view); the brown/grey table that passed as "yellow"
 *   in dan-02: hue 22–37 or saturation under 0.10, brightness 109–138, i.e.
 *   about half as bright as the stickers next to it.
 * - so yellow needs hue 40–75 and brightness at least 0.6 × the brightest
 *   sample of the same side, and is never "grey" (saturation under 0.25
 *   unless it is bright, see white).
 */
export const YELLOW_HUE: [number, number] = [40, 75];
/**
 * A deep, fully saturated yellow under a warm lamp drifts to hue ~39 (fake
 * dim scans through the browser camera); brown never gets above saturation
 * 0.6, so hue 34–40 counts as yellow when saturation is at least 0.85.
 */
const yellowHue = (h: number, s: number) => (h >= YELLOW_HUE[0] && h <= YELLOW_HUE[1]) || (h >= 34 && h < YELLOW_HUE[0] && s >= 0.85);
export const YELLOW_MIN_REL_V = 0.6;
/**
 * Coloured: saturation at least this. Real coloured stickers are 0.6–1.0
 * (dark blue in shade ~0.6); a white sticker under a warm lamp looks brown,
 * up to ~0.37 (fake dim scans); grey table 0.05–0.2.
 */
export const MIN_COLOUR_S = 0.4;
/** White: colourless and bright, compared with the brightest sample of the same side. */
export const WHITE_MIN_REL_V = 0.6;

/** What a sample looks like, given the brightest sample (max channel) on the same side. */
export function kindOf(c: RGB, sideMax: number): Kind {
  const { s, v } = hsv(c);
  if (s >= MIN_COLOUR_S && v >= 0.2 * sideMax && v * s >= 18) return "colour";
  if (s < MIN_COLOUR_S && v >= WHITE_MIN_REL_V * sideMax && v >= 90) return "white";
  return "bad";
}

/** Could this sample be a yellow sticker at all? (Rules out brown, grey and shadow.) */
export function canBeYellow(c: RGB, sideMax: number): boolean {
  const { h, s, v } = hsv(c);
  return yellowHue(h, s) && s >= 0.12 && v >= YELLOW_MIN_REL_V * sideMax;
}

/** A middle sticker's colour, for the live scan (absolute, no references yet). */
export type Seen = "yellow" | "green" | "blue" | "warm" | "white" | null;
/** sideMax: the brightest dot on the same side (a yellow middle is never much darker than it). */
export function seenCentre(c: RGB, sideMax = 0): Seen {
  const { h, s, v } = hsv(c);
  if (v < 20 || (v < 40 && s < 0.6)) return null; // dark blue in a dim room can be ~30
  if (s < 0.25) return v >= 120 ? "white" : null;
  if (yellowHue(h, s)) return s >= 0.35 && v >= 60 && v >= YELLOW_MIN_REL_V * sideMax ? "yellow" : null;
  if (h >= 80 && h < 175) return "green";
  if (h >= 180 && h < 265) return "blue";
  if (h < 38 || h >= 330) return s >= 0.4 ? "warm" : null;
  return null;
}

const lum = (c: RGB) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
/** Colour regardless of shadow: Lab (a, b) at a fixed brightness. */
function chroma(lin: RGB): [number, number] {
  const k = 0.4 / Math.max(1e-4, lum(lin));
  const lab = linToLab([lin[0] * k, lin[1] * k, lin[2] * k]);
  return [lab[1], lab[2]];
}

export interface FaceClassifier {
  /** Probability of each colour for a sample, given the brightest sample of its side. */
  probs(c: RGB, sideMax: number, uneven?: boolean): Record<Face, number>;
  kind(c: RGB, sideMax: number, uneven?: boolean): Kind;
}

const FACES: Face[] = ["U", "D", "F", "B", "R", "L"];
const SIG2 = 2 * 8 * 8;
/** How far the light correction goes (0 = none, 1 = all the way to textbook colours). */
export const GAIN_STRENGTH = 0.5;

/**
 * Distance between two colours (Lab a, b at fixed brightness): the hue
 * difference as an arc at the smaller of the two saturations, plus half the
 * saturation difference. Hue counts most: a shine or a shadow changes how
 * strong a colour is, much less which colour it is.
 */
function dist2(x: [number, number], r: [number, number]): number {
  const mx = Math.hypot(x[0], x[1]), mr = Math.hypot(r[0], r[1]);
  let da = Math.abs(Math.atan2(x[1], x[0]) - Math.atan2(r[1], r[0]));
  if (da > Math.PI) da = 2 * Math.PI - da;
  const arc = da * Math.min(mx, mr);
  return arc * arc + (0.5 * (mx - mr)) ** 2;
}

/** Further than this (Lab units at fixed brightness) from every reference: unsure. */
export const FAR = 30;

/** centres: the middle sample of each scanned side (U, F, R, B, L). */
export function makeFaceClassifier(centres: Partial<Record<Face, RGB>>): FaceClassifier {
  // One light correction for all sides (same room, seconds apart): per-channel
  // gains that bring the five middles nearest their usual colours.
  const known = (Object.keys(centres) as Face[]).filter((f) => f !== "D");
  const g: RGB = [1, 1, 1];
  for (let k = 0; k < 3; k++) {
    let num = 0, den = 0;
    for (const f of known) {
      const m = toLinear(centres[f]!), t = toLinear(CANON[f]);
      const a = m[k] / (lum(m) + 1e-4), b = t[k] / (lum(t) + 1e-4);
      num += a * b; den += a * a;
    }
    g[k] = den > 0 ? num / den : 1;
  }
  const mean = (g[0] + g[1] + g[2]) / 3;
  // only part of the way: Dan's real middles are not textbook colours (full gains turned his orange red)
  const gain: RGB = [0, 1, 2].map((k) => 1 + GAIN_STRENGTH * (g[k] / mean - 1)) as RGB;
  const fix = (c: RGB): RGB => { const l = toLinear(c); return [l[0] * gain[0], l[1] * gain[1], l[2] * gain[2]]; };
  // white: what a plain white sticker looks like after this correction (or a learnt white, pass 2)
  const paleYellow = !!centres.U && hsv(centres.U).s < 0.4;
  const refs: Partial<Record<Face, [number, number]>> = { D: chroma(fix(centres.D ?? [235, 235, 230])) };
  for (const f of known) refs[f] = chroma(fix(centres[f]!));
  return {
    kind: (c, sideMax, uneven) => (uneven ? "bad" : kindOf(c, sideMax)),
    probs(c, sideMax, uneven) {
      const x = chroma(fix(c));
      const kind = uneven ? "bad" : kindOf(c, sideMax);
      const out = {} as Record<Face, number>;
      let sum = 0, dmin = Infinity;
      for (const f of FACES) {
        const r = refs[f];
        if (!r) { out[f] = 1e-9; continue; }
        const d2 = dist2(x, r);
        if (f !== "D") dmin = Math.min(dmin, d2);
        out[f] = Math.exp(-d2 / SIG2) + 1e-9;
        if (f === "D" && kind === "colour") out[f] *= 1e-3; // a coloured sample is never white
        if (f === "D" && kind === "bad") out[f] *= 1e-3; // a grey/dark one is never a confident white
        if (f === "U" && !canBeYellow(c, sideMax)) out[f] *= 1e-4; // brown, grey or shadow is never yellow
        sum += out[f];
      }
      for (const f of FACES) out[f] /= sum;
      const far = kind === "colour" && Math.sqrt(dmin) > FAR + 900 / (hsv(c).v + 10); // a colour unlike any middle (glare, odd light)
      // when the yellow middle itself is washed out, white and yellow can't be told apart
      const paleCall = kind === "white" && paleYellow;
      if (kind === "bad" || far || paleCall) for (const f of FACES) out[f] = 1 / 6; // grey/dark: unsure, let the pieces decide (red ring)
      return out;
    },
  };
}

/** A sample counts as clearly read when it looks like a sticker and one colour wins clearly. */
export const CLEAR_P = 0.85;
