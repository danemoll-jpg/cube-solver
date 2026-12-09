// Sticker colours: sample the photo, then decide which of the six colours each
// sticker is. The reference for each colour is the centre sticker of *this*
// cube in *this* light (photo 1 has the yellow, green and orange centres,
// photo 2 the yellow, blue and red ones; the shared yellow top links the two
// photos' light). White has no visible centre, so it is "brightest and
// least coloured" after a light correction fitted to the five centres.
import type { Face } from "../cube/sim";

export interface Img { width: number; height: number; data: Uint8ClampedArray | Uint8Array }
export type RGB = [number, number, number];

export function pixel(img: Img, x: number, y: number): RGB {
  const xi = Math.min(img.width - 1, Math.max(0, Math.round(x)));
  const yi = Math.min(img.height - 1, Math.max(0, Math.round(y)));
  const o = (yi * img.width + xi) * 4;
  return [img.data[o], img.data[o + 1], img.data[o + 2]];
}

export function median(cols: RGB[]): RGB {
  const m = (k: number) => {
    const v = cols.map((c) => c[k]).sort((a, b) => a - b);
    return v[v.length >> 1];
  };
  return [m(0), m(1), m(2)];
}

const lin = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
};
export const toLinear = (c: RGB): RGB => [lin(c[0]), lin(c[1]), lin(c[2])];

export function linToLab(c: RGB): RGB {
  const [r, g, b] = c;
  const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** Typical sticker colours (sRGB) — only used to correct the light and for white. */
export const CANON: Record<Face, RGB> = {
  U: [255, 213, 0], D: [255, 255, 255], F: [0, 155, 72], B: [0, 70, 173], R: [255, 88, 0], L: [196, 30, 58],
};
export const FACE_ORDER: Face[] = ["U", "D", "F", "B", "R", "L"];


export interface Classifier {
  /** Probability of each colour for a sampled sticker colour in a given photo. */
  probs(c: RGB, photo: 1 | 2): Record<Face, number>;
  refs: Record<1 | 2, Record<Face, RGB>>; // colour features actually used
}

/**
 * refs[photo][face] = sampled sRGB of that colour in that photo (at least the
 * yellow centre in both photos; the other photo's references are moved into
 * this photo's light via the shared yellow).
 */
export function makeClassifier(centres: { 1: Partial<Record<Face, RGB>>; 2: Partial<Record<Face, RGB>> }): Classifier {
  // Per-photo light correction: a per-channel gain fitted so the references
  // land near their typical colours (fixes yellowish lamps, blue daylight).
  const linC = { 1: mapVals(centres[1], toLinear), 2: mapVals(centres[2], toLinear) };
  const gains: Record<1 | 2, RGB> = { 1: [1, 1, 1], 2: [1, 1, 1] };
  const refs: Record<1 | 2, Record<Face, RGB>> = { 1: {} as Record<Face, RGB>, 2: {} as Record<Face, RGB> };
  for (const p of [1, 2] as const) {
    const o = p === 1 ? 2 : 1;
    const yp = linC[p].U!, yo = linC[o].U!;
    const xfer = (c: RGB): RGB => [c[0] * (yp[0] + 1e-3) / (yo[0] + 1e-3), c[1] * (yp[1] + 1e-3) / (yo[1] + 1e-3), c[2] * (yp[2] + 1e-3) / (yo[2] + 1e-3)];
    const all: Partial<Record<Face, RGB>> = { ...mapVals(linC[o], xfer), ...linC[p] };
    const g: RGB = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      let num = 0, den = 0;
      for (const f of Object.keys(all) as Face[]) {
        // compare colours at the same brightness so shadows don't count
        const m = all[f]![k] / (lum(all[f]!) + 1e-4), t = lin(CANON[f][k]) / lum(toLinear(CANON[f]));
        num += m * t; den += m * m;
      }
      g[k] = den > 0 ? num / den : 1;
    }
    const mean = (g[0] + g[1] + g[2]) / 3;
    gains[p] = [g[0] / mean, g[1] / mean, g[2] / mean];
    for (const f of Object.keys(all) as Face[]) refs[p][f] = feature(scale(all[f]!, gains[p]));
    if (!all.D) refs[p].D = [0, 0, Math.max(...(Object.values(refs[p]) as RGB[]).map((c) => c[2]))];
  }
  const SIG2 = 2 * 12 * 12;
  return {
    refs,
    probs(c, photo) {
      const x = feature(scale(toLinear(c), gains[photo]));
      const r = refs[photo];
      const out = {} as Record<Face, number>;
      let sum = 0;
      for (const f of FACE_ORDER) {
        const d = (x[0] - r[f][0]) ** 2 + (x[1] - r[f][1]) ** 2 + 20 * (x[2] - r[f][2]) ** 2;
        out[f] = Math.exp(-d / SIG2) + 1e-9;
        sum += out[f];
      }
      for (const f of FACE_ORDER) out[f] /= sum;
      return out;
    },
  };
}

const lum = (c: RGB) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
/**
 * What a colour looks like regardless of shadow: scale it to a fixed
 * brightness, then take its Lab colour (a, b), plus log-brightness (weak).
 */
function feature(c: RGB): RGB {
  const Y = Math.max(1e-4, lum(c));
  const k = 0.4 / Y;
  const lab = linToLab([c[0] * k, c[1] * k, c[2] * k]);
  return [lab[1], lab[2], Math.log(Y)];
}

function mapVals<T, U>(o: Partial<Record<Face, T>>, fn: (v: T) => U): Partial<Record<Face, U>> {
  const r: Partial<Record<Face, U>> = {};
  for (const k of Object.keys(o) as Face[]) r[k] = fn(o[k]!);
  return r;
}
const scale = (c: RGB, g: RGB): RGB => [c[0] * g[0], c[1] * g[1], c[2] * g[2]];

/** Box blur (radius r pixels), used to make the first rough fit less picky. */
export function blur(img: Img, r: number): Img {
  const { width: w, height: h } = img;
  const tmp = new Float32Array(w * h * 3), out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let c = 0; c < 3; c++) {
      let acc = 0;
      const row = y * w;
      for (let x = -r; x <= r; x++) acc += img.data[(row + Math.min(w - 1, Math.max(0, x))) * 4 + c];
      for (let x = 0; x < w; x++) {
        tmp[(row + x) * 3 + c] = acc / (2 * r + 1);
        acc += img.data[(row + Math.min(w - 1, x + r + 1)) * 4 + c] - img.data[(row + Math.max(0, x - r)) * 4 + c];
      }
    }
  for (let x = 0; x < w; x++)
    for (let c = 0; c < 3; c++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += tmp[(Math.min(h - 1, Math.max(0, y)) * w + x) * 3 + c];
      for (let y = 0; y < h; y++) {
        out[(y * w + x) * 4 + c] = acc / (2 * r + 1);
        acc += tmp[(Math.min(h - 1, y + r + 1) * w + x) * 3 + c] - tmp[(Math.max(0, y - r) * w + x) * 3 + c];
      }
    }
  for (let i = 3; i < out.length; i += 4) out[i] = 255;
  return { width: w, height: h, data: out };
}
