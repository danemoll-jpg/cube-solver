// Finds short commutators for an N-layer pyraminx that move only a few
// pieces of one kind (3-cycles, flips), with our simulator. Used to build
// the bigger pyraminxes' algs in src/data/pyraN.ts (each one is then checked
// again by npm test). Run: npx tsx scripts/pyra-search.ts 4 [maxA]
import { applyAlgP, invertAlgP, pieceOfP, solvedP } from "../src/cube/pyra";

const N = +(process.argv[2] ?? 4), maxA = +(process.argv[3] ?? 3);
const S = solvedP(N);
const idx = new Map(S.map((k, i) => [k.pos.join() + k.side, i]));
const piece = S.map((k) => pieceOfP(k.pos, N));
const kindOf = (p: string) => [...p].sort().join("");
const corners = ["U", "L", "R", "B"];
const moves: string[] = [];
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
for (const c of corners) {
  for (let k = 2; k <= N - 1; k++) moves.push(`${k}${c}`); // one inner layer
  for (let k = 2; k <= N - 2; k++) moves.push(`${k}${c}w`); // k layers from the tip
  moves.push(c); // all but the far layer
}
const allMoves = moves.filter((m) => !ONLY || ONLY.test(m)).flatMap((m) => [m, m + "'"]);
const permOf = (alg: string) => { const t = applyAlgP(S, alg, N); const p = new Array(S.length); t.forEach((k, i) => (p[i] = idx.get(k.pos.join() + k.side))); return p as number[]; };
const P = new Map(allMoves.map((m) => [m, permOf(m)]));
const compose = (a: number[], b: number[]) => a.map((x) => b[x]); // a then b
const seqPerm = (ms: string[]) => ms.reduce((acc, m) => compose(acc, P.get(m)!), S.map((_, i) => i));
const inv = (m: string) => (m.endsWith("'") ? m.slice(0, -1) : m + "'");
const found = new Map<string, string>();
function consider(A: string[], B: string) {
  const alg = [...A, B, ...[...A].reverse().map(inv), inv(B)];
  const p = seqPerm(alg);
  const moved = new Set<string>();
  p.forEach((to, from) => { if (to !== from) moved.add(piece[from]); });
  if (!moved.size || moved.size > 3) return;
  const kinds = new Set([...moved].map(kindOf));
  if (kinds.size !== 1) return;
  const key = [...moved].sort().join(" ");
  const sig = `${[...kinds][0]} x${moved.size}: ${key}`;
  const s = alg.join(" ");
  if (!found.has(sig) || found.get(sig)!.split(" ").length > alg.length) found.set(sig, s);
}
function rec(A: string[]) {
  if (A.length) for (const B of allMoves) if (B[B.length - 1] !== A[A.length - 1][A[A.length - 1].length - 1] || true) consider(A, B);
  if (A.length === maxA) return;
  for (const m of allMoves) { const last = A[A.length - 1]; if (last && last.replace(/'$/, "").replace(/\d/g, "") === m.replace(/'$/, "").replace(/\d/g, "") && last.replace(/'$/, "") === m.replace(/'$/, "")) continue; A.push(m); rec(A); A.pop(); }
}
rec([]);
const byKind = new Map<string, string[]>();
for (const [sig, alg] of found) { const k = sig.split(" ")[0] + " " + sig.split(" ")[1]; byKind.set(k, [...(byKind.get(k) ?? []), `${alg}   [${sig.split(": ")[1]}]`]); }
for (const [k, as] of byKind) { as.sort((a, b) => a.split(" ").length - b.split(" ").length); console.log(`== ${k}: ${as.length} found; shortest:`); for (const a of as.slice(0, 6)) console.log("  ", a); }
void invertAlgP;
