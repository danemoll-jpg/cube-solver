// Smart cube colours <-> the app's cube. A GAN cube reports its stickers as a
// 54-letter "Kociemba" string (faces U R F D L B, nine stickers each), where
// each letter names the face whose middle has that colour, in the cube's own
// hold: white on top, green in front (so red on the right). The app's hold is
// yellow on top, green in front (orange on the right): the cube turned over
// sideways ("z2"). So white is the app's D, yellow U, red L, orange R.
import { applyAlg, FACE_N, faceOf, isCentre, reHold, type Face, type State, type Sticker, type Vec } from "../cube/sim";

const ORDER: Face[] = ["U", "R", "F", "D", "L", "B"];

/** Where facelet `k` (0–8, row by row as Kociemba draws it) of a face sits. */
function place(face: Face, k: number): Vec {
  const r = Math.floor(k / 3), c = k % 3;
  switch (face) {
    case "U": return [c - 1, 1, r - 1]; // seen from above, back row first
    case "R": return [1, 1 - r, 1 - c]; // seen from the right, front on the left
    case "F": return [c - 1, 1 - r, 1];
    case "D": return [c - 1, -1, 1 - r]; // seen from below, front row first
    case "L": return [-1, 1 - r, c - 1]; // seen from the left, back on the left
    case "B": return [1 - c, 1 - r, -1]; // seen from behind, right on the left
  }
}

const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const key = (p: Vec) => p.join(",");
const eq = (a: Vec, b: Vec) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

/**
 * A 54-letter string as a cube (in the string's own hold and colour names).
 * Throws if the letters can't be a real cube (a piece missing or twice).
 */
export function kociembaToState(str: string): State {
  if (!/^[URFDLB]{54}$/.test(str)) throw new Error("not a cube string");
  const stickers: { pos: Vec; n: Vec; colour: Face }[] = [];
  ORDER.forEach((f, fi) => {
    for (let k = 0; k < 9; k++) stickers.push({ pos: place(f, k), n: [...FACE_N[f]] as Vec, colour: str[fi * 9 + k] as Face });
  });
  // a piece's home is the sum of its colours' directions (centres: where they are)
  const homeOf = new Map<string, Vec>();
  for (const s of stickers) {
    if (isCentre(s.pos)) { homeOf.set(key(s.pos), s.pos); continue; }
    const k = key(s.pos);
    homeOf.set(k, add(homeOf.get(k) ?? [0, 0, 0], FACE_N[s.colour]));
  }
  const seen = new Set<string>();
  for (const [k, h] of homeOf) {
    const pos = k.split(",").map(Number) as Vec;
    const nz = (v: Vec) => v.filter((c) => c !== 0).length;
    const ok = h.every((c) => Math.abs(c) <= 1) && nz(h) === nz(pos); // same kind of piece, one colour per axis
    if (!ok || seen.has(key(h))) throw new Error("not a real cube");
    seen.add(key(h));
  }
  if (seen.size !== 26) throw new Error("not a real cube");
  return stickers.map((s): Sticker => ({ pos: s.pos, n: s.n, home: homeOf.get(key(s.pos))!, homeN: [...FACE_N[s.colour]] as Vec }));
}

/** The 54-letter string of a cube, which must be held with its U and F middles in place. */
export function stateToKociemba(s: State): string {
  let out = "";
  for (const f of ORDER)
    for (let k = 0; k < 9; k++) {
      const p = place(f, k), n = FACE_N[f];
      const t = s.find((x) => eq(x.pos, p) && eq(x.n, n));
      if (!t) throw new Error("no sticker at " + p);
      out += faceOf(t.homeN);
    }
  return out;
}

/** Turning the cube over sideways (z2) swaps U/D and R/L and keeps F/B: (x, y, z) -> (-x, -y, z). */
const flip = (v: Vec): Vec => [-v[0] || 0, -v[1] || 0, v[2]];
/** Rename the colours between the cube's names (white = U) and the app's (yellow = U). */
const rename = (s: State): State => s.map((t) => ({ ...t, home: flip(t.home), homeN: flip(t.homeN) }));

/** The smart cube's string as the app's cube, held yellow on top, green in front. */
export function fromCube(str: string): State {
  return reHold(rename(kociembaToState(str)));
}

/** The app's cube as the string a smart cube would send (for the fake cube and tests). */
export function toCube(s: State): string {
  return stateToKociemba(reHold(rename(s)));
}

/** The cube's moves (white top) as the app's moves (yellow top): U<->D, R<->L. */
export function moveFromCube(move: string): string {
  const swap: Record<string, string> = { U: "D", D: "U", R: "L", L: "R", F: "F", B: "B" };
  const m = /^([URFDLB])(['2]?)$/.exec(move.trim());
  if (!m) throw new Error("unknown move " + move);
  return swap[m[1]] + m[2];
}

/** Apply a smart cube move (cube's own names) to a cube in the cube's own hold. */
export const applyCubeMove = (raw: State, move: string): State => applyAlg(raw, move);

/** A cube in the cube's own hold and names (as built from its string or moves) as the app's cube. */
export const fromRaw = (raw: State): State => reHold(rename(raw));
