// The shape of the puzzle data files. Dan edits the data files, not this one.
import type { Mask } from "../cube/draw";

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
}

export interface Puzzle {
  id: string;
  name: string;
  /** cubing.js puzzle id for animations. */
  twisty: "3x3x3" | "2x2x2";
  size: 2 | 3;
  method: string;
  stages: Stage[];
  /** Shown after the last stage. */
  finish: string;
  /** Whether this puzzle has a 2-look option for its last layer. */
  hasTwoLook: boolean;
}
