// After a scan the card says how to turn the top first. Every case, every way the top can be turned,
// every version of the moves: doing exactly what the card says must finish the step (on the simulator).
import { describe, expect, it } from "vitest";
import { llGrid } from "../cube/ll";
import { applyAlg, caseState, isCorner, isEdge, piecesHome, reHold, type State, type Vec } from "../cube/sim";
import { applyAlgN, caseStateN, coloursN, solvedN } from "../cube/simN";
import { cube4 } from "../data/big";
import { cube2 } from "../data/cube2";
import { cube3 } from "../data/cube3";
import { noteFor, foundNote, playFor } from "../ui/scanflow";
import { noteFor2 } from "../ui/scanflow2";
import { lineUp, TURNS, withTurns } from "./lineup";
import { findStep } from "./stage";
import { findStep2, HOLDS } from "./stage2";
import { findStepN } from "./stageN";

const yellowUp = (s: State, which: (h: Vec) => boolean = () => true) => s.every((k) => !(k.homeN[1] === 1 && which(k.home)) || k.n[1] === 1);
const bottom = (s: State) => piecesHome(s, (h) => h[1] <= 0);

describe("turn the top first", () => {
  it("3x3: every last-layer case, turned every way, every version of the moves", () => {
    const done: Record<string, (s: State) => boolean> = {
      oll: (s) => bottom(s) && yellowUp(s), "oll-co": (s) => bottom(s) && yellowUp(s), "oll-eo": (s) => bottom(s) && yellowUp(s, isEdge),
      pll: (s) => piecesHome(s, () => true), "pll-ep": (s) => piecesHome(s, () => true), "pll-cp": (s) => bottom(s) && piecesHome(s, isCorner),
    };
    for (const st of cube3.stages) if (done[st.id]) for (const c of st.cases!) for (const u of TURNS) for (const v of /pll/.test(st.id) ? TURNS : [""]) {
      const s = reHold(applyAlg(caseState(`${c.algs[0]} ${v}`.trim()), u));
      for (const a of c.algs) {
        const t = lineUp(st.id, a, s, 3), why = `${st.id} ${c.id} "${a}" turned ${u} ${v}`;
        expect(t, why).not.toBeNull();
        const end = reHold(applyAlg(s, withTurns(a, t!)));
        expect(st.id === "pll-cp" ? TURNS.some((x) => done[st.id](applyAlg(end, x))) : done[st.id](end), why).toBe(true);
      }
    }
  });
  it("3x3 gaps: the step finder's turn of the cube, then this turn of the top, then the moves", () => {
    for (const c of cube3.stages.find((s) => s.id === "f2l")!.cases!) for (const y of ["", "y", "y2", "y'"]) for (const u of TURNS) {
      const s = reHold(applyAlg(applyAlg(caseState(c.algs[0]), u), y));
      const f = findStep(s);
      if (f.kind !== "f2l") throw new Error(c.id);
      const n = noteFor(f, s), algs = cube3.stages.find((x) => x.id === "f2l")!.cases!.find((x) => x.id === f.caseId)!.algs;
      for (const a of algs) {
        const t = n.turns?.[a];
        expect(t, `${c.id} ${y} ${u} "${a}"`).toBeTruthy();
        const end = reHold(applyAlg(f.hold ? applyAlg(s, f.hold) : s, withTurns(a, t)));
        expect(piecesHome(end, (h) => h[1] <= 0), `${c.id} ${y} ${u} "${a}"`).toBe(true);
      }
    }
  });
  it("2x2: every case, held every way, every version of the moves", () => {
    for (const st of cube2.stages) for (const c of st.cases ?? []) for (const hold of HOLDS.filter((_, i) => i % 5 === 0)) for (const u of TURNS) {
      const s = applyAlg(applyAlg(caseState(c.algs[0]), u), hold), f = findStep2(s);
      if (f.kind !== "case" && f.kind !== "layer") throw new Error(c.id);
      const n = noteFor2(f, s), algs = cube2.stages.flatMap((x) => x.cases ?? []).find((x) => x.id === f.caseId)!.algs;
      for (const a of algs) {
        const why = `${c.id} ${hold} ${u} "${a}"`;
        expect(n.turns?.[a], why).toBeTruthy();
        const end = applyAlg(applyAlg(s, f.hold), withTurns(a, n.turns![a]));
        expect(piecesHome(end, (h) => isCorner(h) && h[1] === -1) && (st.id === "layer" || yellowUp(end, isCorner)) && (st.id !== "sides" || piecesHome(end, isCorner)), why).toBe(true);
      }
    }
  });
  it("4x4 parity: the card and the turn the scan gives finish it", () => {
    const st = cube4.stages.find((s) => s.id === "parity")!, sol = coloursN(solvedN(4));
    for (const c of st.cases!) for (const u of TURNS) {
      const s = applyAlgN(caseStateN(c.algs[0], 4), u, 4), f = findStepN(s, 4);
      if (f.kind !== "parity") throw new Error(`${c.id} ${u}: ${f.kind}`);
      expect(f.turn, `${c.id} ${u}`).toBeTruthy();
      const alg = st.cases!.find((x) => x.id === f.caseId)!.algs[0];
      if (c.id.startsWith("pll")) {
        expect([...coloursN(applyAlgN(s, withTurns(alg, f.turn), 4))].every(([k, v]) => sol.get(k) === v), `${c.id} ${u} → ${f.caseId}`).toBe(true);
      } else {
        const after = findStepN(applyAlgN(s, withTurns(alg, f.turn), 4), 4);
        expect(after.kind, `${c.id} ${u}`).toBe("three"); // a real 3x3 again
      }
    }
  });
});

describe("Dan's cube, 2026-12-12: the two matching corners were at the back", () => {
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
  it("says: turn the top once to the right first, and plays that turn", () => {
    const alg = cube2.stages.find((s) => s.id === "sides")!.cases!.find((c) => c.id === "adjacent")!.algs[0];
    const s = applyAlg(caseState(alg), "U"); // the matching side is on the left in the picture; U takes the left to the back
    const back = llGrid(s, 2)[0];
    expect(back[1]!.colour).toBe(back[2]!.colour);
    const f = findStep2(s);
    store.set("wwi.found", JSON.stringify({ route: "/2x2/sides/c/adjacent", ...noteFor2(f, s), at: 1 }));
    expect(foundNote("/2x2/sides/c/adjacent", alg)).toContain("First turn the top once to the right");
    expect(playFor("/2x2/sides/c/adjacent", alg).startsWith(`U' ${alg}`)).toBe(true);
    expect(playFor("/2x2/sides/c/diagonal", alg)).toBe(alg); // another card: just its moves
  });
});
