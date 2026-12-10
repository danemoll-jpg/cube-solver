// Edge map + distance map of a photo, for lining the cube's grid lines up
// with the sticker borders in the picture ("chamfer matching"): the score is
// how far each model line point is from the nearest edge, which changes
// smoothly as the guess moves, so a rough guess slides into place.
import { blur, type Img } from "./colour";

export interface DistMap { width: number; height: number; d: Float32Array }

export function edgeDistance(photo: Img, smooth = 1): DistMap {
  // smooth first so sensor noise doesn't count as edges
  const img = smooth > 0 ? blur(photo, smooth) : photo;
  const { width: w, height: h, data } = img;
  const mag = new Float32Array(w * h);
  const at = (x: number, y: number, c: number) => data[(y * w + x) * 4 + c];
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      let m = 0;
      for (let c = 0; c < 3; c++) {
        const gx = at(x + 1, y - 1, c) + 2 * at(x + 1, y, c) + at(x + 1, y + 1, c) - at(x - 1, y - 1, c) - 2 * at(x - 1, y, c) - at(x - 1, y + 1, c);
        const gy = at(x - 1, y + 1, c) + 2 * at(x, y + 1, c) + at(x + 1, y + 1, c) - at(x - 1, y - 1, c) - 2 * at(x, y - 1, c) - at(x + 1, y - 1, c);
        m = Math.max(m, Math.abs(gx) + Math.abs(gy));
      }
      mag[y * w + x] = m;
    }
  // Edge strength relative to the local brightness, so the faint seams of a
  // dim (or stickerless) cube count as much as the sharp lines of a lit
  // laptop or keyboard behind it. The +30 keeps dark sensor noise out.
  const wide = blur(img, Math.max(4, smooth * 6));
  for (let i = 0; i < mag.length; i++) {
    const L = 0.3 * wide.data[i * 4] + 0.59 * wide.data[i * 4 + 1] + 0.11 * wide.data[i * 4 + 2];
    mag[i] = (mag[i] * 128) / (L + 30);
  }
  // edges: clearly stronger than noise (relative to this photo's contrast)
  const sorted = Float32Array.from(mag).sort();
  const thr = Math.max(90, sorted[Math.floor(sorted.length * 0.8)]);
  const INF = 1e9;
  const d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = mag[i] >= thr ? 0 : INF;
  // two-pass chamfer distance (3-4 weights / 3)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let v = d[i];
      if (x > 0) v = Math.min(v, d[i - 1] + 1);
      if (y > 0) {
        v = Math.min(v, d[i - w] + 1);
        if (x > 0) v = Math.min(v, d[i - w - 1] + 1.4);
        if (x < w - 1) v = Math.min(v, d[i - w + 1] + 1.4);
      }
      d[i] = v;
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      let v = d[i];
      if (x < w - 1) v = Math.min(v, d[i + 1] + 1);
      if (y < h - 1) {
        v = Math.min(v, d[i + w] + 1);
        if (x < w - 1) v = Math.min(v, d[i + w + 1] + 1.4);
        if (x > 0) v = Math.min(v, d[i + w - 1] + 1.4);
      }
      d[i] = v;
    }
  return { width: w, height: h, d };
}

export function distAt(m: DistMap, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= m.width || y >= m.height) return 1e3;
  return m.d[Math.round(y) * m.width + Math.round(x)] ?? 1e3;
}

/**
 * Distance map to "seams": pixels clearly darker than their surroundings
 * (the black gaps between stickers, or the thin dark lines between pieces of
 * a stickerless cube). The cube's grid lines sit in the middle of those.
 */
export function seamDistance(photo: Img, radius: number): DistMap {
  const { width: w, height: h } = photo;
  const sm = blur(photo, 1);
  const wide = blur(photo, Math.max(2, radius));
  const L = (img: Img, i: number) => 0.3 * img.data[i * 4] + 0.59 * img.data[i * 4 + 1] + 0.11 * img.data[i * 4 + 2];
  const d = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = L(sm, i), b = L(wide, i);
    d[i] = b - a > 15 && a < b * 0.8 ? 0 : 1e9;
  }
  chamfer(d, w, h);
  return { width: w, height: h, d };
}
function chamfer(d: Float32Array, w: number, h: number) {
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let v = d[i];
      if (x > 0) v = Math.min(v, d[i - 1] + 1);
      if (y > 0) {
        v = Math.min(v, d[i - w] + 1);
        if (x > 0) v = Math.min(v, d[i - w - 1] + 1.4);
        if (x < w - 1) v = Math.min(v, d[i - w + 1] + 1.4);
      }
      d[i] = v;
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      let v = d[i];
      if (x < w - 1) v = Math.min(v, d[i + 1] + 1);
      if (y < h - 1) {
        v = Math.min(v, d[i + w] + 1);
        if (x < w - 1) v = Math.min(v, d[i + w + 1] + 1.4);
        if (x > 0) v = Math.min(v, d[i + w - 1] + 1.4);
      }
      d[i] = v;
    }
}
