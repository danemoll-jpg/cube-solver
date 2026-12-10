// Fit the camera model to a photo: Dan lines the cube up with the guide, but
// never exactly, so try small shifts / sizes / angles and keep the one where
// every sticker patch is one even colour and the seams between stickers are
// darker than the stickers (a plain wall or table has no seams).
import { FACELETS, nominalCam, project, projector, stickerPoints, viewPoint, type Cam, type Photo } from "./geometry";
import { pixel, type Img, type RGB } from "./colour";
import { distAt, edgeDistance, seamDistance, type DistMap } from "./edges";

const visible = (photo: Photo) => FACELETS.filter((f) => f.photos.includes(photo));
interface Probe { patch: number[][]; seams: number[][][] }
function probes(photo: Photo): Probe[] {
  return visible(photo).map((f) => {
    const a = f.n.findIndex((c) => c !== 0);
    const centre = f.pos.map((c, i) => c + f.n[i] * 0.5);
    const seams: number[][][] = [];
    for (const ax of [0, 1, 2].filter((k) => k !== a))
      for (const sgn of [-1, 1])
        seams.push([0.42, 0.5, 0.58].map((d) => {
          const p = [...centre];
          p[ax] += sgn * d;
          return viewPoint(p, photo);
        }));
    return { patch: stickerPoints(f, photo, 0.26), seams };
  });
}
const PROBES = { 1: probes(1), 2: probes(2) };
const lum = (c: RGB) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
/**
 * Lower = better. Uneven sticker patches are bad; dark seams around them are
 * good; and the stickers together must show several different colours (a
 * plain wall or table is one colour, a cube mid-solve never is).
 */
export function alignScore(img: Img, cam: Cam, photo: Photo): number {
  const P = projector(cam);
  let total = 0;
  const means: number[][] = [];
  for (const { patch, seams } of PROBES[photo]) {
    let sr = 0, sg = 0, sb = 0, qq = 0, dark = 0;
    for (const p of patch) {
      const [x, y] = P(p);
      const [r, g, b] = pixel(img, x, y);
      sr += r; sg += g; sb += b; qq += r * r + g * g + b * b;
      if (r + g + b < 60) dark++;
    }
    const n = patch.length;
    const v = qq / n - (sr * sr + sg * sg + sb * sb) / (n * n);
    means.push([sr / n, sg / n, sb / n]);
    const L = (0.3 * sr + 0.59 * sg + 0.11 * sb) / n;
    let seam = 0;
    for (const s of seams) {
      let m = 255;
      for (const p of s) { const [x, y] = P(p); m = Math.min(m, lum(pixel(img, x, y))); }
      seam += Math.max(0, Math.min(80, L - m));
    }
    total += Math.sqrt(Math.max(0, v)) + dark * 12 - 0.5 * (seam / seams.length);
  }
  const k = means.length;
  const g = [0, 1, 2].map((c) => means.reduce((a, m) => a + m[c], 0) / k);
  const spread = Math.sqrt(means.reduce((a, m) => a + (m[0] - g[0]) ** 2 + (m[1] - g[1]) ** 2 + (m[2] - g[2]) ** 2, 0) / k);
  return total / k - 0.3 * Math.min(35, spread);
}

type Key = keyof Cam;
type Fit = { cam: Cam; score: number };

// Points along every sticker border of the three faces a photo sees.
function linePoints(photo: Photo): number[][] {
  const pts: number[][] = [];
  // in the photo's own view both photos show top, front-left and front-right
  const faces = [[0, 1, 0], [0, 0, 1], [1, 0, 0]];
  void photo;
  for (const n of faces) {
    const a = n.findIndex((c) => c !== 0);
    const [b, c] = [0, 1, 2].filter((k) => k !== a);
    for (const u of [-1.5, -0.5, 0.5, 1.5])
      for (let v = -1.45; v <= 1.45; v += 0.1)
        for (const [i, j] of [[b, c], [c, b]]) {
          const p = [0, 0, 0];
          p[a] = n[a] * 1.5;
          p[i] = u;
          p[j] = v;
          pts.push(p);
        }
  }
  return pts;
}
const LINES = { 1: linePoints(1), 2: linePoints(2) };

/** Lower = better: average distance (in stickers) from the model's lines to the photo's edges. */
export function edgeScore(m: DistMap, cam: Cam, photo: Photo): number {
  const P = projector(cam);
  const cap = cam.f * 0.45;
  let s = 0;
  for (const p of LINES[photo]) {
    const [x, y] = P(p);
    s += Math.min(cap, distAt(m, x, y));
  }
  return s / LINES[photo].length / cam.f;
}

export function align(photoImg: Img, photo: Photo, wide = false): Fit {
  const size = Math.min(photoImg.width, photoImg.height);
  const base = nominalCam(size);
  base.cx = photoImg.width / 2;
  base.cy = photoImg.height / 2 + (base.cy - size / 2);
  const dm = edgeDistance(photoImg, Math.max(1, Math.round(base.f * 0.03)));
  const sm = seamDistance(photoImg, Math.round(base.f * 0.35));
  const E = (c: Cam) => edgeScore(dm, c, photo) + edgeScore(sm, c, photo);
  // 1. rough grid over position, size and camera height
  const starts: Fit[] = [];
  const span = (wide ? 0.25 : 0.15) * size;
  for (const fs of wide ? [0.55, 0.65, 0.75, 0.87, 1, 1.15, 1.3] : [0.8, 0.9, 1, 1.1, 1.22]) {
    const f = base.f * fs, step = f * 0.3;
    for (const el of [22, 34, 46])
     for (const yw of [45])
      for (let dx = -span; dx <= span + 1e-6; dx += step)
        for (let dy = -span; dy <= span + 1e-6; dy += step) {
          const cam = { ...base, cx: base.cx + dx, cy: base.cy + dy, f, elev: (el * Math.PI) / 180, yaw: (yw * Math.PI) / 180 };
          starts.push({ cam, score: E(cam) });
        }
  }
  starts.sort((a, b) => a.score - b.score);
  // 2. refine the best few different starts on the edges, then fine-tune on sticker colours
  const picked: Fit[] = [];
  for (const s of starts) {
    if (picked.length >= 10) break;
    if (picked.every((p) => Math.hypot(p.cam.cx - s.cam.cx, p.cam.cy - s.cam.cy) > s.cam.f * 0.3 || Math.abs(p.cam.f / s.cam.f - 1) > 0.08)) picked.push(s);
  }
  let best: Fit | null = null;
  for (const s of picked) {
    const r = refine(E, s, base.f);
    if (!best || r.score < best.score) best = r;
  }
  const C = (c: Cam) => alignScore(photoImg, c, photo);
  const fine = refine(C, { cam: best!.cam, score: C(best!.cam) }, base.f, 0.15);
  return { cam: fine.cam, score: best!.score };
}

/** Coordinate descent on every camera setting, halving the steps. */
export function refine(score: (c: Cam) => number, start: Fit, f0: number, stepScale = 1): Fit {
  let best = start;
  const step: Record<Key, number> = { cx: start.cam.f * 0.15, cy: start.cam.f * 0.15, f: start.cam.f * 0.06, elev: 0.08, yaw: 0.08, roll: 0.06, dist: 1.5 };
  for (const k of Object.keys(step) as Key[]) step[k] *= stepScale;
  const lim: Partial<Record<Key, [number, number]>> = { elev: [0.1, 1.1], yaw: [0.35, 1.22], roll: [-0.5, 0.5], dist: [3.5, 20], f: [f0 * 0.45, f0 * 1.6] };
  for (let round = 0; round < 6; round++) {
    for (let pass = 0; pass < 4; pass++) {
      let moved = false;
      for (const k of Object.keys(step) as Key[])
        for (const sgn of [1, -1]) {
          const c = { ...best.cam, [k]: best.cam[k] + sgn * step[k] };
          const l = lim[k];
          if (l && (c[k] < l[0] || c[k] > l[1])) continue;
          const s = score(c);
          if (s < best.score) { best = { cam: c, score: s }; moved = true; }
        }
      if (!moved) break;
    }
    for (const k of Object.keys(step) as Key[]) step[k] /= 2;
  }
  return best;
}
/** Median colour of each visible sticker (index = facelet index). */
export function sampleStickers(img: Img, cam: Cam, photo: Photo): Map<number, RGB[]> {
  const out = new Map<number, RGB[]>();
  for (const f of FACELETS) {
    if (!f.photos.includes(photo)) continue;
    out.set(f.i, stickerPoints(f, photo, 0.22).map((p) => {
      const [x, y] = project(cam, p);
      return pixel(img, x, y);
    }));
  }
  return out;
}
