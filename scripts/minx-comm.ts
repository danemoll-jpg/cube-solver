// Finds short commutators ([A, B] = A B A' B') on the bigger megaminxes that
// move only three pieces of one kind (or flip two middle edges), for the
// "centres" and "edges" steps of src/data/minxN.ts. Run:
//   npx tsx scripts/minx-comm.ts gigaminx [faces=U,F,R] [maxA=2]
import { geoOf, isFixedMiddle } from "../src/cube/minx";

const puzzle = process.argv[2] ?? "gigaminx";
const faces = (process.argv[3] ?? "U,F,R").split(",");
const maxA = +(process.argv[4] ?? 2);
const g = geoOf(puzzle);
const orbits = g.orbits.filter((o) => !isFixedMiddle(o.name, puzzle));
const hideTurn = new Set(orbits.filter((o) => o.name.startsWith("CENTERS") && o.n === 12).map((o) => o.name)); // moving middles: only position counts
const visible = new Set(g.polys.map((p) => p.id.replace(/-l(\d+)-o\d+$/, "")));
const size = orbits.reduce((a, o) => a + o.n, 0);
const base: number[] = []; let acc = 0;
for (const o of orbits) { base.push(acc); acc += o.n; }
const oriN = orbits.flatMap((o) => Array(o.n).fill(o.ori));
const orbitOf = orbits.flatMap((o) => Array(o.n).fill(o.name));
type T = { p: number[]; o: number[] };
const fromMove = (name: string): T => ({ p: orbits.flatMap((o, k) => g.moves[name][o.name][0].map((x) => x + base[k])), o: orbits.flatMap((o) => (hideTurn.has(o.name) ? g.moves[name][o.name][1].map(() => 0) : g.moves[name][o.name][1])) });
const mul = (a: T, b: T): T => ({ p: b.p.map((x) => a.p[x]), o: b.p.map((x, i) => (a.o[x] + b.o[i]) % oriN[i]) }); // a then b
const id: T = { p: Array.from({ length: size }, (_, i) => i), o: Array(size).fill(0) };
const names = process.env.MOVES ? process.env.MOVES.split(",") : Object.keys(g.moves).filter((m) => faces.some((f) => m === f || new RegExp(`^\\d${f}$`).test(m)));
const gens = new Map<string, T>();
for (const n of names) { const m1 = fromMove(n); let cur = id; for (let k = 1; k <= 4; k++) { cur = mul(cur, m1); gens.set(n + (k === 1 ? "" : k === 2 ? "2" : k === 3 ? "2'" : "'"), cur); } }
const inv = (s: string) => (s.endsWith("'") ? s.slice(0, -1) : s + "'");
const invT = (t: T): T => { const p = Array(size), o = Array(size); t.p.forEach((x, i) => { p[x] = i; o[x] = (oriN[i] - t.o[i]) % oriN[i]; }); return { p, o }; };

const best = new Map<string, string>();
// ALLOW=CORNERS,EDGES: pieces of these kinds may move too (they are solved in a later step)
const allow = new Set((process.env.ALLOW ?? "").split(",").filter(Boolean));
const B2 = !!process.env.B2;
const Bs: [string, T][] = B2 ? [...gens].flatMap(([a, ta]) => [...gens].filter(([b]) => b.replace(/2?'?$/, "") !== a.replace(/2?'?$/, "")).map(([b, tb]) => [`${a} ${b}`, mul(ta, tb)] as [string, T])) : [...gens];
// BLEN=3: B may be up to 3 moves long (like the 4x4 wing commutator [r, U R' U'])
const BLEN = +(process.env.BLEN ?? 0);
if (BLEN >= 2) { let layer: [string, T][] = [...gens]; for (let L = 2; L <= BLEN; L++) { layer = layer.flatMap(([a, ta]) => [...gens].filter(([b]) => b.replace(/2?'?$/, "") !== a.split(" ").pop()!.replace(/2?'?$/, "")).map(([b, tb]) => [`${a} ${b}`, mul(ta, tb)] as [string, T])); Bs.push(...layer); } }
const invS = (s: string) => s.split(" ").reverse().map(inv).join(" ");
function consider(A: string[], tA: T, B: string, tB: T) {
  const t = mul(mul(mul(tA, tB), invT(tA)), invT(tB));
  const moved: number[] = [];
  for (let i = 0; i < size; i++) if ((t.p[i] !== i || t.o[i] !== 0) && !allow.has(orbitOf[i])) moved.push(i);
  if (!moved.length || moved.length > 3) return;
  const kinds = new Set(moved.map((i) => orbitOf[i]));
  if (kinds.size !== 1) return;
  const kind = [...kinds][0];
  const flip = moved.length === 2 && moved.every((i) => t.p[i] === i);
  if (moved.length === 2 && !flip) return;
  const key = `${kind} ${flip ? "flip" : "3-cycle"}`;
  const alg = [...A, B, ...[...A].reverse().map(inv), invS(B)].join(" ");
  if (!best.has(key) || best.get(key)!.split(" ").length > alg.split(" ").length) best.set(key, alg);
}
function rec(A: string[], tA: T) {
  if (A.length) for (const [B, tB] of Bs) consider(A, tA, B, tB);
  if (A.length === maxA) return;
  for (const [m, t] of gens) { if (A.length && A[A.length - 1].replace(/2?'?$/, "") === m.replace(/2?'?$/, "")) continue; A.push(m); rec(A, mul(tA, t)); A.pop(); }
}

rec([], id);
for (const o of orbits) console.log(o.name.padEnd(9), `${o.n}x${o.ori}`, visible.has(o.name) ? "" : "(hidden)", "|", best.get(`${o.name} 3-cycle`) ?? "-", "|", best.get(`${o.name} flip`) ?? "");
