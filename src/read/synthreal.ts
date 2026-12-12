// Test helper (not used by the app): a hand-held puzzle as a phone really sees
// it (v6.2; Dan's real pyraminx never set off the auto-photo, while the tidy
// fake photos always did). True perspective and tilt, rounded tips, black or
// stickerless plastic, the neighbouring sides peeping out, fingers over the
// rim, a messy room behind, a shine, blur, and a hand that shakes from frame
// to frame.
import type { Img, RGB } from "./colour";
import { centroid, makeLayout, SHAPE_GUIDE, SHAPE_SIZE, type Layout, type Pt } from "./shapes";

const SKIN: RGB[] = [[224, 172, 142], [198, 140, 108], [141, 96, 70], [240, 200, 175]];
const ROOM: RGB[] = [[70, 72, 78], [128, 96, 64], [200, 190, 172], [150, 120, 90], [96, 110, 120], [40, 40, 44], [225, 222, 215], [60, 80, 110]];

/** Distance from p to the polygon's edge, negative inside. */
function signed(p: Pt, poly: Pt[]): number {
  let d = Infinity, s = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    const dx = xj - xi, dy = yj - yi, t = Math.max(0, Math.min(1, ((p[0] - xi) * dx + (p[1] - yi) * dy) / (dx * dx + dy * dy)));
    d = Math.min(d, Math.hypot(p[0] - xi - t * dx, p[1] - yi - t * dy));
    if (yi > p[1] !== yj > p[1] && p[0] < (dx * (p[1] - yi)) / dy + xi) s = !s;
  }
  return s ? -d : d;
}
/** The polygon with every side moved in by d (then rounded back out by d when drawn). */
function inset(poly: Pt[], d: number): Pt[] {
  const c = centroid(poly), n = poly.length;
  const lines = poly.map((a, i) => {
    const b = poly[(i + 1) % n];
    let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    if ((a[0] - c[0]) * nx + (a[1] - c[1]) * ny < 0) { nx = -nx; ny = -ny; }
    return { nx, ny, k: a[0] * nx + a[1] * ny - d };
  });
  return poly.map((a, i) => {
    const p = lines[(i + n - 1) % n], q = lines[i], det = p.nx * q.ny - p.ny * q.nx;
    return Math.abs(det) < 1e-3 ? [a[0] - q.nx * d, a[1] - q.ny * d] : [(p.k * q.ny - p.ny * q.k) / det, (p.nx * q.k - p.k * q.nx) / det];
  });
}

/** A cube side (n × n) as a Layout, to draw it here. */
export const squareLayout = (n: number): Layout => {
  const sq = (x: number, y: number, s: number): Pt[] => [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
  return makeLayout([...Array(n * n).keys()].map((k) => sq(k % n, Math.floor(k / n), 1)), sq(0, 0, n));
};

export interface RealOpts {
  /** plastic: stickers on black, or coloured plastic with thin grooves */
  body: "black" | "stickerless";
  /** how steeply the neighbouring sides fall away (degrees past straight back): cube 0, pyraminx 19.5, megaminx 26.5 */
  slope: number;
  /** a worse hand: more tilt, off the guide, more shake */
  rough?: boolean;
  dim?: boolean;
}
/** One side held in front of the camera: call it once per frame. */
export function handHeld(L: Layout, colours: RGB[], R: () => number, o: RealOpts): () => Img {
  const S = L.px ?? SHAPE_SIZE, g = () => (R() + R() + R() - 1.5) * 1.15, k = o.rough ? 1 : 0.6;
  const pose = { x: g() * 0.07 * k, y: g() * 0.07 * k, size: SHAPE_GUIDE * (0.97 + g() * 0.1 * k), rot: g() * 0.09 * k, yaw: g() * 0.2 * k, pitch: g() * 0.2 * k };
  const dist = 2.6 + R() * 2; // camera this many side-lengths away
  const round = 0.035 + R() * 0.035;
  const stickerless = o.body === "stickerless", gap = stickerless ? 0.012 : 0.02 + R() * 0.012;
  const cellR = L.r * 2.2; // about a sticker's inner radius
  const cells = L.cells.map((c) => inset(c, Math.min(gap / 2 + cellR * 0.25, cellR * 0.4))), cr = cellR * (stickerless ? 0.22 : 0.15);
  const reach = L.cells.map((c, i) => Math.max(...c.map((p) => Math.hypot(p[0] - L.mids[i][0], p[1] - L.mids[i][1]))));
  const rim = stickerless ? 0 : 0.012, body = inset(L.outline, round - rim);
  const black = 14 + R() * 22, room = () => ROOM[Math.floor(R() * ROOM.length)];
  const bg = room(), boxes = Array.from({ length: 6 }, () => ({ x: R() * S, y: R() * S, w: S * (0.1 + R() * 0.4), h: S * (0.05 + R() * 0.4), c: room() }));
  const skin = SKIN[Math.floor(R() * SKIN.length)];
  const c0 = centroid(L.outline);
  // fingers: round ends over the rim, 1–3 of them
  const fingers = Array.from({ length: 1 + Math.floor(R() * 3) }, () => {
    const i = Math.floor(R() * L.outline.length), a = L.outline[i], b = L.outline[(i + 1) % L.outline.length], t = 0.15 + R() * 0.7;
    const p: Pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], l = Math.hypot(p[0] - c0[0], p[1] - c0[1]), ux = (p[0] - c0[0]) / l, uy = (p[1] - c0[1]) / l, r = 0.07 + R() * 0.03;
    const over = -0.01 + R() * 0.035; // how far it reaches over the rim
    return { x: p[0] + ux * (r - over), y: p[1] + uy * (r - over), ux, uy, r };
  });
  const near = L.outline.map(() => [0, 1, 2].map(() => colours[Math.floor(R() * colours.length)])); // neighbouring sides' stickers
  const expo0 = o.dim ? 0.4 + R() * 0.15 : 0.8 + R() * 0.25, tint: RGB = [1 + g() * 0.08, 1, 1 - g() * 0.1], noise = o.dim ? 10 : 5;
  const glare = R() < 0.45 ? { x: 0.5 + g() * 0.2, y: 0.5 + g() * 0.2, r: SHAPE_GUIDE * (0.06 + R() * 0.08), k: 0.35 + R() * 0.45 } : null;
  const gx = g() * 0.3, gy = g() * 0.3, sh = { x: 0, y: 0, rot: 0, yaw: 0, pitch: 0, e: 0 };
  const amp = o.rough ? 1.5 : 1;
  return () => {
    const before = { x: sh.x, y: sh.y };
    for (const [key, a] of [["x", 0.007], ["y", 0.007], ["rot", 0.012], ["yaw", 0.02], ["pitch", 0.02], ["e", 0.02]] as const) sh[key] = sh[key] * 0.75 + g() * a * amp;
    const cx = S * (0.5 + pose.x * SHAPE_GUIDE + sh.x), cy = S * (0.5 + pose.y * SHAPE_GUIDE + sh.y), size = S * pose.size;
    const rot = pose.rot + sh.rot, ya = pose.yaw + sh.yaw, pi = pose.pitch + sh.pitch;
    const [cr0, sr, cy0, sy, cp, sp] = [Math.cos(rot), Math.sin(rot), Math.cos(ya), Math.sin(ya), Math.cos(pi), Math.sin(pi)];
    // the side's axes in camera space (x right, y down, z away)
    const turn = (x: number, y: number, z: number) => { const x1 = x * cr0 - y * sr, y1 = x * sr + y * cr0; const x2 = x1 * cy0 + z * sy, z2 = -x1 * sy + z * cy0; return [x2, y1 * cp - z2 * sp, y1 * sp + z2 * cp]; };
    const ex = turn(1, 0, 0), ey = turn(0, 1, 0), ez = turn(0, 0, 1);
    const peek = L.outline.map((a, i) => {
      const b = L.outline[(i + 1) % L.outline.length]; let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny); nx /= l; ny /= l;
      if ((a[0] - c0[0]) * nx + (a[1] - c0[1]) * ny < 0) { nx = -nx; ny = -ny; }
      const tilt = Math.asin(Math.max(-1, Math.min(1, nx * ez[0] + ny * ez[1]))); // this edge turned towards us
      return { a, b, nx, ny, w: Math.max(0, Math.sin(tilt - 0.13 - (o.slope * Math.PI) / 180)) * 0.9 };
    });
    const expo = expo0 * (1 + sh.e), raw = new Float32Array(S * S * 3);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const rx = (x - cx) / size / dist, ry = (y - cy) / size / dist, t = (dist * ez[2]) / (ez[0] * rx + ez[1] * ry + ez[2]);
      const p3 = [t * rx, t * ry, t - dist], u = p3[0] * ex[0] + p3[1] * ex[1] + p3[2] * ex[2], v = p3[0] * ey[0] + p3[1] * ey[1] + p3[2] * ey[2], p: Pt = [u, v];
      let c: RGB = bg, on = false;
      for (const b of boxes) if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) c = b.c;
      if (Math.abs(u) < 0.95 && Math.abs(v) < 0.95) {
        if (signed(p, body) <= round) {
          on = true; c = [black, black, black + 3];
          let best = 0, bd = Infinity;
          for (let i = 0; i < cells.length; i++) { const m = L.mids[i], d0 = Math.hypot(m[0] - u, m[1] - v); if (d0 > reach[i]) continue; const d = signed(p, cells[i]); if (d < bd) { bd = d; best = i; } }
          if (bd <= cr) c = colours[best];
          else if (stickerless) c = colours[best].map((q) => q * 0.45) as RGB;
        } else for (let i = 0; i < peek.length; i++) {
          const e = peek[i]; if (!e.w) continue;
          const out = (u - e.a[0]) * e.nx + (v - e.a[1]) * e.ny, len = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), al = ((u - e.a[0]) * (e.b[0] - e.a[0]) + (v - e.a[1]) * (e.b[1] - e.a[1])) / len / len;
          if (out > 0 && out < e.w && al > 0 && al < 1) { on = true; c = out < e.w * 0.15 && !stickerless ? [black, black, black] : (near[i][Math.floor(al * 3)].map((q) => q * 0.7) as RGB); }
        }
        for (const f of fingers) { const dx = u - f.x, dy = v - f.y, al = Math.max(0, dx * f.ux + dy * f.uy); if (Math.hypot(dx - al * f.ux, dy - al * f.uy) < f.r) { on = false; c = skin; } }
      }
      const shade = expo * (1 + gx * (x / S - 0.5) + gy * (y / S - 0.5));
      let w = 0;
      if (glare && on) w = glare.k * Math.exp(-((x / S - glare.x - sh.x) ** 2 + (y / S - glare.y - sh.y) ** 2) / (glare.r * glare.r));
      for (let q = 0; q < 3; q++) { const val = c[q] * shade * tint[q]; raw[(y * S + x) * 3 + q] = val + (255 - val) * w; }
    }
    // blur: a little out of focus, plus the hand's movement during the exposure
    const mx = Math.round((sh.x - before.x) * S * 0.4), my = Math.round((sh.y - before.y) * S * 0.4), img = new Uint8ClampedArray(S * S * 4);
    const taps = [[0, 0, 2], [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [mx, my, 2], [-mx, -my, 2]];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const n = g() * noise * 0.5;
      for (let q = 0; q < 3; q++) {
        let s = 0;
        for (const [a, b, wt] of taps) s += wt * raw[(Math.max(0, Math.min(S - 1, y + b)) * S + Math.max(0, Math.min(S - 1, x + a))) * 3 + q];
        img[(y * S + x) * 4 + q] = s / 10 + n + g() * noise * 0.7;
      }
      img[(y * S + x) * 4 + 3] = 255;
    }
    return { width: S, height: S, data: img };
  };
}

/** A messy room and a hand, no puzzle (must never be taken). */
export function roomOnly(R: () => number, S = SHAPE_SIZE): () => Img {
  const L = makeLayout([[[0, 0], [1, 0], [1, 1], [0, 1]]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  const room = ROOM[Math.floor(R() * ROOM.length)];
  return handHeld({ ...L, px: S, outline: L.outline.map(([x, y]): Pt => [x * 0.02 + 0.8, y * 0.02 + 0.8]), cells: [], mids: [] }, [room], R, { body: "black", slope: 89 });
}
