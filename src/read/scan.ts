// The live scan's judgement of one camera frame: is a cube side filling the
// square, which side is it, and is it one we still need? Plain words for
// the line under the camera.
import { hsv, seenCentre, type Seen } from "./classify";

/**
 * Least saturation of a side's middle for auto-capture. Dan's real middles:
 * 0.62–1.0 in good light (dan-02), 0.65–0.72 in a dim room (dan-01); a
 * shine on a middle drops it to ~0.3–0.45 (fake glare scans).
 */
export const MIN_CENTRE_S = 0.5;
import type { RGB } from "./colour";
import type { Scans, Slot } from "./faces";
import { isSide, isUneven, type GridRead } from "./grid";

export const WORD: Record<Exclude<Seen, null>, string> = { yellow: "yellow", green: "green", blue: "blue", warm: "orange or red", white: "white" };

export interface Judgement {
  /** the slot this frame would fill, when it is good to capture */
  slot: Slot | null;
  /** the side it is, even when some stickers are unsure (it may be taken anyway, see auto.ts) */
  found: Slot | null;
  seen: Seen;
  /** all nine dots look like stickers */
  clear: boolean;
  say: string;
}

const close = (a: RGB, b: RGB, d: number) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < d;
/** Same warm side shown twice? (middle and most stickers look the same) */
function sameSide(a: RGB[], b: RGB[]) {
  return close(a[4], b[4], 45) && a.filter((c, k) => close(c, b[k], 60)).length >= 8;
}

export function judge(r: GridRead, have: Scans, wantSlot?: Slot): Judgement {
  const seen = seenCentre(r.cells[4].rgb, Math.max(...r.cells.map((c) => Math.max(...c.rgb))));
  const clear = r.cells.every((c) => c.kind !== "bad" && !isUneven(c));
  const no = (say: string): Judgement => ({ slot: null, found: null, seen, clear, say });
  if (!isSide(r) || !seen) return no("Fill the square with one side of the cube.");
  const samples = r.cells.map((c) => c.rgb);
  let slot: Slot | null;
  if (wantSlot) {
    // scanning one side again: it must be that side
    const ok = wantSlot === "yellow" ? seen === "yellow" : wantSlot.startsWith("warm") ? seen === "warm" : seen === wantSlot;
    if (!ok) return no(`That's the ${WORD[seen]} side. Show me the side with the red rings.`);
    slot = wantSlot;
  } else if (!have.yellow) {
    if (seen !== "yellow") return no(`That's the ${WORD[seen]} side. Show me the <b>yellow</b> side first.`);
    slot = "yellow";
  } else {
    if (seen === "yellow") return no("I have the yellow side. Now turn the cube so a side faces you, yellow on top.");
    if (seen === "white") return no("That's the bottom (white). Keep <b>yellow on top</b> and show me a side.");
    if (seen === "warm") {
      const prev = [have.warmA, have.warmB].filter(Boolean);
      if (prev.some((p) => sameSide(p!.samples, samples))) return no("I already have that side. Turn the cube to one I haven't seen.");
      slot = !have.warmA ? "warmA" : !have.warmB ? "warmB" : null;
      if (!slot) return no("I have both the orange and red sides. Show me one I haven't seen.");
    } else {
      slot = seen;
      if (have[slot]) return no(`I already have the ${WORD[seen]} side. Turn the cube to one I haven't seen.`);
    }
  }
  // the middle is the colour reference for its whole side: it must be clearly coloured (no shine)
  if (hsv(r.cells[4].rgb).s < MIN_CENTRE_S) return { slot: null, found: null, seen, clear, say: `The middle looks pale or shiny. Tilt the cube a little.` };
  if (!clear) return { slot: null, found: isUneven(r.cells[4]) ? null : slot, seen, clear, say: "Some stickers are hard to see (a shine, or too dark). Tilt the cube a little, or find more light." };
  return { slot, found: slot, seen, clear, say: `I see ${WORD[seen]} — hold still…` };
}
