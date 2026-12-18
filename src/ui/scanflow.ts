import { APP_ID } from "../app";
// "Show me your cube" for the 3x3, Round 2b: Dan points one side at a time
// straight at the camera. A big square with nine dots sits over the live
// picture; each dot shows the colour it reads. When the middle is a side we
// still need and all nine dots hold steady for about half a second, it
// captures by itself (buzz + flash). Yellow first, then the four sides in
// any order. Then "Is this your cube?" and straight on to the step.
import { groupRoute } from "../data";
import { isoSvg, llSvg, COLOURS } from "../cube/draw";
import { sendReport } from "./send";
import * as auto from "./autoshot";
import { applyAlg, turnAndRename, type Face, type State } from "../cube/sim";
import { cube3 } from "../data/cube3";
import type { Puzzle } from "../data/types";
import { lineUps, topWords, TURNS, withTurns } from "../read/lineup";
import type { RGB } from "../read/colour";
import { faceletsOfSlot, readFaces, SLOTS, type FaceReading, type Layout, type Scans, type Slot } from "../read/faces";
import { cellCentres, findGrid, isSide, isUneven, nominalGrid, SCAN_SIZE, type GridRead } from "../read/grid";
import { judge, WORD } from "../read/scan";
import { findStep, routeFor, type Found } from "../read/stage";
import * as store from "../store";
import { fileImage, grab, lastJpeg, startCamera, stopCamera } from "./camera";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export const COLOUR_WORD: Record<Face, string> = { U: "yellow", D: "white", F: "green", B: "blue", R: "orange", L: "red" };
const CYCLE: Face[] = ["U", "D", "F", "B", "R", "L"];
type Header = (title: string, back?: string, route?: string) => string;

const FRAME_MS = 110;

// ---------- the scan in progress ----------
let scans: Scans = {};
/** Scanning one side again (from the check screen): only that side. */
let redo: Slot | null = null;
let editing = false;

/** Start screen of the 3x3: one big button. Picking by pictures stays as a second choice. */
export function readStart(header: Header, solvedPic: string, smartButton = ""): string {
  const last = store.getRead();
  const again = last ? `<a class="row small" href="#/3x3/check"><span>See what the app read last time<small>${esc(when(last.at))}</small></span></a>` : "";
  return `${header("3x3 cube", groupRoute("3x3"))}<main>
    <div class="hero">${solvedPic}
      <p class="lead">Show me the <b>yellow top</b> and two sides (three photos) and I'll show you the next step. I take everything under the top as done.</p>
      <a class="btn big" href="#/3x3/last/scan/new">📷 Show me the top</a>
      ${smartButton}
    </div>
    <a class="row" href="#/3x3/scan/new"><span>Scan the whole cube<small>every side, one at a time: when more than the top is left</small></span></a>
    <a class="row" href="#/3x3/pick"><span>Pick it myself from pictures<small>if the camera doesn't work</small></span></a>
    ${again}</main>`;
}

/** Which side to ask for next (suggested order; any side we still need is fine). */
function nextSlot(): Slot | null {
  if (redo) return redo;
  if (!scans.yellow) return "yellow";
  for (const s of ["green", "warmA", "blue", "warmB"] as Slot[]) if (!scans[s]) return s;
  return null;
}

/** Plain words for the next side, with a small picture of how to hold it. */
function ask(slot: Slot): { words: string; pic: string } {
  if (slot === "yellow")
    return {
      words: redo ? `Show me the <b>yellow</b> side again, <b>green at the bottom</b>.` : `Tip the cube so the <b>yellow</b> side faces the camera, with <b>green at the bottom</b>. Fill the square.`,
      pic: holdPic("U", "F", "bottom"),
    };
  // orange and red are told apart at the end, so after one of them just ask for "the other one"
  const otherWarm = slot === "warmA" ? scans.warmB : slot === "warmB" ? scans.warmA : undefined;
  const colour = slot === "green" || slot === "blue" ? slot : otherWarm ? "the other of orange and red" : "orange";
  const face: Face = slot === "green" ? "F" : slot === "blue" ? "B" : "R";
  if (otherWarm && !redo) return { words: `Now turn it so the <b>last side</b> (orange or red) faces you, <b>yellow still on top</b>.`, pic: holdPic(face, "U", "top") };
  const rest = redo ? "" : ` <small>(Any side I haven't seen is fine.)</small>`;
  return { words: `Now turn it so <b>${colour}</b> faces you, <b>yellow still on top</b>.${rest}`, pic: holdPic(face, "U", "top") };
}

/** A small flat picture: the side facing the camera, with a strip of the neighbouring colour above or below. */
function holdPic(face: Face, strip: Face, where: "top" | "bottom"): string {
  const cells = [...Array(9).keys()].map((k) => `<rect x="${6 + (k % 3) * 14}" y="${(where === "top" ? 14 : 4) + Math.floor(k / 3) * 14}" width="13" height="13" rx="2" fill="${COLOURS[face]}"/>`).join("");
  const y = where === "top" ? 2 : 48;
  const band = `<rect x="6" y="${y}" width="41" height="9" rx="2" fill="${COLOURS[strip]}" opacity=".9"/>`;
  return `<svg class="holdpic" viewBox="0 0 53 60" width="53" height="60" aria-hidden="true"><rect x="3" y="${where === "top" ? 0 : 1}" width="47" height="${where === "top" ? 59 : 58}" rx="6" fill="#1f2328"/>${band}${cells}</svg>`;
}

function progress(): string {
  return `<div class="progress" aria-label="Sides done">${SLOTS.map((s) => {
    const sc = scans[s];
    const fill = sc ? `rgb(${sc.samples[4].join(",")})` : "transparent";
    return `<span class="pip ${sc ? "on" : ""}" style="background:${fill}"></span>`;
  }).join("")}</div>`;
}

export function scanScreen(header: Header, arg?: string): string {
  if (arg === "new") { scans = {}; redo = null; }
  else if (arg && (SLOTS as string[]).includes(arg)) startRedo(arg as Slot);
  const slot = nextSlot() ?? "yellow";
  const { words, pic } = ask(slot);
  const g = nominalGrid(SCAN_SIZE);
  const h = g.size / 2;
  const n = Object.keys(scans).length;
  const title = redo ? "Scan that side again" : `Side ${Math.min(5, n + 1)} of 5`;
  return `${header(title, redo ? "/3x3/check" : "/3x3")}<main class="camera scan">
    <div class="ask">${pic}<p class="lead" id="ask">${words}</p></div>
    <div class="viewfinder"><video id="video" autoplay playsinline muted></video>
      <svg class="guide" id="dots" viewBox="0 0 ${SCAN_SIZE} ${SCAN_SIZE}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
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

function startRedo(slot: Slot) {
  const saved = store.getRead();
  if (!saved) return;
  scans = fromSaved(saved);
  redo = slot;
}

let timer: number | null = null;
let last: GridRead | null = null;

/** After the scan screen is on the page: start the live picture and the loop. */
export async function startScanScreen() {
  const video = document.getElementById("video") as HTMLVideoElement | null;
  const shoot = document.getElementById("shoot");
  if (!video || !shoot) return;
  stopLoop();
  const live = await startCamera(video);
  if (!document.body.contains(video)) return stopCamera();
  if (!live) {
    video.closest(".viewfinder")?.classList.add("still");
    setSay("I can't use the live camera here. Take a photo of the side instead.");
    shoot.innerHTML = `<label class="btn big">📷 Take a photo of this side<input type="file" accept="image/*" capture="environment" data-scanfile hidden></label>`;
    return;
  }
  shoot.innerHTML = auto.shootHtml("data-capture");
  last = null;
  auto.begin("3x3", nextSlot() ?? "");
  timer = window.setInterval(() => tick(video), FRAME_MS);
}

export function stopLoop() {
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
  const rad = r.grid.size / 3 * 0.22;
  g.innerHTML = cellCentres(r.grid).map(([x, y], k) => {
    const c = r.cells[k];
    const bad = c.kind === "bad" || isUneven(c);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad.toFixed(1)}" fill="rgb(${c.rgb.join(",")})" stroke="${ok ? "#22c55e" : bad ? "#e11d48" : "#fff"}" stroke-width="${ok ? 3 : 2}"/>`;
  }).join("");
}

function tick(video: HTMLVideoElement) {
  if (!document.body.contains(video)) { stopLoop(); return; }
  if (auto.paused()) return;
  const img = grab(video, video.videoWidth, video.videoHeight, SCAN_SIZE);
  if (!img) return;
  const r = findGrid(img, last?.grid);
  last = r;
  const j = judge(r, redo ? {} : scans, redo ?? undefined);
  drawDots(r, !!j.found);
  // for headless checks (scripts/check-scan.mjs): what the scan sees right now
  (window as unknown as { __scan: unknown }).__scan = { score: +r.score.toFixed(2), seen: j.seen, centre: r.cells[4].rgb, kinds: r.cells.map((c) => (isUneven(c) ? "uneven" : c.kind)).join(",") };
  const a = auto.look({ key: j.found ?? "", found: !!j.found, same: false, say: j.say, cells: r.cells, uneven: r.cells.map(isUneven), S: SCAN_SIZE, x: r.grid.cx, y: r.grid.cy, fill: r.grid.size / nominalGrid(SCAN_SIZE).size, score: r.score, edge: r.rim }, video);
  // it knows which side this is and can't take it yet (wrong side, pale middle): say that, not "fill the square"
  setSay(!j.found && j.seen && isSide(r) ? j.say : a.say);
  if (a.take && j.found) capture(j.found, r, a.take.samples, a.take.uneven, false);
}

/** "Take it now": capture the current frame even if it isn't steady. */
export function captureNow() {
  if (!last || auto.paused()) return;
  const j = judge(last, redo ? {} : scans, redo ?? undefined);
  const slot = j.found ?? redo ?? guessSlot(j.seen);
  if (!slot) { setSay("Show me a side I still need: " + needWords()); return; }
  capture(slot, last, last.cells.map((c) => c.rgb), last.cells.map(isUneven), true);
}

function guessSlot(seen: ReturnType<typeof judge>["seen"]): Slot | null {
  if (!scans.yellow) return "yellow";
  if (seen === "green" || seen === "blue") return scans[seen] ? null : seen;
  if (seen === "warm") return !scans.warmA ? "warmA" : !scans.warmB ? "warmB" : null;
  return nextSlot();
}
const needWords = () => SLOTS.filter((s) => !scans[s]).map((s) => (s.startsWith("warm") ? "orange or red" : s === "yellow" ? "yellow" : WORD[s as "green" | "blue"])).filter((w, i, a) => a.indexOf(w) === i).join(", ");

function capture(slot: Slot, r: GridRead, samples: RGB[], uneven: boolean[], manual: boolean) {
  scans[slot] = { samples, uneven, jpeg: lastJpeg(), grid: r.grid, manual };
  last = null;
  const next = redo ? null : nextSlot();
  auto.gotIt(redo ? 1 : Object.keys(scans).length, redo ? 1 : 5, next);
  if (!next) { stopLoop(); return auto.afterTick(document.getElementById("video"), finish); }
  // same camera, next side: just change the words
  const { words, pic } = ask(next);
  const askEl = document.getElementById("ask");
  if (askEl) { askEl.innerHTML = words; askEl.previousElementSibling?.replaceWith(htmlEl(pic)); }
  document.querySelector(".progress")?.replaceWith(htmlEl(progress()));
  const h1 = document.querySelector("header h1");
  if (h1) h1.textContent = `Side ${Object.keys(scans).length + 1} of 5`;
  setSay(`Got it ✓ ${words.replace(/<[^>]+>/g, "").split(".")[0]}.`);
}

const htmlEl = (html: string) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild!; };
/** No live camera: one photo per side. */
export async function onScanFile(file: File) {
  const bmp = await fileImage(file);
  const img = grab(bmp, bmp.width, bmp.height, SCAN_SIZE);
  if (!img) return;
  last = findGrid(img);
  captureNow();
}

function finish() {
  stopLoop();
  stopCamera();
  if (SLOTS.some((s) => !scans[s])) return;
  const prev = store.getRead();
  // a side scanned again: forget Dan's taps (they may not fit the new scan), and re-fit the layout
  const r = readFaces(scans);
  store.setRead({
    v: 2,
    at: redo && prev ? prev.at : Date.now(),
    scans: Object.fromEntries(SLOTS.map((s) => [s, scans[s]!])) as store.SavedRead["scans"],
    layout: r.layout,
    fixed: {},
  });
  redo = null;
  editing = false;
  location.hash = "#/3x3/check";
}

function fromSaved(s: store.SavedRead): Scans {
  const out: Scans = {};
  for (const k of SLOTS) if (s.scans[k]) out[k] = { ...s.scans[k], samples: s.scans[k].samples as RGB[] };
  return out;
}

function currentReading(): FaceReading | null {
  const s = store.getRead();
  if (!s) return null;
  try {
    return readFaces(fromSaved(s), s.fixed as Record<number, Face>, s.layout as Layout);
  } catch {
    return null;
  }
}

/** One side as the app read it, the same way round as the camera saw it. Tap a sticker to fix it. */
function faceSvg(r: FaceReading, slot: Slot, px = 104): string {
  const cells = faceletsOfSlot(slot, r.layout);
  const ring = new Set(r.doubtful);
  const fixed = store.getRead()?.fixed ?? {};
  const parts = cells.map((i, k) => {
    const x = 4 + (k % 3) * 31, y = 4 + Math.floor(k / 3) * 31;
    const col = COLOURS[(fixed[i] as Face) ?? r.shown[i]];
    const rg = ring.has(i);
    return `<rect data-sticker="${i}" x="${x}" y="${y}" width="29" height="29" rx="4" fill="${col}" stroke="${rg ? "#e11d48" : "#1f2328"}" stroke-width="${rg ? 3.5 : 1}" ${k === 4 ? "" : 'class="tap"'}/>`;
  });
  return `<svg viewBox="0 0 101 101" width="${px}" height="${px}" role="img" aria-label="The side as the app read it"><rect width="101" height="101" rx="8" fill="#1f2328"/>${parts.join("")}</svg>`;
}

const SIDE_NAME = (slot: Slot, r: FaceReading) =>
  slot === "yellow" ? "Yellow (top)" : slot === "green" ? "Green" : slot === "blue" ? "Blue" : (slot === "warmA") === r.layout.warmAIsOrange ? "Orange" : "Red";

/** "Is this your cube?" — each side's camera picture next to the colours as read. */
export function checkScreen(header: Header): string {
  const saved = store.getRead();
  const r = currentReading();
  if (!saved || !r) return `${header("Your cube", "/3x3")}<main><p class="lead">Nothing scanned yet.</p><a class="btn" href="#/3x3/scan/new">📷 Show me your cube</a></main>`;
  const fixedN = Object.keys(saved.fixed).length;
  let note = "";
  if (r.problem === "unreadable")
    note = `<p class="warn">These colours can't all be on a real cube. Check the stickers with a <b>red ring</b>: tap one to change its colour, or scan that side again.</p>`;
  else if (r.problem === "check") note = `<p class="warn">I wasn't sure about the stickers with a <b>red ring</b>. Check them against your cube (tap one to change it).</p>`;
  const order: Slot[] = ["yellow", "green", r.layout.warmAIsOrange ? "warmA" : "warmB", "blue", r.layout.warmAIsOrange ? "warmB" : "warmA"];
  const rows = order.map((slot) => {
    const sc = saved.scans[slot];
    const again = r.rescan.includes(slot) ? `<a class="chip small" href="#/3x3/scan/${slot}">Scan this side again</a>` : "";
    return `<div class="side-row">${sc?.jpeg ? `<img src="${sc.jpeg}" alt="What the camera saw">` : `<span class="nopic"></span>`}${faceSvg(r, slot)}<div class="side-name"><b>${SIDE_NAME(slot, r)}</b>${again}</div></div>`;
  }).join("");
  const help = editing ? `<p class="hint-line">Tap a sticker that's wrong to change its colour.</p>` : "";
  const blocked = r.problem === "unreadable";
  return `${header("Is this your cube?", "/3x3")}<main class="check ${editing ? "editing" : ""}">
    ${note}
    <p class="lead">What the camera saw (left) and the colours I read (right). Do they match your cube?</p>
    ${rows}${help}
    <div class="actions">
      <button type="button" class="btn big" data-yes ${blocked ? "disabled" : ""}>${blocked ? "Fix the red rings first" : "Yes, that's my cube"}</button>
      <button type="button" class="chip" data-edit aria-pressed="${editing}">${editing ? "Done fixing" : "Fix a colour"}${fixedN ? ` (${fixedN} fixed)` : ""}</button>
      <a class="chip" href="#/3x3/scan/new">Scan the whole cube again</a>
    </div>
    <p class="small-links"><button type="button" class="linkish" data-share>Send what the app saw</button> · <a href="#/3x3/pick">Pick it myself</a></p>
  </main>`;
}

export function onSticker(i: number) {
  editing = true;
  const saved = store.getRead();
  const r = currentReading();
  if (!saved || !r) return;
  const now = (saved.fixed[i] as Face) ?? r.shown[i];
  saved.fixed[i] = CYCLE[(CYCLE.indexOf(now) + 1) % CYCLE.length];
  store.setRead(saved);
}
export function toggleEdit() { editing = !editing; }

/** "Yes, that's my cube": work out the step and go there. */
export function onYes(): string {
  const r = currentReading();
  if (!r) return "/3x3/scan/new";
  if (r.problem === "unreadable") return "/3x3/check";
  let f: Found;
  try {
    f = findStep(r.fit.state, store.getMode("3x3"));
  } catch {
    store.setFound({ route: "/3x3/found", text: "I couldn't work out the step from these colours. Check them again, or pick it yourself from pictures.", at: Date.now() });
    return "/3x3/found";
  }
  const route = ["solved", "turn-top", "f2l-stuck"].includes(f.kind) ? "/3x3/found" : routeFor(f);
  store.setFound({ route, ...noteFor(f, r.fit.state), at: Date.now() });
  return route;
}

export type Note = Pick<store.Found, "text" | "extra" | "turns" | "pics">;
/** First turns for a case's moves, with Dan's cube drawn before and after each. */
export function turnsFor(p: Puzzle, stage: string, caseId: string, s: State, size: 2 | 3, draw: (t: State) => string): Pick<Note, "turns" | "pics"> {
  const turns = lineUps(stage, p.stages.find((x) => x.id === stage)!.cases!.find((c) => c.id === caseId)!.algs, s, size);
  if (!Object.keys(turns).length) return {};
  return { turns, pics: Object.fromEntries(["", ...Object.values(turns).map((t) => t.pre)].map((u) => [u, draw(u ? applyAlg(s, u) : s)])) };
}

/** The note on the step: what the scan (or the smart cube) found. */
export function noteFor(f: Found, s: State, from: "scan" | "cube" = "scan"): Note {
  const From = from === "cube" ? "From your cube" : "From your scan";
  const again = from === "cube" ? "and the smart cube will show me" : "then show me the cube again";
  switch (f.kind) {
    case "solved":
      return { text: "Your cube is solved! 🎉", extra: isoSvg(s, 3, "full", "top", 120) };
    case "turn-top": {
      return { text: `Almost there: just turn the top ${topWords(f.turns)} and every side will match.`, extra: llSvg(s, 3, "full", 110) };
    }
    case "cross":
      return { text: `${From}: the white cross on the bottom isn't finished yet (a side's bottom row doesn't match its middle colour).` };
    case "f2l": {
      const left = f.slotsLeft === 1 ? "It's the last gap." : `(${f.slotsLeft} gaps left.)`;
      return {
        text: `${From}: turn the whole cube so <b>${COLOUR_WORD[f.front]}</b> faces you and <b>${COLOUR_WORD[f.right]}</b> is on your right, yellow still on top (like this). The gap to fill is then at the front, on the right. ${left} <small>The pictures below may show other colours: match the shape.</small>`,
        extra: isoSvg(f.hold ? applyAlg(s, f.hold) : s, 3, "full", "top", 110),
        // (worked out on the cube with its colours renamed, drawn with its own)
        ...turnsFor(cube3, "f2l", f.caseId, f.hold ? turnAndRename(s, f.hold) : s, 3, () => ""),
        ...f2lPics(f.hold ? applyAlg(s, f.hold) : s),
      };
    }
    case "f2l-stuck":
      return { text: `A piece you need is stuck in the wrong gap. Lift it out to the top (turn that side up, turn the top, turn the side back), ${again}.`, extra: isoSvg(s, 3, "full", "top", 120) };
    case "case":
      return {
        text: `${From}: this is your next step. Hold the cube with <b>green facing you</b> and yellow on top. Your top looks like this:`,
        extra: llSvg(s, 3, "full", 96),
        ...turnsFor(cube3, f.stage, f.caseId, s, 3, (t) => llSvg(t, 3, "full", 96)),
      };
  }
}

const f2lPics = (s: State) => ({ pics: Object.fromEntries(TURNS.map((u) => [u, isoSvg(u ? applyAlg(s, u) : s, 3, "full", "top", 96)])) });

/** Steps that have no card of their own (solved, nearly solved, stuck piece). */
export function foundScreen(header: Header): string {
  const f = store.getFound();
  return `${header("Your cube", "/3x3")}<main>
    <div class="found big">${f?.extra ?? ""}<p>${f?.text ?? "Show me your cube first."}</p></div>
    <div class="actions"><a class="btn" href="#/3x3/scan/new">📷 Show me the cube again</a><a class="chip" href="#/3x3/pick">Pick it myself</a></div>
  </main>`;
}

/** The note at the top of a step that the scan led to. */
export function foundNote(route: string, alg?: string): string {
  const f = store.getFound();
  if (!f || f.route !== route) return "";
  const t = alg ? f.turns?.[alg] : undefined;
  if (!t || !f.pics) return `<div class="found">${f.extra ?? ""}<p>${f.text}</p></div>`;
  // "Turn the top once to the right first": your cube now → the turn → your cube ready for the moves
  const now = f.pics[""] ?? "";
  return `<div class="found turns"><p>${f.text}</p>${t.pre
    ? `<div class="turn-row">${now}<span>➜</span>${f.pics[t.pre] ?? ""}</div><p class="first"><b>First turn the top ${topWords(t.pre)}</b> (${t.pre})${t.pre === "U2" ? "" : `: its front row moves to your ${t.pre === "U" ? "left" : "right"}`}. Then do the moves below.</p>`
    : `<div class="turn-row">${now}</div><p class="first"><b>Don't turn the top</b>: it's already the right way round. Just do the moves below.</p>`}${
    t.post ? `<p>At the very end, turn the top ${topWords(t.post)} (${t.post}).</p>` : ""}</div>`;
}
/** What the animation plays on this page: the moves, with the turns of the top for Dan's cube put in. */
export function playFor(route: string, alg: string): string {
  const f = store.getFound();
  return f?.route === route ? withTurns(alg, f.turns?.[alg]) : alg;
}

/** Everything the app saw, as a file Dan can send (only when he taps the button). */
export async function shareReading(version: string) {
  const saved = store.getRead();
  if (!saved) return;
  const r = currentReading();
  const slots = SLOTS.filter((s) => saved.scans[s]);
  const json = JSON.stringify({
    app: APP_ID, version, kind: "face-scan", ...saved,
    // the five camera pictures, also as files on the PC (see scripts/phone.mjs)
    photos: slots.map((s) => saved.scans[s].jpeg ?? ""),
    photoNames: slots.map((s) => (s.startsWith("warm") && r ? ((s === "warmA") === r.layout.warmAIsOrange ? "orange" : "red") : s)),
    shown: r?.shown, problem: r?.problem, doubtful: r?.doubtful, conflicts: r?.conflicts,
    stuck: auto.stuckFor("3x3"), screen: [innerWidth, innerHeight], agent: navigator.userAgent,
  }, null, 1);
  // When the app comes from Dan's PC (npm run phone), send it straight there.
  const btn = document.querySelector<HTMLElement>("[data-share]");
  const how = await sendReport(json, `cube-scan-${new Date(saved.at).toISOString().slice(0, 16).replace(/[:T]/g, "-")}.json`, "What the cube app saw");
  if (btn && how === "pc") btn.textContent = "Sent to your PC ✓";
}

function when(at: number) {
  return new Date(at).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" });
}
