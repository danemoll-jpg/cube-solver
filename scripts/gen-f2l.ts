// One-off helper: finds a short, trigger-based alg for every one of the 41 F2L
// cases (front-right slot) and prints them for src/data/cube3.ts.
// Run: npm run gen:f2l
import { applyAlg, invertAlg, piecesHome, reHold, simplifyAlg, solved, type State } from "../src/cube/sim";
import { f2lGroup, f2lKey, f2lKeyRaw } from "../src/cube/ll";

const TOKENS = ["U", "U'", "U2", "R U R'", "R U' R'", "R U2 R'", "F' U F", "F' U' F", "F' U2 F", "R' F R F'", "F R' F' R"];
const cost = (a: string) => a.split(" ").length;

// every token must keep the cross and the other three slots
const others = (h: number[]) => h[1] <= 0 && !(h[0] === 1 && h[2] === 1);
for (const t of TOKENS) if (!piecesHome(applyAlg(solved(), t), others)) throw new Error("token breaks F2L: " + t);

const dist = new Map<string, { d: number; path: string[]; st: State }>();
const s0 = solved();
dist.set(f2lKeyRaw(s0), { d: 0, path: [], st: s0 });
const queue = [f2lKeyRaw(s0)];
const done = new Set<string>();
while (queue.length) {
  queue.sort((a, b) => dist.get(a)!.d - dist.get(b)!.d);
  const k = queue.shift()!;
  if (done.has(k)) continue;
  done.add(k);
  const cur = dist.get(k)!;
  for (const t of TOKENS) {
    if (cur.path.length && /^U/.test(t) && /^U/.test(cur.path[cur.path.length - 1])) continue;
    const st = applyAlg(cur.st, t);
    const nk = f2lKeyRaw(st);
    const path = [...cur.path, t];
    const d = cost(simplifyAlg(path.join(" ")));
    const old = dist.get(nk);
    if (!old || d < old.d) { dist.set(nk, { d, path, st }); queue.push(nk); }
  }
}

// Of the four "turn the top first" versions of a case, use the one where most
// of the pair can be seen from the front-right, then the shortest alg.
const visible = (st: State) =>
  st.filter((k) => k.home[0] === 1 && k.home[2] === 1 && k.home[1] <= 0 && (k.n[1] === 1 || k.n[0] === 1 || k.n[2] === 1)).length;
const best = new Map<string, { alg: string; group: string; score: number }>();
for (const { path, st } of dist.values()) {
  if (!path.length) continue;
  const key = f2lKey(st);
  const alg = simplifyAlg(invertAlg(path.join(" ")));
  const fin = reHold(applyAlg(st, alg));
  if (!piecesHome(fin, (h) => h[1] <= 0)) throw new Error("bad alg " + alg);
  const score = visible(st) * 100 - cost(alg);
  const prev = best.get(key);
  if (!prev || score > prev.score) best.set(key, { alg, group: f2lGroup(st), score });
}
best.delete(f2lKey(s0));
console.log("cases:", best.size);
const rows = [...best.values()].sort((a, b) => a.group.localeCompare(b.group) || cost(a.alg) - cost(b.alg));
let group = "";
for (const r of rows) {
  if (r.group !== group) console.log(`  // ${(group = r.group)}`);
  console.log(`  ${JSON.stringify(r.alg)},`);
}
