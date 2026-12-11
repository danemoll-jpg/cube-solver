// Sticker simulator for big cubes (4x4–7x7, any size N), used to draw the
// pictures and to check every big-cube alg in the data files (Round 6).
// Positions are in half-steps: each coordinate is one of -(N-1), …, N-1 in
// steps of 2 (so a 4x4 uses -3, -1, 1, 3). x = R, y = U, z = F, as in sim.ts.
//
// Notation (SiGN / WCA, as cubing.js animates it):
//   R      the outer layer           2R   only the 2nd layer (an inner slice)
//   Rw     the outer two layers      3Rw  the outer three layers
//   M E S  the middle layer (odd cubes)   x y z  the whole cube
// Lower-case r/l/u/d/f/b are not used in the big-cube data (they mean
// different things in different books); write Rw or 2R instead.
import type { Face, Vec } from "./sim";

export interface StickerN { pos: Vec; n: Vec; home: Vec; homeN: Vec }
export type StateN = StickerN[];

export const FACE_N: Record<Face, Vec> = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };
export const faceOfN = (n: Vec): Face => (Object.keys(FACE_N) as Face[]).find((f) => FACE_N[f].every((v, i) => v === n[i]))!;

export function solvedN(N: number): StateN {
  const s: StateN = [], c: number[] = [];
  for (let i = -(N - 1); i <= N - 1; i += 2) c.push(i);
  const M = N - 1;
  for (const x of c) for (const y of c) for (const z of c) {
    const p: Vec = [x, y, z];
    for (const f of Object.keys(FACE_N) as Face[]) {
      const n = FACE_N[f], a = n.findIndex((v) => v !== 0);
      if (p[a] === n[a] * M) s.push({ pos: [x, y, z], n: [...n] as Vec, home: [x, y, z], homeN: [...n] as Vec });
    }
  }
  return s;
}

function rot(v: Vec, axis: number, dir: number): Vec {
  const [x, y, z] = v;
  if (axis === 0) return dir > 0 ? [x, -z, y] : [x, z, -y];
  if (axis === 1) return dir > 0 ? [z, y, -x] : [-z, y, x];
  return dir > 0 ? [-y, x, z] : [y, -x, z];
}

/** face letter → axis, sign of its side, turn direction (as sim.ts). */
const FACE_DEF: Record<string, { axis: number; side: number; dir: number }> = {
  R: { axis: 0, side: 1, dir: -1 }, L: { axis: 0, side: -1, dir: 1 },
  U: { axis: 1, side: 1, dir: -1 }, D: { axis: 1, side: -1, dir: 1 },
  F: { axis: 2, side: 1, dir: -1 }, B: { axis: 2, side: -1, dir: 1 },
};

export interface MoveN { axis: number; dir: number; layers: (c: number) => boolean; amount: number; text: string }

/** Read a big-cube alg into moves for an N cube. Throws on anything it can't read. */
export function parseAlgN(alg: string, N: number): MoveN[] {
  const clean = alg.replace(/[()[\]]/g, " ").trim();
  if (!clean) return [];
  const M = N - 1;
  return clean.split(/\s+/).map((tok) => {
    const m = /^(\d*)([RLUDFBMESxyz])(w?)(\d*)('?)$/.exec(tok);
    if (!m) throw new Error(`Can't read move "${tok}" in "${alg}"`);
    const [, pre, f, w, num, prime] = m;
    let amount = ((parseInt(num || "1", 10) % 4) + 4) % 4;
    if (prime) amount = (4 - amount) % 4;
    if ("xyz".includes(f)) {
      if (pre || w) throw new Error(`Bad move "${tok}"`);
      const axis = "xyz".indexOf(f);
      return { axis, dir: -1, layers: () => true, amount, text: tok };
    }
    if ("MES".includes(f)) {
      if (N % 2 === 0 || pre || w) throw new Error(`"${tok}" needs an odd cube`);
      const d = { M: { axis: 0, dir: 1 }, E: { axis: 1, dir: 1 }, S: { axis: 2, dir: -1 } }[f as "M" | "E" | "S"];
      return { ...d, layers: (c: number) => c === 0, amount, text: tok };
    }
    const d = FACE_DEF[f];
    const k = pre ? parseInt(pre, 10) : w ? 2 : 1; // how deep (layers from the outside)
    if (k < 1 || k > N) throw new Error(`"${tok}" is too deep for a ${N}x${N}`);
    // layer depth j (1 = outer) sits at coordinate side*(M - 2(j-1))
    const depth = (c: number) => (M - d.side * c) / 2 + 1;
    const layers = w ? (c: number) => depth(c) <= k : (c: number) => depth(c) === k;
    return { axis: d.axis, dir: d.dir, layers, amount, text: tok };
  });
}

export function applyAlgN(s: StateN, alg: string, N: number): StateN {
  let st = s;
  for (const m of parseAlgN(alg, N))
    for (let i = 0; i < m.amount; i++)
      st = st.map((k) => (m.layers(k.pos[m.axis]) ? { ...k, pos: rot(k.pos, m.axis, m.dir), n: rot(k.n, m.axis, m.dir) } : k));
  return st;
}

export function invertAlgN(alg: string): string {
  return alg.replace(/[()[\]]/g, " ").trim().split(/\s+/).filter(Boolean).reverse().map((t) => {
    if (t.endsWith("2")) return t;
    return t.endsWith("'") ? t.slice(0, -1) : t + "'";
  }).join(" ");
}

/** The cube a given alg solves: solved cube with the alg undone. */
export const caseStateN = (alg: string, N: number, setup = "") => applyAlgN(applyAlgN(solvedN(N), setup, N), invertAlgN(alg), N);

const key = (p: Vec, n: Vec) => `${p.join(",")}|${n.join(",")}`;
/** Colour (as a face letter) shown at every sticker place: "pos|n" → face. */
export function coloursN(s: StateN): Map<string, Face> {
  return new Map(s.map((k) => [key(k.pos, k.n), faceOfN(k.homeN)]));
}
export const colourAtN = (s: StateN, pos: Vec, n: Vec): Face => faceOfN(s.find((k) => key(k.pos, k.n) === key(pos, n))!.homeN);

/** What kind of piece sits at a place: corner, edge (wing or middle edge), centre. */
export function kindN(p: Vec, N: number): "corner" | "edge" | "centre" {
  const outer = p.filter((v) => Math.abs(v) === N - 1).length;
  return outer === 3 ? "corner" : outer === 2 ? "edge" : "centre";
}

/** Places whose colour differs from a solved cube (as colours: same-coloured centres are interchangeable). */
export function changedN(s: StateN, N: number): { pos: Vec; n: Vec }[] {
  const sol = coloursN(solvedN(N)), now = coloursN(s);
  return solvedN(N).filter((k) => sol.get(key(k.pos, k.n)) !== now.get(key(k.pos, k.n))).map((k) => ({ pos: k.pos, n: k.n }));
}
