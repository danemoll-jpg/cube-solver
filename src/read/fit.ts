// Turn 45 sticker colour guesses into a real cube. Every corner and edge
// piece exists exactly once, so a sticker read wrongly is usually outvoted by
// its neighbours on the same piece. The bottom stickers can't be seen; the
// fit fills them in from which pieces are left over.
import { faceOf, type Face, type State, type Sticker, type Vec } from "../cube/sim";
import { FACELETS } from "./geometry";

export type Probs = Record<Face, number>[]; // index = facelet index

const key = (p: Vec, n: Vec) => `${p.join(",")}|${n.join(",")}`;
const FACELET_AT = new Map(FACELETS.map((f) => [key(f.pos, f.n), f.i]));

const axisNormals = (p: Vec): Vec[] => {
  const ns: Vec[] = [];
  for (let a = 0; a < 3; a++) if (p[a] !== 0) { const n = [0, 0, 0] as Vec; n[a] = p[a]; ns.push(n); }
  // corners: order the three normals the same way round for every corner
  if (ns.length === 3 && p[0] * p[1] * p[2] < 0) return [ns[0], ns[2], ns[1]];
  return ns;
};

const CORNERS: Vec[] = [], EDGES: Vec[] = [], CENTRES: Vec[] = [];
for (let x = -1; x <= 1; x++)
  for (let y = -1; y <= 1; y++)
    for (let z = -1; z <= 1; z++) {
      const p: Vec = [x, y, z];
      const nz = p.filter((c) => c !== 0).length;
      (nz === 3 ? CORNERS : nz === 2 ? EDGES : nz === 1 ? CENTRES : []).push(p);
    }

interface Cand { score: number; o: number }

function placeScore(probs: Probs, slot: Vec, piece: Vec, o: number): number {
  const sn = axisNormals(slot), pn = axisNormals(piece);
  let s = 0;
  sn.forEach((n, i) => {
    const fi = FACELET_AT.get(key(slot, n));
    if (fi === undefined) return; // bottom sticker: hidden
    const colour = faceOf(pn[(i + o) % pn.length]);
    s += Math.log(Math.max(1e-6, probs[fi][colour]));
  });
  return s;
}

/** Hungarian algorithm: minimum-cost assignment of rows to columns (square). */
export function hungarian(cost: number[][]): number[] {
  const n = cost.length;
  const u = Array(n + 1).fill(0), v = Array(n + 1).fill(0), p = Array(n + 1).fill(0), way = Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = Array(n + 1).fill(Infinity), used = Array(n + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= n; j++)
        if (!used[j]) {
          const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
          if (minv[j] < delta) { delta = minv[j]; j1 = j; }
        }
      for (let j = 0; j <= n; j++)
        if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const ans = Array(n).fill(-1);
  for (let j = 1; j <= n; j++) if (p[j]) ans[p[j] - 1] = j - 1;
  return ans; // ans[row] = column
}

function assign(probs: Probs, slots: Vec[], orients: number): { piece: Vec; o: number }[] {
  const best: Cand[][] = slots.map((slot) =>
    slots.map((piece) => {
      let c: Cand = { score: -Infinity, o: 0 };
      for (let o = 0; o < orients; o++) {
        const s = placeScore(probs, slot, piece, o);
        if (s > c.score) c = { score: s, o };
      }
      return c;
    }),
  );
  const a = hungarian(best.map((row) => row.map((c) => -c.score)));
  return slots.map((_, i) => ({ piece: slots[a[i]], o: best[i][a[i]].o }));
}

export interface Fit {
  state: State;
  /** Colour the fitted cube shows at each of the 45 visible stickers. */
  colours: Face[];
  /** Stickers where the fitted cube disagrees with what the photo looked like. */
  doubtful: number[];
  /** Twists / flips / swaps add up like a real cube. */
  legal: boolean;
}

type Placed = { piece: Vec; o: number }[];

function build(corners: Placed, edges: Placed): State {
  const state: State = [];
  const push = (pos: Vec, n: Vec, home: Vec, homeN: Vec) => state.push({ pos, n, home, homeN } as Sticker);
  for (const c of CENTRES) push(c, c, c, c);
  const place = (slots: Vec[], res: Placed) =>
    slots.forEach((slot, i) => {
      const sn = axisNormals(slot), pn = axisNormals(res[i].piece);
      sn.forEach((n, k) => push(slot, n, res[i].piece, pn[(k + res[i].o) % pn.length]));
    });
  place(CORNERS, corners);
  place(EDGES, edges);
  return state;
}

export function fitCube(probs: Probs): Fit {
  let corners = assign(probs, CORNERS, 3);
  let edges = assign(probs, EDGES, 2);
  let state = build(corners, edges);
  let legal = isLegal(state);
  if (!legal) {
    // Some stickers are hidden (bottom) or misread, so the best match can be
    // an impossible cube. Try the smallest changes (swap two pieces, twist or
    // flip one) and keep the legal one that fits the photos best.
    const total = (cs: Placed, es: Placed) =>
      cs.reduce((a, p, i) => a + placeScore(probs, CORNERS[i], p.piece, p.o), 0) +
      es.reduce((a, p, i) => a + placeScore(probs, EDGES[i], p.piece, p.o), 0);
    let bestScore = -Infinity;
    const variants = (list: Placed, orients: number): Placed[] => {
      const out: Placed[] = [];
      for (let i = 0; i < list.length; i++) {
        for (let o = 1; o < orients; o++) out.push(list.map((p, k) => (k === i ? { ...p, o: (p.o + o) % orients } : p)));
        for (let j = i + 1; j < list.length; j++)
          for (let oi = 0; oi < orients; oi++)
            for (let oj = 0; oj < orients; oj++)
              out.push(list.map((p, k) => (k === i ? { piece: list[j].piece, o: oi } : k === j ? { piece: list[i].piece, o: oj } : p)));
      }
      return out;
    };
    const tries: [Placed, Placed][] = [
      ...variants(corners, 3).map((c) => [c, edges] as [Placed, Placed]),
      ...variants(edges, 2).map((e) => [corners, e] as [Placed, Placed]),
    ];
    for (const [c, e] of tries) {
      const sc = total(c, e);
      if (sc <= bestScore) continue;
      const st = build(c, e);
      if (isLegal(st)) { bestScore = sc; state = st; corners = c; edges = e; legal = true; }
    }
  }

  const colours: Face[] = FACELETS.map((f) => faceOf(state.find((k) => key(k.pos, k.n) === key(f.pos, f.n))!.homeN));
  const doubtful = FACELETS.filter((f) => probs[f.i][colours[f.i]] < 0.05).map((f) => f.i);
  return { state, colours, doubtful, legal };
}

function isLegal(s: State): boolean {
  const at = (p: Vec) => s.filter((k) => k.pos.every((v, i) => v === p[i]));
  // corner twist: where the piece's up/down sticker sits
  let twist = 0;
  for (const c of CORNERS) {
    const sn = axisNormals(c);
    const stickers = at(c);
    const ud = stickers.find((k) => k.homeN[1] !== 0)!;
    const i = sn.findIndex((n) => n.every((v, j) => v === ud.n[j]));
    twist += (i - sn.findIndex((n) => n[1] !== 0) + 3) % 3;
  }
  // edge flip: up/down sticker first, else front/back
  let flip = 0;
  const prim = (n: Vec) => (n[1] !== 0 ? 2 : n[2] !== 0 ? 1 : 0);
  for (const e of EDGES) {
    const st = at(e);
    const pieceMain = st.reduce((a, b) => (prim(b.homeN) > prim(a.homeN) ? b : a));
    const slotMain = st.reduce((a, b) => (prim(b.n) > prim(a.n) ? b : a));
    if (pieceMain !== slotMain) flip++;
  }
  const parity = (slots: Vec[]) => {
    const perm = slots.map((p) => slots.findIndex((h) => h.every((v, j) => v === at(p)[0].home[j])));
    let sw = 0;
    const seen = Array(perm.length).fill(false);
    for (let i = 0; i < perm.length; i++) {
      if (seen[i]) continue;
      let j = i, len = 0;
      while (!seen[j]) { seen[j] = true; j = perm[j]; len++; }
      sw += len - 1;
    }
    return sw % 2;
  };
  return twist % 3 === 0 && flip % 2 === 0 && parity(CORNERS) === parity(EDGES);
}

/** For tests: the exact colour probabilities of a known cube (one-hot). */
export function probsFromState(s: State): Probs {
  return FACELETS.map((f) => {
    const k = s.find((t) => key(t.pos, t.n) === key(f.pos, f.n))!;
    const out = { U: 0, D: 0, F: 0, B: 0, R: 0, L: 0 } as Record<Face, number>;
    out[faceOf(k.homeN)] = 1;
    return out;
  });
}

