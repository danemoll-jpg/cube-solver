// The shape of the puzzle data files. Dan edits the data files, not this one.
import type { Mask as Mask3 } from "../cube/draw";
import type { MaskN } from "../cube/drawN";
import type { MaskP } from "../cube/drawP";
import type { MaskM } from "../cube/drawM";
import type { MaskSq1 } from "../cube/drawSq1";
import type { MaskS } from "../cube/drawS";
/** Which stickers a picture colours (3x3/2x2 masks, or big-cube masks). */
export type Mask = Mask3 | MaskN | MaskP | MaskM | MaskSq1 | MaskS;

/** How a picture is drawn: looking down at the top, looking at the bottom (cube turned over), or 3D from above. */
export type View = "ll" | "bottom" | "iso";

export interface Picture {
  /** Moves from a solved cube (yellow top, green front) that make the picture. */
  setup: string;
  view: View;
  mask: Mask;
}

export interface AlgCase {
  id: string;
  /** Small label only (e.g. "OLL 45"). Never needed to find the case. */
  label: string;
  /** One-line hint shown on the reminder card. */
  hint?: string;
  /**
   * Algorithms that solve this case, most common first. The recognition
   * picture is made by undoing the first one, so keep the first one correct.
   * Add your own as extra entries; tick "I use this" in the app.
   */
  algs: string[];
}

export type Grouping = "oll-edges" | "pll-headlights" | "f2l-place";

export interface Stage {
  id: string;
  /** Small label only (e.g. "OLL"). */
  label: string;
  /** Short plain-words name for the screen title (e.g. "Yellow top"). */
  title: string;
  /** Plain words under the stage picture: what the cube looks like. */
  looksLike: string;
  /** Plain words on the reminder card: what this step does. */
  goal: string;
  picture: Picture;
  /** Which option sets show this stage: full sets, 2-look, or both. */
  modes: ("full" | "2look")[];
  caseView?: View;
  caseMask?: Mask;
  /** Ask a "which shape?" picture question first when there are many cases. */
  grouping?: Grouping;
  tips?: string[];
  cases?: AlgCase[];
  /** The question above the case pictures (when the usual one doesn't fit). */
  ask?: string;
  /** A button on the stage's card to another part of the app (e.g. the 3x3 steps). */
  link?: { route: string; text: string };
}

export interface Puzzle {
  id: string;
  name: string;
  /** cubing.js puzzle id for animations. */
  twisty: "3x3x3" | "2x2x2" | "4x4x4" | "5x5x5" | "6x6x6" | "7x7x7" | "pyraminx" | "megaminx" | "gigaminx" | "teraminx" | "masterkilominx" | "elitekilominx" | "square1" | "square2" | "skewb";
  /** Cube unless said (the pyraminx is drawn and simulated differently). */
  shape?: "cube" | "pyraminx" | "megaminx" | "square1" | "square2" | "skewb";
  size: 2 | 3 | 4 | 5 | 6 | 7;
  method: string;
  stages: Stage[];
  /** Shown after the last stage. */
  finish: string;
  /** What the move letters mean, shown on each card (puzzles with letters of their own). */
  letters?: string;
  /** Whether this puzzle has a 2-look option for its last layer. */
  hasTwoLook: boolean;
}
