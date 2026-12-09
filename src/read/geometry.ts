// Where each sticker sits in a photo. Dan holds the cube corner-on: photo 1
// shows the top (yellow) with green on the left and orange on the right;
// photo 2 is the same cube turned half way round (blue left, red right).
// A small pinhole-camera model maps cube points to photo pixels; the reader
// nudges it to fit the real photo (see align.ts).
import type { Vec } from "../cube/sim";

export type Photo = 1 | 2;
export interface Facelet {
  /** index 0..44 */
  i: number;
  pos: Vec; // cubie position in the standard hold (yellow up, green front)
  n: Vec; // outward normal in the standard hold
  photos: Photo[]; // which photos show it
}

const FACES: Vec[] = [[0, 1, 0], [0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]]; // U F R B L

/** The 45 stickers we can see (everything but the bottom). Order: U, F, R, B, L; 9 each. */
export const FACELETS: Facelet[] = (() => {
  const out: Facelet[] = [];
  for (const n of FACES) {
    const a = n.findIndex((c) => c !== 0);
    const [b, c] = [0, 1, 2].filter((k) => k !== a);
    for (let j = -1; j <= 1; j++)
      for (let k = -1; k <= 1; k++) {
        const pos = [0, 0, 0] as Vec;
        pos[a] = n[a];
        pos[b] = j;
        pos[c] = k;
        const photos: Photo[] = n[1] === 1 ? [1, 2] : n[2] === 1 || n[0] === 1 ? [1] : [2];
        out.push({ i: out.length, pos, n, photos });
      }
  }
  return out;
})();

export const CENTRE_INDEX = { U: 4, F: 13, R: 22, B: 31, L: 40 } as const;

/** Cube point as seen in a photo: photo 2 is the cube turned half way round (y2). */
export const viewPoint = (p: number[], photo: Photo): number[] => (photo === 1 ? p : [-p[0], p[1], -p[2]]);

export interface Cam {
  cx: number; cy: number; // photo pixel the cube centre lands on
  f: number; // pixels per cube-unit at the cube centre (a cubie is 1 unit)
  elev: number; // camera height angle (radians, 0 = level)
  yaw: number; // 45° = looking straight at the front corner
  roll: number; // photo tilted
  dist: number; // camera distance in cube units
}

/** Default hold for a square photo of side `size` (matches the on-screen guide). */
export function nominalCam(size: number): Cam {
  return { cx: size / 2, cy: size * 0.52, f: size * 0.165, elev: (32 * Math.PI) / 180, yaw: Math.PI / 4, roll: 0, dist: 7 };
}

/** A fast cube-point → photo-pixel function for one camera. */
export function projector(cam: Cam): (q: number[]) => [number, number] {
  const ce = Math.cos(cam.elev), se = Math.sin(cam.elev), cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
  const D = [sy * ce, se, cy * ce];
  const right = [cy, 0, -sy];
  const up = [D[1] * right[2] - D[2] * right[1], D[2] * right[0] - D[0] * right[2], D[0] * right[1] - D[1] * right[0]];
  const cr = Math.cos(cam.roll) * cam.f, sr = Math.sin(cam.roll) * cam.f;
  return (q) => {
    const xc = q[0] * right[0] + q[1] * right[1] + q[2] * right[2];
    const yc = q[0] * up[0] + q[1] * up[1] + q[2] * up[2];
    const k = cam.dist / (cam.dist - (q[0] * D[0] + q[1] * D[1] + q[2] * D[2]));
    const sx = xc * k, syy = -yc * k;
    return [cam.cx + cr * sx - sr * syy, cam.cy + sr * sx + cr * syy];
  };
}

export const project = (cam: Cam, q: number[]) => projector(cam)(q);

/** Points inside one sticker, in cube units: centre plus a 3x3 patch of ±spread. */
export function stickerPoints(f: Facelet, photo: Photo, spread = 0.24): number[][] {
  const a = f.n.findIndex((c) => c !== 0);
  const [b, c] = [0, 1, 2].filter((k) => k !== a);
  const pts: number[][] = [];
  for (const u of [-spread, 0, spread])
    for (const v of [-spread, 0, spread]) {
      const p = [f.pos[0] + f.n[0] * 0.5, f.pos[1] + f.n[1] * 0.5, f.pos[2] + f.n[2] * 0.5];
      p[b] += u;
      p[c] += v;
      pts.push(viewPoint(p, photo));
    }
  return pts;
}

/** Outline + grid lines of the cube as the guide draws it (for the camera overlay). */
export function guideLines(cam: Cam): { outline: [number, number][]; grid: [number, number][][] } {
  const P = (p: number[]) => project(cam, p);
  const h = 1.5;
  // the six corners around the silhouette
  const hex = [[-h, h, -h], [h, h, -h], [h, -h, -h], [h, -h, h], [-h, -h, h], [-h, h, h]].map(P);
  const grid: [number, number][][] = [];
  for (const t of [-0.5, 0.5]) {
    // top face lines
    grid.push([P([t, h, -h]), P([t, h, h])], [P([-h, h, t]), P([h, h, t])]);
    // front face (z = h)
    grid.push([P([t, h, h]), P([t, -h, h])], [P([-h, t, h]), P([h, t, h])]);
    // right face (x = h)
    grid.push([P([h, h, t]), P([h, -h, t])], [P([h, t, -h]), P([h, t, h])]);
  }
  grid.push([P([h, h, h]), P([h, -h, h])], [P([-h, h, h]), P([h, h, h])], [P([h, h, -h]), P([h, h, h])]);
  return { outline: hex, grid };
}
