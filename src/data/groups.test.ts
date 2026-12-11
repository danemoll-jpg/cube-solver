// The home screen's groups (Round 11): every puzzle on the home screen is in exactly one group.
import { describe, expect, it } from "vitest";
import { GROUPS, groupRoute, PUZZLES } from "./index";

describe("home screen groups", () => {
  it("each puzzle is in exactly one group, and Back goes to it", () => {
    for (const p of PUZZLES) {
      expect(GROUPS.filter((g) => g.puzzles.includes(p)).length, p.id).toBe(1);
      expect(groupRoute(p.id)).toMatch(/^\/g\//);
    }
    expect(GROUPS.flatMap((g) => g.puzzles).length).toBe(PUZZLES.length);
  });
});
