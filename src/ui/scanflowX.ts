import { APP_ID } from "../app";
// "Show me your puzzle" for puzzles that aren't cubes (Round 12; Dan: "I
// meant to be able to take the pic"). The same screens as the cube scans —
// an outline with dots over the live picture, auto-capture when the dots
// hold steady, sides known by the order shown, then "Is this your puzzle?"
// (tap to fix, red rings, never a different puzzle) and on to the step — for
// any shape of side. Each puzzle brings its own description (ScanDef).
import * as auto from "./autoshot";
import { sameSide } from "../read/auto";
import { dotsOf, findShape, isUnevenS, judgeShape, nominalPlace, scorePlace, SHAPE_SIZE, toPic, type Layout, type Place, type ShapeRead } from "../read/shapes";
import type { RGB } from "../read/colour";
import { groupRoute } from "../data";
import * as store from "../store";
import { fileImage, grab, lastJpeg, startCamera, stopCamera } from "./camera";
import { sendReport } from "./send";

type Header = (title: string, back?: string, route?: string) => string;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const FRAME_MS = 120;

export interface ScanX { samples: RGB[]; uneven?: boolean[]; jpeg?: string; grid?: Place; manual?: boolean }
export type ScansX = Record<string, ScanX>;
export interface ReadingX {
  /** colour name per sticker (index i), as shown on the check screen */
  shown: string[];
  doubtful: number[];
  problem: null | "check" | "unreadable";
  rescan: string[];
  conflicts?: number[];
}
/** The step a scan leads to, with the note on it (and, for the cubes, the first turn of the top). */
export type StepX = { route: string; text: string; extra?: string } & Pick<store.Found, "turns" | "pics">;
export interface ScanDef {
  pid: string;
  /** "pyraminx": used in sentences */
  noun: string;
  slots: string[];
  slotName: Record<string, string>;
  layout(slot: string): Layout;
  /** sticker index of cell k of a slot */
  index(slot: string, k: number): number;
  ask(slot: string, redo: boolean): string;
  read(scans: ScansX, fixed: Record<number, string>): ReadingX;
  /** colour name → CSS colour; the order is the tap-to-change order */
  palette: Record<string, string> | ((r: ReadingX) => Record<string, string>);
  /** the step to go to, and what to say about it */
  step(r: ReadingX, scans: ScansX, fixed: Record<number, string>): StepX;
  /** v6.6 (Dan: "just take a picture of the last side and fill in the rest"): the quick scan, the default where there is one */
  last?: Pick<ScanDef, "slots" | "slotName" | "layout" | "index" | "ask" | "read" | "palette" | "step"> & { lead: string; button: string };
}

let D: ScanDef;
let base: ScanDef;
/** which scan was chosen for each puzzle this visit: the last side only, or all of it */
const chosen: Record<string, "last" | "all"> = {};
const modeOf = (def: ScanDef) => (def.last ? chosen[def.pid] ?? store.getReadSq(def.pid)?.mode ?? "last" : "all");
function choose(m: "last" | "all") { chosen[base.pid] = m; D = m === "last" && base.last ? { ...base, ...base.last } : base; }
const mode = () => (D !== base ? "last" : "all");
/** Colours to draw each colour name in (megaminx: as the camera saw each side's middle). */
const pal = (r: ReadingX) => (typeof D.palette === "function" ? D.palette(r) : D.palette);
export function use(def: ScanDef) { base = def; D = def; choose(modeOf(def)); }
const getRead = () => store.getReadSq(D.pid);
const setRead = (r: store.SavedRead2 | null) => store.setReadSq(D.pid, r);

let scans: ScansX = {};
let redo: string | null = null;
let editing = false;

export function readStartX(header: Header, solvedPic: string): string {
  const last = getRead();
  const again = last ? `<a class="row small" href="#/${D.pid}/check"><span>See what the app read last time<small>${esc(new Date(last.at).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" }))}</small></span></a>` : "";
  const L = base.last;
  return `${header(D.noun[0].toUpperCase() + D.noun.slice(1), groupRoute(D.pid))}<main>
    <div class="hero">${solvedPic}
      <p class="lead">${L ? L.lead : `Show me each side of your ${esc(D.noun)}, one at a time, and I'll show you the next step.`}</p>
      <a class="btn big" href="#/${D.pid}/scan/new">📷 ${L ? L.button : `Show me your ${esc(D.noun)}`}</a>
    </div>
    ${L ? `<a class="row" href="#/${D.pid}/scan/all"><span>Scan the whole ${esc(D.noun)}<small>every side, one at a time: when more than the last side is left</small></span></a>` : ""}
    <a class="row" href="#/${D.pid}/pick"><span>Pick it myself from pictures<small>if the camera doesn't work</small></span></a>
    ${again}</main>`;
}

const nextSlot = () => redo ?? D.slots.find((s) => !scans[s]) ?? null;

function progress(): string {
  return `<div class="progress" aria-label="Sides done">${D.slots.map((s) => {
    const sc = scans[s];
    return `<span class="pip ${sc ? "on" : ""}" style="background:${sc ? `rgb(${sc.samples[0].join(",")})` : "transparent"}"></span>`;
  }).join("")}</div>`;
}

const pxOf = (L: Layout) => L.px ?? SHAPE_SIZE;
function guideSvg(L: Layout): string {
  const pl = nominalPlace(pxOf(L));
  const pts = L.outline.map((p) => toPic(pl, p).map((v) => v.toFixed(1)).join(",")).join(" ");
  return `<polygon points="${pts}" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="1.6" stroke-dasharray="6 4" stroke-linejoin="round"/><polygon class="fill" pathLength="100" points="${pts}"/>`;
}

export function scanScreenX(header: Header, arg?: string): string {
  if (arg === "new" || arg === "all") { scans = {}; redo = null; choose(arg === "all" ? "all" : "last"); }
  else if (arg && D.slots.includes(arg)) {
    const saved = getRead();
    if (saved) { scans = fromSaved(saved); redo = arg; }
  }
  const slot = nextSlot() ?? D.slots[0];
  const n = Object.keys(scans).length;
  const title = redo ? "Scan that side again" : `Side ${Math.min(D.slots.length, n + 1)} of ${D.slots.length}`;
  return `${header(title, redo ? `/${D.pid}/check` : `/${D.pid}`)}<main class="camera scan">
    <div class="ask"><p class="lead" id="ask">${D.ask(slot, !!redo)}</p></div>
    <div class="viewfinder"><video id="video" autoplay playsinline muted></video>
      <svg class="guide" id="guide" viewBox="0 0 ${pxOf(D.layout(slot))} ${pxOf(D.layout(slot))}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g id="outline">${guideSvg(D.layout(slot))}</g><g id="dotg"></g>
      </svg>
      ${auto.overlay}
    </div>
    <p class="say" id="say">Starting the camera…</p>
    ${redo ? "" : progress()}
    <div id="shoot" class="shoot"></div>
  </main>`;
}

let timer: number | null = null;
let last: ShapeRead | null = null;
let justTaken: RGB[] | undefined;
/** where the last side was taken: while the same picture is still there, it's the same side (not a new one found a bit to the side) */
let justAt: { place: Place; layout: Layout } | undefined;

export async function startScanScreenX() {
  const video = document.getElementById("video") as HTMLVideoElement | null;
  const shoot = document.getElementById("shoot");
  if (!video || !shoot) return;
  stopLoopX();
  justTaken = undefined;
  justAt = undefined;
  last = null;
  const live = await startCamera(video);
  if (!document.body.contains(video)) return stopCamera();
  if (!live) {
    video.closest(".viewfinder")?.classList.add("still");
    setSay("I can't use the live camera here. Take a photo of the side instead.");
    shoot.innerHTML = `<label class="btn big">📷 Take a photo of this side<input type="file" accept="image/*" capture="environment" data-scanfilex hidden></label>`;
    return;
  }
  shoot.innerHTML = auto.shootHtml("data-capturex");
  auto.begin(D.pid, nextSlot() ?? "");
  timer = window.setInterval(() => tick(video), FRAME_MS);
}

export function stopLoopX() {
  if (timer !== null) clearInterval(timer);
  timer = null;
}

function setSay(html: string) {
  const el = document.getElementById("say");
  if (el) el.innerHTML = html;
}

function drawDots(L: Layout, r: ShapeRead, ok: boolean) {
  const g = document.getElementById("dotg");
  if (!g) return;
  const rad = Math.max(2.2, L.r * r.place.size * 1.3);
  g.innerHTML = dotsOf(L, r.place).map(([x, y], k) => {
    const c = r.cells[k];
    const bad = c.kind === "bad" || isUnevenS(c);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad.toFixed(1)}" fill="rgb(${c.rgb.join(",")})" stroke="${ok ? "#22c55e" : bad ? "#e11d48" : "#fff"}" stroke-width="${ok ? 2.5 : 1.5}"/>`;
  }).join("");
}

function tick(video: HTMLVideoElement) {
  if (!document.body.contains(video)) { stopLoopX(); return; }
  const slot = nextSlot();
  if (!slot || auto.paused()) return;
  const L = D.layout(slot), S = pxOf(L);
  const img = grab(video, video.videoWidth, video.videoHeight, S);
  if (!img) return;
  if (justTaken && justAt) {
    const same = scorePlace(img, justAt.layout, justAt.place, nominalPlace(S));
    if (sameSide(same.cells.map((c) => c.rgb), justTaken, same.cells.map(isUnevenS))) { setSay("Got that side ✓ Now turn it as the words above say."); return; }
    justAt = undefined;
  }
  const r = findShape(img, L, last?.place);
  last = r;
  const j = judgeShape(r, justTaken, `one side of the ${D.noun}`);
  drawDots(L, r, j.found);
  const uneven = r.cells.map(isUnevenS);
  const a = auto.look({ key: slot, found: j.found, same: j.same, say: j.say, cells: r.cells, uneven, S, x: r.place.cx, y: r.place.cy, fill: r.place.size / nominalPlace(S).size, score: r.score, edge: r.edge }, video);
  (window as unknown as { __scanx: unknown }).__scanx = { score: +r.score.toFixed(2), edge: +r.edge.toFixed(2), ok: j.ok, found: j.found, say: a.say };
  setSay(a.say);
  if (a.take) capture(r, a.take.samples, a.take.uneven, false);
}

const htmlEl = (html: string) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild!; };

export function captureNowX() {
  if (last && !auto.paused()) capture(last, last.cells.map((c) => c.rgb), last.cells.map(isUnevenS), true);
}

function capture(r: ShapeRead, samples: RGB[], uneven: boolean[], manual: boolean) {
  const slot = nextSlot();
  if (!slot) return;
  scans[slot] = { samples, uneven, jpeg: lastJpeg(), grid: r.place, manual };
  justTaken = samples;
  justAt = { place: r.place, layout: D.layout(slot) };
  last = null;
  const next = redo ? null : nextSlot();
  auto.gotIt(redo ? 1 : Object.keys(scans).length, redo ? 1 : D.slots.length, next);
  if (!next) { stopLoopX(); return auto.afterTick(document.getElementById("video"), finish); }
  const askEl = document.getElementById("ask");
  if (askEl) askEl.innerHTML = D.ask(next, false);
  const ol = document.getElementById("outline");
  if (ol) ol.innerHTML = guideSvg(D.layout(next));
  document.querySelector(".progress")?.replaceWith(htmlEl(progress()));
  const h1 = document.querySelector("header h1");
  if (h1) h1.textContent = `Side ${Object.keys(scans).length + 1} of ${D.slots.length}`;
  setSay(`Got the ${D.slotName[slot].toLowerCase()} ✓`);
}

export async function onScanFileX(file: File) {
  const slot = nextSlot();
  if (!slot) return;
  const bmp = await fileImage(file);
  const L = D.layout(slot);
  const img = grab(bmp, bmp.width, bmp.height, pxOf(L));
  if (!img) return;
  last = findShape(img, L);
  captureNowX();
}

function finish() {
  stopLoopX();
  stopCamera();
  if (D.slots.some((s) => !scans[s])) return;
  const prev = getRead();
  setRead({ v: 1, at: redo && prev ? prev.at : Date.now(), scans: Object.fromEntries(D.slots.map((s) => [s, scans[s]])) as store.SavedRead2["scans"], fixed: {}, mode: mode() });
  redo = null;
  editing = false;
  location.hash = `#/${D.pid}/check`;
}

function fromSaved(s: store.SavedRead2): ScansX {
  const out: ScansX = {};
  for (const k of D.slots) if (s.scans[k]) out[k] = { ...(s.scans[k] as unknown as ScanX), samples: s.scans[k].samples as RGB[] };
  return out;
}

function currentReading(): ReadingX | null {
  const s = getRead();
  if (!s) return null;
  try { return D.read(fromSaved(s), s.fixed); } catch { return null; }
}

function faceSvg(r: ReadingX, slot: string, px = 120): string {
  const ring = new Set(r.doubtful);
  const fixed = getRead()?.fixed ?? {};
  const L = D.layout(slot);
  const xs = L.outline.map((p) => p[0]), ys = L.outline.map((p) => p[1]);
  const pad = 0.05, x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad, w = Math.max(...xs) - x0 + pad, h = Math.max(...ys) - y0 + pad;
  const shrink = (poly: [number, number][], k: number) => { const c = L.mids[L.cells.indexOf(poly)]; return poly.map(([x, y]) => [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k]); };
  const parts = L.cells.map((poly, k) => {
    const i = D.index(slot, k), rg = ring.has(i);
    const pts = shrink(poly, 0.88).map((p) => p.map((v) => v.toFixed(3)).join(",")).join(" ");
    return `<polygon data-stickerx="${i}" class="tap" points="${pts}" fill="${pal(r)[fixed[i] ?? r.shown[i]] ?? "#888"}" stroke="${rg ? "#e11d48" : "#1f2328"}" stroke-width="${rg ? 0.022 : 0.006}" stroke-linejoin="round"/>`;
  });
  const ol = L.outline.map((p) => p.map((v) => v.toFixed(3)).join(",")).join(" ");
  return `<svg viewBox="${x0.toFixed(3)} ${y0.toFixed(3)} ${w.toFixed(3)} ${h.toFixed(3)}" width="${px}" height="${Math.round((px * h) / w)}" role="img" aria-label="The side as the app read it"><polygon points="${ol}" fill="#1f2328" stroke="#1f2328" stroke-width="0.04" stroke-linejoin="round"/>${parts.join("")}</svg>`;
}

export function checkScreenX(header: Header): string {
  const saved = getRead();
  const r = currentReading();
  if (!saved || !r) return `${header(`Your ${D.noun}`, `/${D.pid}`)}<main><p class="lead">Nothing scanned yet.</p><a class="btn" href="#/${D.pid}/scan/new">📷 Show me your ${esc(D.noun)}</a></main>`;
  const fixedN = Object.keys(saved.fixed).length;
  let note = "";
  if (r.problem === "unreadable")
    note = `<p class="warn">These colours can't all be on a real ${esc(D.noun)}. Check the stickers with a <b>red ring</b>: tap one to change its colour, or scan that side again. <small>(Turned it the other way between sides? Scan it all again.)</small></p>`;
  else if (r.problem === "check") note = `<p class="warn">I wasn't sure about the stickers with a <b>red ring</b>. Check them against your ${esc(D.noun)} (tap one to change it).</p>`;
  const rows = D.slots.map((slot) => {
    const sc = saved.scans[slot];
    const again = r.rescan.includes(slot) ? `<a class="chip small" href="#/${D.pid}/scan/${slot}">Scan this side again</a>` : "";
    if (D.slots.length === 1) return `<div class="side-one">${sc?.jpeg ? `<img src="${sc.jpeg}" alt="What the camera saw">` : ""}${faceSvg(r, slot, 340)}<div class="side-name">${again}</div></div>`;
    return `<div class="side-row">${sc?.jpeg ? `<img src="${sc.jpeg}" alt="What the camera saw">` : `<span class="nopic"></span>`}${faceSvg(r, slot)}<div class="side-name"><b>${esc(D.slotName[slot])}</b>${again}</div></div>`;
  }).join("");
  const blocked = r.problem === "unreadable";
  return `${header(`Is this your ${D.noun}?`, `/${D.pid}`)}<main class="check ${editing ? "editing" : ""}">
    ${note}
    <p class="lead">What the camera saw (left) and the colours I read (right). Do they match your ${esc(D.noun)}?</p>
    ${rows}${editing ? `<p class="hint-line">Tap a sticker that's wrong to change its colour.</p>` : ""}
    <div class="actions">
      <button type="button" class="btn big" data-yesx ${blocked ? "disabled" : ""}>${blocked ? "Fix the red rings first" : `Yes, that's my ${esc(D.noun)}`}</button>
      <button type="button" class="chip" data-editx aria-pressed="${editing}">${editing ? "Done fixing" : "Fix a colour"}${fixedN ? ` (${fixedN} fixed)` : ""}</button>
      <a class="chip" href="#/${D.pid}/scan/${mode() === "last" ? "new" : "all"}">${mode() === "last" ? "Take the photo again" : "Scan it all again"}</a>
    </div>
    <p class="small-links"><button type="button" class="linkish" data-sharex>Send what the app saw</button> · <a href="#/${D.pid}/pick">Pick it myself</a></p>
  </main>`;
}

export function onStickerX(i: number) {
  editing = true;
  const saved = getRead();
  const r = currentReading();
  if (!saved || !r) return;
  const cyc = Object.keys(pal(r));
  const now = saved.fixed[i] ?? r.shown[i];
  saved.fixed[i] = cyc[(cyc.indexOf(now) + 1) % cyc.length];
  setRead(saved);
}
export function toggleEditX() { editing = !editing; }

/** "Yes, that's my puzzle": on to the step, with a note. */
export function onYesX(): string {
  const saved = getRead();
  const r = currentReading();
  if (!saved || !r) return `/${D.pid}/scan/new`;
  if (r.problem === "unreadable") return `/${D.pid}/check`;
  let f: StepX;
  try { f = D.step(r, fromSaved(saved), saved.fixed); }
  catch { f = { route: `/${D.pid}/found`, text: "I couldn't work out the step from these colours. Check them again, or pick it yourself from pictures." }; }
  store.setFound({ ...f, at: Date.now() });
  return f.route;
}

export function foundScreenX(header: Header): string {
  const f = store.getFound();
  return `${header(`Your ${D.noun}`, `/${D.pid}`)}<main>
    <div class="found big">${f?.extra ?? ""}<p>${f?.text ?? `Show me your ${esc(D.noun)} first.`}</p></div>
    <div class="actions"><a class="btn" href="#/${D.pid}/scan/new">📷 Show me it again</a><a class="chip" href="#/${D.pid}/pick">Pick it myself</a></div>
  </main>`;
}

export async function shareReadingX(version: string) {
  const saved = getRead();
  if (!saved) return;
  const r = currentReading();
  const json = JSON.stringify({
    app: APP_ID, version, kind: `face-scan-${D.pid}`, ...saved,
    photos: D.slots.map((s) => saved.scans[s]?.jpeg ?? ""), photoNames: D.slots,
    shown: r?.shown, problem: r?.problem, doubtful: r?.doubtful,
    stuck: auto.stuckFor(D.pid), screen: [innerWidth, innerHeight], agent: navigator.userAgent,
  }, null, 1);
  const btn = document.querySelector<HTMLElement>("[data-sharex]");
  const how = await sendReport(json, `scan-${D.pid.replace("/", "-")}-${new Date(saved.at).toISOString().slice(0, 16).replace(/[:T]/g, "-")}.json`, `What the cube app saw (${D.pid})`);
  if (btn && how === "pc") btn.textContent = "Sent to your PC ✓";
}
