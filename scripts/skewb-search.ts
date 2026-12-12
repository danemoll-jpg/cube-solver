// Finds the Skewb moves used in src/data/skewb.ts: every case of every step, shortest moves first.
// Run: npx vite-node scripts/skewb-search.ts -- corner|twist|top|sides [max half length]
import { applyAlgS, CORNER_OF, invertAlgS, solvedS } from "../src/cube/skewb";
import type { State } from "../src/cube/sim";

declare const process: { argv: string[] };
const step = process.argv.at(-2)!.match(/corner|twist|top|sides/) ? process.argv.at(-2)! : process.argv.at(-1)!;
const HALF = Number(process.argv.at(-1)) || 4;
const solved = solvedS(), idx = new Map(solved.map((k, i) => [`${k.pos}|${k.n}`, i]));
/** a move as "the sticker now at place i goes to place m[i]" */
const perm = (alg: string) => { const a = applyAlgS(solved, alg); return a.map((k) => idx.get(`${k.pos}|${k.n}`)!); };
const MOVES = Object.keys(CORNER_OF).flatMap((n) => [n, n + "'"]);
const P = new Map(MOVES.map((m) => [m, perm(m)]));
const white = (i: number) => solved[i].home[1] === -1, corner = (i: number) => solved[i].home.filter(Boolean).length === 3;
/** the stickers this step must put right (and keep) */
const all = solved.map((_, i) => i);
const bottom3 = (i: number) => white(i) && solved[i].home.join() !== "1,-1,1";
const care = all.filter((i) => (step === "corner" ? white(i) : step === "twist" ? white(i) || corner(i) : step === "top" ? white(i) || corner(i) || solved[i].home[1] === 1 : true));
type Pos = number[]; // where each cared-for sticker is
const go = (p: Pos, m: string) => { const q = P.get(m)!; return p.map((x) => q[x]); };
const home: Pos = care;
/** everything reachable from here in up to HALF turns, shortest first, all words of each length kept */
function flood(start: Pos) {
  const out = new Map<string, string[][]>();
  let layer: [Pos, string[]][] = [[start, []]];
  out.set(start.join(), [[]]);
  for (let d = 0; d < HALF; d++) {
    const next: [Pos, string[]][] = [];
    for (const [p, w] of layer) for (const m of MOVES) {
      if (w.length && w[w.length - 1].replace("'", "") === m.replace("'", "")) continue;
      const q = go(p, m), nw = [...w, m];
      next.push([q, nw]);
      const k = q.join(), had = out.get(k);
      if (!had) out.set(k, [nw]); else if (had.length < 40) had.push(nw);
    }
    layer = next;
  }
  return out;
}
const back = flood(home);

/** every position of the step, found by following long random words that keep what's done */
const KEEP = care.filter((i) => (step === "corner" ? bottom3(i) : step === "twist" ? white(i) : step === "top" ? white(i) || corner(i) : white(i) || corner(i) || solved[i].home[1] === 1));
const cases = new Map<string, Pos>();
// meet in the middle: two halves that agree on the finished part give a position of the step
const byKeep = new Map<string, Pos[]>();
for (const k of back.keys()) { const p = k.split(",").map(Number); const kk = KEEP.map((i) => p[care.indexOf(i)]).join(); byKeep.set(kk, [...(byKeep.get(kk) ?? []), p]); }
for (const group of byKeep.values()) for (const b of group.slice(0, 300)) for (const a of group.slice(0, 300)) {
  if (a === b) continue;
  // go to a, then undo the way to b: the finished part ends up home again
  const word = back.get(b.join())![0];
  const inv = word.length ? invertAlgS(word.join(" ")).split(" ") : [];
  const r = inv.reduce(go, a);
  if (r.join() !== home.join()) cases.set(r.join(), r);
}
const rename = (p: Pos, y: string) => { const q = perm(y), inv: number[] = []; q.forEach((v, i) => (inv[v] = i)); /* turn the puzzle and its colours */ const m = new Map(care.map((c, i) => [q[c], q[p[i]]])); return care.map((c) => m.get(c)!); };
const seen = new Set<string>();
console.log(step, cases.size, "positions");
const show = (p: Pos) => care.filter((c, i) => p[i] !== c).map((c) => { const i = care.indexOf(c); const at = solved[p[i]], h = solved[c]; return `${h.home}/${h.homeN}→${at.pos}/${at.n}`; });
for (const [k, p] of cases) {
  if (seen.has(k)) continue;
  const turns = step === "corner" ? [""] : ["", "y", "y2", "y'"];
  const alike = turns.map((y) => (y ? rename(p, y) : p));
  alike.forEach((q) => seen.add(q.join()));
  console.log(`\n== case (x${new Set(alike.map((q) => q.join())).size})`, step === "corner" ? show(p).join("  ") : "");
  const found: { w: string; y: string; n: number }[] = [];
  alike.forEach((q, i) => {
    if (alike.findIndex((r) => r.join() === q.join()) !== i) return;
    for (const [mid, as] of flood(q)) { const bs = back.get(mid); if (bs) for (const a of as) for (const b of bs) { const inv = b.length ? invertAlgS(b.join(" ")).split(" ") : []; const w = [...a, ...inv]; if (w.some((m, j) => j && m.replace("'", "") === w[j - 1].replace("'", ""))) continue; found.push({ w: w.join(" "), y: turns[i], n: w.length }); } }
  });
  // few different corners, no two-letter names if it can be helped
  const cost = (w: string) => w.split(" ").length * 2 + new Set(w.replace(/'/g, "").split(" ")).size * 2;
  const uniq = [...new Map(found.map((f) => [f.w, f])).values()].sort((a, b) => cost(a.w) - cost(b.w));
  console.log(uniq.length, "ways");
  for (const f of uniq.slice(0, 14)) console.log("  ", f.n, f.w, f.y && `(held ${f.y})`);
}
export type { State };
