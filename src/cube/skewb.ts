// Skewb simulator (v6.4): sticker by sticker, like the 3x3's (sim.ts), whose corners and middles it
// borrows. A turn takes half of the puzzle round one corner by a third. Move letters are cubing.js's
// (checked against it in skewb.test.ts), so the animation and our pictures always agree:
//   top corners: F = front right, UL = front left, UR = back right, U = back left
//   bottom corners: D = front right, L = front left, R = back right, B = back left
// Clockwise looking at that corner; ' = the other way. x, y, z turn the whole skewb.
// Hold: yellow on top, green in front, orange right (as everywhere in the app).
import { applyMove, faceOf, isCentre, isCorner, piecesHome, solved, type Face, type State, type Vec } from "./sim";

export const CORNER_OF: Record<string, Vec> = {
  F: [1, 1, 1], UL: [-1, 1, 1], UR: [1, 1, -1], U: [-1, 1, -1],
  D: [1, -1, 1], L: [-1, -1, 1], R: [1, -1, -1], B: [-1, -1, -1],
};

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A third of a turn clockwise (seen from outside) about the corner c. */
function third(v: Vec, c: Vec): Vec {
  const k = dot(v, c), x: Vec = [c[1] * v[2] - c[2] * v[1], c[2] * v[0] - c[0] * v[2], c[0] * v[1] - c[1] * v[0]];
  return v.map((_, i) => (k * c[i] - v[i] - x[i]) / 2 + 0) as Vec;
}

export const solvedS = (): State => solved().filter((k) => isCorner(k.home) || isCentre(k.home));

export function parseAlgS(alg: string): { name: string; amount: number }[] {
  return alg.replace(/[()[\]]/g, " ").trim().split(/\s+/).filter(Boolean).map((tok) => {
    const m = /^(UL|UR|[FUDLRB]|[xyz])(2?)('?)$/.exec(tok);
    if (!m) throw new Error(`Can't read move "${tok}" in "${alg}"`);
    const order = /[xyz]/.test(m[1]) ? 4 : 3, n = m[2] ? 2 : 1;
    return { name: m[1], amount: m[3] ? order - n : n };
  });
}

export function applyAlgS(s: State, alg: string): State {
  let cur = s;
  for (const { name, amount } of parseAlgS(alg)) {
    const c = CORNER_OF[name];
    if (!c) { cur = applyMove(cur, { face: name, amount }); continue; }
    for (let i = 0; i < amount; i++) cur = cur.map((k) => (dot(k.pos, c) > 0 ? { ...k, pos: third(k.pos, c), n: third(k.n, c) } : k));
  }
  return cur;
}

export const invertAlgS = (alg: string) =>
  parseAlgS(alg).reverse().map(({ name, amount }) => {
    const back = (/[xyz]/.test(name) ? 4 : 3) - amount;
    return name + (back === 1 ? "" : back === 2 && /[xyz]/.test(name) ? "2" : "'");
  }).join(" ");

/** The skewb these moves solve. */
export const caseStateS = (alg: string): State => applyAlgS(solvedS(), invertAlgS(alg));

/** place → colour (as the side it belongs to when solved) */
export const coloursS = (s: State) => new Map(s.map((k) => [`${k.pos.join()}|${k.n.join()}`, faceOf(k.homeN) as Face]));

// ---------- how far along ----------
export const isWhiteLayer = (h: Vec) => h[1] === -1; // the white middle and the four white corners
export const layerDone = (s: State) => piecesHome(s, isWhiteLayer);
export const cornersDone = (s: State) => layerDone(s) && piecesHome(s, isCorner);
export const topDone = (s: State) => cornersDone(s) && piecesHome(s, (h) => h[0] === 0 && h[2] === 0);
export const allDone = (s: State) => piecesHome(s, () => true);
