// The live 2x2 scan's judgement of one camera frame. No middle sticker, so a
// side is taken when the four dots are clear and steady, and it isn't the
// side just taken (Dan hasn't turned the cube yet).
import type { RGB } from "./colour";
import { isUneven, MAX_GRID_SCORE, type GridRead } from "./grid";

export interface Judgement2 { ok: boolean; clear: boolean; say: string }

const close = (a: RGB, b: RGB, d: number) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < d;
/** The same side still in view (all four stickers look the same as the last capture). */
export const sameAsLast = (a: RGB[], last?: RGB[]) => !!last && a.every((c, k) => close(c, last[k], 70));

export function judge2(r: GridRead, last?: RGB[]): Judgement2 {
  const clear = r.cells.every((c) => c.kind !== "bad" && !isUneven(c));
  if (r.score > MAX_GRID_SCORE) return { ok: false, clear, say: "Fill the square with one side of the cube." };
  if (sameAsLast(r.cells.map((c) => c.rgb), last)) return { ok: false, clear, say: "Got that side ✓ Now turn the cube as the words above say." };
  if (!clear) return { ok: false, clear, say: "Some stickers are hard to see (a shine, or too dark). Tilt the cube a little, or find more light." };
  return { ok: true, clear, say: "Hold still…" };
}

