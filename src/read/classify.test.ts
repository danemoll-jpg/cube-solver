// The colour classifier on Dan's real stickers. The old corner-on photos
// (dan-01, dan-02) can't be replayed in the face scan, so their top faces
// are kept here as numbers (median colour of each top sticker; no photos
// are committed). Eye check (not yet confirmed by Dan): both are the
// "headlights" top (OLL 23) — 7 yellow, and 2 corners showing orange.
import { describe, expect, it } from "vitest";
import type { Face } from "../cube/sim";
import { canBeYellow, CLEAR_P, makeFaceClassifier, seenCentre, type Kind } from "./classify";
import type { RGB } from "./colour";

type Case = { name: string; top: RGB[]; centres: Partial<Record<Face, RGB>>; want: Face[] };
const H = (s: string) => s.split("") as Face[];

const CASES: Case[] = [
  {
    // dan-02 photo 1 (v2.1, good light, plain background): top samples were right
    name: "dan-02",
    top: [[224, 187, 6], [239, 215, 90], [244, 220, 94], [229, 187, 0], [227, 191, 0], [236, 204, 25], [255, 110, 28], [231, 193, 0], [255, 108, 3]],
    centres: { F: [51, 151, 52], R: [172, 77, 33], B: [52, 100, 132], L: [232, 57, 28] }, // B, L: real blue/red stickers from photo 2
    want: H("UUUUUURUR"),
  },
  {
    // dan-01 photo 1 (dim room, washed-out top), as the Round 2 fix sampled it
    name: "dan-01",
    top: [[214, 207, 186], [232, 227, 210], [223, 218, 179], [226, 215, 193], [212, 207, 167], [207, 204, 154], [228, 159, 148], [204, 200, 153], [230, 129, 107]],
    centres: { F: [8, 29, 19], R: [125, 56, 40], B: [11, 19, 33], L: [96, 34, 36] },
    want: H("UUUUUURUR"),
  },
];

/** dan-02 photo 2's "top": the outline was on the table (brown/grey), not the cube. */
const TABLE: RGB[] = [[137, 138, 126], [131, 106, 67], [137, 110, 74], [109, 93, 71], [124, 98, 64], [134, 83, 54], [126, 116, 103], [117, 93, 63]];

describe("colour classifier on Dan's real stickers", () => {
  for (const c of CASES)
    it(`${c.name} top: never confidently wrong`, () => {
      const cls = makeFaceClassifier({ U: c.top[4], ...c.centres });
      const max = Math.max(...c.top.map((x) => Math.max(...x)));
      let right = 0, unsure = 0;
      const wrong: string[] = [];
      c.top.forEach((x, k) => {
        const q = cls.probs(x, max);
        const best = (Object.keys(q) as Face[]).reduce((a, b) => (q[b] > q[a] ? b : a));
        const kind: Kind = cls.kind(x, max);
        const clear = kind !== "bad" && q[best] >= CLEAR_P;
        if (!clear) unsure++;
        else if (best === c.want[k]) right++;
        else wrong.push(`${k}: ${best} (want ${c.want[k]})`);
      });
      console.log(`REAL ${c.name} top: ${right}/9 read right, ${unsure} unsure (red ring), ${wrong.length} wrong ${wrong.join(" ")}`);
      expect(wrong).toEqual([]);
    });

  it("dan-02 top (good light) reads all nine", () => {
    const c = CASES[0];
    const cls = makeFaceClassifier({ U: c.top[4], ...c.centres });
    const max = Math.max(...c.top.map((x) => Math.max(...x)));
    const got = c.top.map((x) => { const q = cls.probs(x, max); return (Object.keys(q) as Face[]).reduce((a, b) => (q[b] > q[a] ? b : a)); });
    expect(got).toEqual(c.want);
  });

  it("brown or grey table is never yellow", () => {
    // in a scan of the table next to real stickers, or on its own
    for (const t of TABLE) {
      expect(canBeYellow(t, 244)).toBe(false);
      expect(seenCentre(t)).not.toBe("yellow");
      expect(seenCentre(t, 255)).not.toBe("yellow");
    }
    // the table's "middle" can't start a yellow scan
    expect(seenCentre([109, 93, 71])).not.toBe("yellow");
    const cls = makeFaceClassifier({ U: [227, 191, 0], ...CASES[0].centres });
    for (const t of TABLE) expect(cls.probs(t, 255).U).toBeLessThan(0.5);
  });

  it("real yellow middles start a yellow scan; real side middles are known", () => {
    expect(seenCentre([227, 191, 0])).toBe("yellow");
    expect(seenCentre([51, 151, 52])).toBe("green");
    expect(seenCentre([52, 100, 132])).toBe("blue");
    expect(seenCentre([172, 77, 33])).toBe("warm");
    expect(seenCentre([232, 57, 28])).toBe("warm");
    expect(seenCentre([125, 56, 40])).toBe("warm"); // dan-01, dim
  });
});
