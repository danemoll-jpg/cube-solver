// The 45 stickers we can see (all but the white bottom), numbered 0–44:
// yellow top, then the green, orange, blue and red sides, 9 each. The face
// scan (faces.ts) maps each camera cell to one of these.
import type { Vec } from "../cube/sim";

export interface Facelet {
  /** index 0..44 */
  i: number;
  pos: Vec; // cubie position in the standard hold (yellow up, green front)
  n: Vec; // outward normal in the standard hold
}

const FACES: Vec[] = [[0, 1, 0], [0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]]; // U F R B L

/** The 45 stickers we can see (everything but the bottom). Order: U, F, R, B, L; 9 each. */
export const FACELETS: Facelet[] = (() => {
  const out: Facelet[] = [];
  for (const n of FACES) {
    const a = n.findIndex((c) => c !== 0);
    const [b, c] = [0, 1, 2].filter((k) => k !== a);
    for (let j = -1; j <= 1; j++)
      for (let k = -1; k <= 1; k++) {
        const pos = [0, 0, 0] as Vec;
        pos[a] = n[a];
        pos[b] = j;
        pos[c] = k;
        out.push({ i: out.length, pos, n });
      }
  }
  return out;
})();

export const CENTRE_INDEX = { U: 4, F: 13, R: 22, B: 31, L: 40 } as const;
