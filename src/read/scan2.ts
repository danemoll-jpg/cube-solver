// The live 2x2 scan's judgement of one camera frame. No middle sticker, so a
// side is taken when the four dots are clear and steady, and it isn't the
// side just taken (Dan hasn't turned the cube yet).
import { sameSide } from "./auto";
import type { RGB } from "./colour";
import { isSide, isUneven, type GridRead } from "./grid";

export interface Judgement2 { ok: boolean; clear: boolean; /** the side is there (it may be taken even with some stickers unsure, see auto.ts) */ found: boolean; same: boolean; say: string }

export function judge2(r: GridRead, last?: RGB[]): Judgement2 {
  const clear = r.cells.every((c) => c.kind !== "bad" && !isUneven(c));
  if (!isSide(r)) return { ok: false, clear, found: false, same: false, say: "Fill the square with one side of the cube." };
  if (sameSide(r.cells.map((c) => c.rgb), last, r.cells.map((c) => c.kind === "bad" || isUneven(c)))) return { ok: false, clear, found: false, same: true, say: "Got that side ✓ Now turn the cube as the words above say." };
  if (!clear) return { ok: false, clear, found: true, same: false, say: "Some stickers are hard to see (a shine, or too dark). Tilt the cube a little, or find more light." };
  return { ok: true, clear, found: true, same: false, say: "Hold still…" };
}

