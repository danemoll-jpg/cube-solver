// Names for well-known chunks of moves ("triggers"), so a card can say
// "Sledgehammer · Sexy move ×2" instead of a long row of letters. Dan asked
// for these names (2026-12-10). Edit freely: an alg is split into the
// longest names that fit, and anything left over is shown as plain moves.
// Moves must be written exactly as in the data files (same spacing, R' not R3).

export interface Trigger { name: string; moves: string }

export const TRIGGERS: Trigger[] = [
  // the standard names (widely used in speedcubing tutorials)
  { name: "Sexy move", moves: "R U R' U'" },
  { name: "Reverse sexy", moves: "U R U' R'" },
  { name: "Sledgehammer", moves: "R' F R F'" },
  { name: "Hedgeslammer", moves: "F R' F' R" },
  { name: "Sune", moves: "R U R' U R U2 R'" },
  { name: "Anti-Sune", moves: "R U2 R' U' R U' R'" },
  { name: "Niklas", moves: "R U' L' U R' U' L" },
  // left-hand versions (the same names with "left" in front are common)
  { name: "Left sexy move", moves: "L' U' L U" },
  { name: "Left sledgehammer", moves: "L F' L' F" },
  { name: "Left Sune", moves: "L' U' L U' L' U2 L" },
  { name: "Left Anti-Sune", moves: "L' U2 L U L' U L" },
  // pyraminx (its moves never clash with the cube ones)
  { name: "Sledge", moves: "R' L R L'" },
  // skewb (its turns go round corners: UR = back right of the top, F = front right)
  { name: "Sledgehammer", moves: "UR' F UR F'" },
  { name: "Hedgeslammer", moves: "F UR' F' UR" },
  // whole 3x3 PLLs used inside the 4x4's parity cards, and the parity moves themselves
  { name: "Ua-perm", moves: "R U' R U R U R U' R' U' R2" },
  { name: "PLL parity", moves: "2R2 U2 2R2 2Uw2 2R2 2Uw2 U2" },
  { name: "PLL parity", moves: "2R2 U2 2R2 2Uw2 2R2 2Uw2" }, // when the next U2 cancels its last one
  { name: "OLL parity", moves: "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2" },
  // Dan's OLL parity in the three parts of the video he learned it from (r, l = inner slices only = 2R, 2L)
  { name: "Part 1 (r' U2 l F2 l' F2)", moves: "2R' U2 2L F2 2L' F2" },
  { name: "Part 2 (r2 U2 r U2 r' U2)", moves: "2R2 U2 2R U2 2R' U2" },
  { name: "Part 3 (F2 r2 F2)", moves: "F2 2R2 F2" },
  { name: "Part 1 (r' U2 l F2 l' F2, the slices next to the middle)", moves: "3R' U2 3L F2 3L' F2" },
  { name: "Part 2 (r2 U2 r U2 r' U2)", moves: "3R2 U2 3R U2 3R' U2" },
  { name: "Part 3 (F2 r2 F2)", moves: "F2 3R2 F2" },
  { name: "Part 1 (r' U2 l F2 l' F2, both inner slices)", moves: "2R' 3R' U2 2L 3L F2 2L' 3L' F2" },
  { name: "Part 2 (r2 U2 r U2 r' U2)", moves: "2R2 3R2 U2 2R 3R U2 2R' 3R' U2" },
  { name: "Part 3 (F2 r2 F2)", moves: "F2 2R2 3R2 F2" },
  // a whole-cube turn inside a move list (OLL parity with no back turns): the cube turns like R, so the top goes away
  { name: "Tip the whole cube back (top away from you)", moves: "x" },
  // NOT SURE these are standard names (used by some tutorials, not all):
  { name: "Fat sexy move", moves: "r U R' U'" }, // also called "wide sexy"
  { name: "Fat sledgehammer", moves: "r' F R F'" }, // name unsure
  { name: "Anti-sexy", moves: "R' U' R U" }, // name unsure ("inverse sexy")
  // our own plain names for the little "pair" chunks in F2L (not standard names)
  { name: "Right pair in", moves: "R U R'" },
  { name: "Right pair out", moves: "R U' R'" },
  { name: "Left pair in", moves: "L' U' L" },
  { name: "Left pair out", moves: "L' U L" },
];

export interface Chunk {
  /** null = no name: setup / turn the top / anything else. */
  name: string | null;
  /** The moves of one go (e.g. "R U R' U'"). */
  moves: string[];
  /** How many times in a row (Sexy move ×2). */
  times: number;
}

// Square-1 moves "(a,b)" stay whole; other brackets are only grouping.
const tokens = (alg: string) =>
  alg.replace(/\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/g, "{$1,$2}").replace(/[()[\]]/g, " ").replace(/\{(-?\d+),(-?\d+)\}/g, "($1,$2)").trim().split(/\s+/).filter(Boolean);
const LIST = TRIGGERS.map((t) => ({ name: t.name, moves: tokens(t.moves) })).sort((a, b) => b.moves.length - a.moves.length);

/** Split an alg into named chunks (longest name first); repeats are merged (×2). */
export function splitAlg(alg: string): Chunk[] {
  const t = tokens(alg);
  const out: Chunk[] = [];
  let i = 0;
  while (i < t.length) {
    const hit = LIST.find((tr) => tr.moves.every((m, k) => t[i + k] === m));
    const last = out[out.length - 1];
    if (hit) {
      if (last && last.name === hit.name) last.times++;
      else out.push({ name: hit.name, moves: hit.moves, times: 1 });
      i += hit.moves.length;
    } else {
      if (last && last.name === null) last.moves = [...last.moves, t[i]];
      else out.push({ name: null, moves: [t[i]], times: 1 });
      i++;
    }
  }
  return out;
}

/** All the moves of the chunks, in order (= the alg's moves). */
export const chunkMoves = (c: Chunk[]) => c.flatMap((x) => Array.from({ length: x.times }, () => x.moves).flat());

/** Which chunk move number `i` (0-based) is in, and which go of a repeat. */
export function chunkAt(chunks: Chunk[], i: number): { chunk: Chunk; go: number; inGo: number } | null {
  let k = 0;
  for (const c of chunks) {
    const len = c.moves.length * c.times;
    if (i < k + len) { const off = i - k; return { chunk: c, go: Math.floor(off / c.moves.length) + 1, inGo: (off % c.moves.length) + 1 }; }
    k += len;
  }
  return null;
}
