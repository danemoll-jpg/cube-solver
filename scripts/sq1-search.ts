// Square-1 search (Round 10): finds short moves (k slashes) from a solved cube to a state
// the predicate likes, for steps whose moves aren't in Dan's video. Run: npx tsx scripts/sq1-search.ts <goal> [slashes]
import { applySq1, canSlash, isCorner, PIECE, pieceOf, solvedSq1, type Sq1 } from "../src/cube/sq1";
const s0 = solvedSq1();
const cubeShape = (s: Sq1) => s.w.every((x, i) => isCorner(x) === isCorner(s0.w[i]));
const ud = (s: Sq1, w: number) => PIECE[pieceOf(s.w[w])].ud;
const topCorners = [0, 3, 6, 9], botCorners = [13, 16, 19, 22], topEdges = [2, 5, 8, 11], botEdges = [12, 15, 18, 21];
const count = (s: Sq1, ws: number[], c: "Y" | "W") => ws.filter((w) => ud(s, w) === c).length;
const goals: Record<string, (s: Sq1) => boolean> = {
  // one top corner and one bottom corner swapped (by colour), edges stay in their layers
  "corner-one": (s) => cubeShape(s) && count(s, topCorners, "W") === 1 && count(s, botCorners, "Y") === 1,
  "corner-two": (s) => cubeShape(s) && count(s, topCorners, "W") === 2 && count(s, botCorners, "Y") === 2 && count(s, topEdges, "Y") === 4,
};
const goal = goals[process.argv[2]];
const K = +(process.argv[3] ?? 3);
const T: [number, number][] = [];
for (let a = -5; a <= 6; a++) for (let b = -5; b <= 6; b++) T.push([a, b]);
const cost = (t: [number, number]) => Math.abs(t[0]) + Math.abs(t[1]);
let best: string | null = null, bestCost = 1e9;
function rec(s: Sq1, alg: string, k: number, c: number) {
  if (c >= bestCost) return;
  for (const t of T) {
    const s1 = applySq1(s, `(${t[0]},${t[1]})`);
    const a1 = t[0] || t[1] ? `${alg} (${t[0]},${t[1]})` : alg;
    // finish here (with a final turn)?
    if (k === 0) { if (goal(s1) && c + cost(t) < bestCost) { best = a1.trim(); bestCost = c + cost(t); } continue; }
    if (!canSlash(s1)) continue;
    rec(applySq1(s1, "/"), `${a1} /`, k - 1, c + cost(t) + 1);
  }
}
for (let k = 1; k <= K && !best; k++) rec(s0, "", k, 0);
console.log(best, bestCost);
