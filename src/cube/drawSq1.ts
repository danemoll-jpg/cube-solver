// Square-1 pictures (Round 10): the top layer seen from above and the bottom
// layer seen through the top (both with the front towards you), the cut line
// dashed, and the middle layer as a bar under them (its front colours).
import { isCorner, MID, PIECE, pieceOf, type Sq1 } from "./sq1";

const COL: Record<string, string> = { Y: "#facc15", W: "#ffffff", R: "#dc2626", B: "#2563eb", O: "#f97316", G: "#16a34a" };
const GREY = "#9aa0a6";
/** "full"; "nomid": all but the middle layer; "shape": only the shape (all grey); "ud": only yellow/white;
 *  "cud": only the corners' yellow/white; "corners": corners in colour, edges yellow/white only. */
export type MaskSq1 = "full" | "nomid" | "shape" | "ud" | "cud" | "corners";

const rad = (d: number) => (d * Math.PI) / 180;
const hit = (deg: number, r: number): [number, number] => {
  const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)), t = r / Math.max(Math.abs(c), Math.abs(s));
  return [c * t, s * t];
};
/** The 30° wedge between angles a < b (screen degrees, y down), cut to a square of half-size r. */
function wedge(a: number, b: number, r: number): [number, number][] {
  const pts: [number, number][] = [[0, 0], hit(a, r)];
  for (let c = 45; c < 45 + 720; c += 90) if (c > a + 1e-6 && c < b - 1e-6) pts.push(hit(c, r));
  pts.push(hit(b, r));
  return pts;
}
/** Screen angles of wedge i (0–23). */
export function wedgeAngles(i: number): [number, number] {
  if (i < 12) return [105 + 30 * i, 135 + 30 * i];
  const k = i - 12;
  return [75 - 30 * k, 105 - 30 * k];
}

const poly = (pts: [number, number][], dx: number, fill: string, extra = "") =>
  `<polygon points="${pts.map(([x, y]) => `${(x + dx).toFixed(3)},${y.toFixed(3)}`).join(" ")}" fill="${fill}" stroke="${fill}" stroke-width="0.015" stroke-linejoin="round"${extra}/>`; // the stroke hides seams between the halves of a corner

/** sq2: a Square-2 (every corner cut in half: a line between every two pieces). */
export function netSvgSq1(s: Sq1, mask: MaskSq1 = "full", px = 160, sq2 = false): string {
  const out: string[] = [];
  const side = (code: number) => PIECE[pieceOf(code)].sides[isCorner(code) ? code & 1 : 0];
  for (const [layer, dx] of [[0, -1.25], [12, 1.25]] as const) {
    out.push(poly(wedge(45, 405, 1.04), dx, "#1f2328"));
    for (let i = layer; i < layer + 12; i++) {
      const [a, b] = wedgeAngles(i), code = s.w[i];
      const ud = PIECE[pieceOf(code)].ud;
      const top = mask === "shape" || (mask === "cud" && !isCorner(code)) ? GREY : COL[ud];
      const sd = mask === "full" || mask === "nomid" || (mask === "corners" && isCorner(code)) ? COL[side(code)] : GREY;
      out.push(poly(wedge(a, b, 1), dx, sd), poly(wedge(a, b, 0.74), dx, top));
    }
    // piece outlines: a line where the next wedge is another piece
    for (let i = layer; i < layer + 12; i++) {
      const j = i === layer + 11 ? layer : i + 1;
      const [, b] = wedgeAngles(i);
      const edgeAngle = layer === 0 ? b : wedgeAngles(i)[0];
      const same = !sq2 && isCorner(s.w[i]) && isCorner(s.w[j]) && s.w[i] >> 1 === s.w[j] >> 1;
      if (same) continue;
      const [x, y] = hit(edgeAngle, 1);
      out.push(`<line x1="${dx}" y1="0" x2="${(x + dx).toFixed(3)}" y2="${y.toFixed(3)}" stroke="#1f2328" stroke-width="0.05"/>`);
    }
    // the cut
    const [x1, y1] = hit(105, 1.12), [x2, y2] = hit(285, 1.12);
    out.push(`<line x1="${(x1 + dx).toFixed(3)}" y1="${y1.toFixed(3)}" x2="${(x2 + dx).toFixed(3)}" y2="${y2.toFixed(3)}" stroke="#1f2328" stroke-width="0.035" stroke-dasharray="0.09 0.07"/>`);
  }
  // middle layer, front view: left half, right half
  const midR = mask === "full" ? COL[s.mid ? MID.back : MID.front] : GREY, midL = mask === "full" ? COL[MID.front] : GREY;
  out.push(`<rect x="-1" y="1.35" width="0.94" height="0.22" fill="${midL}" stroke="#1f2328" stroke-width="0.04"/>`);
  out.push(`<rect x="-0.06" y="1.35" width="1.06" height="0.22" fill="${midR}" stroke="#1f2328" stroke-width="0.04"/>`);
  const W = 5.1, H = 2.9;
  return `<svg class="sq1" viewBox="-2.55 -1.2 ${W} ${H}" width="${px}" height="${Math.round((px * H) / W)}" role="img" aria-label="${sq2 ? "Square-2" : "Square-1"}: top layer, bottom layer seen through the top, middle layer">${out.join("")}</svg>`;
}
