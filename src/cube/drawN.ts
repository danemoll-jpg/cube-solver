// SVG pictures of big cubes (4x4–7x7), drawn from the big-cube simulator.
// Same look as draw.ts: our own colours, grey for what doesn't matter yet.
import { COLOURS } from "./draw";
import { faceOfN, kindN, type StateN, type StickerN } from "./simN";

const GREY = "#9ca3af";
const BODY = "#1f2328";

/**
 * full: everything · centres: only centre stickers · edges: centres and
 * edges (corners grey) · oll: top shows yellow-or-not, the rest real.
 */
/** v5.3 progress masks: none (only fixed middles), ud (white + yellow middles), ud3 (those + 3 white cross edges: left, back, right), c3 (all middles + those 3), cc (all middles + the whole white cross). */
export type MaskN = "full" | "centres" | "edges" | "oll" | "none" | "ud" | "ud3" | "c3" | "cc";

function colourOf(k: StickerN, N: number, mask: MaskN): string {
  const real = COLOURS[faceOfN(k.homeN)];
  const kind = kindN(k.home, N);
  const M = N - 1, h = k.home;
  const fixed = kind === "centre" && h.filter((v) => v === 0).length === 2; // the 5x5/7x7's fixed middle
  const udCentre = kind === "centre" && k.homeN[1] !== 0;
  const crossEdge = (sides: string) => kind === "edge" && h[1] === -M && ((sides.includes("L") && h[0] === -M) || (sides.includes("R") && h[0] === M) || (sides.includes("B") && h[2] === -M) || (sides.includes("F") && h[2] === M));
  switch (mask) {
    case "none": return fixed ? real : GREY;
    case "ud": return fixed || udCentre ? real : GREY;
    case "ud3": return fixed || udCentre || crossEdge("LBR") ? real : GREY;
    case "c3": return kind === "centre" || crossEdge("LBR") ? real : GREY;
    case "cc": return kind === "centre" || crossEdge("LBRF") ? real : GREY;
    case "full": return real;
    case "centres": return kind === "centre" ? real : GREY;
    case "edges": return kind === "corner" ? GREY : real;
    case "oll": {
      const top = k.home[1] === N - 1; // a last-layer piece
      return top ? (k.homeN[1] === 1 ? COLOURS.U : GREY) : real;
    }
  }
}

const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (v: number[]) => { const l = Math.hypot(...v); return v.map((c) => c / l); };

/** 3D-looking picture from above-front-right. */
export function isoSvgN(s: StateN, N: number, mask: MaskN, px = 120): string {
  const d = [1, 1, 1];
  const right = norm([1, 0, -1]), up = norm([-1, 2, -1]);
  const P = (p: number[]) => [dot(p, right), -dot(p, up)];
  const parts: string[] = [];
  const poly = (pts: number[][], fill: string, extra = "") =>
    `<polygon points="${pts.map((p) => P(p).map((c) => c.toFixed(3)).join(",")).join(" ")}" fill="${fill}" ${extra}/>`;
  const H = N; // half size in our half-step units
  for (const n of [[0, 1, 0], [1, 0, 0], [0, 0, 1]]) {
    if (dot(n, d) <= 0) continue;
    const a = n.findIndex((c) => c !== 0);
    const [b, c] = [0, 1, 2].filter((i) => i !== a);
    const quad = (cb: number, cc: number, h: number) =>
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sb, sc]) => { const p = [0, 0, 0]; p[a] = n[a] * H; p[b] = cb + sb * h; p[c] = cc + sc * h; return p; });
    parts.push(poly(quad(0, 0, H + 0.04), BODY, `stroke="${BODY}" stroke-width="${0.06 * N}" stroke-linejoin="round"`));
    for (const k of s) {
      if (k.n[0] !== n[0] || k.n[1] !== n[1] || k.n[2] !== n[2]) continue;
      parts.push(poly(quad(k.pos[b], k.pos[c], 0.86), colourOf(k, N, mask), `stroke="${BODY}" stroke-width="${0.02 * N}"`));
    }
  }
  const r = H * Math.sqrt(2) * 1.03, vh = ((2 * H * 4) / Math.sqrt(6)) * 1.03;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-r} ${-vh / 2} ${2 * r} ${vh}" width="${px}" height="${(px * vh) / (2 * r)}" role="img">${parts.join("")}</svg>`;
}

/** Looking down at the top, with the top row of each side around it (like llSvg). */
export function llSvgN(s: StateN, N: number, mask: MaskN, px = 120): string {
  const M = N - 1, S = 10, T = 3.2, gap = 0.6;
  const W = N * S + 2 * T + 2 * gap;
  const at = (pos: number[], n: number[]) => s.find((k) => k.pos.every((v, i) => v === pos[i]) && k.n.every((v, i) => v === n[i]))!;
  const parts: string[] = [`<rect x="${T + gap - 0.4}" y="${T + gap - 0.4}" width="${N * S + 0.8}" height="${N * S + 0.8}" rx="1" fill="${BODY}"/>`];
  const cell = (x: number, y: number, w: number, h: number, k: StickerN) =>
    parts.push(`<rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" rx="0.9" fill="${colourOf(k, N, mask)}" stroke="${BODY}" stroke-width="0.35"/>`);
  const o = T + gap;
  for (let i = 0; i < N; i++) {
    const c = -M + 2 * i;
    for (let j = 0; j < N; j++) cell(o + j * S, o + i * S, S, S, at([-M + 2 * j, M, c], [0, 1, 0])); // top: rows back→front
    cell(o + i * S, 0, S, T, at([c, M, -M], [0, 0, -1])); // back
    cell(o + i * S, o + N * S + gap, S, T, at([c, M, M], [0, 0, 1])); // front
    cell(0, o + i * S, T, S, at([-M, M, c], [-1, 0, 0])); // left
    cell(o + N * S + gap, o + i * S, T, S, at([M, M, c], [1, 0, 0])); // right
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${W}" width="${px}" height="${px}" role="img">${parts.join("")}</svg>`;
}
