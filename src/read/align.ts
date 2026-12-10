// Fit the camera model to a photo: Dan lines the cube up with the guide, but
// never exactly, so try small shifts / sizes / angles and keep the one where
// every sticker patch is one even colour and the seams between stickers are
// darker than the stickers (a plain wall or table has no seams).
import { FACELETS, guideLines, nominalCam, project, projector, stickerPoints, viewPoint, type Cam, type Photo } from "./geometry";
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

/** How sure we are about one photo's fit (all "lower = better" except the fractions). */
export interface FitQuality {
  /** edge + colour + outside: the number the fit minimises, and the gate checks */
  total: number;
  edge: number;
  colour: number;
  outside: number;
  /** share of the photo's stickers that look like real stickers (coloured, or bright white) */
  clear: number;
  /** share of top stickers that are yellow-ish */
  topYellow: number;
}
export interface AlignResult { cam: Cam; score: number; quality: FitQuality }

export const hsv = (c: RGB) => {
  const mx = Math.max(c[0], c[1], c[2]), mn = Math.min(c[0], c[1], c[2]), d = mx - mn;
  let h = -1;
  if (d > 8) {
    h = mx === c[0] ? ((c[1] - c[2]) / d) % 6 : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: mx > 0 ? d / mx : 0, v: mx };
};
/** Yellow-ish: a yellow / lime hue. In a dim room the camera can wash yellow out to cream (saturation ~0.15), so the hue matters most. */
export const yellowish = (c: RGB) => {
  const { h, s, v } = hsv(c);
  return h >= 35 && h <= 100 && s >= 0.12 && v >= 60;
};

/**
 * What the stickers under a guess look like. A real cube shows even patches
 * that are strongly coloured or bright white; a keyboard, laptop or wall shows
 * grey. Each sticker is "colour", "white" (bright compared with the rest of
 * the cube and with its own face) or "bad" (grey, dark or patchy).
 */
export function stickerKinds(means: RGB[], sds: number[], faceOf: number[]): ("colour" | "white" | "bad")[] {
  const H = means.map(hsv);
  const vs = H.map((x) => x.v).sort((a, b) => a - b);
  const bright = vs[Math.floor(vs.length * 0.85)];
  const faceMax: Record<number, number> = {};
  H.forEach((x, i) => (faceMax[faceOf[i]] = Math.max(faceMax[faceOf[i]] ?? 0, x.v)));
  return H.map((x, i) => {
    const even = sds[i] / (x.v + 25) < 0.22;
    if (!even) return "bad";
    // shadowed sides can be very dark, but a real sticker keeps its colour there
    // (0.30: a washed-out top sticker is ~0.33; grey-blue keyboard keys are 0.25–0.28)
    if (x.s >= 0.3 && x.v * x.s >= 15 && x.v >= 0.1 * bright) return "colour";
    if (x.s >= 0.6 && x.v * x.s >= 10) return "colour";
    if (x.s < 0.3 && x.v >= 0.6 * bright && x.v >= 0.78 * faceMax[faceOf[i]] && x.v >= 60) return "white";
    return "bad";
  });
}

const FACE_OF = { 1: visible(1).map((f) => Math.floor(f.i / 9)), 2: visible(2).map((f) => Math.floor(f.i / 9)) };

/** Lower = better: grey / patchy stickers and a top that isn't yellow cost. */
export function colourScore(img: Img, cam: Cam, photo: Photo): { cost: number; clear: number; topYellow: number } {
  const P = projector(cam);
  const means: RGB[] = [], sds: number[] = [];
  for (const { patch } of PROBES[photo]) {
    let sr = 0, sg = 0, sb = 0, qq = 0;
    for (const p of patch) {
      const [x, y] = P(p);
      const [r, g, b] = pixel(img, x, y);
      sr += r; sg += g; sb += b; qq += r * r + g * g + b * b;
    }
    const n = patch.length;
    means.push([sr / n, sg / n, sb / n]);
    sds.push(Math.sqrt(Math.max(0, (qq / n - (sr * sr + sg * sg + sb * sb) / (n * n)) / 3)));
  }
  const kinds = stickerKinds(means, sds, FACE_OF[photo]);
  const clear = kinds.filter((k) => k !== "bad").length / kinds.length;
  const coloured = kinds.filter((k) => k === "colour").length / kinds.length;
  const topYellow = means.slice(0, 9).filter(yellowish).length / 9;
  const centreYellow = yellowish(means[4]) ? 0 : 1;
  // the side middles: green (photo 1) or blue (photo 2) on the left, orange/red on the right
  const hl = hsv(means[13]).h, hr = hsv(means[22]).h;
  const leftOk = photo === 1 ? hl >= 90 && hl < 180 : hl >= 180 && hl < 270;
  const rightOk = hr >= 0 && (hr < 45 || hr >= 320);
  const sides = (leftOk ? 0 : 0.5) + (rightOk ? 0 : 0.5);
  return { cost: (1 - clear) + 0.5 * (1 - coloured) + centreYellow + sides + 0.3 * (1 - topYellow), clear, topYellow };
}

/** Area of a polygon (shoelace). */
function area(p: [number, number][]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) / 2;
}
/** Part of convex polygon `p` inside convex polygon `clip` (Sutherland–Hodgman). */
function clipPoly(p: [number, number][], clip: [number, number][]): [number, number][] {
  const sgn = Math.sign(area2(clip));
  let out = p;
  for (let i = 0; i < clip.length && out.length; i++) {
    const [ax, ay] = clip[i], [bx, by] = clip[(i + 1) % clip.length];
    const side = (q: [number, number]) => sgn * ((bx - ax) * (q[1] - ay) - (by - ay) * (q[0] - ax));
    const next: [number, number][] = [];
    for (let j = 0; j < out.length; j++) {
      const c = out[j], d = out[(j + 1) % out.length];
      const sc = side(c), sd = side(d);
      if (sc >= 0) next.push(c);
      if ((sc >= 0) !== (sd >= 0)) {
        const t = sc / (sc - sd);
        next.push([c[0] + t * (d[0] - c[0]), c[1] + t * (d[1] - c[1])]);
      }
    }
    out = next;
  }
  return out;
}
function area2(p: [number, number][]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) a += p[i][0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * p[i][1];
  return a;
}

/** Share (0..1) of the guess's outline that lies outside the guide (grown by 20%, since "roughly inside" is fine). */
export function outsideGuide(cam: Cam, guide: Cam): number {
  const g = guideLines(guide).outline;
  const grown = g.map(([x, y]) => [guide.cx + (x - guide.cx) * 1.2, guide.cy + (y - guide.cy) * 1.2] as [number, number]);
  const o = guideLines(cam).outline;
  const a = area(o);
  return a > 0 ? Math.max(0, 1 - area(clipPoly(o, grown)) / a) : 1;
}

// Weights of the parts of the fit score (edges are in stickers, ~0.05 good, ~0.2 poor).
const W_COLOUR = 0.12, W_OUTSIDE = 0.4;
/** How far the guess may move from the guide: ±15% of the frame, size ±25%. */
const SHIFT = 0.15, SIZE_LO = 0.75, SIZE_HI = 1.25;

/** Everything the fit needs for one photo: the guide's camera and a scorer for any guess. */
export function scorer(photoImg: Img, photo: Photo) {
  const size = Math.min(photoImg.width, photoImg.height);
  const base = nominalCam(size);
  base.cx = photoImg.width / 2;
  base.cy = photoImg.height / 2 + (base.cy - size / 2);
  const dm = edgeDistance(photoImg, Math.max(1, Math.round(base.f * 0.03)));
  const sm = seamDistance(photoImg, Math.round(base.f * 0.35));
  const E = (c: Cam) => edgeScore(dm, c, photo) + edgeScore(sm, c, photo);
  const parts = (c: Cam) => {
    const edge = E(c), col = colourScore(photoImg, c, photo), outside = outsideGuide(c, base);
    return { edge, col, outside, total: edge + W_COLOUR * col.cost + W_OUTSIDE * outside };
  };
  return { size, base, parts };
}

/**
 * The few best different fits of one photo (best first), and a way to finish
 * one: fine-tune it and measure its quality. Photo 1 and photo 2 both show the
 * top, so readPhotos picks the pair whose tops agree (see topDisagreement).
 */
export function alignCandidates(photoImg: Img, photo: Photo): { cands: Fit[]; finish: (cam: Cam) => AlignResult } {
  const { size, base, parts } = scorer(photoImg, photo);
  const T = (c: Cam) => parts(c).total;
  const span = SHIFT * size;
  const lim: Partial<Record<Key, [number, number]>> = {
    cx: [base.cx - span, base.cx + span], cy: [base.cy - span, base.cy + span], f: [base.f * SIZE_LO, base.f * SIZE_HI],
  };
  // 1. rough grid over position, size, camera height and turn
  const starts: Fit[] = [];
  for (const fs of [0.8, 0.9, 1, 1.1, 1.22]) {
    const f = base.f * fs, step = f * 0.3;
    for (const el of [22, 34, 46])
      for (const yw of [35, 45, 55])
        for (let dx = -span; dx <= span + 1e-6; dx += step)
          for (let dy = -span; dy <= span + 1e-6; dy += step) {
            const cam = { ...base, cx: base.cx + dx, cy: base.cy + dy, f, elev: (el * Math.PI) / 180, yaw: (yw * Math.PI) / 180 };
            starts.push({ cam, score: T(cam) });
          }
  }
  starts.sort((a, b) => a.score - b.score);
  // 2. refine the best few different starts
  const picked: Fit[] = [];
  for (const s of starts) {
    if (picked.length >= 8) break;
    if (picked.every((p) => Math.hypot(p.cam.cx - s.cam.cx, p.cam.cy - s.cam.cy) > s.cam.f * 0.3 || Math.abs(p.cam.f / s.cam.f - 1) > 0.08)) picked.push(s);
  }
  const refined = picked.map((s) => refine(T, s, base.f, 1, lim)).sort((a, b) => a.score - b.score);
  const cands: Fit[] = [];
  for (const r of refined)
    if (cands.every((c) => Math.hypot(c.cam.cx - r.cam.cx, c.cam.cy - r.cam.cy) > r.cam.f * 0.15 || Math.abs(c.cam.f / r.cam.f - 1) > 0.05)) cands.push(r);
  // 3. fine-tune on sticker evenness and seams
  const finish = (start: Cam): AlignResult => {
    const C = (c: Cam) => alignScore(photoImg, c, photo) + 40 * W_OUTSIDE * outsideGuide(c, base);
    const fine = refine(C, { cam: start, score: C(start) }, base.f, 0.15, lim);
    // keep the fine-tune only if it didn't make the whole fit worse
    const cam = T(fine.cam) <= T(start) + 0.01 ? fine.cam : start;
    const q = parts(cam);
    return { cam, score: q.total, quality: { total: q.total, edge: q.edge, colour: q.col.cost, outside: q.outside, clear: q.col.clear, topYellow: q.col.topYellow } };
  };
  return { cands: cands.slice(0, 5), finish };
}

export function align(photoImg: Img, photo: Photo, wide = false): AlignResult {
  void wide; // the search is always the same now: wide in angle, kept near the guide
  const { cands, finish } = alignCandidates(photoImg, photo);
  return finish(cands[0].cam);
}

/** The 9 top stickers' colours under a guess (both photos see the top). */
export function topColours(img: Img, cam: Cam, photo: Photo): RGB[] {
  const P = projector(cam);
  return PROBES[photo].slice(0, 9).map(({ patch }) => {
    const px = patch.map((p) => { const [x, y] = P(p); return pixel(img, x, y); });
    return [0, 1, 2].map((k) => px.map((c) => c[k]).sort((a, b) => a - b)[px.length >> 1]) as RGB;
  });
}

/**
 * How much two readings of the top disagree (0 = same pattern). Colours are
 * compared as shares of r/g/b, each relative to that photo's average top
 * colour, so a change of light between the photos doesn't count.
 */
export function topDisagreement(a: RGB[], b: RGB[]): number {
  const ch = (c: RGB) => { const s = c[0] + c[1] + c[2] + 30; return [c[0] / s, c[1] / s, c[2] / s]; };
  const A = a.map(ch), B = b.map(ch);
  const mean = (X: number[][]) => [0, 1, 2].map((k) => X.reduce((t, x) => t + x[k], 0) / X.length);
  const ma = mean(A), mb = mean(B);
  let d = 0;
  for (let i = 0; i < A.length; i++) for (let k = 0; k < 3; k++) d += Math.abs(A[i][k] - ma[k] - (B[i][k] - mb[k]));
  return d / A.length;
}

/** Coordinate descent on every camera setting, halving the steps. */
export function refine(score: (c: Cam) => number, start: Fit, f0: number, stepScale = 1, extra: Partial<Record<Key, [number, number]>> = {}): Fit {
  let best = start;
  const step: Record<Key, number> = { cx: start.cam.f * 0.15, cy: start.cam.f * 0.15, f: start.cam.f * 0.06, elev: 0.08, yaw: 0.08, roll: 0.06, dist: 1.5 };
  for (const k of Object.keys(step) as Key[]) step[k] *= stepScale;
  const lim: Partial<Record<Key, [number, number]>> = { elev: [0.1, 1.1], yaw: [0.35, 1.22], roll: [-0.5, 0.5], dist: [3.5, 20], f: [f0 * 0.45, f0 * 1.6], ...extra };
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
