// Tiny sticker-level 3x3 simulator, used to draw recognition pictures and to
// test that every alg in the data files does what it claims. Moves are
// applied in space: x/y/z rotate the whole cube, like turning it in your hand.
// The 2x2 uses the same simulator and only looks at the corners.

export type Vec = [number, number, number];
export type Face = "U" | "D" | "F" | "B" | "R" | "L";

export interface Sticker {
  pos: Vec; // cubie position, each coordinate -1, 0 or 1 (x = R, y = U, z = F)
  n: Vec; // outward normal of this sticker
  home: Vec; // cubie position in the solved cube (identifies the piece)
  homeN: Vec; // normal in the solved cube (identifies the colour)
}
export type State = Sticker[];

export const FACE_N: Record<Face, Vec> = {
  U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0],
};

export function faceOf(n: Vec): Face {
  for (const f of Object.keys(FACE_N) as Face[]) {
    const v = FACE_N[f];
    if (v[0] === n[0] && v[1] === n[1] && v[2] === n[2]) return f;
  }
  throw new Error("bad normal " + n);
}

export function solved(): State {
  const s: State = [];
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      for (let z = -1; z <= 1; z++) {
        const p: Vec = [x, y, z];
        for (const f of Object.keys(FACE_N) as Face[]) {
          const n = FACE_N[f];
          const axis = n.findIndex((c) => c !== 0);
          if (p[axis] === n[axis]) s.push({ pos: [x, y, z], n: [...n] as Vec, home: [x, y, z], homeN: [...n] as Vec });
        }
      }
  return s;
}

// Rotate a vector a quarter turn about an axis; dir +1 = counter-clockwise
// looking from the positive end of the axis (right-hand rule).
function rot(v: Vec, axis: number, dir: number): Vec {
  const [x, y, z] = v;
  if (axis === 0) return dir > 0 ? [x, -z, y] : [x, z, -y];
  if (axis === 1) return dir > 0 ? [z, y, -x] : [-z, y, x];
  return dir > 0 ? [-y, x, z] : [y, -x, z];
}

interface MoveDef { axis: number; dir: number; layers: (c: number) => boolean }
const all = () => true;
const MOVES: Record<string, MoveDef> = {
  R: { axis: 0, dir: -1, layers: (c) => c === 1 },
  L: { axis: 0, dir: 1, layers: (c) => c === -1 },
  M: { axis: 0, dir: 1, layers: (c) => c === 0 },
  r: { axis: 0, dir: -1, layers: (c) => c >= 0 },
  l: { axis: 0, dir: 1, layers: (c) => c <= 0 },
  x: { axis: 0, dir: -1, layers: all },
  U: { axis: 1, dir: -1, layers: (c) => c === 1 },
  D: { axis: 1, dir: 1, layers: (c) => c === -1 },
  E: { axis: 1, dir: 1, layers: (c) => c === 0 },
  u: { axis: 1, dir: -1, layers: (c) => c >= 0 },
  d: { axis: 1, dir: 1, layers: (c) => c <= 0 },
  y: { axis: 1, dir: -1, layers: all },
  F: { axis: 2, dir: -1, layers: (c) => c === 1 },
  B: { axis: 2, dir: 1, layers: (c) => c === -1 },
  S: { axis: 2, dir: -1, layers: (c) => c === 0 },
  f: { axis: 2, dir: -1, layers: (c) => c >= 0 },
  b: { axis: 2, dir: 1, layers: (c) => c <= 0 },
  z: { axis: 2, dir: -1, layers: all },
};

export interface Move { face: string; amount: number } // amount 1, 2 or 3 (= prime)

export function parseAlg(alg: string): Move[] {
  const out: Move[] = [];
  const clean = alg.replace(/[()[\]]/g, " ").trim();
  if (!clean) return out;
  for (const tok of clean.split(/\s+/)) {
    const m = /^([RLUDFBMESrludfbxyz])(w?)(\d*)('?)$/.exec(tok);
    if (!m) throw new Error(`Can't read move "${tok}" in "${alg}"`);
    let face = m[1];
    if (m[2]) face = face.toLowerCase(); // Rw = r
    const n = m[3] ? parseInt(m[3], 10) : 1;
    let amount = ((n % 4) + 4) % 4;
    if (m[4]) amount = (4 - amount) % 4;
    out.push({ face, amount });
  }
  return out;
}

export function moveToString(m: Move): string {
  return m.face + (m.amount === 1 ? "" : m.amount === 2 ? "2" : "'");
}

export function invertAlg(alg: string): string {
  return parseAlg(alg).reverse().map((m) => moveToString({ face: m.face, amount: (4 - m.amount) % 4 })).join(" ");
}

export function applyMove(s: State, m: Move): State {
  const d = MOVES[m.face];
  if (!d) throw new Error("unknown move " + m.face);
  let st = s;
  for (let i = 0; i < m.amount; i++) {
    st = st.map((k) =>
      d.layers(k.pos[d.axis]) ? { ...k, pos: rot(k.pos, d.axis, d.dir), n: rot(k.n, d.axis, d.dir) } : k,
    );
  }
  return st;
}

export function applyAlg(s: State, alg: string): State {
  return parseAlg(alg).reduce(applyMove, s);
}

/** The cube state that a given alg solves: solved cube with the alg undone. */
export function caseState(alg: string, setup = ""): State {
  return applyAlg(applyAlg(solved(), setup), invertAlg(alg));
}

const eq = (a: Vec, b: Vec) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

/** Sticker sitting at a given place (cubie position + facing). */
export function stickerAt(s: State, pos: Vec, n: Vec): Sticker {
  const k = s.find((t) => eq(t.pos, pos) && eq(t.n, n));
  if (!k) throw new Error(`no sticker at ${pos} facing ${n}`);
  return k;
}

/** Colour (as the face it belongs to when solved) shown at a place. */
export function colourAt(s: State, pos: Vec, n: Vec): Face {
  return faceOf(stickerAt(s, pos, n).homeN);
}

/** Turn the whole cube so the centres are back in the standard hold. */
export function reHold(s: State): State {
  const rots = ["", "y", "y2", "y'"];
  const tops = ["", "x", "x2", "x'", "z", "z'"];
  for (const t of tops)
    for (const r of rots) {
      const st = applyAlg(s, `${t} ${r}`);
      if (colourAt(st, [0, 1, 0], [0, 1, 0]) === "U" && colourAt(st, [0, 0, 1], [0, 0, 1]) === "F") return st;
    }
  throw new Error("could not re-hold");
}

export const isCorner = (p: Vec) => p.filter((c) => c !== 0).length === 3;
export const isEdge = (p: Vec) => p.filter((c) => c !== 0).length === 2;
export const isCentre = (p: Vec) => p.filter((c) => c !== 0).length === 1;

/** True when every sticker whose piece passes `which` is back home. */
export function piecesHome(s: State, which: (home: Vec) => boolean): boolean {
  return s.every((k) => !which(k.home) || (eq(k.pos, k.home) && eq(k.n, k.homeN)));
}

export const isF2LPiece = (h: Vec) => h[1] <= 0;

/** Merge neighbouring turns of the same face ("U U" -> "U2", "R R'" -> nothing). */
export function simplifyAlg(alg: string): string {
  const out: Move[] = [];
  for (const m of parseAlg(alg)) {
    const last = out[out.length - 1];
    if (last && last.face === m.face) {
      last.amount = (last.amount + m.amount) % 4;
      if (last.amount === 0) out.pop();
    } else out.push({ ...m });
  }
  return out.map(moveToString).join(" ");
}

/**
 * Turn the whole cube (x/y/z moves) and rename the colours with it, so the
 * same physical situation is described as if the turned cube were held in
 * the standard way. Used to look at another F2L slot as if it were front-right.
 */
export function turnAndRename(s: State, rotation: string): State {
  const moved = applyAlg(solved(), rotation);
  const k = (p: Vec, n: Vec) => `${p.join(",")}|${n.join(",")}`;
  const ren = new Map(moved.map((t) => [k(t.home, t.homeN), t]));
  return applyAlg(s, rotation).map((t) => {
    const r = ren.get(k(t.home, t.homeN))!;
    return { ...t, home: r.pos, homeN: r.n };
  });
}
