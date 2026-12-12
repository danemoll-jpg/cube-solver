// Skewb camera scan on fake pictures (v6.5): five photos, pieces fitted, then the step and how to hold it.
// The rule as everywhere: never confidently wrong.
import { describe, expect, it } from "vitest";
import { allDone, applyAlgS, caseStateS, CORNER_OF, solvedS } from "../cube/skewb";
import { isCentre, isCorner, piecesHome, type State } from "../cube/sim";
import { skewb } from "../data/skewb";
import type { RGB } from "./colour";
import { findShape, isUnevenS, judgeShape } from "./shapes";
import { findStepK, LAYOUT_K, possible, readSkewb, SLOTS_K, truthK, type ScansK } from "./skewbScan";
import type { ColSq } from "./sq1Scan";
import { skewbNote } from "../ui/scanDefs";
import { HOLDS } from "./stage2";
import { renderShape, rng } from "./synthshape";
import { renderEmpty, type Scene } from "./synthface";

const PLASTIC: Record<ColSq, RGB> = { Y: [238, 205, 12], W: [238, 238, 232], G: [55, 165, 60], B: [35, 95, 150], O: [255, 112, 25], R: [228, 52, 38] };
const NAMES = Object.keys(CORNER_OF);
const scramble = (R: () => number, n = 14) => applyAlgS(solvedS(), Array.from({ length: n }, () => NAMES[Math.floor(R() * 8)] + (R() < 0.5 ? "'" : "")).join(" ") + " " + HOLDS[Math.floor(R() * 24)]);
const stepKey = (s: State) => JSON.stringify(findStepK(s));
const algOf = (f: ReturnType<typeof findStepK>) => (f.kind === "case" ? skewb.stages.find((x) => x.id === f.stage)!.cases!.find((c) => c.id === f.caseId)!.algs[0] : "F");

describe("skewb steps", { timeout: 120_000 }, () => {
  it("every card is found again, held any way", () => {
    for (const st of skewb.stages) for (const c of st.cases!) for (const h of HOLDS) {
      const f = findStepK(applyAlgS(caseStateS(c.algs[0]), h));
      // (a white-corner card can have more than one good next corner: the follow-along test below covers those)
      expect(f.kind, c.id).toBe("case");
      if (f.kind === "case") { expect(f.stage, `${c.id} ${h}`).toBe(st.id); if (st.id !== "layer") expect(f.caseId, `${c.id} ${h}`).toBe(c.id); }
    }
  });
  it("doing what the app says, step after step, solves any scramble", () => {
    const R = rng(31);
    let most = 0, total = 0;
    for (let i = 0; i < 300; i++) {
      let s = scramble(R), n = 0;
      for (; n < 20; n++) { const f = findStepK(s); if (f.kind === "solved") break; s = applyAlgS(applyAlgS(s, f.hold), algOf(f)); }
      expect(findStepK(s).kind, `scramble ${i}`).toBe("solved");
      most = Math.max(most, n); total += n;
    }
    console.log(`SKEWB solved 300 scrambles, ${(total / 300).toFixed(1)} steps on average, ${most} at most`);
  });
  it("the note's words are true: the colour facing you, and the white corner these moves put in", () => {
    const R = rng(77), W: Record<string, string> = { yellow: "0,1,0", white: "0,-1,0", green: "0,0,1", blue: "0,0,-1", orange: "1,0,0", red: "-1,0,0" };
    let facing = 0, corner = 0;
    for (let i = 0; i < 80; i++) {
      let s = scramble(R);
      for (let n = 0; n < 20; n++) {
        const f = findStepK(s), held = applyAlgS(s, f.hold), after = applyAlgS(held, algOf(f)), text = skewbNote(f, s).text;
        if (f.kind === "solved") break;
        expect(held.find((k) => k.n.join() === "0,-1,0" && isCentre(k.pos))!.homeN.join(), "white middle underneath").toBe(W.white);
        const side = text.match(/bottom corners are <b>(\w+)<\/b> facing you/)?.[1], into = text.match(/white–(\w+)–(\w+)/);
        if (side) { facing++; for (const x of [-1, 1]) expect(held.find((k) => k.pos.join() === `${x},-1,1` && k.n.join() === "0,0,1")!.homeN.join()).toBe(W[side]); }
        if (into) { corner++; expect(after.filter((k) => k.pos.join() === "1,-1,1" && k.n[1] === 0).map((k) => k.homeN.join()).sort()).toEqual([W[into[1]], W[into[2]]].sort()); }
        s = after;
      }
    }
    expect(facing).toBeGreaterThan(50);
    expect(corner).toBeGreaterThan(50);
  });
  it("knows which positions are real: every scramble is; a corner turned or two pieces swapped isn't", () => {
    const R = rng(8);
    for (let i = 0; i < 150; i++) {
      const s = scramble(R);
      expect(possible(s)).toBe(true);
      const c = s.find((k) => isCorner(k.pos))!.pos, name = NAMES.find((x) => CORNER_OF[x].join() === c.join())!;
      const turned = s.map((k) => (k.pos.join() === c.join() ? { ...applyAlgS([k], name)[0], pos: k.pos } : k));
      expect(possible(turned), "one corner turned").toBe(false);
      const [a, b] = s.filter((k) => isCentre(k.pos));
      expect(possible(s.map((k) => (k === a ? { ...a, pos: b.pos, n: b.n } : k === b ? { ...b, pos: a.pos, n: a.n } : k))), "two middles swapped").toBe(false);
    }
  });
  it("a perfect read gives the skewb back, held any way", () => {
    const R = rng(12);
    for (let i = 0; i < 60; i++) {
      const s = scramble(R), t = truthK(s), scans: ScansK = {};
      SLOTS_K.forEach((sl, n) => (scans[sl] = { samples: t.slice(n * 5, n * 5 + 5).map((c) => PLASTIC[c]) }));
      const r = readSkewb(scans);
      expect(r.problem).toBe(null);
      expect(stepKey(r.state)).toBe(stepKey(s));
      const at = (x: State) => x.map((k) => `${k.pos}/${k.n}:${k.homeN}`).sort().join(" ");
      expect(at(r.state)).toBe(at(s));
    }
    expect(allDone(solvedS()) && piecesHome(solvedS(), () => true)).toBe(true);
  });
});

describe("skewb fake scans", () => {
  for (const scene of ["normal", "dim", "glare", "offset"] as Scene[]) {
    it(`${scene}: never confidently wrong`, { timeout: 600_000 }, () => {
      const R = rng(scene.length * 71 + 9), set: State[] = [solvedS()];
      for (const st of skewb.stages) for (const c of st.cases!) set.push(applyAlgS(caseStateS(c.algs[0]), HOLDS[Math.floor(R() * 24)]));
      for (let i = 0; i < 14; i++) set.push(scramble(R));
      let right = 0, ringedRight = 0, again = 0, ringedWrong = 0, wrong = 0, notTaken = 0;
      for (const s of set) {
        const t = truthK(s), scans: ScansK = {};
        let missed = 0;
        SLOTS_K.forEach((sl, n) => {
          const cols = t.slice(n * 5, n * 5 + 5).map((c) => PLASTIC[c]);
          let r = findShape(renderShape(LAYOUT_K, cols, R, { scene }), LAYOUT_K);
          for (let i = 0; i < 2 && !judgeShape(r).ok; i++) r = findShape(renderShape(LAYOUT_K, cols, R, { scene }), LAYOUT_K);
          if (!judgeShape(r).found) missed++;
          scans[sl] = { samples: r.cells.map((c) => c.rgb), uneven: r.cells.map((c) => isUnevenS(c) || c.kind === "bad") };
        });
        if (missed) { notTaken++; continue; }
        const rd = readSkewb(scans);
        if (rd.problem === "unreadable") { again++; continue; }
        const good = truthK(rd.state).join() === t.join();
        if (rd.problem === "check") good ? ringedRight++ : ringedWrong++;
        else if (good) right++; else wrong++;
      }
      console.log(`SKEWB SCAN ${scene}: right ${right}/${set.length} + ${ringedRight} right with red rings; ${again} "scan again"; ${ringedWrong} wrong but ringed; ${wrong} confidently wrong; ${notTaken} not taken in 3 pictures.`);
      expect(wrong).toBe(0);
    });
  }
  it("an empty table is never taken", () => {
    const R = rng(9);
    let taken = 0;
    for (let i = 0; i < 40; i++) if (judgeShape(findShape(renderEmpty(R), LAYOUT_K)).found) taken++;
    expect(taken).toBe(0);
  });
});
