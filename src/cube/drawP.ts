// Pyraminx pictures (Round 7): the pyramid opened out flat. The front side
// in the middle (point up), the left and right sides folded out beside it,
// the bottom side below. Same colours as the animation: front green, left
// red, right blue, bottom yellow.
import { kindP, pieceOfP, sideTriangles, SIDE_CORNERS, type Corner, type PState, type Side } from "./pyra";

export const PCOLOURS: Record<Side, string> = { F: "#16a34a", L: "#dc2626", R: "#2563eb", D: "#facc15" };
const GREY = "#9aa0a6";
/** Which stickers are coloured: all, only the tips, tips + middles, those + centres, or tips + middles + the bottom layer. */
export type MaskP = "full" | "tips" | "middles" | "centres" | "bottom";

const H = Math.sqrt(3);
// where each corner lands in the flat picture, per side (in units of one side's width = 2)
const AT: Record<Side, Partial<Record<Corner, [number, number]>>> = {
  F: { U: [0, 0], L: [-1, H], R: [1, H] },
  L: { U: [0, 0], B: [-2, 0], L: [-1, H] },
  R: { U: [0, 0], R: [1, H], B: [2, 0] },
  D: { R: [1, H], L: [-1, H], B: [0, 2 * H] },
};

function shown(s: PState, N: number, mask: MaskP): (pos: string, side: Side) => string {
  const col = new Map(s.map((k) => [`${k.pos.join()}|${k.side}`, k.home]));
  return (pos, side) => {
    const p = pos.split(",").map(Number) as [number, number, number];
    const kind = kindP(p, N);
    const keep = mask === "full" || kind === "tip" || (mask !== "tips" && kind === "middle") || (mask === "centres" && kind === "centre") || (mask === "bottom" && pieceOfP(p, N)[0] === String(N));
    return keep ? PCOLOURS[col.get(`${pos}|${side}`)!] : GREY;
  };
}

export function netSvgP(s: PState, N: number, mask: MaskP = "full", px = 120): string {
  const colourOf = shown(s, N, mask);
  const gap = 0.07;
  const polys: string[] = [];
  for (const side of ["F", "L", "R", "D"] as Side[]) {
    const cs = SIDE_CORNERS[side].map((c) => AT[side][c]!);
    for (const t of sideTriangles(side, N)) {
      const pts = t.bary.map(([a, b, c]) => [0, 1].map((k) => (a * cs[0][k] + b * cs[1][k] + c * cs[2][k]) / N));
      const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
      const shrink = pts.map(([x, y]) => [cx + (x - cx) * (1 - gap * 3 / N), cy + (y - cy) * (1 - gap * 3 / N)]);
      polys.push(`<polygon points="${shrink.map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).join(" ")}" fill="${colourOf(t.pos.join(), side)}" stroke="#1f2328" stroke-width="${(0.05 / Math.sqrt(N / 3)).toFixed(3)}" stroke-linejoin="round"/>`);
    }
  }
  const W = 4.4, Ht = 2 * H + 0.4;
  return `<svg class="pyra" viewBox="-2.2 -0.2 ${W} ${Ht.toFixed(3)}" width="${px}" height="${Math.round((px * Ht) / W)}" role="img" aria-label="Pyraminx opened out flat">${polys.join("")}</svg>`;
}
