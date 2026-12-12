// Skewb pictures (v6.4): each side is a middle square standing on its point with four corner triangles.
// Two ways to look at it: 3D from above or below, and "opened out": the top in the middle with the four
// sides folded out around it (front below), so every side can be seen at once.
import { COLOURS } from "./draw";
import { faceOf, isCentre, type State, type Sticker, type Vec } from "./sim";

/** full · none · layer: the white side's pieces · twist: those, and which top corner stickers are yellow ·
 *  corners: every corner and the white middle · yellow: those and the yellow middle */
export type MaskS = "full" | "none" | "layer" | "twist" | "corners" | "yellow";
const GREY = "#9ca3af", BODY = "#1f2328";

function colourFor(k: Sticker, mask: MaskS): string {
  const real = COLOURS[faceOf(k.homeN)], y = k.home[1], mid = isCentre(k.home);
  if (mask === "full" || (y === -1 && mask !== "none")) return real;
  if (mask === "none" || mask === "layer") return GREY;
  if (mask === "twist") return !mid && k.homeN[1] === 1 ? COLOURS.U : GREY;
  return !mid || (mask === "yellow" && y === 1) ? real : GREY;
}

const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** One sticker's outline on a side from -1 to 1 (u, v), a little smaller than its place. */
function outline(cu: number, cv: number): [number, number][] {
  const g = 0.05;
  if (!cu && !cv) return [[0, -1 + 2 * g], [1 - 2 * g, 0], [0, 1 - 2 * g], [-1 + 2 * g, 0]];
  return [[cu * (1 - g), cv * (1 - g)], [cu * 3 * g, cv * (1 - g)], [cu * (1 - g), cv * 3 * g]];
}
const fix = (n: number) => +n.toFixed(3) + 0;
const poly = (pts: [number, number][], fill: string) => `<polygon points="${pts.map(([x, y]) => `${fix(x)},${fix(y)}`).join(" ")}" fill="${fill}"/>`;
const svg = (x: number, y: number, w: number, h: number, px: number, label: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${fix(x)} ${fix(y)} ${fix(w)} ${fix(h)}" width="${px}" height="${Math.round((px * h) / w)}" role="img" aria-label="${label}"><g stroke="${BODY}" stroke-width="0.03" stroke-linejoin="round">${body}</g></svg>`;

/** 3D: from above ("top") or below ("bottom"), front on the left, right side on the right. */
export function isoSvgS(s: State, mask: MaskS = "full", view: "top" | "bottom" = "top", px = 120): string {
  const k = Math.SQRT1_2, u = 1 / Math.sqrt(6), v = view === "top" ? 1 : -1;
  const P = (p: number[]): [number, number] => [(p[0] - p[2]) * k, -(p[1] * 2 - v * (p[0] + p[2])) * u];
  const body = ([[0, v, 0], [1, 0, 0], [0, 0, 1]] as Vec[]).map((n) => {
    const a = n.findIndex(Boolean), [b, c] = [0, 1, 2].filter((i) => i !== a);
    const at = (pb: number, pc: number) => { const p = [0, 0, 0]; p[a] = n[a]; p[b] = pb; p[c] = pc; return P(p); };
    return poly([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], BODY) + s.filter((t) => dot(t.n, n) === 1).map((t) => poly(outline(t.pos[b], t.pos[c]).map(([x, y]) => at(x, y)), colourFor(t, mask))).join("");
  }).join("");
  const w = 2 * Math.SQRT2 + 0.1, h = 8 / Math.sqrt(6) + 0.1;
  return svg(-w / 2, -h / 2, w, h, px, "Skewb", body);
}

/** Opened out: the top in the middle, front below it, back above, left and right beside it. */
export function netSvgS(s: State, mask: MaskS = "full", px = 120): string {
  const gap = 2.14;
  const SIDES: [Vec, number, number, (p: Vec) => [number, number]][] = [
    [[0, 1, 0], 0, 0, (p) => [p[0], p[2]]],
    [[0, 0, 1], 0, gap, (p) => [p[0], -p[1]]],
    [[0, 0, -1], 0, -gap, (p) => [p[0], p[1]]],
    [[1, 0, 0], gap, 0, (p) => [-p[1], p[2]]],
    [[-1, 0, 0], -gap, 0, (p) => [p[1], p[2]]],
  ];
  const body = SIDES.map(([n, x, y, flat]) =>
    poly([[x - 1, y - 1], [x + 1, y - 1], [x + 1, y + 1], [x - 1, y + 1]], BODY) +
    s.filter((t) => dot(t.n, n) === 1).map((t) => poly(outline(...flat(t.pos)).map(([a, b]): [number, number] => [a + x, b + y]), colourFor(t, mask))).join("")).join("");
  const w = 2 * gap + 2.1;
  return svg(-w / 2, -w / 2, w, w, px, "Skewb opened out: top in the middle, front below", body);
}
