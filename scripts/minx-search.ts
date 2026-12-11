// Finds short move lists that put one megaminx piece home without moving the
// pieces already solved (our simulator = cubing.js's pieces). Used to build
// src/data/megaminx.ts; every alg there is checked again by npm test.
// Run: npx tsx scripts/minx-search.ts <step> (see STEPS below)
import { facesOf, geoOf, moveFaceTitle } from "../src/cube/minx";

const g = geoOf("megaminx");
const titles = moveFaceTitle();
const nameOf = Object.fromEntries(Object.entries(titles).map(([k, v]) => [v, k]));
const { piece } = facesOf();
const C = 20, E = 30;
const facesAt = (i: number) => (i < C ? piece("CORNERS", i) : piece("EDGES", i - C)).map((t) => nameOf[t]);
const LOWER = ["FR", "DR", "B", "DL", "FL"], UPPER = ["F", "R", "BR", "BL", "L"];
const cls = (i: number) => { const f = facesAt(i); return { d: f.includes("D"), u: f.includes("U"), lo: f.filter((x) => LOWER.includes(x)).length, up: f.filter((x) => UPPER.includes(x)).length, n: f.length }; };
// solved order of the steps
const step = (i: number) => {
  const c = cls(i);
  if (c.d) return c.n === 2 ? 1 : 2; // star, white corners
  if (c.u) return 9; // last face
  if (c.n === 2 && c.lo === 2) return 3; // edges between two lower sides
  if (c.n === 3 && c.lo === 2) return 4; // corners: two lower sides + one upper
  if (c.n === 2 && c.lo === 1) return 5; // edges lower-upper
  if (c.n === 3 && c.lo === 1) return 6; // corners: one lower + two upper
  return 7; // edges between two upper sides
};
// move tables over 50 places (corners 0..19 ori mod 3, edges 20..49 mod 2)
const moveOf = (name: string) => { const t = g.moves[name]; return { p: [...t.CORNERS[0], ...t.EDGES[0].map((x) => x + C)], o: [...t.CORNERS[1], ...t.EDGES[1]] }; };
const ori = (i: number) => (i < C ? 3 : 2);

const want = +(process.argv[2] ?? 1), target = +(process.argv[3] ?? -1), faces = (process.argv[4] ?? "U,F,R,FR").split(","), depth = +(process.argv[5] ?? 5);
const kept = Array.from({ length: C + E }, (_, i) => i).filter((i) => step(i) < want || (step(i) === want && i !== target));
const moves: { name: string; face: string; p: number[]; o: number[] }[] = [];
for (const f of faces) { const m1 = moveOf(f); let cur = { p: m1.p.map((_, i) => i), o: m1.p.map(() => 0) }; for (let k = 1; k <= 4; k++) { cur = { p: m1.p.map((x) => cur.p[x]), o: m1.p.map((x, i) => (cur.o[x] + m1.o[i]) % ori(i)) }; moves.push({ name: f + (k === 1 ? "" : k === 2 ? "2" : k === 3 ? "2'" : "'"), face: f, ...cur }); } }
const best = new Map<string, string[]>();
const seq: string[] = [];
function dfs(p: number[], o: number[], last: string, d: number) {
  if (seq.length && kept.every((i) => p[i] === i && o[i] === 0)) {
    const at = p.indexOf(target), key = `${at}:${o[at]}`;
    if (at !== target || o[at] !== 0) { const cur = best.get(key); if (!cur || cur.length > seq.length) best.set(key, [...seq]); }
  }
  if (d === 0) return;
  for (const m of moves) {
    if (m.face === last) continue;
    seq.push(m.name);
    dfs(m.p.map((x) => p[x]), m.p.map((x, i) => (o[x] + m.o[i]) % ori(i)), m.face, d - 1);
    seq.pop();
  }
}
const id = Array.from({ length: C + E }, (_, i) => i);
console.log(`step ${want}, target ${target} (${facesAt(target).join("+")}), keeping ${kept.length} pieces, faces ${faces}, depth ${depth}`);
dfs(id, id.map(() => 0), "", depth);
const inv = (s: string[]) => [...s].reverse().map((m) => (m.endsWith("'") ? m.slice(0, -1) : m + "'")).join(" ");
for (const [k, s] of [...best].sort((a, b) => a[1].length - b[1].length)) { const [at, o] = k.split(":"); console.log(`piece at ${facesAt(+at).join("+")} (step ${step(+at)}) turned ${o}: ${inv(s)}`); }
