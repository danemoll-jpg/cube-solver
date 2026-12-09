// Test helper: draws a fake photo of a cube state, roughly as Dan would hold
// it (a bit off-centre, tilted, tinted light, shadowed sides, noise, odd
// sticker shades). Not used by the app itself.
import { faceOf, type Face, type State } from "../cube/sim";
import { CANON, type Img, type RGB } from "./colour";
import { nominalCam, project, viewPoint, type Cam, type Photo } from "./geometry";

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SynthOpts { size?: number; hard?: boolean }

export function renderPhoto(s: State, photo: Photo, seed: number, o: SynthOpts = {}): Img {
  const R = rng(seed * 7 + photo);
  const rnd = (a: number, b: number) => a + (b - a) * R();
  const size = o.size ?? 360;
  const k = o.hard ? 1.6 : 1;
  const base = nominalCam(size);
  const cam: Cam = {
    ...base,
    cx: base.cx + rnd(-0.06, 0.06) * size * k,
    cy: base.cy + rnd(-0.06, 0.06) * size * k,
    f: base.f * rnd(0.88, 1.12),
    elev: base.elev + rnd(-0.12, 0.12) * k,
    yaw: base.yaw + rnd(-0.12, 0.12) * k,
    roll: rnd(-0.08, 0.08) * k,
    dist: rnd(4.5, 9),
  };
  const data = new Uint8ClampedArray(size * size * 4);
  // background: two-tone gradient
  const bg1: RGB = [rnd(60, 230), rnd(60, 230), rnd(60, 230)], bg2: RGB = [rnd(60, 230), rnd(60, 230), rnd(60, 230)];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const t = (x + y) / (2 * size), i = (y * size + x) * 4;
      for (let c = 0; c < 3; c++) data[i + c] = bg1[c] * (1 - t) + bg2[c] * t;
      data[i + 3] = 255;
    }
  const tint: RGB = [rnd(0.85, 1.12), rnd(0.9, 1.08), rnd(0.75, 1.1)];
  const bright = rnd(0.6, 1.05);
  const faceLight = { top: rnd(0.9, 1.05), left: rnd(0.65, 0.95), right: rnd(0.5, 0.85) };
  const palette = {} as Record<Face, RGB>;
  for (const f of Object.keys(CANON) as Face[]) palette[f] = CANON[f].map((v) => Math.max(0, Math.min(255, v + rnd(-18, 18)))) as RGB;

  const fill = (quad: number[][], col: RGB) => {
    const pts = quad.map((q) => project(cam, viewPoint(q, photo)));
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.max(0, Math.floor(Math.min(...xs))), x1 = Math.min(size - 1, Math.ceil(Math.max(...xs)));
    const y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(size - 1, Math.ceil(Math.max(...ys)));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        let pos = 0, neg = 0;
        for (let i = 0; i < 4; i++) {
          const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % 4];
          const c = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
          if (c >= 0) pos++; else neg++;
        }
        if (pos && neg) continue;
        const i = (y * size + x) * 4;
        for (let c = 0; c < 3; c++) data[i + c] = col[c];
      }
  };
  const quadOn = (centre: number[], n: number[], h: number) => {
    const a = n.findIndex((c) => c !== 0);
    const [b, c] = [0, 1, 2].filter((q) => q !== a);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
      const p = [...centre];
      p[b] += u * h;
      p[c] += v * h;
      return p;
    });
  };
  // which hold-frame faces this photo sees: U plus front+right (photo 1) or back+left (photo 2)
  const seen = (n: number[]) => n[1] === 1 || (photo === 1 ? n[2] === 1 || n[0] === 1 : n[2] === -1 || n[0] === -1);
  const lightOf = (n: number[]) => (n[1] === 1 ? faceLight.top : (photo === 1 ? n[2] === 1 : n[2] === -1) ? faceLight.left : faceLight.right);
  for (const n of [[0, 1, 0], [0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]]) {
    if (!seen(n)) continue;
    fill(quadOn(n.map((c) => c * 1.5), n, 1.5), [22, 22, 24]);
  }
  for (const k2 of s) {
    if (!seen(k2.n) || k2.pos.filter((c) => c !== 0).length < 1) continue;
    const centre = k2.pos.map((c, i) => c + k2.n[i] * 0.501);
    const L = lightOf(k2.n) * bright * rnd(0.92, 1.05);
    const col = palette[faceOf(k2.homeN)].map((v, i) => Math.min(255, v * tint[i] * L)) as RGB;
    fill(quadOn(centre, k2.n, o.hard ? 0.42 : 0.44), col);
  }
  // glare spot on hard photos
  if (o.hard) {
    const gx = rnd(0.3, 0.7) * size, gy = rnd(0.2, 0.5) * size, gr = size * 0.05;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const d = Math.hypot(x - gx, y - gy) / gr;
        if (d > 1) continue;
        const i = (y * size + x) * 4, w = (1 - d) * 0.6;
        for (let c = 0; c < 3; c++) data[i + c] = data[i + c] * (1 - w) + 255 * w;
      }
  }
  // sensor noise
  for (let i = 0; i < data.length; i += 4)
    for (let c = 0; c < 3; c++) data[i + c] = data[i + c] + (R() + R() + R() - 1.5) * (o.hard ? 14 : 8);
  return Object.assign({ width: size, height: size, data }, { cam });
}
