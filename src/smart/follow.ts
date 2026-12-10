// Following a smart cube: keeps the cube's exact state from its strings and
// moves, and says which step it is at. The cube's state is exact, so there is
// no "Is this your cube?" check.
import { applyAlg, type State } from "../cube/sim";
import { findStep, routeFor, type Found } from "../read/stage";
import type { Mode } from "../store";
import { fromRaw, kociembaToState, stateToKociemba } from "./facelets";

/** Steps without a card of their own go to the "Your cube" screen. */
export const routeOfStep = (f: Found) => (["solved", "turn-top", "f2l-stuck"].includes(f.kind) ? "/3x3/found" : routeFor(f));

export class Follower {
  /** The cube in its own hold and names (white on top). */
  private raw: State | null = null;
  /** Moves applied since the last full string (the screen waits for the cube's own string to confirm them). */
  moves = 0;
  /**
   * The cube numbers every change (0–255, round and round). This is the number of the
   * last change already in `raw`, so a turn the cube's string already includes isn't
   * applied twice (a string can arrive before the turn's own message).
   */
  private serial: number | null = null;

  /** A full string from the cube: replaces whatever we had (the cube is always right). False if it isn't a real cube. */
  facelets(str: string, serial?: number): boolean {
    try { this.raw = kociembaToState(str); } catch { return false; }
    this.moves = 0;
    this.serial = serial ?? null;
    return true;
  }
  /**
   * One turn (cube's own names). "skip" if the cube's last string already had it;
   * false until the first full string has come, or if it can't be read.
   */
  move(m: string, serial?: number): boolean | "skip" {
    if (!this.raw) return false;
    if (serial !== undefined && this.serial !== null) {
      const ahead = (serial - this.serial) & 0xff;
      if (ahead === 0 || ahead > 128) return "skip"; // already in the state
    }
    try { this.raw = applyAlg(this.raw, m); } catch { return false; }
    this.moves++;
    if (serial !== undefined) this.serial = serial;
    return true;
  }
  get known() { return this.raw !== null; }
  /** The followed cube as the cube's own string (to compare with what the cube says). */
  rawString(): string | null { return this.raw ? stateToKociemba(this.raw) : null; }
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
