// Megaminx pictures (Round 9): cubing.js's own flat picture of the puzzle (the
// same one its 2D view uses), coloured from our simulator. The top (grey) face
// is the middle of the left flower; the white face the middle of the right one.
import { coloursM, geoOf, stepOfPlace, type MState } from "./minx";

/** "full"; "mK": only the pieces of steps 1..K in colour (megaminx); "o:A,B": only those kinds of pieces (bigger ones). */
export type MaskM = "full" | `m${number}` | `o:${string}`;
const DARK = "#334155";

export function netSvgM(s: MState, mask: MaskM = "full", px = 200, puzzle = "megaminx"): string {
  const g = geoOf(puzzle);
  const col = coloursM(s, puzzle);
  const upto = mask === "full" || mask.startsWith("o:") ? 99 : +mask.slice(1);
  const kinds = mask.startsWith("o:") ? new Set(mask.slice(2).split(",")) : null;
  const [, , w, h] = g.viewBox.split(" ").map(Number);
  const polys = g.polys.map((p) => {
    const m = p.id.match(/^(\w+)-l(\d+)-/)!;
    const fixed = g.orbits.find((o) => o.name === m[1])!.n === 12 && m[1].startsWith("CENTERS");
    const show = kinds ? fixed || kinds.has(m[1]) : stepOfPlace(m[1], +m[2]) <= upto;
    return `<polygon points="${p.points}" fill="${show ? col.get(p.id) : DARK}"/>`;
  }).join("");
  return `<svg viewBox="0 0 ${w} ${h}" width="${px}" height="${Math.round((px * h) / w)}" class="pic" role="img" aria-label="megaminx picture"><g stroke="#111" stroke-width="2" stroke-linejoin="round">${polys}</g></svg>`;
}
