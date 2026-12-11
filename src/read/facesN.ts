// The 4x4 from five straight-on scans (Round 6b). Like the 2x2: the sides
// are known by the order Dan shows them (top with the front at the bottom of
// the square, front, then the whole cube turned a quarter left for right,
// back, left) — a 4x4's middles move, so they can't name the sides until
// they're done. Colours are read as on the 2x2 (each sticker's own look,
// orange/red split by hue, then the shared classifier), and the pieces are
// fitted: 8 corners, 24 edge halves ("wings", which can't flip in place)
// and 24 middle stickers (4 of each colour). As everywhere: a clearly read
// sticker is never overridden — if the clear ones can't make a real cube,
// red rings and "scan this side again".
import type { Face, Vec } from "../cube/sim";
import { applyAlgN, faceOfN, FACE_N, solvedN, type StateN, type StickerN } from "../cube/simN";
import { CLEAR_P, hsv, kindOf, makeFaceClassifier, seenCentre, type Kind } from "./classify";
import { median, type RGB } from "./colour";
import { hungarian, type Probs } from "./fit";
import { SLOTS2, type Scan2, type Scans2, type Slot2 } from "./faces2";

export type SlotN = Slot2;
export const SLOTSN = SLOTS2;
export type ScanN = Scan2;
export type ScansN = Scans2;

type Side = "U" | "F" | "R" | "B" | "L";
const SIDE: Record<Slot2, Side> = { top: "U", front: "F", right: "R", back: "B", left: "L" };
const UP: Record<Side, Vec> = { U: [0, 0, -1], F: [0, 1, 0], R: [0, 1, 0], B: [0, 1, 0], L: [0, 1, 0] };
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const key = (p: Vec, n: Vec) => `${p.join(",")}|${n.join(",")}`;

export interface FaceletN { i: number; slot: Slot2; k: number; pos: Vec; n: Vec }
/** The 5·N² stickers we can see: per side (U F R B L), the picture cells row by row. */
export function faceletsN(N: number): FaceletN[] {
  const M = N - 1;
  return SLOTS2.flatMap((slot, si) => {
    const s = SIDE[slot], n = FACE_N[s], up = UP[s], right = cross(up, n);
    return [...Array(N * N).keys()].map((k) => {
      const r = Math.floor(k / N), c = k % N;
      const pos = [0, 1, 2].map((a) => n[a] * M + right[a] * (-M + 2 * c) + up[a] * (M - 2 * r)) as Vec;
      return { i: si * N * N + k, slot, k, pos, n };
    });
  });
}

const FACES: Face[] = ["U", "D", "F", "B", "R", "L"];
const ONE_HOT = (f: Face) => ({ U: 0, D: 0, F: 0, B: 0, R: 0, L: 0, [f]: 1 }) as Record<Face, number>;
const argmax = (q: Record<Face, number>) => (Object.keys(q) as Face[]).reduce((a, b) => (q[b] > q[a] ? b : a));
const warmHue = (c: RGB) => { const { h } = hsv(c); return h > 180 ? h - 360 : h; };
function firstLook(c: RGB, sideMax: number): Face | "warm" | null {
  const k = kindOf(c, sideMax);
  if (k === "white") return "D";
  if (k === "bad") return null;
  const seen = seenCentre(c, sideMax);
  return seen === "yellow" ? "U" : seen === "green" ? "F" : seen === "blue" ? "B" : seen === "warm" ? "warm" : null;
}
function splitWarm(hues: number[]): number {
  const s = [...hues].sort((a, b) => a - b);
  let best = -1, at = 12;
  for (let i = 1; i < s.length; i++) if (s[i] - s[i - 1] > best) { best = s[i] - s[i - 1]; at = (s[i] + s[i - 1]) / 2; }
  return best >= 5 ? at : 12;
}

export interface ReadingN {
  N: number;
  samples: RGB[];
  kinds: Kind[];
  probs: Probs;
  /** the cube as read (held as scanned) */
  state: StateN;
  shown: Face[];
  doubtful: number[];
  conflicts: number[];
  problem: null | "check" | "unreadable";
  rescan: Slot2[];
}

export function readFacesN(scans: ScansN, N: 4 | 5 | 6 | 7, fixed: Record<number, Face> = {}): ReadingN {
  if (SLOTS2.some((s) => !scans[s])) throw new Error("need all five sides");
  const F = faceletsN(N);
  const samples: RGB[] = [], sideMax: number[] = [], uneven: boolean[] = [];
  for (const f of F) {
    const sc = scans[f.slot]!;
    samples[f.i] = sc.samples[f.k];
    uneven[f.i] = !!sc.uneven?.[f.k];
    sideMax[f.i] = Math.max(...sc.samples.map((c) => Math.max(...c)));
  }
  const look = samples.map((c, i) => (uneven[i] ? null : firstLook(c, sideMax[i])));
  const warm = samples.map((c, i) => (look[i] === "warm" ? warmHue(c) : NaN));
  const line = splitWarm(warm.filter((h) => !isNaN(h)));
  const group = look.map((g, i) => (g === "warm" ? (warm[i] < line ? "L" : "R") : g)) as (Face | null)[];
  const refs: Partial<Record<Face, RGB>> = {};
  for (const f of FACES) { const got = samples.filter((_, i) => group[i] === f); if (got.length) refs[f] = median(got); }
  const cls = makeFaceClassifier({ U: [238, 205, 12], F: [55, 165, 60], B: [35, 95, 150], R: [255, 112, 25], L: [228, 52, 38], ...refs });
  const kinds = samples.map((c, i) => cls.kind(c, sideMax[i], uneven[i]));
  const probs: Probs = samples.map((c, i) => (fixed[i] ? ONE_HOT(fixed[i]) : cls.probs(c, sideMax[i], uneven[i])));
  // A yellow washed out by a shine can look white. The 3x3's fixed middles
  // catch that; a 4x4's middles can't, so a "white" that is still clearly
  // yellowish (fake glare: s 0.37) is only ever unsure, never clear.
  const washedYellow = (c: RGB) => { const { h, s } = hsv(c); return h >= 40 && h <= 70 && s >= 0.25; };
  const clear = probs.map((q, i) => !!fixed[i] || (kinds[i] !== "bad" && q[argmax(q)] >= CLEAR_P && !(argmax(q) === "D" && washedYellow(samples[i]))));
  const state = fitN(probs, F, N);
  const col = new Map(state.map((k) => [key(k.pos, k.n), faceOfN(k.homeN)]));
  const fitColours = F.map((f) => col.get(key(f.pos, f.n))!);
  const read = probs.map(argmax);
  const conflicts = F.filter((f) => clear[f.i] && fitColours[f.i] !== read[f.i]).map((f) => f.i);
  const unsure = F.filter((f) => !clear[f.i]).map((f) => f.i);
  const shown = F.map((f) => (clear[f.i] ? read[f.i] : fitColours[f.i]));
  const doubtful = [...new Set([...unsure, ...conflicts])].sort((a, b) => a - b);
  const problem = conflicts.length ? "unreadable" : doubtful.length ? "check" : null;
  const rescan = [...new Set(doubtful.map((i) => F[i].slot))];
  return { N, samples, kinds, probs, state, shown, doubtful, conflicts, problem, rescan };
}

// ---------- fitting the pieces (4x4, and the 5x5 from Round 11) ----------
type Piece = { pos: Vec; stickers: StickerN[] };
function piecesOf(s: StateN, kind: (p: Vec) => boolean): Piece[] {
  const by = new Map<string, Piece>();
  for (const k of s) if (kind(k.home)) { const id = k.home.join(); if (!by.has(id)) by.set(id, { pos: k.home, stickers: [] }); by.get(id)!.stickers.push(k); }
  return [...by.values()];
}
const outer = (p: Vec, M: number) => p.filter((v) => Math.abs(v) === M).length;

/**
 * Where a wing can sit, and which way round: wings never flip in place, so
 * each (place, wing) pair has exactly one way. Found by moving every wing
 * around with all the turns (outer and inner layers).
 */
const WING_WAYS = new Map<number, Map<string, Map<string, string>>>();
function wingWays(N: number): Map<string, Map<string, string>> {
  if (WING_WAYS.has(N)) return WING_WAYS.get(N)!;
  const M = N - 1;
  // place → wing → "normal of the place's sticker → wing's home normal" for each of its two stickers
  const out = new Map<string, Map<string, string>>();
  // outer turns and every inner layer (6x6/7x7: layers 2 and 3)
  const moves = ["R", "L", "U", "D", "F", "B"];
  for (let k = 2; k <= Math.floor(N / 2); k++) moves.push(...["R", "L", "U", "D", "F", "B"].map((m) => `${k}${m}`));
  // follow each wing on its own (just its two stickers) through every turn
  for (const wing of piecesOf(solvedN(N), (p) => outer(p, M) === 2)) {
    const id = wing.pos.join();
    let frontier: StateN[] = [wing.stickers];
    const seen = new Set<string>();
    while (frontier.length) {
      const next: StateN[] = [];
      for (const st of frontier) {
        const sig = st.map((k) => key(k.pos, k.n)).sort().join("/");
        if (seen.has(sig)) continue;
        seen.add(sig);
        const place = st[0].pos.join();
        if (!out.has(place)) out.set(place, new Map());
        out.get(place)!.set(id, st.map((t) => `${t.n.join()}>${t.homeN.join()}`).sort().join(";"));
        for (const mv of moves) next.push(applyAlgN(st, mv, N));
      }
      frontier = next;
    }
  }
  WING_WAYS.set(N, out);
  return out;
}

function fitN(probs: Probs, F: FaceletN[], N: number): StateN {
  const M = N - 1;
  const AT = new Map(F.map((f) => [key(f.pos, f.n), f.i]));
  const lp = (pos: Vec, n: Vec, colour: Face) => { const fi = AT.get(key(pos, n)); return fi === undefined ? 0 : Math.log(Math.max(1e-6, probs[fi][colour])); };
  const sol = solvedN(N);
  const state: StateN = [];
  // corners: every order (8!) with twists adding up
  const corners = piecesOf(sol, (p) => outer(p, M) === 3);
  const normals = (p: Vec): Vec[] => {
    const ns: Vec[] = [[Math.sign(p[0]), 0, 0], [0, Math.sign(p[1]), 0], [0, 0, Math.sign(p[2])]];
    return p[0] * p[1] * p[2] < 0 ? [ns[0], ns[2], ns[1]] : ns;
  };
  const twistOf = (slot: Vec, piece: Vec, o: number) => {
    const sn = normals(slot), pn = normals(piece);
    const j = pn.findIndex((n) => n[1] !== 0), k = (j - o + 3) % 3;
    return (k - sn.findIndex((n) => n[1] !== 0) + 3) % 3;
  };
  const cs = corners.map((slot) => corners.map((piece) => {
    const by = [-Infinity, -Infinity, -Infinity], oOf = [0, 0, 0];
    const sn = normals(slot.pos), pn = normals(piece.pos);
    for (let o = 0; o < 3; o++) {
      let v = 0;
      sn.forEach((n, k) => (v += lp(slot.pos, n, faceOfN(pn[(k + o) % 3]))));
      const t = twistOf(slot.pos, piece.pos, o);
      if (v > by[t]) { by[t] = v; oOf[t] = o; }
    }
    return { by, oOf };
  }));
  let best = -Infinity, bestPerm: number[] = [], bestTw: number[] = [];
  const used = Array(8).fill(false), cur: number[] = [];
  const slotMax = cs.map((row) => Math.max(...row.map((p) => Math.max(...p.by))));
  const suffix = slotMax.map((_, i) => slotMax.slice(i).reduce((a, b) => a + b, 0)).concat(0);
  const rec = (i: number, acc: number) => {
    if (acc + suffix[i] <= best) return;
    if (i === 8) {
      let dp = [0, -Infinity, -Infinity];
      const choice: number[][] = [];
      for (let s = 0; s < 8; s++) {
        const nd = [-Infinity, -Infinity, -Infinity], ch = [0, 0, 0];
        for (let m = 0; m < 3; m++) for (let t = 0; t < 3; t++) { const v = dp[m] + cs[s][cur[s]].by[t]; if (v > nd[(m + t) % 3]) { nd[(m + t) % 3] = v; ch[(m + t) % 3] = m * 3 + t; } }
        choice.push(ch); dp = nd;
      }
      if (dp[0] > best) {
        best = dp[0]; bestPerm = [...cur];
        let m = 0; const tw: number[] = [];
        for (let s = 7; s >= 0; s--) { const c = choice[s][m]; tw[s] = c % 3; m = Math.floor(c / 3); }
        bestTw = tw;
      }
      return;
    }
    for (let p = 0; p < 8; p++) {
      if (used[p]) continue;
      used[p] = true; cur.push(p);
      rec(i + 1, acc + Math.max(...cs[i][p].by));
      cur.pop(); used[p] = false;
    }
  };
  rec(0, 0);
  corners.forEach((slot, s) => {
    const piece = corners[bestPerm[s]], o = cs[s][bestPerm[s]].oOf[bestTw[s]];
    const sn = normals(slot.pos), pn = normals(piece.pos);
    sn.forEach((n, k) => state.push({ pos: slot.pos, n, home: piece.pos, homeN: pn[(k + o) % 3] }));
  });
  // wings: one way round per (place, wing); best assignment
  const ways = wingWays(N);
  const wings = piecesOf(sol, (p) => outer(p, M) === 2 && !p.includes(0));
  const parse = (w: string) => w.split(";").map((x) => x.split(">").map((v) => v.split(",").map(Number) as Vec));
  const wingCost = wings.map((slot) => wings.map((piece) => {
    const w = ways.get(slot.pos.join())?.get(piece.pos.join());
    if (!w) return 1e6;
    // (a hair cheaper at home: the bottom is never seen, so ties go to "in place")
    return (slot === piece ? -0.01 : 0) - parse(w).reduce((a, [n, hn]) => a + lp(slot.pos, n, faceOfN(hn)), 0);
  }));
  const wa = hungarian(wingCost);
  wings.forEach((slot, s) => {
    const piece = wings[wa[s]];
    for (const [n, hn] of parse(ways.get(slot.pos.join())!.get(piece.pos.join())!)) state.push({ pos: slot.pos, n, home: piece.pos, homeN: hn });
  });
  // 5x5: the middle piece of each edge (it can flip in place, like a 3x3 edge)
  const midges = piecesOf(sol, (p) => outer(p, M) === 2 && p.includes(0));
  const ns2 = (p: Vec): Vec[] => [0, 1, 2].filter((a) => Math.abs(p[a]) === M).map((a) => { const n = [0, 0, 0] as Vec; n[a] = Math.sign(p[a]); return n; });
  const midgeWay = (slot: Piece, piece: Piece) => {
    const sn = ns2(slot.pos), pn = ns2(piece.pos);
    const v = [0, 1].map((o) => sn.reduce((a, n, k) => a + lp(slot.pos, n, faceOfN(pn[(k + o) % 2])), 0));
    return v[1] > v[0] ? 1 : 0;
  };
  const ga = hungarian(midges.map((slot) => midges.map((piece) => {
    const sn = ns2(slot.pos), pn = ns2(piece.pos), o = midgeWay(slot, piece);
    return (slot === piece ? -0.01 : 0) - sn.reduce((a, n, k) => a + lp(slot.pos, n, faceOfN(pn[(k + o) % 2])), 0);
  })));
  midges.forEach((slot, s) => {
    const piece = midges[ga[s]], o = midgeWay(slot, piece), sn = ns2(slot.pos), pn = ns2(piece.pos);
    sn.forEach((n, k) => state.push({ pos: slot.pos, n, home: piece.pos, homeN: pn[(k + o) % 2] }));
  });
  // middles, one group at a time (4x4: one group; 5x5: the corner-ish and the
  // cross-ish ones, 4 of each colour each), and the 5x5's fixed middles: they
  // turn only with the whole cube, so they're one of the 24 ways of holding it
  const orbit = (k: StickerN) => k.pos.filter((v) => Math.abs(v) !== M).map(Math.abs).sort().join();
  const mids = sol.filter((k) => outer(k.pos, M) === 1);
  for (const o of [...new Set(mids.map(orbit))]) {
    const group = mids.filter((k) => orbit(k) === o);
    if (o === "0,0") {
      let bestHold: StateN = [], bestV = -Infinity;
      for (const a of ["", "x", "x2", "x'", "z", "z'"]) for (const b of ["", "y", "y2", "y'"]) {
        const held = applyAlgN(sol, `${a} ${b}`.trim(), N).filter((k) => outer(k.pos, M) === 1 && orbit(k) === "0,0");
        const v = held.reduce((acc, k) => acc + lp(k.pos, k.n, faceOfN(k.homeN)), 0) + (a === "" && b === "" ? 0.01 : 0);
        if (v > bestV) { bestV = v; bestHold = held; }
      }
      state.push(...bestHold);
      continue;
    }
    const tokens = group; // a solved middle sticker of each colour, 4 per colour in this group
    const ma = hungarian(group.map((slot) => tokens.map((t) => (t === slot ? -0.01 : 0) - lp(slot.pos, slot.n, faceOfN(t.homeN)))));
    group.forEach((slot, s) => state.push({ pos: slot.pos, n: slot.n, home: tokens[ma[s]].home, homeN: tokens[ma[s]].homeN }));
  }
  return state;
}

/** For tests: the colour of each visible sticker of a known cube. */
export function truthN(s: StateN, N: number): Face[] {
  const col = new Map(s.map((k) => [key(k.pos, k.n), faceOfN(k.homeN)]));
  return faceletsN(N).map((f) => col.get(key(f.pos, f.n))!);
}
