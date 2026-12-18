import { APP_ID } from "../app";
// "Show me your cube" for the 2x2 (Round 5). Same idea as the 3x3 face
// scan — a square with dots over the live picture, auto-capture when the
// dots hold steady — but four dots, and the sides are known by the order
// they're shown (a 2x2 has no middles): top, front, then turn the whole
// cube a quarter to the left for the right, back and left sides. Then "Is
// this your cube?" (tap to fix, red rings, never a different cube) and
// straight on to the step.
//
// Round 6b: the same screens scan the 4x4 (16 dots). Its middles move, so
// its sides are known by the same order. `use(pid)` picks the puzzle.
import { findPuzzle, groupRoute } from "../data";
import { cube2 } from "../data/cube2";
import { topWords } from "../read/lineup";
import { COLOURS, isoSvg, llSvg } from "../cube/draw";
import { applyAlg, type Face, type State } from "../cube/sim";
import { isoSvgN } from "../cube/drawN";
import { faceletsN, readFacesN, type ReadingN } from "../read/facesN";
import { findStepN, routeForN, type FoundN } from "../read/stageN";
import { noteFor, turnsFor, type Note } from "./scanflow";
import type { RGB } from "../read/colour";
import { FACELETS2, readFaces2, SLOTS2, type Reading2, type Scans2, type Slot2 } from "../read/faces2";
import { cellCentres, findGrid, isUneven, nominalGrid, SCAN_SIZE, type GridRead } from "../read/grid";
import { judge2 } from "../read/scan2";
import { findStep2, routeFor2, type Found2 } from "../read/stage2";
import * as store from "../store";
import { fileImage, grab, lastJpeg, startCamera, stopCamera } from "./camera";
import { sendReport } from "./send";
import * as auto from "./autoshot";

type Header = (title: string, back?: string, route?: string) => string;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const CYCLE: Face[] = ["U", "D", "F", "B", "R", "L"];
const FRAME_MS = 110;

/** Which puzzle these screens are for: the 2x2, the 4x4 or (Round 11) the 5x5. */
let P: { pid: string; N: 2 | 4 | 5 | 6 | 7 } = { pid: "2x2", N: 2 };
/** Round 13: the 6x6 and 7x7 too. */
export function use(pid: string) { const n = +pid[0]; P = { pid: ["4x4", "5x5", "6x6", "7x7"].includes(pid) ? pid : "2x2", N: ([4, 5, 6, 7].includes(n) ? n : 2) as 2 | 4 | 5 | 6 | 7 }; }
const getRead = () => store.getReadSq(P.pid);
const setRead = (r: store.SavedRead2 | null) => store.setReadSq(P.pid, r);
type AnyReading = (Reading2 | ReadingN) & { doubtful: number[]; shown: Face[]; rescan: Slot2[] };

let scans: Scans2 = {};
let redo: Slot2 | null = null;
let editing = false;

const NAME: Record<Slot2, string> = { top: "Top", front: "Front", right: "Right side", back: "Back", left: "Left side" };

/** Start screen of the 2x2. */
export function readStart2(header: Header, solvedPic: string): string {
  const last = getRead();
  const again = last ? `<a class="row small" href="#/${P.pid}/check"><span>See what the app read last time<small>${esc(new Date(last.at).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" }))}</small></span></a>` : "";
  return `${header(`${P.pid} cube`, groupRoute(P.pid))}<main>
    <div class="hero">${solvedPic}
      ${P.N === 2 ? `<p class="lead">Show me the <b>yellow top</b> and two sides (three photos) and I'll show you the next step. I take the white layer as done.</p>
      <a class="btn big" href="#/2x2/last/scan/new">📷 Show me the top</a>
    </div>
    <a class="row" href="#/2x2/scan/new"><span>Scan the whole cube<small>every side, one at a time: when the white layer isn't done</small></span></a>` : `<p class="lead">Show me each side of your ${P.pid}, one at a time, and I'll show you the next step.</p>
      <a class="btn big" href="#/${P.pid}/scan/new">📷 Show me your cube</a>
    </div>`}
    <a class="row" href="#/${P.pid}/pick"><span>Pick it myself from pictures<small>if the camera doesn't work</small></span></a>
    ${again}</main>`;
}

function nextSlot(): Slot2 | null {
  if (redo) return redo;
  return SLOTS2.find((s) => !scans[s]) ?? null;
}

function ask(slot: Slot2): string {
  if (redo) return `Show me the <b>${NAME[slot].toLowerCase()}</b> again, held the same way as before.`;
  switch (slot) {
    case "top":
      return `Hold the cube with the <b>white ${P.N === 2 ? "layer" : "side"} on the bottom</b> (if you've started it). Tip it so the <b>top</b> faces the camera, the side that faced you at the <b>bottom</b> of the square.`;
    case "front":
      return `Now hold it upright again, top on top, and show me the <b>side that faced you</b>.`;
    default:
      return `Turn the <b>whole cube a quarter turn to the left</b> (the side on your right comes to the front). Top still on top.`;
  }
}

function progress(): string {
  return `<div class="progress" aria-label="Sides done">${SLOTS2.map((s) => {
    const sc = scans[s];
    return `<span class="pip ${sc ? "on" : ""}" style="background:${sc ? `rgb(${sc.samples[0].join(",")})` : "transparent"}"></span>`;
  }).join("")}</div>`;
}

export function scanScreen2(header: Header, arg?: string): string {
  if (arg === "new") { scans = {}; redo = null; }
  else if (arg && (SLOTS2 as string[]).includes(arg)) {
    const saved = getRead();
    if (saved) { scans = fromSaved(saved); redo = arg as Slot2; }
  }
  const slot = nextSlot() ?? "top";
  const g = nominalGrid(SCAN_SIZE, P.N), h = g.size / 2;
  const n = Object.keys(scans).length;
  const title = redo ? "Scan that side again" : `Side ${Math.min(5, n + 1)} of 5`;
  return `${header(title, redo ? `/${P.pid}/check` : `/${P.pid}`)}<main class="camera scan">
    <div class="ask"><p class="lead" id="ask">${ask(slot)}</p></div>
    <div class="viewfinder"><video id="video" autoplay playsinline muted></video>
      <svg class="guide" viewBox="0 0 ${SCAN_SIZE} ${SCAN_SIZE}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect x="${g.cx - h}" y="${g.cy - h}" width="${g.size}" height="${g.size}" rx="10" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="1.6" stroke-dasharray="6 4"/>
        <rect class="fill" pathLength="100" x="${g.cx - h}" y="${g.cy - h}" width="${g.size}" height="${g.size}" rx="10"/>
        <g id="dotg"></g>
      </svg>
      ${auto.overlay}
    </div>
    <p class="say" id="say">Starting the camera…</p>
    ${redo ? "" : progress()}
    <div id="shoot" class="shoot"></div>
  </main>`;
}

let timer: number | null = null;
let last: GridRead | null = null;
/** The side just taken (so the same side isn't taken twice before Dan turns the cube). */
let justTaken: RGB[] | undefined;

export async function startScanScreen2() {
  const video = document.getElementById("video") as HTMLVideoElement | null;
  const shoot = document.getElementById("shoot");
  if (!video || !shoot) return;
  stopLoop2();
  justTaken = undefined;
  const live = await startCamera(video);
  if (!document.body.contains(video)) return stopCamera();
  if (!live) {
    video.closest(".viewfinder")?.classList.add("still");
    setSay("I can't use the live camera here. Take a photo of the side instead.");
    shoot.innerHTML = `<label class="btn big">📷 Take a photo of this side<input type="file" accept="image/*" capture="environment" data-scanfile2 hidden></label>`;
    return;
  }
  shoot.innerHTML = auto.shootHtml("data-capture2");
  last = null;
  auto.begin(P.pid, nextSlot() ?? "");
  timer = window.setInterval(() => tick(video), FRAME_MS);
}

export function stopLoop2() {
  if (timer !== null) clearInterval(timer);
  timer = null;
}

function setSay(html: string) {
  const el = document.getElementById("say");
  if (el) el.innerHTML = html;
}

function drawDots(r: GridRead, ok: boolean) {
  const g = document.getElementById("dotg");
  if (!g) return;
  const rad = (r.grid.size / P.N) * 0.18;
  g.innerHTML = cellCentres(r.grid).map(([x, y], k) => {
    const c = r.cells[k];
    const bad = c.kind === "bad" || isUneven(c);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad.toFixed(1)}" fill="rgb(${c.rgb.join(",")})" stroke="${ok ? "#22c55e" : bad ? "#e11d48" : "#fff"}" stroke-width="${ok ? 3 : 2}"/>`;
  }).join("");
}

function tick(video: HTMLVideoElement) {
  if (!document.body.contains(video)) { stopLoop2(); return; }
  if (auto.paused()) return;
  const img = grab(video, video.videoWidth, video.videoHeight, SCAN_SIZE);
  if (!img) return;
  const r = findGrid(img, last?.grid, P.N);
  last = r;
  const j = judge2(r, justTaken);
  drawDots(r, j.found);
  const a = auto.look({ key: nextSlot() ?? "", found: j.found, same: j.same, say: j.say, cells: r.cells, uneven: r.cells.map(isUneven), S: SCAN_SIZE, x: r.grid.cx, y: r.grid.cy, fill: r.grid.size / nominalGrid(SCAN_SIZE, P.N).size, score: r.score, edge: r.rim }, video);
  (window as unknown as { __scan2: unknown }).__scan2 = { score: +r.score.toFixed(2), ok: j.ok, found: j.found, say: a.say };
  setSay(a.say);
  if (a.take) capture(r, a.take.samples, a.take.uneven, false);
}

const htmlEl = (html: string) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild!; };

export function captureNow2() {
  if (last && !auto.paused()) capture(last, last.cells.map((c) => c.rgb), last.cells.map(isUneven), true);
}

function capture(r: GridRead, samples: RGB[], uneven: boolean[], manual: boolean) {
  const slot = nextSlot();
  if (!slot) return;
  scans[slot] = { samples, uneven, jpeg: lastJpeg(), grid: r.grid, manual };
  justTaken = samples;
  last = null;
  const next = redo ? null : nextSlot();
  auto.gotIt(redo ? 1 : Object.keys(scans).length, redo ? 1 : 5, next);
  if (!next) { stopLoop2(); return auto.afterTick(document.getElementById("video"), finish); }
  const askEl = document.getElementById("ask");
  if (askEl) askEl.innerHTML = ask(next);
  document.querySelector(".progress")?.replaceWith(htmlEl(progress()));
  const h1 = document.querySelector("header h1");
  if (h1) h1.textContent = `Side ${Object.keys(scans).length + 1} of 5`;
  setSay(`Got the ${NAME[slot].toLowerCase()} ✓`);
}

export async function onScanFile2(file: File) {
  const bmp = await fileImage(file);
  const img = grab(bmp, bmp.width, bmp.height, SCAN_SIZE);
  if (!img) return;
  last = findGrid(img, undefined, P.N);
  captureNow2();
}

function finish() {
  stopLoop2();
  stopCamera();
  if (SLOTS2.some((s) => !scans[s])) return;
  const prev = getRead();
  setRead({ v: 1, at: redo && prev ? prev.at : Date.now(), scans: Object.fromEntries(SLOTS2.map((s) => [s, scans[s]!])), fixed: {} });
  redo = null;
  editing = false;
  location.hash = `#/${P.pid}/check`;
}

function fromSaved(s: store.SavedRead2): Scans2 {
  const out: Scans2 = {};
  for (const k of SLOTS2) if (s.scans[k]) out[k] = { ...s.scans[k], samples: s.scans[k].samples as RGB[] };
  return out;
}

function currentReading(): AnyReading | null {
  const s = getRead();
  if (!s) return null;
  try { return P.N === 2 ? readFaces2(fromSaved(s), s.fixed as Record<number, Face>) : readFacesN(fromSaved(s), P.N as 4 | 5 | 6 | 7, s.fixed as Record<number, Face>); } catch { return null; }
}
const facelets = () => (P.N === 2 ? FACELETS2 : faceletsN(P.N));

function faceSvg(r: AnyReading, slot: Slot2, px = 104): string {
  const ring = new Set(r.doubtful);
  const fixed = getRead()?.fixed ?? {};
  const N = P.N, cell = 94 / N, w = cell - 2;
  const parts = facelets().filter((f) => f.slot === slot).map((f) => {
    const x = 4 + (f.k % N) * cell, y = 4 + Math.floor(f.k / N) * cell;
    const rg = ring.has(f.i);
    return `<rect data-sticker2="${f.i}" class="tap" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}" rx="${N > 2 ? 3 : 5}" fill="${COLOURS[(fixed[f.i] as Face) ?? r.shown[f.i]]}" stroke="${rg ? "#e11d48" : "#1f2328"}" stroke-width="${rg ? 3.5 : 1}"/>`;
  });
  return `<svg viewBox="0 0 101 101" width="${px}" height="${px}" role="img" aria-label="The side as the app read it"><rect width="101" height="101" rx="8" fill="#1f2328"/>${parts.join("")}</svg>`;
}

export function checkScreen2(header: Header): string {
  const saved = getRead();
  const r = currentReading();
  if (!saved || !r) return `${header("Your cube", `/${P.pid}`)}<main><p class="lead">Nothing scanned yet.</p><a class="btn" href="#/${P.pid}/scan/new">📷 Show me your cube</a></main>`;
  const fixedN = Object.keys(saved.fixed).length;
  let note = "";
  if (r.problem === "unreadable")
    note = `<p class="warn">These colours can't all be on a real cube. Check the stickers with a <b>red ring</b>: tap one to change its colour, or scan that side again. <small>(Turned the cube the other way between sides? Scan the whole cube again.)</small></p>`;
  else if (r.problem === "check") note = `<p class="warn">I wasn't sure about the stickers with a <b>red ring</b>. Check them against your cube (tap one to change it).</p>`;
  const rows = SLOTS2.map((slot) => {
    const sc = saved.scans[slot];
    const again = r.rescan.includes(slot) ? `<a class="chip small" href="#/${P.pid}/scan/${slot}">Scan this side again</a>` : "";
    return `<div class="side-row">${sc?.jpeg ? `<img src="${sc.jpeg}" alt="What the camera saw">` : `<span class="nopic"></span>`}${faceSvg(r, slot)}<div class="side-name"><b>${NAME[slot]}</b>${again}</div></div>`;
  }).join("");
  const blocked = r.problem === "unreadable";
  return `${header("Is this your cube?", `/${P.pid}`)}<main class="check ${editing ? "editing" : ""}">
    ${note}
    <p class="lead">What the camera saw (left) and the colours I read (right). Do they match your cube?</p>
    ${rows}${editing ? `<p class="hint-line">Tap a sticker that's wrong to change its colour.</p>` : ""}
    <div class="actions">
      <button type="button" class="btn big" data-yes2 ${blocked ? "disabled" : ""}>${blocked ? "Fix the red rings first" : "Yes, that's my cube"}</button>
      <button type="button" class="chip" data-edit2 aria-pressed="${editing}">${editing ? "Done fixing" : "Fix a colour"}${fixedN ? ` (${fixedN} fixed)` : ""}</button>
      <a class="chip" href="#/${P.pid}/scan/new">Scan the whole cube again</a>
    </div>
    <p class="small-links"><button type="button" class="linkish" data-share2>Send what the app saw</button> · <a href="#/${P.pid}/pick">Pick it myself</a></p>
  </main>`;
}

export function onSticker2(i: number) {
  editing = true;
  const saved = getRead();
  const r = currentReading();
  if (!saved || !r) return;
  const now = (saved.fixed[i] as Face) ?? r.shown[i];
  saved.fixed[i] = CYCLE[(CYCLE.indexOf(now) + 1) % CYCLE.length];
  setRead(saved);
}
export function toggleEdit2() { editing = !editing; }

/** "Yes, that's my cube": the step, with a note on how to hold the cube. */
export function onYes2(): string {
  const r = currentReading();
  if (!r) return `/${P.pid}/scan/new`;
  if (r.problem === "unreadable") return `/${P.pid}/check`;
  if (P.N >= 4) {
    let f: FoundN;
    try { f = findStepN((r as ReadingN).state, P.N as 4 | 5 | 6 | 7, store.getMode("3x3")); }
    catch {
      store.setFound({ route: `/${P.pid}/found`, text: "I couldn't work out the step from these colours. Check them again, or pick it yourself from pictures.", at: Date.now() });
      return `/${P.pid}/found`;
    }
    const route = routeForN(f, P.pid);
    store.setFound({ route, ...noteForN(f, r as ReadingN), at: Date.now() });
    return route;
  }
  const f = findStep2((r as Reading2).state);
  const route = routeFor2(f);
  store.setFound({ route, ...noteFor2(f, (r as Reading2).state), at: Date.now() });
  return route;
}

export function noteFor2(f: Found2, s: State): Note {
  const held = applyAlg(s, f.hold);
  switch (f.kind) {
    case "solved":
      return { text: "Your cube is solved! 🎉", extra: isoSvg(held, 2, "full", "top", 120) };
    case "turn-top":
      return { text: `Almost there: hold the white layer on the bottom and turn the top ${topWords(f.turns)}. Every side will match.`, extra: llSvg(held, 2, "full", 110) };
    case "layer": {
      const left = f.done === 3 ? "It's the last white corner." : `(${4 - f.done} white corners to go.)`;
      return {
        text: `From your scan: hold the cube with <b>white on the bottom</b>, turned so the gap for the <b>white–green–orange</b> corner is at the front, on the right (like this). ${left} <small>Then do the same for the next white corner.</small>`,
        extra: isoSvg(applyAlg(held, f.top), 2, "full", "top", 110),
        turns: Object.fromEntries(cube2.stages.find((x) => x.id === "layer")!.cases!.find((c) => c.id === f.caseId)!.algs.map((a) => [a, { pre: f.top, post: "" }])),
        pics: Object.fromEntries(["", f.top].map((u) => [u, isoSvg(u ? applyAlg(held, u) : held, 2, "full", "top", 96)])),
      };
    }
    case "layer-stuck":
      return { text: `A white corner is in the bottom layer but in the wrong place. Hold it at the front, on the right (white layer on the bottom), do the <b>Sexy move</b> once (R U R' U') to lift it to the top, then show me the cube again.`, extra: isoSvg(held, 2, "full", "top", 120) };
    case "case":
      return {
        text: `From your scan: hold the cube with the <b>white layer on the bottom</b> and the <b>green</b> side of that layer facing you. Your top looks like this:`,
        extra: llSvg(held, 2, "full", 96),
        ...turnsFor(cube2, f.stage, f.caseId, held, 2, (t) => llSvg(t, 2, "full", 96)),
      };
  }
}

/** The 4x4: which of the big-cube steps, or the 3x3 step it has become. */
function noteForN(f: FoundN, r: ReadingN): Note {
  const pic = isoSvgN(r.state, r.N, "full", 120);
  switch (f.kind) {
    case "centres":
      return { text: `From your scan: the <b>middles</b> aren't all done yet (${f.done} of 6 sides have a one-colour middle). Build them next.`, extra: pic };
    case "edges":
      return { text: `From your scan: the middles are done ✓. Now <b>pair the edges</b> (${f.done} of 12 edges are paired).`, extra: pic };
    case "edge-flip":
      return { text: `From your scan: the middles are done ✓ and 11 edges are paired. The last edge's ${f.caseId === "l2e-parity" ? "two outer halves" : "two halves next to its middle piece"} are the wrong way round (its middle piece is fine): that's the <b>last-edge parity</b>. Hold that edge at the front, on top.`, extra: pic };
    case "parity": {
      const two = f.caseId === "oll-parity" ? "one top edge is flipped" : "two top edges are swapped";
      // which way to turn the top first: only known for the case's first moves
      if (f.turn) {
        // (every version of these flips or swaps the same front pieces, so the same first turn of the top)
        const algs = findPuzzle(P.pid)!.stages.find((x) => x.id === "parity")!.cases!.find((c) => c.id === f.caseId)!.algs;
        return {
          text: `From your scan: <b>${f.caseId === "oll-parity" ? "OLL" : "PLL"} parity</b> — ${two}, which can't happen on a 3x3. Hold the cube with <b>green facing you</b> and yellow on top. Your top looks like this (edges drawn as one piece):`,
          extra: pic,
          turns: Object.fromEntries(algs.map((a) => [a, f.turn!])),
          pics: Object.fromEntries(["", f.turn.pre].map((u) => [u, llSvg(u ? applyAlg(f.cube, u) : f.cube, 3, "full", 96)])),
        };
      }
      return f.caseId === "oll-parity"
        ? { text: `From your scan: <b>OLL parity</b> — one top edge is flipped, which can't happen on a 3x3. Hold that edge at the front, top on top.`, extra: pic }
        : { text: `From your scan: <b>PLL parity</b> — two top edges are swapped, which can't happen on a 3x3. The corners aren't done yet either, so hold it any way round (yellow on top): do these moves once, then show me the cube again.`, extra: pic };
    }
    case "three": {
      const n = noteFor(f.found, f.cube);
      return { ...n, text: `Middles and edges done ✓ — it's a 3x3 now. ${n.text}` };
    }
  }
}

export function foundScreen2(header: Header): string {
  const f = store.getFound();
  return `${header("Your cube", `/${P.pid}`)}<main>
    <div class="found big">${f?.extra ?? ""}<p>${f?.text ?? "Show me your cube first."}</p></div>
    <div class="actions"><a class="btn" href="#/${P.pid}/scan/new">📷 Show me the cube again</a><a class="chip" href="#/${P.pid}/pick">Pick it myself</a></div>
  </main>`;
}

export async function shareReading2(version: string) {
  const saved = getRead();
  if (!saved) return;
  const r = currentReading();
  const json = JSON.stringify({
    app: APP_ID, version, kind: `face-scan-${P.pid}`, ...saved,
    photos: SLOTS2.map((s) => saved.scans[s]?.jpeg ?? ""), photoNames: SLOTS2,
    shown: r?.shown, problem: r?.problem, doubtful: r?.doubtful, conflicts: r?.conflicts,
    stuck: auto.stuckFor(P.pid), screen: [innerWidth, innerHeight], agent: navigator.userAgent,
  }, null, 1);
  const btn = document.querySelector<HTMLElement>("[data-share2]");
  const how = await sendReport(json, `cube-scan-${P.pid}-${new Date(saved.at).toISOString().slice(0, 16).replace(/[:T]/g, "-")}.json`, `What the cube app saw (${P.pid})`);
  if (btn && how === "pc") btn.textContent = "Sent to your PC ✓";
}
