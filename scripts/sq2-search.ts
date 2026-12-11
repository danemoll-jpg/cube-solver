// Square-2 search (Round 10): commutators [X, Y] = X Y X' Y' with X up to two
// slashes and Y a single layer turn; prints the shortest that move only a few
// pieces (and leave the middle alone). Run: npx tsx scripts/sq2-search.ts
import { applySq2, invertSq1, solvedSq1 } from "../src/cube/sq1";
const s0 = solvedSq1();
const T: string[] = [];
for (let a = -5; a <= 6; a++) for (let b = -5; b <= 6; b++) T.push(`(${a},${b})`);
const Xs: string[] = [];
for (const t1 of T) { Xs.push(`${t1} /`); for (const t2 of T) Xs.push(`${t1} / ${t2} /`); }
const Ys: string[] = [];
for (let k = 1; k <= 6; k++) Ys.push(`(${k},0)`, `(0,${k})`, `(${-k},0)`, `(0,${-k})`);
const cost = (a: string) => [...a.matchAll(/\((-?\d+),(-?\d+)\)/g)].reduce((n, m) => n + (+m[1] ? 1 : 0) + (+m[2] ? 1 : 0), 0) + (a.match(/\//g) ?? []).length;
const best = new Map<string, [number, string]>();
for (const X of Xs) for (const Y of Ys) {
  const alg = `${X} ${Y} ${invertSq1(X)} ${invertSq1(Y)}`;
  const s = applySq2(s0, alg);
  if (s.mid) continue;
  const moved = s.w.map((x, i) => (x !== s0.w[i] ? i : -1)).filter((i) => i >= 0);
  if (moved.length === 0 || moved.length > +(process.env.MAX ?? 3)) continue;
  const top = moved.filter((i) => i < 12).length;
  const key = `${moved.length} pieces, ${top} on top`;
  const c = cost(alg);
  if (!best.has(key) || best.get(key)![0] > c) best.set(key, [c, `${alg}   moves wedges ${moved.join(",")}`]);
}
for (const [k, [c, a]] of best) console.log(k.padEnd(22), c, a);
