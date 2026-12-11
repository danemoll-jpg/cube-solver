// Megaminx family simulator (Round 9). The pieces and moves are cubing.js's own
// (generated into src/cube/minx/*.json by scripts/gen-minx.mjs), so our pictures
// and checks always agree with the animation. A move turns a face clockwise
// (looking at it) by one fifth; "R2" = two fifths, "R'" / "R2'" the other way.
// Hold: grey on top, white on the bottom ("x2" from cubing.js's white-top start).
import mega from "./minx/megaminx.json";
import giga from "./minx/gigaminx.json";
import tera from "./minx/teraminx.json";
import master from "./minx/masterkilominx.json";
import elite from "./minx/elitekilominx.json";

type Orbit = { name: string; n: number; ori: number };
type Geo = {
  id: string; desc: string | null; orbits: Orbit[]; viewBox: string; faces: string[];
  solved: Record<string, [number[], number[]]>;
  moves: Record<string, Record<string, [number[], number[]]>>;
  polys: { id: string; face: string; fill: string; points: string }[];
};
export type MState = Record<string, { p: number[]; o: number[] }>;

const GEOS: Record<string, Geo> = { megaminx: mega as unknown as Geo, gigaminx: giga as unknown as Geo, teraminx: tera as unknown as Geo, masterkilominx: master as unknown as Geo, elitekilominx: elite as unknown as Geo };
export const geoOf = (puzzle: string): Geo => GEOS[puzzle];

function compose(g: Geo, s: MState, t: Record<string, [number[], number[]]>): MState {
  const out: MState = {};
  for (const o of g.orbits) {
    const [perm, od] = t[o.name], cur = s[o.name];
    out[o.name] = { p: perm.map((i) => cur.p[i]), o: perm.map((i, k) => (cur.o[i] + od[k]) % o.ori) };
  }
  return out;
}

export function solvedM(puzzle = "megaminx"): MState {
  const g = geoOf(puzzle);
  const s: MState = {};
  for (const o of g.orbits) s[o.name] = { p: [...g.solved[o.name][0]], o: [...g.solved[o.name][1]] };
  return puzzle === "megaminx" ? compose(g, s, g.moves.x2) : s; // megaminx: grey on top; bigger ones as cubing.js starts them (white on top)
}

/** Moves of one alg as [name, quarter-fifths 1..4]. */
export function parseAlgM(alg: string, puzzle = "megaminx"): [string, number][] {
  const g = geoOf(puzzle);
  return alg.replace(/[()[\]]/g, " ").trim().split(/\s+/).filter(Boolean).map((tok): [string, number] => {
    if (tok === "x2") return ["x2", 1]; // whole-puzzle flip (cubing.js)
    const m = tok.match(/^([A-Za-z0-9_]*?[A-Za-z]v?)(\d*)('?)$/);
    if (!m || !g.moves[m[1]]) throw new Error(`Can't read move "${tok}" in "${alg}"`);
    const amt = (m[2] ? +m[2] : 1) * (m[3] ? -1 : 1);
    return [m[1], ((amt % 5) + 5) % 5];
  });
}

export function applyAlgM(s: MState, alg: string, puzzle = "megaminx"): MState {
  const g = geoOf(puzzle);
  let cur = s;
  for (const [name, k] of parseAlgM(alg, puzzle)) for (let i = 0; i < k; i++) cur = compose(g, cur, g.moves[name]);
  return cur;
}

export function invertAlgM(alg: string): string {
  return alg.replace(/[()[\]]/g, " ").trim().split(/\s+/).filter(Boolean).reverse()
    .map((t) => (t.endsWith("'") ? t.slice(0, -1) : t + "'")).join(" ");
}

/** The cube state that this alg solves. */
export const caseStateM = (alg: string, puzzle = "megaminx") => applyAlgM(solvedM(puzzle), invertAlgM(alg), puzzle);

/** The middle of each side when no turn moves it (only turns it, which doesn't show). On the even ones
 *  (Master / Elite Kilominx) the inner layers move these middles, so they are real pieces. */
export function isFixedMiddle(name: string, puzzle = "megaminx"): boolean {
  const g = geoOf(puzzle), o = g.orbits.find((x) => x.name === name)!;
  if (!(name.startsWith("CENTERS") && o.n === 12)) return false;
  return Object.entries(g.moves).every(([m, mv]) => m === "x2" || /v$/.test(m) || mv[name][0].every((x, i) => x === i));
}

/** Pieces (orbit:position) that are not home or not turned right. */
export function changedM(s: MState, puzzle = "megaminx"): string[] {
  const ref = solvedM(puzzle), out: string[] = [];
  for (const o of geoOf(puzzle).orbits) {
    if (isFixedMiddle(o.name, puzzle)) continue; // the middle of each side can't move; its turn doesn't show
    const turnHides = o.name.startsWith("CENTERS") && o.n === 12; // a moving middle: only where it is matters
    s[o.name].p.forEach((x, i) => { if (x !== ref[o.name].p[i] || (!turnHides && s[o.name].o[i] !== ref[o.name].o[i])) out.push(`${o.name}:${i}`); });
  }
  return out;
}

/** Face (picture title) of each sticker place, and the faces each piece place touches. */
export function facesOf(puzzle = "megaminx") {
  const g = geoOf(puzzle);
  const faceOfSticker = new Map(g.polys.map((p) => [p.id, p.face]));
  const piece = (orbit: string, i: number) => {
    const fs: string[] = [];
    for (let f = 0; ; f++) { const x = faceOfSticker.get(`${orbit}-l${i}-o${f}`); if (!x) break; fs.push(x); }
    return fs;
  };
  return { faceOfSticker, piece };
}

/** Picture face title of each turnable face name (the centre whose turn changes). */
export function moveFaceTitle(puzzle = "megaminx"): Record<string, string> {
  const g = geoOf(puzzle), out: Record<string, string> = {};
  const s0: MState = {};
  for (const o of g.orbits) s0[o.name] = { p: [...g.solved[o.name][0]], o: [...g.solved[o.name][1]] };
  for (const name of Object.keys(g.moves)) {
    if (/v|_|^\d|x/.test(name)) continue;
    const t = compose(g, s0, g.moves[name]).CENTERS;
    const i = t.o.findIndex((x, k) => x !== s0.CENTERS.o[k]);
    out[name] = facesOf(puzzle).faceOfSticker.get(`CENTERS-l${i}-o0`)!;
  }
  return out;
}

/** Colour shown at each sticker (cubing.js's rule for its 2D picture). */
export function coloursM(s: MState, puzzle = "megaminx"): Map<string, string> {
  const g = geoOf(puzzle);
  const fill = new Map(g.polys.map((p) => [p.id, p.fill]));
  const out = new Map<string, string>();
  for (const p of g.polys) {
    const m = p.id.match(/^(\w+)-l(\d+)-o(\d+)$/)!;
    const orbit = g.orbits.find((o) => o.name === m[1])!;
    const i = +m[2], f = +m[3];
    const st = s[orbit.name];
    out.set(p.id, fill.get(`${orbit.name}-l${st.p[i]}-o${(orbit.ori - st.o[i] + f) % orbit.ori}`)!);
  }
  return out;
}

const LOWER = ["FR", "DR", "B", "DL", "FL"];
/**
 * Which beginner step a piece place belongs to (3-layer megaminx, grey on top):
 * 1 white star, 2 white corners, 3 edges between two lower sides, 4 corners
 * (two lower sides + one upper), 5 edges lower-upper, 6 corners (one lower +
 * two upper), 7 edges between two upper sides, 9 the grey last face.
 */
const stepCache = new Map<string, number>();
export function stepOfPlace(orbit: string, i: number): number {
  if (orbit === "CENTERS") return 0;
  const key = `${orbit}:${i}`;
  if (!stepCache.has(key)) stepCache.set(key, stepOf(orbit, i));
  return stepCache.get(key)!;
}
let names: Record<string, string> | undefined;
function stepOf(orbit: string, i: number): number {
  const titles = moveFaceTitle();
  names ??= Object.fromEntries(Object.entries(titles).map(([k, v]) => [v, k]));
  const nameOf = names;
  const f = facesOf().piece(orbit, i).map((t) => nameOf[t]);
  const lo = f.filter((x) => LOWER.includes(x)).length;
  if (f.includes("D")) return f.length === 2 ? 1 : 2;
  if (f.includes("U")) return 9;
  if (f.length === 2) return lo === 2 ? 3 : lo === 1 ? 5 : 7;
  return lo === 2 ? 4 : 6;
}
