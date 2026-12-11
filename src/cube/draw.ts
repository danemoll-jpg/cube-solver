// SVG pictures of cube states. Every recognition picture in the app is drawn
// here from the alg in the data file, so a picture can never disagree with
// its alg.
import { llGrid } from "./ll";
import { faceOf, isCentre, isEdge, type Face, type Sticker, type State, type Vec } from "./sim";

export const COLOURS: Record<Face, string> = {
  U: "#ffd500", // yellow on top
  D: "#ffffff", // white on the bottom
  F: "#009b48", // green front
  B: "#0046ad", // blue back
  R: "#ff5800", // orange right
  L: "#c41e3a", // red left
};
const GREY = "#9ca3af";
const BODY = "#1f2328";

/**
 * Which stickers to colour. Everything else is grey so the eye goes to what
 * matters for that step.
 *  full: everything · cross: white cross only · f2l: bottom two layers ·
 *  f2l-pair: cross + the front-right pair · oll: top shows yellow-or-not ·
 *  eo: like oll but only edges · pll: all · pll-corners: top corners only
 */
export type Mask = "none" | "full" | "cross" | "f2l" | "f2l-pair" | "oll" | "eo" | "pll" | "pll-corners" | "layer";

function colourFor(k: Sticker, mask: Mask): string {
  const real = COLOURS[faceOf(k.homeN)];
  const h = k.home;
  const ll = h[1] === 1 && !isCentre(h);
  if (isCentre(h)) return real;
  switch (mask) {
    case "none":
      return GREY;
    case "full":
    case "pll":
      return real;
    case "cross":
      return h[1] === -1 && isEdge(h) ? real : GREY;
    case "f2l":
      return ll ? GREY : real;
    case "f2l-pair": {
      const pair = h[0] === 1 && h[2] === 1 && h[1] <= 0;
      return (h[1] === -1 && isEdge(h)) || pair ? real : GREY;
    }
    case "oll":
      return ll ? (k.homeN[1] === 1 ? COLOURS.U : GREY) : real;
    case "eo":
      return ll ? (isEdge(h) && k.homeN[1] === 1 ? COLOURS.U : GREY) : real;
    case "layer": // 2x2 white layer: only the bottom pieces coloured
      return h[1] === -1 ? real : GREY;
    case "pll-corners":
      return ll && isEdge(h) && k.homeN[1] !== 1 ? GREY : real;
  }
}

/** Top-down picture of the last layer with the side stickers around it. */
export function llSvg(s: State, size: 2 | 3, mask: Mask, px = 120): string {
  const g = llGrid(s, size);
  const S = 10, T = 3.2, gap = 0.6;
  const W = size * S + 2 * T + 2 * gap;
  const parts: string[] = [];
  const off = (i: number, N: number) => (i === 0 ? 0 : i === N - 1 ? T + gap + size * S + gap : T + gap + (i - 1) * S);
  const len = (i: number, N: number) => (i === 0 || i === N - 1 ? T : S);
  const N = size + 2;
  parts.push(`<rect x="${T + gap - 0.4}" y="${T + gap - 0.4}" width="${size * S + 0.8}" height="${size * S + 0.8}" rx="1" fill="${BODY}"/>`);
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const c = g[i][j];
      if (!c) continue;
      const k = findSticker(s, c.pos, c.n);
      const fill = colourFor(k, mask);
      const x = off(j, N), y = off(i, N), w = len(j, N), h = len(i, N);
      const inset = 0.5;
      parts.push(`<rect x="${x + inset}" y="${y + inset}" width="${w - 2 * inset}" height="${h - 2 * inset}" rx="0.9" fill="${fill}" stroke="${BODY}" stroke-width="0.35"/>`);
    }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${W}" width="${px}" height="${px}" role="img">${parts.join("")}</svg>`;
}

function findSticker(s: State, pos: Vec, n: Vec): Sticker {
  return s.find((k) => k.pos.every((v, i) => v === pos[i]) && k.n.every((v, i) => v === n[i]))!;
}

const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (v: number[]) => { const l = Math.hypot(...v); return v.map((c) => c / l); };

/** 3D-looking picture: from above-front-right ("top") or below ("bottom"). */
export function isoSvg(s: State, size: 2 | 3, mask: Mask, view: "top" | "bottom" = "top", px = 120): string {
  const d = view === "top" ? [1, 1, 1] : [1, -1, 1];
  const right = norm([1, 0, -1]);
  const up = norm(view === "top" ? [-1, 2, -1] : [1, 2, 1]);
  const P = (p: number[]) => [dot(p, right), -dot(p, up)];
  const parts: string[] = [];
  const poly = (pts: number[][], fill: string, extra = "") =>
    `<polygon points="${pts.map((p) => P(p).map((c) => c.toFixed(3)).join(",")).join(" ")}" fill="${fill}" ${extra}/>`;
  const faces: Vec[] = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
  const scale = size === 3 ? 1 : 0.75;
  const half = size === 3 ? 0.44 : 0.66;
  for (const n of faces) {
    if (dot(n, d) <= 0) continue;
    const a = n.findIndex((c) => c !== 0);
    const [b, c] = [0, 1, 2].filter((i) => i !== a);
    const quad = (cb: number, cc: number, h: number) =>
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sb, sc]) => {
        const p = [0, 0, 0];
        p[a] = n[a] * 1.5;
        p[b] = cb + sb * h;
        p[c] = cc + sc * h;
        return p;
      });
    parts.push(poly(quad(0, 0, 1.52), BODY, `stroke="${BODY}" stroke-width="0.08" stroke-linejoin="round"`));
    for (const k of s) {
      if (k.n[0] !== n[0] || k.n[1] !== n[1] || k.n[2] !== n[2]) continue;
      if (size === 2 && k.pos.some((v) => v === 0)) continue;
      parts.push(poly(quad(k.pos[b] * scale, k.pos[c] * scale, half), colourFor(k, mask), `stroke="${BODY}" stroke-width="0.03"`));
    }
  }
  const r = 1.5 * Math.sqrt(2) * 1.02;
  const vh = ((2 * 1.5 * 4) / Math.sqrt(6)) * 1.02;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-r} ${-vh / 2} ${2 * r} ${vh}" width="${px}" height="${(px * vh) / (2 * r)}" role="img">${parts.join("")}</svg>`;
}
