// Reading Dan's real photos (kept out of tsc: it reads files with node:fs).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { describe, expect, it } from "vitest";
import { readPhotos } from "../src/read/index";
import { findStep, routeFor } from "../src/read/stage";

/**
 * Real photos: every test-photos/<name>/ with 1.rgba + 2.rgba (made by
 * `npm run photos:decode` from 1.jpg/2.jpg). expected.txt (if filled in)
 * holds the right step. Skipped when there are none (photos are never committed).
 */
const PHOTOS = "test-photos";
const realSets = existsSync(PHOTOS)
  ? readdirSync(PHOTOS, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => join(PHOTOS, d.name)).filter((d) => existsSync(join(d, "1.rgba")) && existsSync(join(d, "2.rgba")))
  : [];
/**
 * dan-01 before Dan has written expected.txt: what Claude read off the photos
 * by eye (first two layers done, top = "headlights", two corners showing their
 * yellow on the orange side). Dan's expected.txt wins once it's filled in.
 */
const EYE_CHECK: Record<string, string> = { "dan-01": "/3x3/oll/c/oll-23" };

describe.skipIf(!realSets.length)("reading real photos", () => {
  it("never confidently wrong", () => {
    const rows: string[] = [];
    let right = 0, known = 0, unclear = 0, confWrong = 0;
    for (const d of realSets) {
      const name = basename(d);
      const load = (n: number) => {
        const data = new Uint8Array(readFileSync(join(d, `${n}.rgba`)));
        const w = Math.round(Math.sqrt(data.length / 4));
        return { width: w, height: w, data };
      };
      const r = readPhotos(load(1), load(2));
      const file = existsSync(join(d, "expected.txt")) ? readFileSync(join(d, "expected.txt"), "utf8").trim() : "";
      const expected = file || EYE_CHECK[name] || "";
      let got = "?";
      try { const f = findStep(r.fit.state); got = ["solved", "turn-top", "f2l-stuck"].includes(f.kind) ? `/3x3/found (${f.kind})` : routeFor(f); } catch { got = "no step"; }
      if (r.problem === "unclear") unclear++;
      if (expected) {
        known++;
        if (!r.problem && got === expected) right++;
        if (!r.problem && got !== expected) confWrong++;
      }
      rows.push(`  ${name}: ${r.problem ?? "read"} → ${got}${expected ? ` (expected ${expected}${file ? "" : ", eye check"})` : ""}; fit ${r.alignScores.map((x) => x.toFixed(3)).join(" / ")}`);
    }
    console.log(`REAL photos: ${right}/${known} right step, ${unclear}/${realSets.length} "couldn't see clearly", ${confWrong} confidently wrong\n${rows.join("\n")}`);
    expect(confWrong).toBe(0);
  }, 120_000);
});
