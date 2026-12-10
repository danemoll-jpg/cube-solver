// Basic colour helpers for reading sticker colours from the camera.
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

/** Typical sticker colours (sRGB) — only used for the light correction. */
export const CANON: Record<Face, RGB> = {
  U: [255, 213, 0], D: [255, 255, 255], F: [0, 155, 72], B: [0, 70, 173], R: [255, 88, 0], L: [196, 30, 58],
};
