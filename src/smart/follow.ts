// Following a smart cube: keeps the cube's exact state from its strings and
// moves, and says which step it is at. The cube's state is exact, so there is
// no "Is this your cube?" check.
import { applyAlg, type State } from "../cube/sim";
import { findStep, routeFor, type Found } from "../read/stage";
import type { Mode } from "../store";
import { fromRaw, kociembaToState } from "./facelets";

/** Steps without a card of their own go to the "Your cube" screen. */
export const routeOfStep = (f: Found) => (["solved", "turn-top", "f2l-stuck"].includes(f.kind) ? "/3x3/found" : routeFor(f));

export class Follower {
  /** The cube in its own hold and names (white on top). */
  private raw: State | null = null;
  /** Moves seen since the last full string (for the record only). */
  moves = 0;

  /** A full string from the cube: replaces whatever we had. False if it isn't a real cube. */
  facelets(str: string): boolean {
    try { this.raw = kociembaToState(str); this.moves = 0; return true; } catch { return false; }
  }
  /** One turn (cube's own names). False until the first full string has come. */
  move(m: string): boolean {
    if (!this.raw) return false;
    try { this.raw = applyAlg(this.raw, m); this.moves++; return true; } catch { return false; }
  }
  get known() { return this.raw !== null; }
  /** The cube as the app holds it: yellow on top, green in front. */
  cube(): State | null { return this.raw ? fromRaw(this.raw) : null; }
  /** The next step, or null if there's no cube yet. */
  step(mode: Mode): { found: Found; route: string; cube: State } | null {
    const cube = this.cube();
    if (!cube) return null;
    try {
      const found = findStep(cube, mode);
      return { found, route: routeOfStep(found), cube };
    } catch {
      return null; // e.g. a last-layer pattern no card has (can't happen on a real cube)
    }
  }
}
