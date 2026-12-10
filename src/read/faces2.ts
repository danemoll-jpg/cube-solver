// The 2x2 from five straight-on scans (Round 5). A 2x2 has no middles, so
// the sides are known by the order Dan shows them, not by colour: the top
// first (the side that faced him at the bottom of the picture), then the
// front, then — turning the whole cube a quarter to the left each time — the
// right, the back and the left, top always on top. The bottom is never seen;
// the pieces fill it in.
//
// Colours: with no middle to compare against, each sticker is first named by
// its own look (yellow, green, blue, orange-or-red, white), orange and red
// are split by hue, and those groups become the references for a second,
// careful reading (the same classifier as the 3x3). As on the 3x3, a clearly
// read sticker is never overridden: if the clear stickers can't make a real
// cube, the check screen shows them with red rings and offers a rescan.
import { faceOf, type Face, type State, type Sticker, type Vec } from "../cube/sim";
import { CLEAR_P, hsv, kindOf, makeFaceClassifier, seenCentre, type Kind } from "./classify";
import { median, type RGB } from "./colour";
import type { Probs } from "./fit";

export type Slot2 = "top" | "front" | "right" | "back" | "left";
export const SLOTS2: Slot2[] = ["top", "front", "right", "back", "left"];
export interface Scan2 { samples: RGB[]; uneven?: boolean[]; jpeg?: string; grid?: { cx: number; cy: number; size: number; rot: number }; manual?: boolean }
export type Scans2 = Partial<Record<Slot2, Scan2>>;

type Side = "U" | "F" | "R" | "B" | "L";
const SIDE: Record<Slot2, Side> = { top: "U", front: "F", right: "R", back: "B", left: "L" };
const N: Record<Side, Vec> = { U: [0, 1, 0], F: [0, 0, 1], R: [1, 0, 0], B: [0, 0, -1], L: [-1, 0, 0] };
const UP: Record<Side, Vec> = { U: [0, 0, -1], F: [0, 1, 0], R: [0, 1, 0], B: [0, 1, 0], L: [0, 1, 0] };
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const key = (p: Vec, n: Vec) => `${p.join(",")}|${n.join(",")}`;

/** The 20 stickers we can see: per side (U F R B L) the 4 picture cells, row by row. */
export const FACELETS2: { i: number; slot: Slot2; k: number; pos: Vec; n: Vec }[] = SLOTS2.flatMap((slot, si) => {
  const s = SIDE[slot], n = N[s], up = UP[s], right = cross(up, n);
  return [0, 1, 2, 3].map((k) => {
    const r = k >> 1, c = k & 1;
    const pos = [0, 1, 2].map((a) => n[a] + right[a] * (c ? 1 : -1) + up[a] * (r ? -1 : 1)) as Vec;
    return { i: si * 4 + k, slot, k, pos, n };
  });
});
const AT = new Map(FACELETS2.map((f) => [key(f.pos, f.n), f.i]));

// ---------- colours ----------
const FACES: Face[] = ["U", "D", "F", "B", "R", "L"];
const ONE_HOT = (f: Face) => ({ U: 0, D: 0, F: 0, B: 0, R: 0, L: 0, [f]: 1 }) as Record<Face, number>;
const argmax = (q: Record<Face, number>) => (Object.keys(q) as Face[]).reduce((a, b) => (q[b] > q[a] ? b : a));

/** Hue of a warm colour, red = 0 (purple-red below 0). */
function warmHue([r, g, b]: RGB): number {
  const { h } = hsv([r, g, b]);
  return h > 180 ? h - 360 : h;
}

/** First look at a sticker on its own: which colour group (null = can't tell). */
function firstLook(c: RGB, sideMax: number): Face | "warm" | null {
  const k = kindOf(c, sideMax);
  if (k === "white") return "D";
  if (k === "bad") return null;
  const seen = seenCentre(c, sideMax);
  return seen === "yellow" ? "U" : seen === "green" ? "F" : seen === "blue" ? "B" : seen === "warm" ? "warm" : null;
}

/** Split the warm stickers into red (L) and orange (R) by hue: the widest gap, if clear; else a fixed line. */
function splitWarm(hues: number[]): number {
  const s = [...hues].sort((a, b) => a - b);
  let best = -1, at = 12;
  for (let i = 1; i < s.length; i++) if (s[i] - s[i - 1] > best) { best = s[i] - s[i - 1]; at = (s[i] + s[i - 1]) / 2; }
  return best >= 5 ? at : 12; // Dan-like plastic: red hue ~4, orange ~21
}

export interface Reading2 {
  samples: RGB[];
  kinds: Kind[];
  probs: Probs;
  /** the cube as read (as held for the scan: "top" on top, "front" in front) */
  state: State;
  /** colour of each of the 20 stickers in the fitted cube */
  fitColours: Face[];
  shown: Face[];
  doubtful: number[];
  conflicts: number[];
  problem: null | "check" | "unreadable";
  rescan: Slot2[];
}

export function readFaces2(scans: Scans2, fixed: Record<number, Face> = {}): Reading2 {
  if (SLOTS2.some((s) => !scans[s])) throw new Error("need all five sides");
  const samples: RGB[] = [], sideMax: number[] = [], uneven: boolean[] = [];
  for (const f of FACELETS2) {
    const sc = scans[f.slot]!;
    samples[f.i] = sc.samples[f.k];
    uneven[f.i] = !!sc.uneven?.[f.k];
    sideMax[f.i] = Math.max(...sc.samples.map((c) => Math.max(...c)));
  }
  // first look, then the warm split
  const look = samples.map((c, i) => (uneven[i] ? null : firstLook(c, sideMax[i])));
  const warm = samples.map((c, i) => (look[i] === "warm" ? warmHue(c) : NaN));
  const line = splitWarm(warm.filter((h) => !isNaN(h)));
  const group = look.map((g, i) => (g === "warm" ? (warm[i] < line ? "L" : "R") : g)) as (Face | null)[];
  const refs: Partial<Record<Face, RGB>> = {};
  for (const f of FACES) {
    const got = samples.filter((_, i) => group[i] === f);
    if (got.length) refs[f] = median(got);
  }
  // a colour not seen clearly anywhere: the classifier's usual colour for it
  const cls = makeFaceClassifier({ U: [238, 205, 12], F: [55, 165, 60], B: [35, 95, 150], R: [255, 112, 25], L: [228, 52, 38], ...refs });
  const kinds = samples.map((c, i) => cls.kind(c, sideMax[i], uneven[i]));
  const probs: Probs = samples.map((c, i) => (fixed[i] ? ONE_HOT(fixed[i]) : cls.probs(c, sideMax[i], uneven[i])));
  const clear = probs.map((q, i) => !!fixed[i] || (kinds[i] !== "bad" && q[argmax(q)] >= CLEAR_P));
  const fit = fitCorners(probs);
  const read = probs.map(argmax);
  const conflicts = FACELETS2.filter((f) => clear[f.i] && fit.colours[f.i] !== read[f.i]).map((f) => f.i);
  const unsure = FACELETS2.filter((f) => !clear[f.i]).map((f) => f.i);
  const shown = FACELETS2.map((f) => (clear[f.i] ? read[f.i] : fit.colours[f.i]));
  const doubtful = [...new Set([...unsure, ...conflicts])].sort((a, b) => a - b);
  const problem = conflicts.length ? "unreadable" : doubtful.length ? "check" : null;
  const rescan = [...new Set(doubtful.map((i) => FACELETS2[i].slot))];
  return { samples, kinds, probs, state: fit.state, fitColours: fit.colours, shown, doubtful, conflicts, problem, rescan };
}

// ---------- the pieces ----------
const CORNERS: Vec[] = [];
for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) CORNERS.push([x, y, z]);
/** The three faces of a corner, always the same way round. */
const normals = (p: Vec): Vec[] => {
  const ns: Vec[] = [[p[0], 0, 0], [0, p[1], 0], [0, 0, p[2]]];
  return p[0] * p[1] * p[2] < 0 ? [ns[0], ns[2], ns[1]] : ns;
};
/** Twist of piece `piece` placed in `slot` turned by o: where its white/yellow sticker ends up. */
const twistOf = (slot: Vec, piece: Vec, o: number) => {
  const sn = normals(slot), pn = normals(piece);
  const j = pn.findIndex((n) => n[1] !== 0); // the piece's yellow/white sticker
  const k = (j - o + 3) % 3; // the slot face it sits on
  return (k - sn.findIndex((n) => n[1] !== 0) + 3) % 3;
};

function placeScore(probs: Probs, slot: Vec, piece: Vec, o: number): number {
  const sn = normals(slot), pn = normals(piece);
  let s = 0;
  sn.forEach((n, k) => {
    const fi = AT.get(key(slot, n));
    if (fi === undefined) return; // bottom: hidden
    s += Math.log(Math.max(1e-6, probs[fi][faceOf(pn[(k + o) % 3])]));
  });
  return s;
}

/** Best real 2x2 for the colour guesses: every corner once, twists adding up (all 8! orders tried). */
export function fitCorners(probs: Probs): { state: State; colours: Face[] } {
  // score[slot][piece][twist] = best orientation's score with that twist
  const sc = CORNERS.map((slot) => CORNERS.map((piece) => {
    const byTwist = [-Infinity, -Infinity, -Infinity], oOf = [0, 0, 0];
    for (let o = 0; o < 3; o++) { const t = twistOf(slot, piece, o), v = placeScore(probs, slot, piece, o); if (v > byTwist[t]) { byTwist[t] = v; oOf[t] = o; } }
    return { byTwist, oOf };
  }));
  let best = -Infinity, bestPerm: number[] = [], bestTw: number[] = [];
  const perm = [0, 1, 2, 3, 4, 5, 6, 7], used = Array(8).fill(false), cur: number[] = [];
  // upper bound to prune: each slot's best over any piece/twist
  const slotMax = sc.map((row) => Math.max(...row.map((p) => Math.max(...p.byTwist))));
  const suffix = slotMax.map((_, i) => slotMax.slice(i).reduce((a, b) => a + b, 0)).concat(0);
  const rec = (i: number, acc: number) => {
    if (acc + suffix[i] <= best) return;
    if (i === 8) {
      // twists: DP over the 8 slots for the best total with sum ≡ 0 (mod 3)
      let dp = [0, -Infinity, -Infinity];
      const choice: number[][] = [];
      for (let s = 0; s < 8; s++) {
        const nd = [-Infinity, -Infinity, -Infinity], ch = [0, 0, 0];
        for (let m = 0; m < 3; m++) for (let t = 0; t < 3; t++) {
          const v = dp[m] + sc[s][cur[s]].byTwist[t];
          if (v > nd[(m + t) % 3]) { nd[(m + t) % 3] = v; ch[(m + t) % 3] = m * 3 + t; }
        }
        choice.push(ch); dp = nd;
      }
      if (dp[0] > best) {
        best = dp[0]; bestPerm = [...cur];
        const tw: number[] = [];
        let m = 0;
        for (let s = 7; s >= 0; s--) { const c = choice[s][m]; tw[s] = c % 3; m = Math.floor(c / 3); }
        bestTw = tw;
      }
      return;
    }
    for (const p of perm) {
      if (used[p]) continue;
      used[p] = true; cur.push(p);
      rec(i + 1, acc + Math.max(...sc[i][p].byTwist));
      cur.pop(); used[p] = false;
    }
  };
  rec(0, 0);
  const state: State = [];
  CORNERS.forEach((slot, s) => {
    const piece = CORNERS[bestPerm[s]], o = sc[s][bestPerm[s]].oOf[bestTw[s]];
    const sn = normals(slot), pn = normals(piece);
    sn.forEach((n, k) => state.push({ pos: slot, n, home: piece, homeN: pn[(k + o) % 3] } as Sticker));
  });
  // middles (meaningless on a 2x2, but the simulator and pictures expect them)
  for (const f of FACES) { const n = ({ U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] } as Record<Face, Vec>)[f]; state.push({ pos: n, n, home: n, homeN: n }); }
  const colours = FACELETS2.map((f) => faceOf(state.find((k) => key(k.pos, k.n) === key(f.pos, f.n))!.homeN));
  return { state, colours };
}

/** For tests: what each of the 20 visible stickers is on a known cube. */
export function truth2(s: State): Face[] {
  return FACELETS2.map((f) => faceOf(s.find((k) => key(k.pos, k.n) === key(f.pos, f.n))!.homeN));
}
