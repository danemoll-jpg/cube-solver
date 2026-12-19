// Dan, 2026-12-12: the 2x2 card said "hold the matching side at the back", but its moves need it on
// the left. So every word about WHERE something is (left, right, front, back, facing…) on a case card
// is checked here against the position that card's moves solve, worked out on the simulators.
// How it works: each rule below is a phrase and the check that goes with it. The phrases are then
// taken out of the text, and nothing about places may be left over: a new or changed hold instruction
// without a check makes this test fail.
import { describe, expect, it } from "vitest";
import { llGrid } from "../cube/ll";
import { caseStateM, coloursM, facesOf, geoOf, moveFaceTitle, solvedM } from "../cube/minx";
import { caseStateP, pieceOfP } from "../cube/pyra";
import { applyAlg, caseState, piecesHome, isCorner as corner3, type Vec } from "../cube/sim";
import { caseStateN, coloursN, faceOfN, kindN, solvedN } from "../cube/simN";
import { caseStateSq1, caseStateSq2, isCorner as cornerSq, PIECE, pieceOf, shapeOf, solvedSq1 } from "../cube/sq1";
import { caseStateS, coloursS } from "../cube/skewb";
import { cube2 } from "./cube2";
import { cube3 } from "./cube3";
import { cube4, cube4yau, cube5, cube5yau, cube6, cube7 } from "./big";
import { eliteKilominx, gigaminx, masterKilominx, teraminx } from "./minxN";
import { megaminx } from "./megaminx";
import { pyraminx } from "./pyraminx";
import { pyraminx4, pyraminx5, pyraminx6, pyraminx7 } from "./pyraN";
import { square1 } from "./sq1";
import { skewb } from "./skewb";
import { square2 } from "./sq2";
import type { AlgCase, Puzzle } from "./types";

type Rule<F> = [RegExp, (m: RegExpMatchArray, f: F) => boolean];
/** Words that say where something is or which way it faces. */
const PLACE = /\b(left|right|front|back|facing|faces|far|side by side)\b/i;
/** "the right way round", "two edges left", "tip it back": not about places. */
const NOT_PLACE = /\b(right (way|place|three)|already right|is right|edges left|right next to|tipping it back|up and back)\b/gi;

function check<F>(p: Puzzle, rules: Rule<F>[], facts: (c: AlgCase) => F) {
  const used = new Set<RegExp>(), wrong: string[] = [], unchecked: string[] = [];
  for (const st of p.stages) for (const c of st.cases ?? []) {
    let f: F | undefined;
    for (const text of [c.label, c.hint ?? ""]) {
      let rest = text;
      for (const [re, ok] of rules) {
        const m = rest.match(re);
        if (!m) continue;
        used.add(re);
        f ??= facts(c);
        if (!ok(m, f)) wrong.push(`${p.id}/${c.id}: "${m[0]}"`);
        rest = rest.replace(re, " … ");
      }
      if (PLACE.test(rest.replace(NOT_PLACE, ""))) unchecked.push(`${p.id}/${c.id}: "${rest}"`);
    }
  }
  expect({ wrong, unchecked }, "words that don't match the moves / words about places with no check").toEqual({ wrong: [], unchecked: [] });
  return used;
}

// ---------- 2x2 and 3x3 ----------
type Side = "left" | "right" | "front" | "back";
const SIDES: Side[] = ["back", "right", "front", "left"];
const eq = (a: string[], b: string[]) => [...a].sort().join() === [...b].sort().join();
function cubeFacts(size: 2 | 3) {
  return (c: AlgCase) => {
    const s = caseState(c.algs[0]), g = llGrid(s, size), N = size + 2;
    const cell = (i: number, j: number) => g[i][j]!.colour;
    /** top-row stickers of a side: front/back from left to right, left/right from back to front */
    const row = (d: Side) => Array.from({ length: size }, (_, k) => (d === "back" ? cell(0, k + 1) : d === "front" ? cell(N - 1, k + 1) : d === "left" ? cell(k + 1, 0) : cell(k + 1, N - 1)));
    const at = (w: string) => (w === "back" || w === "left" ? 1 : w === "mid" ? 2 : size);
    const up = (r: string, q: string) => cell(at(r), at(q)) === "U";
    const same = (d: Side) => row(d)[0] === row(d)[size - 1];
    const heads = SIDES.filter((d) => same(d) && row(d)[0] !== "U"), bars = SIDES.filter((d) => same(d) && row(d)[0] === "U");
    const rows = SIDES.filter((d) => new Set(row(d)).size === 1);
    /** two alike at this end of a side (and the third different) */
    const pairAt = (d: string, end: string) => { const r = row(d as Side), first = at(end) === 1; return first ? r[0] === r[1] && r[1] !== r[2] : r[1] === r[2] && r[0] !== r[1]; };
    const corners = ["back", "front"].flatMap((r) => ["left", "right"].filter((q) => up(r, q)).map((q) => `${r} ${q}`));
    const edges = size === 2 ? [] : SIDES.filter((d) => (d === "back" || d === "front" ? up(d, "mid") : up("mid", d)));
    return { c, s, size, row, heads, bars, rows, pairAt, corners, edges };
  };
}
type CF = ReturnType<ReturnType<typeof cubeFacts>>;
/** Corners done, so a side's corners show its colour: do two edges need to change places? */
const swapped = (f: CF, a: Side, b: Side) => f.row(a)[1] === f.row(b)[0] && f.row(b)[1] === f.row(a)[0];
const yellowBars = (f: CF) => SIDES.filter((d) => f.row(d).join("") === "UUU");
const LL: Rule<CF>[] = [
  [/side where both top corners are the same colour\. Hold that side (?:on|at) the (left|right|front|back)/, (m, f) => eq(f.heads, [m[1]])],
  [/No side has two top corners of the same colour: hold it any way round/, (_, f) => f.heads.length === 0 && ["U", "U2", "U'"].every((u) => {
    const done = applyAlg(applyAlg(f.s, u), f.c.algs[0]);
    return ["", "U", "U2", "U'"].some((v) => piecesHome(applyAlg(done, v), corner3));
  })],
  [/Hold the side with matching corners (?:on|at) the (left|right|front|back)/, (m, f) => eq(f.heads, [m[1]])],
  [/No side has matching corners/, (_, f) => f.heads.length === 0],
  [/Only one side is a full row of three/, (_, f) => f.rows.length === 1],
  [/nothing else matches/, (_, f) => SIDES.every((d) => f.rows.includes(d) || new Set(f.row(d)).size === 3)],
  [/the others have two alike/, (_, f) => SIDES.every((d) => f.rows.includes(d) || new Set(f.row(d)).size === 2)],
  [/Hold the full row(?: of three)? (?:on|at) the (left|right|front|back)/, (m, f) => eq(f.rows, [m[1]])],
  [/A corner and edge match (?:at|on) the (front|back|right|left)(?: side)?, (?:at|on) the (left|right|front|back)/, (m, f) => f.pairAt(m[1], m[2])],
  [/another pair (?:at|on) the (front|back|right|left)(?: side)?, (?:at|on) the (left|right|front|back)/, (m, f) => f.pairAt(m[1], m[2])],
  // facing a side: for the back and right sides "left" is the other end of the row
  [/every side has two alike, on the (left|right) as you face it/, (m, f) => { const l = m[1] === "left"; return f.pairAt("front", l ? "left" : "right") && f.pairAt("back", l ? "right" : "left") && f.pairAt("left", l ? "back" : "front") && f.pairAt("right", l ? "front" : "back"); }],
  [/two pairs that touch\. Hold them so they meet at the front-left corner/, (_, f) => f.pairAt("front", "left") && f.pairAt("left", "front")],
  [/front and back swap, left and right swap/, (_, f) => swapped(f, "front", "back") && swapped(f, "left", "right")],
  [/front and left swap, back and right swap/, (_, f) => swapped(f, "front", "left") && swapped(f, "back", "right")],
  // yellow top
  [/yellow pairs on two opposite sides: hold them at the front and back|yellow pairs at front and back/, (_, f) => eq(f.bars, ["front", "back"]) && f.corners.length === 0],
  [/only one side has a yellow pair: hold it on the left|yellow pair on the left/, (_, f) => eq(f.bars, ["left"]) && f.corners.length === 0],
  [/one side has a yellow pair: hold it at the back|headlights at back/, (_, f) => eq(f.bars, ["back"]) && f.corners.length === 2],
  [/Two corners up side by side: hold them on the right/, (_, f) => eq(f.corners, ["front right", "back right"])],
  [/Two corners up side by side/, (_, f) => eq(f.corners, ["front right", "front left"])],
  [/The other two yellows face the front and the back/, (_, f) => f.row("front")[0] === "U" && f.row("back")[0] === "U"],
  [/One yellow corner up(?: \(the other way\))?: hold it at the (front|back) (left|right)/, (m, f) => eq(f.corners, [`${m[1]} ${m[2]}`])],
  [/(?:The corner next to it, at|The corner at) the front (left|right),? shows yellow at the front/, (m, f) => f.row("front")[m[1] === "left" ? 0 : f.size - 1] === "U"],
  [/hold them at the back left and front right/, (_, f) => eq(f.corners, ["back left", "front right"])],
  [/Hold the line left-to-right/, (_, f) => eq(f.edges, ["left", "right"])],
  [/Hold the two yellow edges at the front and on the right/, (_, f) => eq(f.edges, ["front", "right"])],
  [/Dot, bars on both sides/, (_, f) => eq(yellowBars(f), ["left", "right"])],
  [/Dot, bar on the left/, (_, f) => eq(yellowBars(f), ["left"])],
  [/Dot, corner at (front|back)-(left|right)/, (m, f) => eq(f.corners, [`${m[1]} ${m[2]}`]) && !f.edges.length],
  [/Dot, two corners at back/, (_, f) => eq(f.corners, ["back left", "back right"]) && !f.edges.length],
  [/\(bar at front\)/, (_, f) => eq(yellowBars(f), ["front"])],
  [/Small square, (front|back)-(left|right)/, (m, f) => eq(f.corners, [`${m[1]} ${m[2]}`]) && eq(f.edges, [m[1], m[2]])],
  [/Line, short bars at front and back/, (_, f) => eq(f.edges, ["left", "right"]) && (["front", "back"] as Side[]).every((d) => f.row(d).filter((x) => x === "U").length === 2)],
];
/** The front-right white corner: where it is and which way its white faces. */
const whiteCorner = (f: CF) => f.s.filter((k) => k.home.join() === "1,-1,1").map((k) => ({ pos: k.pos.join(), n: k.n, white: k.homeN[1] === -1 }));
const facing = (n: Vec) => (n[1] ? "up" : n[0] ? "right" : "you");
const SMALL: Rule<CF>[] = [
  [/The white corner is on top, above its gap(?: \(front right\))?/, (_, f) => whiteCorner(f).every((k) => k.pos === "1,1,1")],
  [/in its gap but twisted/, (_, f) => whiteCorner(f).every((k) => k.pos === "1,-1,1")],
  [/[Ww]hite (?:facing|faces) (right|you|up)/, (m, f) => facing(whiteCorner(f).find((k) => k.white)!.n) === m[1]],
  [/Hold the empty gap at the front, on the right/, (_, f) => piecesHome(f.s, (h) => h[1] <= 0 && !(h[0] === 1 && h[2] === 1)) && !piecesHome(f.s, (h) => h[0] === 1 && h[2] === 1 && h[1] <= 0)],
  ...LL,
];

// ---------- 4x4 to 7x7 ----------
const OUT: Record<string, string> = { left: "-1,0,0", right: "1,0,0", front: "0,0,1", back: "0,0,-1" };
function bigFacts(N: number) {
  return (c: AlgCase) => {
    const tip = c.algs[0].startsWith("z' ");
    const s = caseStateN(tip ? c.algs[0].replace(/^z' | z$/g, "") : c.algs[0], N); // (tipped cases: as held after tipping)
    const M = N - 1, key = (k: { pos: Vec; n: Vec }) => `${k.pos.join()}|${k.n.join()}`;
    const sol = coloursN(solvedN(N)), now = coloursN(s);
    const wrong = solvedN(N).filter((k) => sol.get(key(k)) !== now.get(key(k)));
    /** middle pieces of the wrong colour on a side, with the colour they show */
    const centres = (face: string) => wrong.filter((k) => kindN(k.pos, N) === "centre" && faceOfN(k.n) === face).map((k) => ({ pos: k.pos, shows: now.get(key(k))! }));
    const inCol = (p: Vec, d: string) => ({ left: -p[0], right: p[0], front: p[2], back: -p[2] })[d] === M - 2;
    const topEdge = (d: string) => new Set(s.filter((k) => k.pos[1] === M && k.n.join() === OUT[d] && kindN(k.pos, N) === "edge").map((k) => faceOfN(k.homeN)));
    const edgePlaces = [...new Set(wrong.filter((k) => kindN(k.pos, N) === "edge").map((k) => k.pos.map((v) => (Math.abs(v) === M ? Math.sign(v) : 0)).join()))];
    /** stickers on the upright edge at the front left (-1) or front right (1) */
    const upright = (x: number) => s.filter((k) => k.pos[0] === x * M && k.pos[2] === M && Math.abs(k.pos[1]) < M);
    return { s, N, M, tip, centres, inCol, topEdge, edgePlaces, upright };
  };
}
type BF = ReturnType<ReturnType<typeof bigFacts>>;
const moved = (k: { pos: Vec; home: Vec }) => k.pos.join() !== k.home.join();
const midEdges = (f: BF) => f.edgePlaces.filter((p) => p.split(",")[1] === "0");
const BIG: Rule<BF>[] = [
  [/Tip the cube so white is on the right/, (_, f) => f.tip], // z' takes the bottom to the right
  [/[Tt]he gap is the front's right-hand column/, (_, f) => f.centres("F").length === f.N - 2 && f.centres("F").every((k) => f.inCol(k.pos, "right"))],
  [/The bar on top (?:is the (left|right)-hand column(?:, pointing away from you)?|lies across the (front|back))/, (m, f) => { const b = f.centres("U"); return b.length === f.N - 2 && b.every((k) => k.shows === "F" && f.inCol(k.pos, m[1] ?? m[2])); }],
  [/Bar (?:on the|at the) (left|right|back|front)/, (m, f) => f.centres("U").every((k) => f.inCol(k.pos, m[1]))],
  [/one at the front left \(the upper one of its edge\), one at the front right \(the lower one\)\. They belong together when the left one's front colour is the right one's side colour/, (_, f) => {
    const l = f.upright(-1).filter((k) => moved(k) && k.pos[1] === f.M - 2), r = f.upright(1).filter((k) => moved(k) && k.pos[1] === 2 - f.M);
    const colour = (a: BF["s"], n: string) => faceOfN(a.find((k) => k.n.join() === n)!.homeN);
    return l.length === 2 && r.length === 2 && colour(l, OUT.front) === colour(r, OUT.right) && colour(l, OUT.left) === colour(r, OUT.front);
  }],
  [/Flip the front-right edge|one is the wrong way round: hold that edge at the front right\. These moves turn it over in its place/, (_, f) => f.upright(1).every((k) => k.home[0] === f.M && k.home[2] === f.M && k.homeN.join() !== k.n.join())],
  [/put them at the front left and front right of the middle layer/, (_, f) => eq(midEdges(f), ["-1,0,1", "1,0,1"])],
  [/put them at the front right and back right of the middle layer/, (_, f) => eq(midEdges(f), ["1,0,1", "1,0,-1"])],
  [/is on top at the front, white facing up, right above the gap in the cross/, (_, f) => f.s.filter((k) => k.pos[1] === f.M && k.pos[2] === f.M && k.n[1] === 1 && Math.abs(k.pos[0]) < f.M).every((k) => faceOfN(k.homeN) === "D" && k.home[2] === f.M)],
  [/turn the front twice/, (_, f) => f.edgePlaces.length > 0], // the move itself (F2)
  [/Hold (?:that edge|it) at the front/, (_, f) => eq(f.edgePlaces, ["0,1,1"])],
  [/but the front and back edges need to swap/, (_, f) => f.topEdge("front").has("B") && f.topEdge("back").has("F")],
  [/Hold them at the front and back/, (_, f) => eq(f.edgePlaces, ["0,1,1", "0,1,-1"])],
  [/Put two wrong edges at the front and back/, () => true], // advice for any other position, not the one in the picture
  [/side by side need to swap: hold them at the back and on the right/, (_, f) => eq(f.edgePlaces, ["0,1,-1", "1,1,0"])],
  [/e\.g\. green edge on the blue side, red edge on the green side/, (_, f) => f.topEdge("back").has("F") && f.topEdge("front").has("L")],
  [/Hold it so the left side's edge is at the front, and the front side's edge is at the back/, (_, f) => f.topEdge("front").has("L") && f.topEdge("back").has("F")],
  [/\(the (left|right) side's edge is at the front\)/, (m, f) => f.topEdge("front").has(m[1] === "left" ? "L" : "R")],
];

// ---------- pyraminxes ----------
/** Edges of the pyramid by the two corners they join (U top, L front left, R front right, B back). */
const EDGE_OF: Record<string, string> = { "front left": "UL", "front right": "UR", back: "UB", "bottom front": "LR", "bottom left": "LB", "bottom right": "RB" };
const HOME_OF: Record<string, string> = { "front left": "FL", "front right": "FR", back: "LR" };
function pyraFacts(N: number) {
  return (c: AlgCase) => {
    const s = caseStateP(c.algs[0], N), pieces = new Map<string, { side: string; home: string }[]>();
    for (const k of s) { const id = pieceOfP(k.pos, N); pieces.set(id, [...(pieces.get(id) ?? []), k]); }
    const wrong = [...pieces].filter(([, st]) => st.length === 2 && st.some((k) => k.home !== k.side)).map(([pc, st]) => ({ pc, st, edge: [..."ULRB"].filter((_, i) => +pc[i] < N).join("") }));
    /** wrong edge pieces on this edge (near this corner) */
    const on = (name: string, corner = "") => wrong.filter((m) => m.edge === EDGE_OF[name] && (!corner || +m.pc["ULRB".indexOf(corner)] <= N / 2)).length;
    const homeOf = (name: string) => wrong.find((m) => m.edge === EDGE_OF[name])?.st.map((k) => k.home).sort().join("");
    return { s, wrong, on, homeOf };
  };
}
type PF = ReturnType<ReturnType<typeof pyraFacts>>;
const yellowOn = (f: PF, edge: string, side: string) => f.wrong.some((m) => m.edge === EDGE_OF[edge] && m.st.some((k) => k.home === "D" && k.side === side) && m.st.some((k) => k.home === "F"));
const SIDE_P: Record<string, string> = { right: "R", left: "L" };
const exactly = (f: PF, ...places: [string, string?][]) => f.wrong.length === places.length && places.every(([e, c]) => f.on(e, c) === 1);
const PYRA: Rule<PF>[] = [
  // clockwise seen from above = the front moves to the left: the piece now showing the right side's colour… is checked by the simulator's own turn test
  [/^(?:Tip|Middles) · Turn (?:it|the top) (left|right)/, (m, f) => f.s.filter((k) => k.side === "F" && k.home !== "F").every((k) => k.home === (m[1] === "right" ? "L" : "R"))],
  [/Top (right|left), yellow facing you|between the top and the (right|left) corner, its yellow facing you/, (m, f) => yellowOn(f, `front ${m[1] ?? m[2]}`, "F")],
  [/Top (right|left), yellow on the (right|left) side/, (m, f) => yellowOn(f, `front ${m[1]}`, SIDE_P[m[2]])],
  [/between the top and the (right|left) corner, its yellow on the (right|left) side/, (m, f) => yellowOn(f, `front ${m[1]}`, SIDE_P[m[2]])],
  [/At the back, yellow on the (right|left)/, (m, f) => yellowOn(f, "back", SIDE_P[m[1]])],
  [/at the back of the top(?: \(between the top and the back corner\))?, its yellow on the (right|left) side/, (m, f) => yellowOn(f, "back", SIDE_P[m[1]])],
  [/already in the gap but the wrong way round \(yellow facing you\)/, (_, f) => yellowOn(f, "bottom front", "F")],
  [/· Three round \((right|left)\)/, () => true], // names; the hints and the picture say which way
  [/the front (left|right) one to the front (left|right), that one to the back/, (m, f) => f.homeOf(`front ${m[1]}`) === HOME_OF[`front ${m[2]}`] && f.homeOf(`front ${m[2]}`) === HOME_OF.back && f.homeOf("back") === HOME_OF[`front ${m[1]}`]],
  [/The two front top edges are in place but flipped\. Hold them at the front/, (_, f) => exactly(f, ["front left"], ["front right"])],
  [/on the front left edge, the back edge and the bottom left edge/, (_, f) => exactly(f, ["front left"], ["back"], ["bottom left"])],
  [/Hold them on the bottom front edge and the bottom right edge/, (_, f) => exactly(f, ["bottom front"], ["bottom right"])],
  [/Hold them on the front left and bottom left edges/, (_, f) => exactly(f, ["front left"], ["bottom left"])],
  [/on the front left, front right and bottom left edges/, (_, f) => exactly(f, ["front left"], ["front right"], ["bottom left"])],
  [/near the top on the front left and front right edges, and near the back on the bottom left edge/, (_, f) => exactly(f, ["front left", "U"], ["front right", "U"], ["bottom left", "B"])],
  [/near the top on the front right and back edges, and near the left on the bottom front edge/, (_, f) => exactly(f, ["front right", "U"], ["back", "U"], ["bottom front", "L"])],
];

// ---------- megaminxes ----------
type At = Record<string, string>;
function minxFacts(puzzle: string) {
  return (c: AlgCase) => {
    const now = coloursM(caseStateM(c.algs[0], puzzle), puzzle), sol = coloursM(solvedM(puzzle), puzzle), g = geoOf(puzzle), { piece } = facesOf(puzzle);
    const nameOf: At = puzzle === "megaminx" ? Object.fromEntries(Object.entries(moveFaceTitle()).map(([k, v]) => [v, k])) : {};
    const name = (t: string) => nameOf[t] ?? t;
    const faceOfColour = new Map(g.polys.map((p) => [sol.get(p.id)!, name(p.face)]));
    /** every piece place: face → whose colour it shows there */
    const places = g.orbits.flatMap((o) => Array.from({ length: o.n }, (_, i) => ({ orbit: o.name, at: Object.fromEntries(piece(o.name, i).map((t, k) => [name(t), faceOfColour.get(now.get(`${o.name}-l${i}-o${k}`)!)!])) as At })));
    /** where the piece that belongs between these faces is now */
    const find = (...home: string[]) => places.find((p) => eq(Object.values(p.at), home))!.at;
    const other = (a: At) => Object.keys(a).filter((x) => x !== "U").sort().join();
    const top = (orbit: string) => places.filter((p) => p.orbit.startsWith(orbit) && "U" in p.at);
    const wrongTop = (orbit: string) => [...new Set(top(orbit).filter((p) => Object.entries(p.at).some(([a, b]) => a !== b)).map((p) => other(p.at)))];
    const notGrey = top("EDGES").filter((p) => p.at.U !== "U").map((p) => other(p.at));
    return { c, find, places, wrongTop, notGrey };
  };
}
type MF = ReturnType<ReturnType<typeof minxFacts>>;
const isAt = (at: At, ...faces: string[]) => eq(Object.keys(at), faces);
const onFace = (at: At, colour: string) => Object.keys(at).find((x) => at[x] === colour);
/** The edge a "next edges" / "upper edges" card puts in, by its place. */
const TO: Record<string, [string, string]> = { left: ["R", "FR"], right: ["R", "DR"] };
const TOP_PLACE: Record<string, string[]> = { "front right": ["U", "F", "R"], "front left": ["U", "F", "L"], "back right": ["U", "R", "BR"] };
const MEGA: Rule<MF>[] = [
  [/^Star · Edge between front and right/, (_, f) => isAt(f.find("D", "FR"), "F", "R")],
  [/on the top,? at the front, white facing (front|up)/i, (m, f) => { const e = f.find("D", "FR"); return isAt(e, "U", "F") && onFace(e, "D") === (m[1] === "up" ? "U" : "F"); }],
  [/[Bb]etween the front and right sides, white on the (front|right side)/, (m, f) => { const e = f.find("D", "FR"); return isAt(e, "F", "R") && onFace(e, "D") === (m[1] === "front" ? "F" : "R"); }],
  [/in its place with white facing out/, (_, f) => { const e = f.find("D", "FR"); return isAt(e, "D", "FR") && onFace(e, "D") === "FR"; }],
  [/Above its place, white on the right side$/, (_, f) => onFace(f.find("D", "FR", "DR"), "D") === "R"],
  [/above its place, white on the (?:lower front-right|lower right|upper right) side \((FR|DR|R)\)/i, (m, f) => { const x = f.find("D", "FR", "DR"); return isAt(x, "R", "FR", "DR") && onFace(x, "D") === m[1]; }],
  [/On the top face, front right, white facing (front|up)/, (m, f) => { const x = f.find("D", "FR", "DR"); return isAt(x, "U", "F", "R") && onFace(x, "D") === (m[1] === "up" ? "U" : "F"); }],
  [/From the (front|back) \(|The edge is between (the front and the right side|the right side and the back-right side)/, (m, f) => isAt(f.find("FR", "DR"), "R", m[1] === "front" || m[2]?.startsWith("the front") ? "F" : "BR")],
  [/^Next corners · One turn (right|left)/, (m, f) => f.c.algs[0] === (m[1] === "right" ? "R" : "R'")],
  [/on the right side \(R\), at its (lower back|front)(, but turned)?/i, (m, f) => { const x = f.find("R", "FR", "DR"); return (m[1] === "front" ? isAt(x, "F", "R", "FR") : isAt(x, "R", "DR", "BR")) && (onFace(x, "R") === "R") === !m[2]; }],
  [/^The corner is on top, front right|^On top, back right/, (m, f) => isAt(f.find("R", "FR", "DR"), ...TOP_PLACE[m[0].includes("front") ? "front right" : "back right"])],
  [/Into the (left|right) of R/, (m, f) => "U" in f.find(...TO[m[1]])],
  // "back right" of the top is its edge with BR; R's own top edge is "the right"
  [/Edge on top at the (front|back right|left)(?:; it goes down the (left|right) of the right side)?/, (m, f) => {
    const home = f.c.id.startsWith("e7") ? ["F", "R"] : TO[/e5-(left|right)/.exec(f.c.id)![1]];
    return isAt(f.find(...home), "U", { front: "F", "back right": "BR", left: "L" }[m[1]]!) && (!m[2] || home === TO[m[2]]);
  }],
  [/· (Right|Front) insert/, (m, f) => f.c.algs[0].startsWith(m[1] === "Right" ? "R" : "F")],
  [/From the (front left|back right)/, (m, f) => isAt(f.find("F", "R", "FR"), ...TOP_PLACE[m[1]])],
  [/Corner on top(?: at the|,) (front right|front left|back right)/, (m, f) => isAt(f.find("F", "R", "FR"), ...TOP_PLACE[m[1]])],
  [/the lower side's \(FR\) colour facing (right|front|up)|Lower colour facing (up)/, (m, f) => onFace(f.find("F", "R", "FR"), "FR") === { right: "R", front: "F", up: "U" }[m[1] ?? m[2]]],
  [/Upper edges · Into the right/, (_, f) => "U" in f.find("F", "R")],
  [/aren't grey on top: hold them at the front and (right|back right)/, (m, f) => eq(f.notGrey, ["F", m[1] === "right" ? "R" : "BR"])],
  [/Only one edge shows grey on top: hold it at the back left/, (_, f) => eq(f.notGrey, ["F", "R", "L", "BR"])],
  [/Three edges go round: right, back right and back left/, (_, f) => eq(f.wrongTop("EDGES"), ["R", "BR", "BL"])],
  [/hold them at the front and the back right|the two right ones at the front and the back right/, (_, f) => eq(f.wrongTop("EDGES"), ["L", "R", "BL"])],
  [/The other three \(left, right and back left\) go round/, (_, f) => eq(f.wrongTop("EDGES"), ["L", "R", "BL"])],
  [/Hold the two that are already right at the front and left/, (_, f) => eq(f.wrongTop("EDGES"), ["R", "BR", "BL"])],
  [/Three corners go round: front right, right back and the one at the very back/, (_, f) => eq(f.wrongTop("CORNERS"), ["F,R", "BR,R", "BL,BR"])],
  [/Grey facing (right|front)/, (m, f) => onFace(f.places.find((p) => p.orbit === "CORNERS" && isAt(p.at, "U", "F", "R"))!.at, "U") === (m[1] === "right" ? "R" : "F")],
  [/The top-left and top-right edges are swapped/, (_, f) => eq(f.wrongTop("EDGES"), ["L", "R"])],
];

// ---------- Square-1 and Square-2 ----------
const ROWS: Record<string, Record<Side, [number, number]>> = { top: { front: [10, 0], left: [1, 3], back: [4, 6], right: [7, 9] }, bottom: { front: [23, 13], right: [14, 16], back: [17, 19], left: [20, 22] } };
const EDGES_SQ: Record<string, Record<Side, number>> = { top: { front: 11, left: 2, back: 5, right: 8 }, bottom: { front: 12, right: 15, back: 18, left: 21 } };
const CORNERS_SQ: Record<string, Record<string, number>> = { top: { "front left": 0, "back left": 3, "back right": 6, "front right": 9 }, bottom: { "front right": 13, "back right": 16, "back left": 19, "front left": 22 } };
function sqFacts(two: boolean) {
  return (c: AlgCase) => {
    const s = (two ? caseStateSq2 : caseStateSq1)(c.algs[0]), sol = solvedSq1();
    const side = (w: number) => PIECE[pieceOf(s.w[w])].sides[cornerSq(s.w[w]) ? s.w[w] & 1 : 0], ud = (w: number) => PIECE[pieceOf(s.w[w])].ud;
    const heads = (l: string) => SIDES.filter((d) => side(ROWS[l][d][0]) === side(ROWS[l][d][1]));
    const changed = s.w.map((x, i) => (x !== sol.w[i] ? i : -1)).filter((i) => i >= 0);
    const swap = (l: string, a: Side, b: Side) => s.w[EDGES_SQ[l][a]] === sol.w[EDGES_SQ[l][b]] && s.w[EDGES_SQ[l][b]] === sol.w[EDGES_SQ[l][a]];
    const colour = (l: string, want: string, kind: "corner" | "edge") => Object.entries(kind === "corner" ? CORNERS_SQ[l] : EDGES_SQ[l]).filter(([, w]) => ud(w) === want).map(([k]) => k);
    return { s, heads, changed, swap, colour, home: (w: number) => sol.w.indexOf(s.w[w]) };
  };
}
type SF = ReturnType<ReturnType<typeof sqFacts>>;
/** Edges between the two corners of a layer, both ways round. */
const gaps = (shape: string) => { const i = shape.indexOf("c"), r = shape.slice(i) + shape.slice(0, i); return r.split("c").slice(1).map((x) => x.length).sort().join(); };
const SQ: Rule<SF>[] = [
  [/Six corners on top(?: \(a star\))?/, (_, f) => shapeOf(f.s, "top") === "cccccc"],
  [/the bottom's two corners have four edges on each side/, (_, f) => gaps(shapeOf(f.s, "bottom")) === "4,4"],
  [/the bottom's corners have two edges on one side, six on the other/, (_, f) => gaps(shapeOf(f.s, "bottom")) === "2,6"],
  [/the bottom's corners have three edges on one side, five on the other/, (_, f) => gaps(shapeOf(f.s, "bottom")) === "3,5"],
  [/Matching corners \((?:adj|diag)\) on both layers: hold both at the (front|back|left|right)/, (m, f) => eq(f.heads("top"), [m[1]]) && eq(f.heads("bottom"), [m[1]])],
  [/Matching corners \((?:adj|diag)\) on the (top|bottom) layer: hold them (?:on|at) the (left|front|back)/, (m, f) => eq(f.heads(m[1]), [m[2]])],
  [/No matching corners \((?:adj|diag)\) on the (top|bottom) layer/, (m, f) => f.heads(m[1]).length === 0],
  [/No matching corners \(diag\) on either layer/, (_, f) => f.heads("top").length + f.heads("bottom").length === 0],
  [/The (top|bottom) has none/i, (m, f) => f.heads(m[1]).length === 0],
  [/the (top|bottom) is done/i, (m, f) => f.heads(m[1]).length === 4],
  [/One white corner on top \(hold it at the front left\), one yellow corner on the bottom \(front right\)/, (_, f) => eq(f.colour("top", "W", "corner"), ["front left"]) && eq(f.colour("bottom", "Y", "corner"), ["front right"])],
  [/Two white corners on top \(front left and back right\), two yellow on the bottom \(front right and back left\)/, (_, f) => eq(f.colour("top", "W", "corner"), ["front left", "back right"]) && eq(f.colour("bottom", "Y", "corner"), ["front right", "back left"])],
  [/One white edge on top \(at the back\), one yellow edge on the bottom \(at the front\)/, (_, f) => eq(f.colour("top", "W", "edge"), ["back"]) && eq(f.colour("bottom", "Y", "edge"), ["front"])],
  [/Two white edges on top \(front and back\), two yellow on the bottom \(front and back\)/, (_, f) => eq(f.colour("top", "W", "edge"), ["front", "back"]) && eq(f.colour("bottom", "Y", "edge"), ["front", "back"])],
  [/Top: front and right edges swapped\. Bottom: front and left edges swapped/, (_, f) => f.swap("top", "front", "right") && f.swap("bottom", "front", "left") && f.changed.length === 4],
  [/Top front and top right edges swapped/, (_, f) => f.swap("top", "front", "right") && f.changed.length === 2],
  [/The middle layer's right half shows the back colour at the front/, (_, f) => f.s.mid === 1 && f.changed.length === 0],
  // Square-2: front piece = wedge 11, just left of it = 0, just right = 10; bottom back right = 17
  [/The top's front piece goes into the bottom \(back right\); that bottom piece comes up at the top's front left/, (_, f) => f.home(11) === 17 && f.home(17) === 0],
  [/The bottom's back-right piece comes up to the top's front; the top's front piece moves to its left/, (_, f) => f.home(17) === 11 && f.home(11) === 0],
  [/Three pieces at the top's front \(left, middle, right\) go round/, (_, f) => eq(f.changed.map(String), ["0", "10", "11"])],
];

// ---------- Skewb ----------
const PL: Record<string, string> = { "front left": "-1,1,1", "back right": "1,1,-1", "front right": "1,1,1", "back left": "-1,1,-1" };
const DIR: Record<string, string> = { you: "0,0,1", front: "0,0,1", up: "0,1,0", right: "1,0,0", left: "-1,0,0", back: "0,0,-1" };
const SIDE_S: Record<Side, string> = { front: "F", back: "B", left: "L", right: "R" };
function skewbFacts(c: AlgCase) {
  const s = caseStateS(c.algs[0]), col = coloursS(s);
  const white = s.find((k) => k.home.join() === "1,-1,1" && k.homeN[1] === -1)!; // the white of the front-right corner
  return { col, white, yellow: (p: string, d: string) => col.get(`${PL[p]}|${DIR[d]}`) === "U", mid: (d: Side) => col.get(`${DIR[d]}|${DIR[d]}`)!, up: Object.keys(PL).filter((p) => col.get(`${PL[p]}|0,1,0`) === "U") };
}
type KF = ReturnType<typeof skewbFacts>;
const right4 = (f: KF) => SIDES.filter((d) => f.mid(d) === SIDE_S[d]);
const whiteAt = (f: KF, pos: string, d: string) => f.white.pos.join() === pos && f.white.n.join() === DIR[d];
const SKEWB: Rule<KF>[] = [
  [/· (Front left|Back right), white (?:on the |at the |facing )?(left|right|back|you|up)/, (m, f) => whiteAt(f, PL[m[1].toLowerCase()], m[2])],
  [/on top at the (front left|back right), its white (?:on the|facing) (left|right|back|you|up)(?: side)?/, (m, f) => whiteAt(f, PL[m[1]], m[2])],
  [/in its gap(?: but twisted)?,(?: its)? white (?:on the|facing) (right|you)(?: side)?/i, (m, f) => whiteAt(f, "1,-1,1", m[1])],
  [/Find the side with two yellows along its top edge and hold it at the back\. The front corners' yellows face left and right/, (_, f) => f.yellow("back left", "back") && f.yellow("back right", "back") && f.yellow("front left", "left") && f.yellow("front right", "right")],
  [/No yellow on top/, (_, f) => f.up.length === 0],
  [/hold them at the back left and front right, so the front left corner's yellow faces you/, (_, f) => eq(f.up, ["back left", "front right"]) && f.yellow("front left", "you")],
  [/Find the yellow middle on one of the sides\. Hold that side on the left/, (_, f) => f.mid("left") === "U"],
  [/Every middle has swapped with the one across from it/, (_, f) => f.mid("front") === "B" && f.mid("back") === "F" && f.mid("left") === "R" && f.mid("right") === "L"],
  [/One side is already right: hold it on the left/, (_, f) => eq(right4(f), ["left"])],
  [/The front's middle has the (back|right) side's colour/, (m, f) => f.mid("front") === SIDE_S[m[1] as Side]],
  [/front and left have swapped \(and back and right\)/, (_, f) => f.mid("front") === "L" && f.mid("left") === "F" && f.mid("back") === "R" && f.mid("right") === "B"],
];

describe("every hold instruction matches its moves (checked on the simulators)", () => {
  const lost: (() => string[])[] = [];
  function add<F>(name: string, ps: [Puzzle, (c: AlgCase) => F][], rules: Rule<F>[]) {
    const used = new Set<RegExp>();
    for (const [p, facts] of ps) it(p.id, () => { for (const r of check(p, rules, facts)) used.add(r); });
    lost.push(() => rules.filter(([re]) => !used.has(re)).map(([re]) => `${name}: ${re}`));
  }
  add("2x2, 3x3", [[cube2, cubeFacts(2)], [cube3, cubeFacts(3)]], SMALL);
  add("big cubes", [cube4, cube5, cube6, cube7, cube4yau, cube5yau].map((p) => [p, bigFacts(p.size)]), BIG);
  add("pyraminxes", [pyraminx, pyraminx4, pyraminx5, pyraminx6, pyraminx7].map((p) => [p, pyraFacts(p.size)]), PYRA);
  add("megaminxes", [megaminx, gigaminx, teraminx, masterKilominx, eliteKilominx].map((p) => [p, minxFacts(p.twisty)]), MEGA);
  add("squares", [[square1, sqFacts(false)], [square2, sqFacts(true)]], SQ);
  add("skewb", [[skewb, skewbFacts]], SKEWB);
  it("every check is used (a reworded hint can't quietly lose its check)", () => {
    expect(lost.flatMap((f) => f())).toEqual([]);
  });
});
