// The 4x4's next step from a read cube (Round 6b): middles done? edges
// paired? Then it's a 3x3 in disguise: build that 3x3 and ask the 3x3 step
// finder — except when it can't be a real 3x3 (parity): one edge flipped
// (OLL parity) or two edges swapped (PLL parity), which land on the parity
// cards.
import { faceOf, FACE_N as FACE3, reHold, type Face, type State, type Sticker, type Vec } from "../cube/sim";
import { faceOfN, type StateN } from "../cube/simN";
import type { Mode } from "../store";
import { findStep, routeFor, type Found } from "./stage";

export type FoundN =
  | { kind: "centres"; done: number }
  | { kind: "edges"; done: number }
  /** 5x5 (Round 11): the last edge's two outer halves swapped (its middle piece is fine) */
  | { kind: "edge-flip"; caseId: "l2e-parity" | "l2e-parity-inner" }
  | { kind: "parity"; caseId: "oll-parity" | "pll-parity"; cube: State }
  | { kind: "three"; found: Found; cube: State };

const key = (p: Vec, n: Vec) => `${p.join(",")}|${n.join(",")}`;

export function findStepN(s: StateN, N: 4 | 5 | 6 | 7, mode: Mode = "full"): FoundN {
  const M = N - 1;
  const col = new Map(s.map((k) => [key(k.pos, k.n), faceOfN(k.homeN)]));
  const at = (p: Vec, n: Vec) => col.get(key(p, n))!;
  const faces = Object.entries(FACE3) as [Face, Vec][];
  // middles: each side's inner stickers all one colour
  const mids = faces.map(([, n]) => {
    const cs = s.filter((k) => k.n.join() === n.join() && k.pos.filter((v) => Math.abs(v) === M).length === 1).map((k) => faceOfN(k.homeN));
    return cs.every((c) => c === cs[0]) ? cs[0] : null;
  });
  const centresDone = mids.filter(Boolean).length;
  if (centresDone < 6 || new Set(mids).size < 6) return { kind: "centres", done: centresDone };
  // edges: the halves of each edge show the same colours on each side
  const edgeSlots: Vec[] = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if ([x, y, z].filter((v) => v !== 0).length === 2) edgeSlots.push([x, y, z]);
  const odd = N % 2 === 1;
  let paired = 0, flippedOuter = 0;
  let flipWhich: "l2e-parity" | "l2e-parity-inner" = "l2e-parity";
  const edgeColour = new Map<string, Face[]>();
  for (const e of edgeSlots) {
    const axis = e.findIndex((v) => v === 0);
    const ns = [0, 1, 2].filter((a) => e[a] !== 0).map((a) => { const n = [0, 0, 0] as Vec; n[a] = e[a]; return n; });
    // every piece along the edge: 4x4 two halves; 5x5 two halves and the middle piece
    const along: number[] = [];
    for (let t = -(M - 2); t <= M - 2; t += 2) along.push(t);
    const wingPos = along.map((t) => e.map((v, a) => (a === axis ? t : v * M)) as Vec);
    const looks = wingPos.map((p) => ns.map((n) => at(p, n)).join(""));
    if (looks.every((l) => l === looks[0])) paired++;
    else if (odd) {
      // odd cubes: the edge's middle piece decides; a pair of halves (same distance from it) both the other way round = last-edge parity
      const mid = looks[(looks.length - 1) / 2], rev = [...mid].reverse().join("");
      const flipped: number[] = [];
      let ok = true;
      for (let a = 0; a < (looks.length - 1) / 2; a++) {
        const b = looks.length - 1 - a;
        if (looks[a] === mid && looks[b] === mid) continue;
        if (looks[a] === rev && looks[b] === rev) flipped.push(a); else ok = false;
      }
      if (ok && flipped.length === 1) { flippedOuter++; flipWhich = flipped[0] === 0 ? "l2e-parity" : "l2e-parity-inner"; }
    }
    edgeColour.set(e.join(), ns.map((n) => at(wingPos[0], n)));
  }
  if (odd && paired === 11 && flippedOuter === 1) return { kind: "edge-flip", caseId: flipWhich };
  if (paired < 12) return { kind: "edges", done: paired };
  // the 3x3 it has become
  const three: State = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    const p: Vec = [x, y, z];
    const ns = [0, 1, 2].filter((a) => p[a] !== 0).map((a) => { const n = [0, 0, 0] as Vec; n[a] = p[a]; return n; });
    if (!ns.length) continue;
    const big = p.map((v) => v * M) as Vec;
    const colours: Face[] = ns.length === 1 ? [mids[faces.findIndex(([, n]) => n.join() === ns[0].join())]!]
      : ns.length === 2 ? edgeColour.get(p.join())! : ns.map((n) => at(big, n));
    const home = [0, 1, 2].map((a) => colours.reduce((sum, c) => sum + FACE3[c][a], 0)) as Vec;
    ns.forEach((n, i) => three.push({ pos: p, n, home, homeN: FACE3[colours[i]] } as Sticker));
  }
  let cube: State;
  try { cube = reHold(three); } catch { return { kind: "centres", done: centresDone }; }
  let found: Found;
  try { found = findStep(cube, mode); }
  catch (e) {
    if (odd) throw e; // a paired 5x5 is always a real 3x3: these colours can't be right
    return { kind: "parity", caseId: flipParity(cube) ? "oll-parity" : "pll-parity", cube };
  }
  if (odd) return { kind: "three", found, cube };
  // findStep can still give an answer with a flipped edge (e.g. a top that happens to match): check
  if (found.kind === "case" && (found.stage.startsWith("oll") || found.stage.startsWith("pll")) && flipParity(cube)) return { kind: "parity", caseId: "oll-parity", cube };
  if (found.kind === "case" && found.stage.startsWith("pll") && permParity(cube)) return { kind: "parity", caseId: "pll-parity", cube };
  return { kind: "three", found, cube };
}

/** An odd number of flipped edges (not possible on a real 3x3). */
function flipParity(s: State): boolean {
  let flips = 0;
  const prim = (n: Vec) => (n[1] !== 0 ? 2 : n[2] !== 0 ? 1 : 0);
  const byPos = new Map<string, Sticker[]>();
  for (const k of s) if (k.pos.filter((v) => v !== 0).length === 2) { const id = k.pos.join(); byPos.set(id, [...(byPos.get(id) ?? []), k]); }
  for (const st of byPos.values()) {
    const pieceMain = st.reduce((a, b) => (prim(b.homeN) > prim(a.homeN) ? b : a));
    const slotMain = st.reduce((a, b) => (prim(b.n) > prim(a.n) ? b : a));
    if (pieceMain !== slotMain) flips++;
  }
  return flips % 2 === 1;
}

/** Corners and edges in different swap parity (two edges swapped: not possible on a real 3x3). */
function permParity(s: State): boolean {
  const parity = (n: number) => {
    const slots: string[] = [], homes: string[] = [];
    for (const k of s) if (k.pos.filter((v) => v !== 0).length === n && !slots.includes(k.pos.join())) { slots.push(k.pos.join()); homes.push(k.home.join()); }
    const perm = homes.map((h) => slots.indexOf(h));
    if (perm.some((v) => v < 0)) return 0;
    let sw = 0; const seen = perm.map(() => false);
    for (let i = 0; i < perm.length; i++) { if (seen[i]) continue; let j = i, len = 0; while (!seen[j]) { seen[j] = true; j = perm[j]; len++; } sw += len - 1; }
    return sw % 2;
  };
  return parity(3) !== parity(2);
}

/** Where in the app this step lives. */
export function routeForN(f: FoundN, pid = "4x4"): string {
  switch (f.kind) {
    case "centres": return `/${pid}/centres`;
    case "edges": return `/${pid}/edges`;
    case "edge-flip": return `/${pid}/edges/c/${f.caseId}`;
    case "parity": return `/${pid}/parity/c/${f.caseId}`;
    case "three":
      return ["solved", "turn-top", "f2l-stuck"].includes(f.found.kind) ? `/${pid}/found` : routeFor(f.found);
  }
}
export { faceOf };
