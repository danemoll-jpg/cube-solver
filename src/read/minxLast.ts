// One photo of the last side (v6.6, Dan: "just take a picture of the last side and fill in the rest";
// the 12-photo scan didn't work well on his minxes). Looking straight down on the grey side of a
// megaminx you see it and, tipped away, the five sides round it (a dodecahedron's neighbours lean
// 63.4° away, so they show at cos 63.4° = 0.447 of their depth). Everything under the grey side is
// taken as done: the five sides' lower stickers give each side's colour, and only the pieces of the
// grey side (corners and edges touching it) are fitted, so it doesn't matter which way round it's held.
// The bigger ones are held grey on top too (their megaminx stage); once they're like a megaminx the
// grey-side step is the megaminx's own.
import { applyAlgM, coloursM, facesOf, geoOf, solvedM, type MState } from "../cube/minx";
import { CLEAR_P } from "./classify";
import { linToLab, median, toLinear, type RGB } from "./colour";
import { hungarian } from "./fit";
import { faceGeo, findStepMega, findStepMinxN, type FoundM } from "./minxScan";
import { makeLayout, type Layout, type Pt } from "./shapes";

const TILT = Math.cos(Math.atan(2)); // 0.447: a neighbour's depth as seen from straight above
/** The grey side: on top of the megaminx as the app holds it; underneath the bigger ones (cubing.js holds them white on top). */
export const greyFace = (puzzle: string) => (puzzle === "megaminx" ? "U" : "D");
export const heldM = (puzzle: string): MState => solvedM(puzzle);

export interface CellL { face: string; orbit: string; i: number; fs: number[]; poly: Pt[]; ll: boolean }
interface GeoL { cells: CellL[]; layout: Layout; faces: string[] }
const GEO = new Map<string, GeoL>();
const llOrbit = (o: string) => o.startsWith("CORNERS") || o.startsWith("EDGES");

/** The photo: the top side as it is, each neighbour folded down round its shared edge and squashed. */
export function geoLast(puzzle: string): GeoL {
  if (GEO.has(puzzle)) return GEO.get(puzzle)!;
  const TOP = greyFace(puzzle), fg = faceGeo(puzzle), top = fg.get(TOP)!, { piece } = facesOf(puzzle);
  const c0 = top.centre;
  const apo = (f: { outline: Pt[]; centre: Pt }, th: number) => Math.max(...f.outline.map((p) => (p[0] - f.centre[0]) * Math.cos(th) + (p[1] - f.centre[1]) * Math.sin(th)));
  const touchesTop = (orbit: string, i: number) => llOrbit(orbit) && piece(orbit, i).includes(TOP);
  const cells: CellL[] = top.cells.map((c) => ({ face: TOP, orbit: c.orbit, i: c.i, fs: c.fs, poly: c.poly.map((p): Pt => [p[0] - c0[0], p[1] - c0[1]]), ll: touchesTop(c.orbit, c.i) }));
  const nbs = Object.keys(top.nbAngle);
  for (const nb of nbs) {
    const f = fg.get(nb)!, th = top.nbAngle[nb], u: Pt = [Math.cos(th), Math.sin(th)];
    const a = apo(top, th), rot = th + Math.PI - f.nbAngle[TOP], an = apo(f, f.nbAngle[TOP]);
    const place = (p: Pt): Pt => {
      const x = p[0] - f.centre[0], y = p[1] - f.centre[1];
      const q: Pt = [x * Math.cos(rot) - y * Math.sin(rot) + u[0] * (a + an), x * Math.sin(rot) + y * Math.cos(rot) + u[1] * (a + an)];
      const d = q[0] * u[0] + q[1] * u[1], out = a + (d - a) * TILT - d;
      return [q[0] + u[0] * out, q[1] + u[1] * out];
    };
    for (const c of f.cells) cells.push({ face: nb, orbit: c.orbit, i: c.i, fs: c.fs, poly: c.poly.map(place), ll: touchesTop(c.orbit, c.i) });
  }
  const all = cells.flatMap((c) => c.poly), outline = hull(all);
  const n = cells.length;
  const layout: Layout = { ...makeLayout(cells.map((c) => c.poly), outline), darkOk: true, px: n > 200 ? 720 : n > 100 ? 600 : 320 };
  const out = { cells, layout, faces: [TOP, ...nbs] };
  GEO.set(puzzle, out);
  return out;
}
function hull(ps: Pt[]): Pt[] {
  const p = [...ps].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: Pt[] = [], up: Pt[] = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 1e-9) lo.pop(); lo.push(q); }
  for (const q of [...p].reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 1e-9) up.pop(); up.push(q); }
  const h = [...lo.slice(0, -1), ...up.slice(0, -1)];
  return h.filter((q, i) => { const a = h[(i + h.length - 1) % h.length], b = h[(i + 1) % h.length]; return Math.abs(cr(a, q, b)) / (Math.hypot(q[0] - a[0], q[1] - a[1]) * Math.hypot(b[0] - q[0], b[1] - q[1]) + 1e-12) > 0.05; });
}

// ---------- colours of a state, as held ----------
/** Side (as held, grey on top) whose colour sticker f of place i shows, when piece j sits there turned t. */
function colourFn(puzzle: string, base: MState) {
  const g = geoOf(puzzle), face = new Map(g.polys.map((p) => [p.id, p.face]));
  const inv: Record<string, Map<number, number>> = {};
  for (const o of g.orbits) inv[o.name] = new Map(base[o.name].p.map((j, i0) => [j, i0]));
  const ori = Object.fromEntries(g.orbits.map((o) => [o.name, o.ori]));
  return (orbit: string, j: number, t: number, f: number) => {
    const n = ori[orbit], ps = (n - t + f) % n, i0 = inv[orbit].get(j)!, f0 = (ps + base[orbit].o[i0]) % n;
    return face.get(`${orbit}-l${i0}-o${f0}`);
  };
}
/** For tests: the side colour each photo cell shows for a puzzle held grey on top. */
export function truthLast(puzzle: string, s: MState): string[] {
  const col = colourFn(puzzle, heldM(puzzle));
  return geoLast(puzzle).cells.map((c) => col(c.orbit, s[c.orbit].p[c.i], s[c.orbit].o[c.i], c.fs[0])!);
}

// ---------- reading ----------
const labOf = (c: RGB, max: number): RGB => { const k = 255 / Math.max(60, max); return linToLab(toLinear([Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)])); };
const dist = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * 1.3, (a[2] - b[2]) * 1.3);

export interface ReadingL {
  shown: string[]; doubtful: number[]; conflicts: number[];
  problem: null | "check" | "unreadable"; rescan: string[];
  state: MState; middleRgb: Record<string, RGB>;
  /** stickers under the grey side that aren't their side's colour: the rest isn't done */
  below: number[];
}
type Fit = Record<string, { a: number[]; t: number[] }>;

export function readMinxLast(puzzle: string, samples: RGB[], uneven: boolean[] = [], fixed: Record<number, string> = {}): ReadingL {
  const G = geoLast(puzzle), base = heldM(puzzle), g = geoOf(puzzle), col = colourFn(puzzle, base);
  const mx = Math.max(...samples.map((c) => Math.max(...c)));
  const labs = samples.map((c) => labOf(c, mx));
  // each side's colour: its stickers that are taken as done (the top's centre pieces, the sides' lower stickers)
  const refs: Record<string, RGB> = {}, middleRgb: Record<string, RGB> = {};
  for (const f of G.faces) {
    const idx = G.cells.map((c, i) => (c.face === f && !c.ll && !uneven[i] ? i : -1)).filter((i) => i >= 0);
    const use = idx.length ? idx : G.cells.map((c, i) => (c.face === f && !c.ll ? i : -1)).filter((i) => i >= 0);
    refs[f] = median(use.map((i) => labs[i]));
    middleRgb[f] = median(use.map((i) => samples[i]));
  }
  const faces = G.faces;
  const probs = labs.map((l, i) => {
    if (fixed[i]) return Object.fromEntries(faces.map((x) => [x, x === fixed[i] ? 1 : 0])) as Record<string, number>;
    const w = faces.map((x) => { const v = dist(l, refs[x]); return Math.exp(-(v * v) / (2 * 9 * 9)) + 1e-9; });
    const tot = w.reduce((a, b) => a + b, 0);
    return Object.fromEntries(faces.map((x, j) => [x, w[j] / tot])) as Record<string, number>;
  });
  const argmax = (q: Record<string, number>) => faces.reduce((a, b) => (q[b] > q[a] ? b : a));
  const clear = probs.map((q, i) => !!fixed[i] || (!uneven[i] && q[argmax(q)] >= CLEAR_P));
  const read = probs.map(argmax);
  // under the grey side: every sticker should be its own side's colour
  const below = G.cells.map((c, i) => (!c.ll && clear[i] && read[i] !== c.face ? i : -1)).filter((i) => i >= 0);

  // the grey side's pieces: which piece and which way round at each place
  const seen = new Map<string, number>();
  G.cells.forEach((c, i) => { if (c.ll) for (const f of c.fs) seen.set(`${c.orbit}:${c.i}:${f}`, i); });
  const lp = (orbit: string, i: number, f: number, colour: string | undefined) => { const k = seen.get(`${orbit}:${i}:${f}`); return k === undefined || !colour ? 0 : Math.log(Math.max(1e-6, probs[k][colour] ?? 0)); };
  const orbits = g.orbits.filter((o) => llOrbit(o.name));
  const places: Record<string, number[]> = {};
  for (const o of orbits) places[o.name] = [...new Set(G.cells.filter((c) => c.ll && c.orbit === o.name).map((c) => c.i))].sort((a, b) => a - b);
  const score = (orbit: string, i: number, j: number, t: number) => { const n = g.orbits.find((o) => o.name === orbit)!.ori; let v = 0; for (let f = 0; f < n; f++) v += lp(orbit, i, f, col(orbit, j, t, f)); return v; };
  const bestT = (orbit: string, i: number, j: number) => { const n = g.orbits.find((o) => o.name === orbit)!.ori; let b = 0; for (let t = 1; t < n; t++) if (score(orbit, i, j, t) > score(orbit, i, j, b)) b = t; return b; };
  const pieces = (orbit: string) => places[orbit].map((i) => base[orbit].p[i]);
  const fit0: Fit = {};
  for (const o of orbits) {
    const P = places[o.name], J = pieces(o.name);
    const a = hungarian(P.map((i) => J.map((j) => -score(o.name, i, j, bestT(o.name, i, j)))));
    fit0[o.name] = { a, t: a.map((jj, k) => bestT(o.name, P[k], J[jj])) };
  }
  const build = (f: Fit): MState => {
    const s: MState = JSON.parse(JSON.stringify(base));
    for (const o of orbits) { const P = places[o.name], J = pieces(o.name); P.forEach((i, k) => { s[o.name].p[i] = J[f[o.name].a[k]]; s[o.name].o[i] = f[o.name].t[k]; }); }
    return s;
  };
  const worth = (f: Fit) => orbits.reduce((v, o) => v + places[o.name].reduce((w, i, k) => w + score(o.name, i, pieces(o.name)[f[o.name].a[k]], f[o.name].t[k]), 0), 0);
  let state = build(fit0), real = possibleM(puzzle, state, base);
  if (!real) {
    // the nearest real one, one or two changes away (a piece turned, two pieces swapped)
    const near = (f: Fit): Fit[] => {
      const out: Fit[] = [];
      for (const o of orbits) {
        const { a, t } = f[o.name], n = o.ori, set = (na: number[], nt: number[]) => ({ ...f, [o.name]: { a: na, t: nt } });
        for (let k = 0; k < a.length; k++) {
          for (let x = 1; x < n; x++) out.push(set(a, t.map((v, kk) => (kk === k ? (v + x) % n : v))));
          for (let m = 0; m < k; m++) { const na = a.map((v, kk) => (kk === k ? a[m] : kk === m ? a[k] : v)); out.push(set(na, t.map((v, kk) => (kk === k || kk === m ? bestT(o.name, places[o.name][kk], pieces(o.name)[na[kk]]) : v)))); }
        }
      }
      return out;
    };
    const one = near(fit0).map((f) => ({ f, v: worth(f) })).sort((x, y) => y.v - x.v);
    const two = one.slice(0, 10).flatMap(({ f }) => near(f).map((h) => ({ f: h, v: worth(h) })));
    const hit = [...one, ...two].sort((x, y) => y.v - x.v).slice(0, 500).find(({ f }) => possibleM(puzzle, build(f), base));
    if (hit) { state = build(hit.f); real = true; }
  }
  const fitCol = G.cells.map((c, i) => (c.ll ? col(c.orbit, state[c.orbit].p[c.i], state[c.orbit].o[c.i], c.fs[0])! : clear[i] ? read[i] : c.face));
  const all = samples.map((_, i) => i);
  const conflicts = all.filter((i) => G.cells[i].ll && clear[i] && fitCol[i] !== read[i]);
  const shown = all.map((i) => (clear[i] ? read[i] : fitCol[i]));
  let doubtful = [...new Set([...all.filter((i) => !clear[i]), ...conflicts, ...below])].sort((a, b) => a - b);
  const problem = conflicts.length || !real ? "unreadable" : doubtful.length ? "check" : null;
  if (problem && !doubtful.length) doubtful = all.filter((i) => G.cells[i].ll);
  return { shown, doubtful, conflicts, problem, rescan: doubtful.length ? ["last"] : [], state, middleRgb, below };
}

// ---------- what a real puzzle can be ----------
const INV = new Map<string, { sum: boolean; parity: boolean }>();
function invariants(puzzle: string, orbit: string, base: MState) {
  const k = `${puzzle}|${orbit}`;
  if (INV.has(k)) return INV.get(k)!;
  const g = geoOf(puzzle), o = g.orbits.find((x) => x.name === orbit)!;
  let sum = o.ori > 1, parity = true;
  for (const [, mv] of Object.entries(g.moves)) {
    const [perm, od] = mv[orbit];
    if (od.reduce((a, b) => a + b, 0) % o.ori) sum = false;
    if (oddPerm(perm)) parity = false;
  }
  // pieces that look alike (the two halves of an edge) can swap without it showing: no parity rule then
  const col = colourFn(puzzle, base), looks = base[orbit].p.map((j) => Array.from({ length: o.ori }, (_, f) => col(orbit, j, 0, f)).sort().join());
  if (new Set(looks).size < looks.length) parity = false;
  const r = { sum, parity };
  INV.set(k, r);
  return r;
}
function oddPerm(p: number[]): boolean {
  let odd = 0; const seen = new Set<number>();
  for (let i = 0; i < p.length; i++) if (!seen.has(i)) { let j = i, len = 0; while (!seen.has(j)) { seen.add(j); j = p[j]; len++; } odd += len - 1; }
  return odd % 2 === 1;
}
/** Twists add up and the order is even, where turning keeps it so (checked on every move). */
export function possibleM(puzzle: string, s: MState, base = heldM(puzzle)): boolean {
  for (const o of geoOf(puzzle).orbits) {
    if (!llOrbit(o.name)) continue;
    const { sum, parity } = invariants(puzzle, o.name, base);
    if (sum && (s[o.name].o.reduce((a, b) => a + b, 0) - base[o.name].o.reduce((a, b) => a + b, 0)) % o.ori !== 0) return false;
    if (parity) { const where = new Map(base[o.name].p.map((j, i) => [j, i])); if (oddPerm(s[o.name].p.map((j) => where.get(j)!))) return false; }
  }
  return true;
}

// ---------- the step ----------
export type FoundL = { kind: "below" } | { kind: "own"; found: { kind: "solved" } | { kind: "stage"; stage: string } } | { kind: "mega"; found: FoundM };
/** The step: the megaminx's own; a bigger one's own step if it isn't like a megaminx yet (parity), else the megaminx's grey-side step. */
export function findStepLast(puzzle: string, r: ReadingL, stages: { id: string; caseMask?: string; picture: { mask: string } }[]): FoundL {
  if (r.below.length) return { kind: "below" };
  if (puzzle === "megaminx") return { kind: "mega", found: findStepMega(r.state) };
  const own = findStepMinxN(puzzle, r.state, stages);
  if (own.kind === "solved" || own.stage !== "like-megaminx") return { kind: "own", found: own };
  return { kind: "mega", found: findStepMega(asMegaminx(puzzle, r.state)) };
}

/** A bigger one (held grey on top, like a megaminx) as a megaminx: each corner and edge by the colours at its place. */
export function asMegaminx(puzzle: string, s: MState): MState {
  const M = "megaminx", gm = geoOf(M), gb = geoOf(puzzle), fm = facesOf(M), fb = facesOf(puzzle);
  const colB = colourFn(puzzle, heldM(puzzle)), base = solvedM(M), colM = colourFn(M, base), tau = flip();
  const out: MState = JSON.parse(JSON.stringify(base));
  for (const o of gm.orbits) {
    if (!llOrbit(o.name)) continue;
    // the bigger one's places of this kind, by the sides they touch (edges: the middle piece if there is one)
    const kinds = gb.orbits.filter((x) => (o.name === "CORNERS" ? x.name === "CORNERS" : x.name.startsWith("EDGES"))).sort((a, b) => a.n - b.n);
    const byFaces = new Map<string, [string, number]>();
    for (const k of kinds) for (let i = 0; i < k.n; i++) { const key = fb.piece(k.name, i).map((x) => tau[x]).sort().join(); if (!byFaces.has(key)) byFaces.set(key, [k.name, i]); }
    const P = [...Array(o.n).keys()], J = base[o.name].p;
    const target = (i: number, f: number) => {
      const fsM = fm.piece(o.name, i), [ob, ib] = byFaces.get([...fsM].sort().join())!, side = fsM[f];
      const fB = fb.piece(ob, ib).indexOf(tau[side]);
      return tau[colB(ob, s[ob].p[ib], s[ob].o[ib], fB)!];
    };
    const sc = (i: number, j: number, t: number) => { let v = 0; for (let f = 0; f < o.ori; f++) v += colM(o.name, j, t, f) === target(i, f) ? 1 : 0; return v; };
    const bt = (i: number, j: number) => { let b = 0; for (let t = 1; t < o.ori; t++) if (sc(i, j, t) > sc(i, j, b)) b = t; return b; };
    const a = hungarian(P.map((i) => J.map((j) => -sc(i, j, bt(i, j)))));
    P.forEach((i, k) => { out[o.name].p[i] = J[a[k]]; out[o.name].o[i] = bt(i, J[a[k]]); });
  }
  return out;
}

/** Side names when the puzzle is turned over (grey from underneath to on top): the megaminx's own x2 (an involution, so either way). */
export function flip(): Record<string, string> {
  const g = geoOf("megaminx"), title = (i: number) => g.polys.find((p) => p.id === `CENTERS-l${i}-o0`)!.face, perm = g.moves.x2.CENTERS[0];
  return Object.fromEntries(perm.map((from, k) => [title(from), title(k)]));
}

/** A megaminx alg (grey on top) as moves of a bigger one held as the app holds it (grey underneath): for tests and the fake videos. */
export function megaAlgOn(puzzle: string, alg: string): string {
  if (puzzle === "megaminx") return alg;
  const tau = flip(), mt = moveTitles("megaminx"), inv = Object.fromEntries(Object.entries(moveTitles(puzzle)).map(([k, v]) => [v, k]));
  return alg.trim().split(/\s+/).map((t) => { const m = t.match(/^([A-Z]+)(.*)$/)!; return inv[tau[mt[m[1]]]] + m[2]; }).join(" ");
}
/** Which side each outer move turns: the side whose five neighbours all change and it doesn't (on a solved puzzle). */
function moveTitles(puzzle: string): Record<string, string> {
  const g = geoOf(puzzle), s0 = solvedM(puzzle), c0 = coloursM(s0, puzzle), fg = faceGeo(puzzle), out: Record<string, string> = {};
  for (const k of Object.keys(g.moves).filter((x) => /^[A-Z]+$/.test(x))) {
    const c1 = coloursM(applyAlgM(s0, k, puzzle), puzzle);
    const ch = new Set(g.faces.filter((F) => g.polys.some((p) => p.face === F && c1.get(p.id) !== c0.get(p.id))));
    const t = g.faces.filter((F) => !ch.has(F) && Object.keys(fg.get(F)!.nbAngle).every((n) => ch.has(n)));
    if (t.length === 1) out[k] = t[0];
  }
  return out;
}
