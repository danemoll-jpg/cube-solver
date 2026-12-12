// Test helper (not used by the app): draw a fake straight-on camera picture
// of one cube side, like the live scan sees it. Stickerless plastic (faint
// grooves between pieces, darker rounded border), a table behind, and the
// troubles a phone sees: dim light, a warm lamp, glare, the cube a bit off
// the guide (size, position, tilt, slight perspective) and sensor noise.
import type { Face } from "../cube/sim";
import type { Img, RGB } from "./colour";
import { GUIDE, SCAN_SIZE } from "./grid";

export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/** Plastic colours close to Dan's cube (dan-02, good light). */
export const PLASTIC: Record<Face, RGB> = {
  U: [238, 205, 12], D: [238, 238, 232], F: [55, 165, 60], B: [35, 95, 150], R: [255, 112, 25], L: [228, 52, 38],
};
const TABLES: RGB[] = [[70, 72, 78], [128, 96, 64], [200, 190, 172], [40, 40, 44], [150, 120, 90]];

/**
 * "glare": a lamp's shine on the face in about 6 frames out of 10 (it moves
 * when Dan tilts the cube, as the screen asks); "glare-stuck": a shine on
 * every frame.
 */
export type Scene = "normal" | "dim" | "glare" | "glare-stuck" | "offset";
export interface FaceOpts {
  scene: Scene;
  /** extra quarter turns of the picture (for the yellow side held another way) */
  turn?: number;
}

/** colours: 9 cells (3x3) or 4 (2x2) as the camera should see them (row by row). */
export function renderFace(colours: Face[], R: () => number, o: FaceOpts): Img {
  const S = SCAN_SIZE, img = new Uint8ClampedArray(S * S * 4);
  const N = Math.round(Math.sqrt(colours.length)), H = N / 2;
  const off = o.scene === "offset";
  const size = S * GUIDE * (off ? 0.82 + R() * 0.36 : 0.93 + R() * 0.14);
  const cx = S / 2 + (R() - 0.5) * S * GUIDE * (off ? 0.32 : 0.08);
  const cy = S / 2 + (R() - 0.5) * S * GUIDE * (off ? 0.32 : 0.08);
  const rot = (R() - 0.5) * (off ? 0.32 : 0.08) + (o.turn ?? 0) * (Math.PI / 2);
  const keyX = (R() - 0.5) * (off ? 0.16 : 0.04), keyY = (R() - 0.5) * (off ? 0.16 : 0.04);
  const table = TABLES[Math.floor(R() * TABLES.length)];
  const clutter = { x: R() * S, y: R() * S, w: 30 + R() * 60, h: 15 + R() * 40, c: TABLES[Math.floor(R() * TABLES.length)] };
  const expo = o.scene === "dim" ? 0.35 + R() * 0.2 : 0.85 + R() * 0.25;
  const tint: RGB = o.scene === "dim" ? [1.08, 0.97, 0.78] : [1 + (R() - 0.5) * 0.12, 1, 1 + (R() - 0.5) * 0.12];
  const noise = o.scene === "dim" ? 14 : 5;
  const shiny = o.scene === "glare-stuck" || (o.scene === "glare" && R() < 0.6);
  const glare = shiny ? { x: cx + (R() - 0.5) * size * 0.7, y: cy + (R() - 0.5) * size * 0.7, r: size * (0.12 + R() * 0.12), k: 0.45 + R() * 0.35 } : null;
  const light = { gx: (R() - 0.5) * 0.4, gy: (R() - 0.5) * 0.4 };
  const jit = colours.map(() => [1 + (R() - 0.5) * 0.12, 1 + (R() - 0.5) * 0.12, 1 + (R() - 0.5) * 0.12]);
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const gauss = () => (R() + R() + R() - 1.5) * 1.15;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      // picture → face coordinates (in cells, -1.5..1.5), with slight perspective
      const px = x - cx, py = y - cy;
      let u = (px * cs + py * sn) / (size / N), v = (-px * sn + py * cs) / (size / N);
      const persp = 1 + keyX * u + keyY * v;
      u *= persp; v *= persp;
      let c: RGB;
      const inFace = Math.abs(u) < H && Math.abs(v) < H;
      if (inFace) {
        const col = Math.min(N - 1, Math.floor(u + H)), row = Math.min(N - 1, Math.floor(v + H));
        const k = row * N + col;
        const base = PLASTIC[colours[k]];
        // grooves between pieces and a darker rounded border
        const fu = u + H - col, fv = v + H - row;
        const groove = Math.min(fu, 1 - fu, fv, 1 - fv) < 0.04 ? 0.82 : 1;
        const border = Math.max(Math.abs(u), Math.abs(v)) > H - 0.07 ? 0.55 : 1;
        c = [base[0] * jit[k][0] * groove * border, base[1] * jit[k][1] * groove * border, base[2] * jit[k][2] * groove * border];
      } else {
        const inClutter = x > clutter.x && x < clutter.x + clutter.w && y > clutter.y && y < clutter.y + clutter.h;
        c = inClutter ? clutter.c : table;
        // a bit of the cube's dark side just outside the face (seen at a slight angle)
        if (Math.max(Math.abs(u), Math.abs(v)) < H + 0.12) c = [c[0] * 0.4, c[1] * 0.4, c[2] * 0.4];
      }
      const shade = expo * (1 + light.gx * (x / S - 0.5) + light.gy * (y / S - 0.5));
      let r = c[0] * shade * tint[0], g = c[1] * shade * tint[1], b = c[2] * shade * tint[2];
      if (glare && inFace) {
        const d2 = ((x - glare.x) ** 2 + (y - glare.y) ** 2) / (glare.r * glare.r);
        const w = glare.k * Math.exp(-d2);
        r += (255 - r) * w; g += (255 - g) * w; b += (255 - b) * w;
      }
      const o4 = (y * S + x) * 4;
      img[o4] = r + gauss() * noise; img[o4 + 1] = g + gauss() * noise; img[o4 + 2] = b + gauss() * noise; img[o4 + 3] = 255;
    }
  return { width: S, height: S, data: img };
}

/** An empty table, no cube (must never auto-capture). */
export function renderEmpty(R: () => number): Img {
  const S = SCAN_SIZE, img = new Uint8ClampedArray(S * S * 4);
  const table = TABLES[Math.floor(R() * TABLES.length)];
  for (let i = 0; i < S * S; i++) {
    const n = (R() - 0.5) * 10;
    img[i * 4] = table[0] + n; img[i * 4 + 1] = table[1] + n; img[i * 4 + 2] = table[2] + n; img[i * 4 + 3] = 255;
  }
  return { width: S, height: S, data: img };
}
