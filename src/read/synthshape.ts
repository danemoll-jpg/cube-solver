// Test helper (not used by the app): a fake straight-on camera picture of one
// side of any puzzle (Round 12), like synthface.ts does for cubes. Stickers
// with black plastic between them, a black rim, a table behind, and the
// troubles a phone sees: dim light, a warm lamp, glare, the puzzle a bit off
// the guide, slight perspective and sensor noise.
import type { Img, RGB } from "./colour";
import { centroid, SHAPE_GUIDE, SHAPE_SIZE, type Layout, type Pt } from "./shapes";
import type { Scene } from "./synthface";

export { rng } from "./synthface";
const TABLES: RGB[] = [[70, 72, 78], [128, 96, 64], [200, 190, 172], [150, 120, 90], [96, 110, 120]];
const BODY: RGB = [22, 22, 26];

function inside(p: Pt, poly: Pt[]): boolean {
  let s = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) s = !s;
  }
  return s;
}
const grow = (poly: Pt[], k: number): Pt[] => { const c = centroid(poly); return poly.map(([x, y]) => [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k]); };

/** colours: one per cell of the layout (as the camera should see them). */
export function renderShape(L: Layout, colours: RGB[], R: () => number, o: { scene: Scene; gap?: number; truth?: { cx: number; cy: number; size: number; rot: number } }): Img {
  const S = L.px ?? SHAPE_SIZE, img = new Uint8ClampedArray(S * S * 4);
  const off = o.scene === "offset";
  const size = S * SHAPE_GUIDE * (off ? 0.84 + R() * 0.32 : 0.93 + R() * 0.14);
  const cx = S / 2 + (R() - 0.5) * S * SHAPE_GUIDE * (off ? 0.3 : 0.08);
  const cy = S / 2 + (R() - 0.5) * S * SHAPE_GUIDE * (off ? 0.3 : 0.08);
  const rot = (R() - 0.5) * (off ? 0.3 : 0.08);
  if (o.truth) Object.assign(o.truth, { cx, cy, size, rot });
  const keyX = (R() - 0.5) * (off ? 0.16 : 0.04), keyY = (R() - 0.5) * (off ? 0.16 : 0.04);
  const table = TABLES[Math.floor(R() * TABLES.length)];
  const expo = o.scene === "dim" ? 0.35 + R() * 0.2 : 0.85 + R() * 0.25;
  const tint: RGB = o.scene === "dim" ? [1.08, 0.97, 0.78] : [1 + (R() - 0.5) * 0.12, 1, 1 + (R() - 0.5) * 0.12];
  const noise = o.scene === "dim" ? 14 : 5;
  const shiny = o.scene === "glare-stuck" || (o.scene === "glare" && R() < 0.6);
  const glare = shiny ? { x: cx + (R() - 0.5) * size * 0.5, y: cy + (R() - 0.5) * size * 0.5, r: size * (0.08 + R() * 0.09), k: 0.45 + R() * 0.35 } : null;
  const light = { gx: (R() - 0.5) * 0.4, gy: (R() - 0.5) * 0.4 };
  const stickers = L.cells.map((c) => grow(c, 1 - (o.gap ?? 0.16)));
  const body = grow(L.outline, 1.06);
  const jit = colours.map(() => [1 + (R() - 0.5) * 0.12, 1 + (R() - 0.5) * 0.12, 1 + (R() - 0.5) * 0.12]);
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const gauss = () => (R() + R() + R() - 1.5) * 1.15;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const px = x - cx, py = y - cy;
      let u = (px * cs + py * sn) / size, v = (-px * sn + py * cs) / size;
      const persp = 1 + keyX * u * 2 + keyY * v * 2;
      u *= persp; v *= persp;
      const p: Pt = [u, v];
      let c: RGB = table, onPuzzle = false;
      if (inside(p, body)) {
        onPuzzle = true;
        c = BODY;
        for (let k = 0; k < stickers.length; k++) if (inside(p, stickers[k])) { const b = colours[k]; c = [b[0] * jit[k][0], b[1] * jit[k][1], b[2] * jit[k][2]]; break; }
      }
      const shade = expo * (1 + light.gx * (x / S - 0.5) + light.gy * (y / S - 0.5));
      let r = c[0] * shade * tint[0], g = c[1] * shade * tint[1], b = c[2] * shade * tint[2];
      if (glare && onPuzzle) {
        const w = glare.k * Math.exp(-((x - glare.x) ** 2 + (y - glare.y) ** 2) / (glare.r * glare.r));
        r += (255 - r) * w; g += (255 - g) * w; b += (255 - b) * w;
      }
      const o4 = (y * S + x) * 4;
      img[o4] = r + gauss() * noise; img[o4 + 1] = g + gauss() * noise; img[o4 + 2] = b + gauss() * noise; img[o4 + 3] = 255;
    }
  return { width: S, height: S, data: img };
}
