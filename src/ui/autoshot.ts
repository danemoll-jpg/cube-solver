import { APP_ID } from "../app";
// The auto-photo as Dan sees it, shared by all three scan screens (v6.2):
// the outline fills with green while the side is held, a plain reason when
// it's waiting, then a white flash, a big tick with "Got it — side 2 of 4"
// and a buzz. If a side isn't taken within 8 seconds, what the camera saw and
// why it waited is kept on this device, with a button to send it.
import { AutoShot, type AutoFrame } from "../read/auto";
import type { RGB } from "../read/colour";
import * as store from "../store";
import { snap } from "./camera";
import { sendReport } from "./send";

/** After a photo: time to see the tick before the next side is looked at. */
const PAUSE_MS = 1100;
const STUCK_MS = 8000;
const shot = new AutoShot();
let pausedUntil = 0, since = 0, savedAt = 0, pid = "", side = "", seenAt = 0;
let why: Record<string, number> = {};
let trace: unknown[] = [];

export interface LookAt {
  /** what would be taken */
  key: string; found: boolean; same: boolean; say: string;
  cells: { rgb: RGB; kind: string; spread: number; slope: number }[];
  uneven: boolean[];
  /** picture size, where the side is, its size compared with the outline (1 = fills it) */
  S: number; x: number; y: number; fill: number;
  score: number; edge: number;
}

/** Goes over the live picture: the filling outline is drawn by the screen (class "fill", pathLength 100). */
export const overlay = `<div class="flash" id="flash"></div><div class="got" id="got" role="status"></div>`;
export const shootHtml = (attr: string) => `<p class="auto-note">It takes the photo by itself. Just hold still.</p>
  <button type="button" class="linkish" ${attr}>Take it now instead</button><div id="stuck"></div>`;

export function begin(puzzle: string, sideName: string) {
  shot.reset(); pausedUntil = 0; pid = puzzle;
  newSide(sideName); fill(0);
}
function newSide(name: string) { side = name; since = performance.now(); savedAt = 0; seenAt = since; why = {}; trace = []; const el = document.getElementById("stuck"); if (el) el.innerHTML = ""; }
/** Showing the tick: don't look for the next side yet. */
export const paused = () => performance.now() < pausedUntil;

function fill(p: number) {
  document.querySelectorAll<SVGElement>(".guide .fill").forEach((el) => { el.style.strokeDashoffset = String(100 - Math.round(p * 100)); });
}

/** Look at one camera frame. Returns the stickers when it's time to take the photo, and the words for the line under the picture. */
export function look(v: LookAt, video: HTMLVideoElement): { take: { samples: RGB[]; uneven: boolean[] } | null; say: string } {
  const now = performance.now();
  const unsure = v.cells.map((c, k) => c.kind === "bad" || v.uneven[k]);
  const f: AutoFrame = { t: now, key: v.key, found: v.found, rgb: v.cells.map((c) => c.rgb), unsure, uneven: v.uneven, x: v.x / v.S, y: v.y / v.S };
  const r = shot.feed(f);
  fill(r.progress);
  if (v.found) seenAt = now;
  const say = words(v, unsure, r.progress, now);
  why[say.key] = (why[say.key] ?? 0) + 1;
  trace.push({ t: Math.round(now - since), score: +v.score.toFixed(2), edge: +v.edge.toFixed(2), unsure: unsure.filter(Boolean).length, x: +f.x.toFixed(3), y: +f.y.toFixed(3), fill: +v.fill.toFixed(2), held: +r.progress.toFixed(2), why: say.key });
  if (trace.length > 60) trace.shift();
  if (!r.take && now - since > STUCK_MS && now - savedAt > 5000) keepStuck(v, video, now);
  return { take: r.take, say: say.html };
}

function words(v: LookAt, unsure: boolean[], progress: number, now: number): { key: string; html: string } {
  if (v.same) return now - since > 7000 ? { key: "same", html: "This looks like the side I just took. If it's a new one, tap <b>Take it now instead</b>." } : { key: "same", html: v.say };
  const bright = Math.max(...v.cells.map((c) => Math.max(...c.rgb)));
  if (bright < 70) return { key: "dark", html: "It's too dark to see the colours. Find more light." };
  if (!v.found) {
    if (now - seenAt < 2500) return { key: "not-found", html: v.say };
    if (v.edge > 0.6 && v.fill < 0.86) return { key: "far", html: "Move a little <b>closer</b>: fill the dashed outline." };
    if (v.edge > 0.6 && v.fill > 1.17) return { key: "near", html: "Move a little <b>further away</b>, so the whole side fits the outline." };
    return { key: "not-found", html: `${v.say} <small>Point straight at it, fingers off the edges, with a plain table behind if you can.</small>` };
  }
  const n = unsure.filter(Boolean).length;
  if (n > unsure.length / 2) return { key: "shiny", html: "Too shiny or dark to read. <b>Tilt it a little</b>, or turn away from the lamp." };
  if (n) return { key: "some-shiny", html: "Hold still… <small>(a bit shiny, I'll take it anyway)</small>" };
  return { key: progress > 0 ? "holding" : "moving", html: v.say };
}

/** Photo taken: flash, tick, buzz. "done" of "of" sides. */
export function gotIt(done: number, of: number, nextSide: string | null) {
  shot.reset(); fill(0);
  pausedUntil = performance.now() + PAUSE_MS;
  navigator.vibrate?.(120);
  const fl = document.getElementById("flash");
  if (fl) { fl.classList.remove("go"); void fl.offsetWidth; fl.classList.add("go"); }
  const g = document.getElementById("got");
  if (g) { g.innerHTML = `<span class="tick">✓</span><b>Got it</b><span>side ${done} of ${of}</span>`; g.classList.remove("go"); void g.offsetWidth; g.classList.add("go"); }
  newSide(nextSide ?? "");
}
/** The last side: let the tick be seen, then go on (unless Dan has left the screen). */
export function afterTick(video: Element | null, go: () => void) {
  setTimeout(() => { if (!video || document.body.contains(video)) go(); }, video ? 800 : 0);
}

// ---------- not taken after 8 seconds: keep what it saw (on this device only, until Dan sends it) ----------
function keepStuck(v: LookAt, video: HTMLVideoElement, now: number) {
  savedAt = now;
  store.setStuck({
    pid, side, at: Date.now(), secs: Math.round((now - since) / 1000), why: { ...why }, trace: trace.slice(-40), jpeg: snap(video, 640),
    place: { x: v.x / v.S, y: v.y / v.S, fill: v.fill }, score: v.score, edge: v.edge,
    cells: v.cells.map((c, k) => ({ rgb: c.rgb, kind: c.kind, uneven: v.uneven[k], slope: Math.round(c.slope), spread: Math.round(c.spread) })),
    video: [video.videoWidth, video.videoHeight],
  });
  const el = document.getElementById("stuck");
  if (el && !el.innerHTML) el.innerHTML = `<p class="small-links">Not working? <button type="button" class="linkish" data-sendstuck>Send what the app saw</button></p>`;
}
/** Also goes along with "Send what the app saw" from the check screen. */
export const stuckFor = (puzzle: string) => { const s = store.getStuck(); return s && s.pid === puzzle ? s : undefined; };
export async function sendStuck(version: string) {
  const s = store.getStuck();
  if (!s) return;
  const { jpeg, ...rest } = s;
  const json = JSON.stringify({ app: APP_ID, version, kind: `scan-stuck-${s.pid}`, ...rest, photos: [jpeg], photoNames: [`stuck-${s.side}`], screen: [innerWidth, innerHeight], agent: navigator.userAgent }, null, 1);
  const how = await sendReport(json, `stuck-${s.pid}-${new Date(s.at).toISOString().slice(0, 16).replace(/[:T]/g, "-")}.json`, `What the cube app saw (${s.pid})`);
  const btn = document.querySelector<HTMLElement>("[data-sendstuck]");
  if (btn && how === "pc") btn.textContent = "Sent to your PC ✓";
}
