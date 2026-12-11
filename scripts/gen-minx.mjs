// Writes src/cube/minx/<name>.json: the puzzle's pieces and moves (as cubing.js
// computes them) and its flat picture (cubing.js's own 2D net), so our pictures
// and our checks use exactly the same puzzle as the animation.
// Generated from cubing.js 0.66.1 (MPL-2.0); run: node scripts/gen-minx.mjs
import { writeFileSync } from "node:fs";
import { puzzles } from "cubing/puzzles";
import { KPuzzle } from "cubing/kpuzzle";
import { getPuzzleGeometryByDesc } from "cubing/puzzle-geometry";

async function gen(id, extraMoves, desc, from = id, drop = []) {
  // named cubing.js puzzles, or a puzzle-geometry description (what the animation is given)
  const pg = desc && getPuzzleGeometryByDesc(desc, { allMoves: true });
  const p = desc ? { svg: async () => pg.generatesvg(800, 500, 10, false) } : puzzles[from];
  const kp = desc ? new KPuzzle(pg.getKPuzzleDefinition(true)) : await p.kpuzzle();
  const def = kp.definition;
  const orbits = def.orbits.filter((o) => !drop.includes(o.orbitName)).map((o) => ({ name: o.orbitName, n: o.numPieces, ori: o.numOrientations }));
  const moves = {};
  const names = [...Object.keys(def.moves).filter((m) => !m.includes("_")), ...extraMoves];
  for (const m of names) {
    const t = kp.algToTransformation(m).transformationData;
    moves[m] = Object.fromEntries(orbits.map((o) => [o.name, [t[o.name].permutation, t[o.name].orientationDelta]]));
  }
  const solved = Object.fromEntries(orbits.map((o) => [o.name, [def.defaultPattern[o.name].pieces, def.defaultPattern[o.name].orientation]]));
  const svg = await p.svg();
  const viewBox = svg.match(/viewBox="([^"]+)"/)[1];
  const faces = [];
  const polys = [];
  for (const g of svg.split("<g>").slice(1)) {
    const face = g.match(/<title>([^<]+)/)[1];
    for (const m of g.matchAll(/<polygon id="([^"]+)"[^>]*fill: (#[0-9a-fA-F]+)[^>]*points="([^"]+)"/g)) {
      if (drop.includes(m[1].split("-")[0])) continue;
      polys.push({ id: m[1], face, fill: m[2], points: m[3].trim().split(/\s+/).map((x) => +(+x).toFixed(1)).join(" ") });
    }
    faces.push(face);
  }
  writeFileSync(process.env.OUT ?? `src/cube/minx/${id}.json`, JSON.stringify({ id, desc: desc ?? null, orbits, solved, moves, viewBox, faces, polys }));
  console.log(id, orbits, Object.keys(moves).length, "moves", polys.length, "stickers");
}
const only = process.argv[2];
// Master / Elite Kilominx = Gigaminx / Teraminx without the middle piece of each edge (Dan's
// photos 2026-12-11: 4 and 6 stickers along an edge, fixed middle cap): the same puzzle with
// that orbit left out, like cubing.js's own Kilominx is its Megaminx without edges.
const ALL = [["megaminx", ["x2"]], ["masterkilominx", [], undefined, "gigaminx", ["EDGES2"]], ["gigaminx", []], ["elitekilominx", [], "d f 0.64 f 0.76 f 0.88", "teraminx", ["EDGES3"]], ["teraminx", [], "d f 0.64 f 0.76 f 0.88"]];
// DESC="d f 0 f 0.88" OUT=file.json: try another cut depth
for (const [id, extra, desc, from, drop] of ALL) if (!only || only === id) await gen(id, extra, process.env.DESC ?? desc, from, drop);
