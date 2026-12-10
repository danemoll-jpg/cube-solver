// Test helper: mid-solve cubes with a known answer (not used by the app).
import { applyAlg, caseState, invertAlg, reHold, solved, turnAndRename, type State } from "../cube/sim";
import { cube3 } from "../data/cube3";
import { rng } from "./synthface";

export const cases = (id: string) => cube3.stages.find((s) => s.id === id)!.cases!;
const AUF = ["", "U", "U2", "U'"];
const Y = ["", "y", "y2", "y'"];

/** Mid-solve cubes with a known answer, held yellow-top green-front. */
export function testCubes(seed: number, every = 1): { name: string; s: State }[] {
  const R = rng(seed);
  const pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
  const out: { name: string; s: State }[] = [];
  cases("oll").forEach((c, i) => i % every === 0 && out.push({ name: c.id, s: applyAlg(caseState(c.algs[0]), pick(AUF)) }));
  cases("pll").forEach((c, i) => i % every === 0 && out.push({ name: c.id, s: applyAlg(caseState(c.algs[0], pick(AUF)), pick(AUF)) }));
  cases("f2l").forEach((c, i) => {
    if (i % every) return;
    let s = turnAndRename(caseState(c.algs[0]), pick(Y));
    // sometimes leave a second slot empty too
    if (R() < 0.4) s = turnAndRename(applyAlg(turnAndRename(s, "y2"), invertAlg("R U R'")), "y2");
    out.push({ name: c.id, s });
  });
  for (let i = 0; i < Math.max(1, 6 / every); i++) {
    const moves = Array.from({ length: 20 }, () => pick(["R", "L", "U", "D", "F", "B"]) + pick(["", "'", "2"])).join(" ");
    out.push({ name: "scrambled", s: applyAlg(solved(), moves) });
  }
  out.push({ name: "solved", s: solved() }, { name: "top-off", s: applyAlg(solved(), "U'") });
  return out.map((c) => ({ ...c, s: reHold(c.s) }));
}
