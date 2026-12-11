// Writes src/cube/minx/<name>.json: the puzzle's pieces and moves (as cubing.js
// computes them) and its flat picture (cubing.js's own 2D net), so our pictures
// and our checks use exactly the same puzzle as the animation.
// Generated from cubing.js 0.66.1 (MPL-2.0); run: node scripts/gen-minx.mjs
import { writeFileSync } from "node:fs";
import { puzzles } from "cubing/puzzles";

async function gen(id, extraMoves) {
  const p = puzzles[id];
  const kp = await p.kpuzzle();
  const def = kp.definition;
  const orbits = def.orbits.map((o) => ({ name: o.orbitName, n: o.numPieces, ori: o.numOrientations }));
  const moves = {};
  const names = [...Object.keys(def.moves), ...extraMoves];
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
      polys.push({ id: m[1], face, fill: m[2], points: m[3].trim().split(/\s+/).map((x) => +(+x).toFixed(1)).join(" ") });
    }
    faces.push(face);
  }
  writeFileSync(`src/cube/minx/${id}.json`, JSON.stringify({ id, orbits, solved, moves, viewBox, faces, polys }));
  console.log(id, orbits, Object.keys(moves).length, "moves", polys.length, "stickers");
}
await gen("megaminx", ["x2"]);
