// v5.3 "where are you?" pictures: each step shows what's done in colour and the
// rest grey. Checked on the simulators: the moves of that step never change a
// sticker the picture shows in colour, and each step shows at least as much
// done as the one before it.
import { describe, expect, it } from "vitest";
import { doneFor } from "./progress";
import { HIDDEN, PUZZLES, findPuzzle } from "./index";
import { fillsOf, progressSvgs, viewsOf } from "../pics";
import type { Mask, Puzzle, Stage } from "./types";

const GREYS = new Set(["#9ca3af", "#9aa0a6", "#334155"]);
const ALL: Puzzle[] = [...PUZZLES, ...HIDDEN, findPuzzle("4x4yau")!, findPuzzle("5x5yau")!];
const ROT: string[] = [];
for (const a of ["", "x", "x2", "x'", "z", "z'"]) for (const b of ["", "y", "y2", "y'"]) ROT.push(`${a} ${b}`.trim());
const TIPS: string[] = [""];
for (const t of ["u", "l", "r", "b"]) for (const x of [...TIPS]) TIPS.push(`${x} ${t}`.trim(), `${x} ${t}'`.trim());
const SQ: string[] = [];
for (const a of [0, 3, -3, 6]) for (const b of [0, 3, -3, 6]) SQ.push(a || b ? `(${a},${b})` : "");
/** Turns that may follow a move list without undoing anything (turning the top and the whole cube; turning pyraminx tips back; the Square-1's layers). */
const after = (p: Puzzle) => (p.shape === "pyraminx" ? TIPS : p.shape?.startsWith("square") ? SQ : p.shape === "megaminx" ? [""] : ROT.flatMap((r) => ["", "U", "U2", "U'"].map((u) => `${u} ${r}`.trim())));

const listsOf = (p: Puzzle): Stage[][] => (p.hasTwoLook ? ["full", "2look"] : ["full"]).map((m) => p.stages.filter((s) => s.modes.includes(m as "full")));
const coloured = (svg: string) => new Map([...fillsOf(svg)].filter(([, f]) => !GREYS.has(f)));

describe("where-are-you pictures", () => {
  for (const p of ALL) {
    for (const stages of listsOf(p)) {
      it(`${p.id}: every step has a picture setting`, () => {
        for (const st of stages) expect(doneFor(p, stages, st), `${p.id}/${st.id}`).not.toBeNull();
      });
      it(`${p.id}: a step's own moves never change what its picture shows as done`, () => {
        const views = viewsOf(p, 96);
        for (const st of stages) {
          const done = doneFor(p, stages, st);
          if (typeof done !== "string" || done === "keep") continue;
          for (const c of st.cases ?? []) {
            const ok = after(p).some((t) => views.every((d) => {
              const want = coloured(d("", done as Mask)), now = fillsOf(d(`${c.algs[0]} ${t}`.trim(), "full"));
              return [...want].every(([k, f]) => now.get(k) === f);
            }));
            expect(ok, `${p.id}/${st.id}/${c.id}`).toBe(true);
          }
        }
      });
      it(`${p.id}: each step shows at least as much done as the step before`, () => {
        let prev: Set<string> | null = null, prevId = "";
        for (const st of stages) {
          if (doneFor(p, stages, st) === "keep") { prev = null; continue; }
          const now = new Set(progressSvgs(p, stages, st).flatMap((svg, i) => [...coloured(svg).keys()].map((k) => `${i}|${k}`)));
          if (prev) for (const k of prev) expect(now.has(k), `${p.id}: ${prevId} → ${st.id}`).toBe(true);
          prev = now; prevId = st.id;
        }
      });
    }
  }
});
