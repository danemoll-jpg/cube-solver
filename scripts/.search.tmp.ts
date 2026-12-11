import { applyAlgP, kindP, pieceOfP, solvedP, type PState } from "../src/cube/pyra";
const N = 3, S = solvedP(N);
const idx = new Map(S.map((k, i) => [k.pos.join() + k.side, i]));
const MOVES = ["U", "U'", "R", "R'", "L", "L'", "B", "B'"];
// perm[i] = where the sticker at place i goes
const perms = MOVES.map((m) => { const t = applyAlgP(S, m, N); const p = new Array(S.length); t.forEach((k, i) => (p[i] = idx.get(k.pos.join() + k.side))); return p; });
const home = S.map((k) => k.side);
const piece = S.map((k) => pieceOfP(k.pos, N)), kind = S.map((k) => kindP(k.pos, N));
// state: colours at each place
const apply = (col: string[], p: number[]) => { const out = new Array(col.length); for (let i = 0; i < col.length; i++) out[p[i]] = col[i]; return out; };
const start = home.slice();
const topEdges = new Set(S.filter((k, i) => kind[i] === "edge" && piece[i][0] === "2").map((k, i) => 0).length ? S.map((k, i) => (kind[i] === "edge" && piece[i][0] === "2" ? piece[i] : "")).filter(Boolean) : []);
const frontBottom = S.map((k, i) => (kind[i] === "edge" && piece[i][0] === "3" && piece[i][3] === "3" ? piece[i] : "")).find(Boolean)!; // U far, B far: the L-R edge
const ll = new Map<string, string>(), ins = new Map<string, string>();
const tipsOk = (c: string[]) => c.every((x, i) => kind[i] !== "tip" || x === home[i] || true);
function check(c: string[], alg: string) {
  const bad = c.map((x, i) => (x !== home[i] ? i : -1)).filter((i) => i >= 0);
  if (!bad.length) return;
  if (bad.some((i) => kind[i] === "middle")) return;
  if (bad.every((i) => kind[i] === "edge" && topEdges.has(piece[i]))) { const k = c.join(""); if (!ll.has(k)) ll.set(k, alg); }
  // insertion: bottom edges other than the front one solved, middles solved; front-bottom edge wrong (tips may be off)
  const bottomOthers = bad.filter((i) => kind[i] === "edge" && piece[i][0] === "3" && piece[i] !== frontBottom);
  if (!bottomOthers.length && bad.some((i) => piece[i] === frontBottom) && bad.every((i) => kind[i] !== "tip")) {
    // where's the yellow sticker of the front-bottom edge piece now? key by the case (colours on edges)
    const k = c.join(""); if (!ins.has(k)) ins.set(k, alg);
  }
}
function dfs(c: string[], depth: number, last: string, alg: string[]) {
  if (alg.length) check(c, alg.join(" "));
  if (depth === 0) return;
  MOVES.forEach((m, j) => { if (m[0] === last) return; alg.push(m); dfs(apply(c, perms[j]), depth - 1, m[0], alg); alg.pop(); });
}
for (let d = 1; d <= 8; d++) dfs(start, d, "", []); // iterative deepening → shortest first
// the alg solves the inverse state; report algs as solutions = inverse
const inv = (a: string) => a.split(" ").reverse().map((t) => (t.endsWith("'") ? t[0] : t + "'")).join(" ");
console.log("LAST LAYER cases:", ll.size);
for (const [k, a] of ll) console.log("LL", inv(a), "|", a.split(" ").length);
console.log("INSERT cases:", ins.size);
for (const [k, a] of [...ins].slice(0, 30)) console.log("IN", inv(a));
// group insert cases by where the front-bottom edge's two stickers are
import { caseStateP } from "../src/cube/pyra";
const groups = new Map<string, string[]>();
for (const [, a] of ins) {
  const sol = inv(a);
  const st: PState = caseStateP(sol, N);
  const where = st.filter((k) => pieceOfP(k.pos, N) === frontBottom).length ? "" : "";
  // find the piece whose home stickers are F/D of the front-bottom edge
  const tgt = st.filter((k) => { const hp = S.find((h) => h.side === k.home); return false; });
  void where; void tgt;
  const homeKeys = S.filter((k) => pieceOfP(k.pos, N) === frontBottom).map((k) => k.side); // F and D
  // sticker with home D among edges, where is it now
  const nowAt = st.filter((k, i) => kindP(k.pos, N) === "edge").filter((k) => {
    // identify the moving target: in the solved state the target's stickers are at frontBottom; track by colour pair F+D
    return false;
  });
  void homeKeys; void nowAt;
  const pair = (() => {
    // find edge piece showing colours D and F
    const byPiece = new Map<string, { side: string; home: string }[]>();
    for (const k of st) if (kindP(k.pos, N) === "edge") { const p = pieceOfP(k.pos, N); byPiece.set(p, [...(byPiece.get(p) ?? []), { side: k.side, home: k.home }]); }
    for (const [p, ks] of byPiece) if (ks.some((x) => x.home === "D") && ks.some((x) => x.home === "F")) return `${p}:${ks.map((x) => x.side + "=" + x.home).join(",")}`;
    return "?";
  })();
  if (!groups.has(pair)) groups.set(pair, []);
  groups.get(pair)!.push(sol);
}
for (const [g, as] of groups) console.log("GROUP", g, "->", as.slice(0, 4).join("  |  "));
