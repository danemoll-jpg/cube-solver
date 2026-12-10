// The "show me your cube" flow for the 3x3: two photos → the app reads the
// cube → "Is this your cube?" → straight to the next step. Every word on
// these screens is plain; no cube terms.
import { isoSvg, llSvg } from "../cube/draw";
import { applyAlg, type Face } from "../cube/sim";
import { fromSamples, type Reading } from "../read/index";
import { readSvg } from "../read/picture";
import { findStep, routeFor, type Found } from "../read/stage";
import type { Cam } from "../read/geometry";
import * as store from "../store";
import { fromFile, guideSvg, snap, startCamera, stopCamera, type Shot } from "./camera";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export const COLOUR_WORD: Record<Face, string> = { U: "yellow", D: "white", F: "green", B: "blue", R: "orange", L: "red" };
const CYCLE: Face[] = ["U", "D", "F", "B", "R", "L"];

const shots: { 1?: Shot; 2?: Shot } = {};
let editing = false;

type Header = (title: string, back?: string, route?: string) => string;

/** First 3x3 screen: one big button. Picking by pictures stays as a second choice. */
export function readStart(header: Header, solvedPic: string): string {
  const last = store.getRead();
  const again = last ? `<a class="row small" href="#/3x3/check"><span>See what the app read last time<small>${esc(when(last.at))}</small></span></a>` : "";
  return `${header("3x3 cube", "/")}<main>
    <div class="hero">${solvedPic}
      <p class="lead">Take two photos of your cube and I'll show you the next step.</p>
      <a class="btn big" href="#/3x3/look/1">📷 Show me your cube</a>
    </div>
    <a class="row" href="#/3x3/pick"><span>Pick it myself from pictures<small>if the photos don't work</small></span></a>
    ${again}</main>`;
}

export function cameraScreen(header: Header, n: 1 | 2): string {
  const words = n === 1
    ? `Hold the cube with <b>yellow on top</b>, <b>green on the left</b> and <b>orange on the right</b>. <b>Fill the outline</b> with the cube — it doesn't need to be exact.`
    : `Now turn the whole cube round so <b>blue is on the left</b> and <b>red on the right</b>. Yellow stays on top.`;
  return `${header(`Photo ${n} of 2`, n === 1 ? "/3x3" : "/3x3/look/1")}<main class="camera">
    <p class="lead">${words}</p>
    <div class="viewfinder"><video id="video" autoplay playsinline muted></video>${guideSvg(n)}</div>
    <div id="shoot" class="shoot"><p class="loading">Starting the camera…</p></div>
  </main>`;
}

/** After the camera screen is on the page: start the live picture, or fall back to a photo button. */
export async function startCameraScreen(n: 1 | 2) {
  const video = document.getElementById("video") as HTMLVideoElement | null;
  const shoot = document.getElementById("shoot");
  if (!video || !shoot) return;
  const live = await startCamera(video);
  if (!document.body.contains(video)) return stopCamera();
  shoot.innerHTML = live
    ? `<button type="button" class="shutter" data-snap="${n}" aria-label="Take photo"></button>`
    : `<label class="btn big">📷 Take photo ${n}<input type="file" accept="image/*" capture="environment" data-file="${n}" hidden></label>
       <small>Hold the cube in the middle of the photo, like the outline.</small>`;
  if (!live) video.closest(".viewfinder")?.classList.add("still");
}

export async function onSnap(n: 1 | 2) {
  const video = document.getElementById("video") as HTMLVideoElement | null;
  const shot = video && snap(video);
  if (shot) await gotShot(n, shot);
}

export async function onFile(n: 1 | 2, file: File) {
  await gotShot(n, await fromFile(file));
}

async function gotShot(n: 1 | 2, shot: Shot) {
  shots[n] = shot;
  if (n === 1) { location.hash = "#/3x3/look/2"; return; }
  stopCamera();
  if (!shots[1]) { location.hash = "#/3x3/look/1"; return; }
  const app = document.getElementById("app")!;
  app.querySelector("main")!.innerHTML = `<div class="reading"><div class="spinner"></div><p class="lead">Reading your cube…</p></div>`;
  try {
    const res = await readInWorker(shots[1].img, shots[2]!.img, true);
    store.setRead({
      at: Date.now(),
      photos: [shots[1].jpeg, shot.jpeg],
      live: shots[1].live && shot.live,
      samples: res.samples,
      cams: res.cams,
      alignScores: res.alignScores,
      quality: res.quality,
      fixed: {},
    });
    editing = false;
    location.hash = "#/3x3/check";
  } catch (e) {
    app.querySelector("main")!.innerHTML = `<p class="lead">Something went wrong reading the photos (${esc(String(e))}).</p>
      <a class="btn" href="#/3x3/look/1">Take the photos again</a>`;
  }
}

function readInWorker(img1: Shot["img"], img2: Shot["img"], wide: boolean): Promise<{ samples: Reading["samples"]; cams: [Cam, Cam]; alignScores: [number, number]; quality?: unknown }> {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL("../read/worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e) => { w.terminate(); e.data.ok ? resolve(e.data) : reject(e.data.error); };
    w.onerror = (e) => { w.terminate(); reject(e.message); };
    w.postMessage({ img1, img2, wide });
  });
}

function currentReading(): Reading | null {
  const s = store.getRead();
  if (!s) return null;
  return fromSamples(s.samples, s.cams as [Cam, Cam], s.alignScores, s.fixed as Record<number, Face>);
}

/** "Is this your cube?" — the photos next to the cube as read. */
export function checkScreen(header: Header): string {
  const saved = store.getRead();
  const r = currentReading();
  if (!saved || !r) return `${header("Your cube", "/3x3")}<main><p class="lead">No photos yet.</p><a class="btn" href="#/3x3/look/1">📷 Show me your cube</a></main>`;
  const shown = r.fit.colours.map((c, i) => (saved.fixed[i] as Face) ?? c);
  const unsure = new Set(r.fit.doubtful);
  const pair = (n: 1 | 2) => `<div class="pair"><img src="${saved.photos[n - 1]}" alt="Photo ${n}">${readSvg(shown, n, unsure)}</div>`;
  // No reading to show: the outline didn't find the cube, or it was held another way round.
  if (r.problem === "unclear" || r.problem === "hold") {
    const words = r.problem === "unclear"
      ? `I couldn't see the cube clearly. <b>Fill the outline with the cube</b> and try again.`
      : r.advice ?? "The cube looks held a different way round. Hold it with <b>yellow on top</b> and <b>green on the left</b>, then take the photos again.";
    return `${header("Let's try again", "/3x3")}<main class="check">
      <p class="warn">${words}</p>
      <div class="pair only">${saved.photos.map((p, k) => `<img src="${p}" alt="Photo ${k + 1}">`).join("")}</div>
      <div class="actions"><a class="btn big" href="#/3x3/look/1">📷 Take the photos again</a></div>
      <p class="small-links"><button type="button" class="linkish" data-share>Send what the app saw</button> · <a href="#/3x3/pick">Pick it myself</a></p>
    </main>`;
  }
  let note = "";
  if (r.problem === "unreadable" && !Object.keys(saved.fixed).length) note = `<p class="warn">I couldn't read that well. Try more light, or hold the cube a little closer — or fix the colours below.</p>`;
  else if (r.problem === "unreadable") note = `<p class="warn">Some colours can't go together on a real cube. Check the ones with a red ring.</p>`;
  const help = editing
    ? `<p class="hint-line">Tap a sticker that's wrong to change its colour.${unsure.size ? " A red ring means I wasn't sure about that one." : ""}</p>`
    : unsure.size ? `<p class="hint-line">A red ring means I wasn't sure about that sticker.</p>` : "";
  return `${header("Is this your cube?", "/3x3")}<main class="check ${editing ? "editing" : ""}">
    ${note}
    <p class="lead">Your photos (left) and the cube as I read it (right). Do they match?</p>
    ${pair(1)}${pair(2)}${help}
    <div class="actions">
      <button type="button" class="btn big" data-yes>Yes, that's my cube</button>
      <button type="button" class="chip" data-edit aria-pressed="${editing}">${editing ? "Done fixing" : "Fix it"}</button>
      <a class="chip" href="#/3x3/look/1">Take the photos again</a>
    </div>
    <p class="small-links"><button type="button" class="linkish" data-share>Send what the app saw</button> · <a href="#/3x3/pick">Pick it myself</a></p>
  </main>`;
}

export function onSticker(i: number) {
  if (!editing) { editing = true; }
  const saved = store.getRead();
  const r = currentReading();
  if (!saved || !r) return;
  const now = (saved.fixed[i] as Face) ?? r.fit.colours[i];
  saved.fixed[i] = CYCLE[(CYCLE.indexOf(now) + 1) % CYCLE.length];
  store.setRead(saved);
}
export function toggleEdit() { editing = !editing; }

/** "Yes, that's my cube": work out the step and go there. */
export function onYes(): string {
  const r = currentReading();
  if (!r) return "/3x3/look/1";
  let f: Found;
  try {
    f = findStep(r.fit.state, store.getMode("3x3"));
  } catch {
    store.setFound({ route: "/3x3/found", text: "I couldn't work out the step from these colours. Check them again, or pick it yourself from pictures.", at: Date.now() });
    return "/3x3/found";
  }
  const route = ["solved", "turn-top", "f2l-stuck"].includes(f.kind) ? "/3x3/found" : routeFor(f);
  store.setFound({ route, ...noteFor(f, r), at: Date.now() });
  return route;
}

function noteFor(f: Found, r: Reading): { text: string; extra?: string } {
  const s = r.fit.state;
  switch (f.kind) {
    case "solved":
      return { text: "Your cube is solved! 🎉", extra: isoSvg(s, 3, "full", "top", 120) };
    case "turn-top": {
      const how = f.turns === "U2" ? "twice (half way round)" : f.turns === "U" ? "once to the left" : "once to the right";
      return { text: `Almost there: just turn the top ${how} and every side will match.`, extra: llSvg(s, 3, "full", 110) };
    }
    case "cross":
      return { text: "From your photos: the white cross on the bottom isn't finished yet (a side's bottom row doesn't match its middle colour)." };
    case "f2l": {
      const left = f.slotsLeft === 1 ? "It's the last gap." : `(${f.slotsLeft} gaps left.)`;
      return {
        text: `From your photos: turn the whole cube so <b>${COLOUR_WORD[f.front]}</b> faces you and <b>${COLOUR_WORD[f.right]}</b> is on your right, yellow still on top (like this). The gap to fill is then at the front, on the right. ${left} <small>The pictures below may show other colours: match the shape.</small>`,
        extra: isoSvg(f.hold ? applyAlg(s, f.hold) : s, 3, "full", "top", 110),
      };
    }
    case "f2l-stuck":
      return { text: "A piece you need is stuck in the wrong gap. Lift it out to the top (turn that side up, turn the top, turn the side back), then show me the cube again.", extra: isoSvg(s, 3, "full", "top", 120) };
    case "case":
      return { text: "From your photos: this is your next step. Your top looks like this:", extra: llSvg(s, 3, "full", 96) };
  }
}

/** Steps that have no card of their own (solved, nearly solved, stuck piece). */
export function foundScreen(header: Header): string {
  const f = store.getFound();
  return `${header("Your cube", "/3x3")}<main>
    <div class="found big">${f?.extra ?? ""}<p>${f?.text ?? "Show me your cube first."}</p></div>
    <div class="actions"><a class="btn" href="#/3x3/look/1">📷 Show me the cube again</a><a class="chip" href="#/3x3/pick">Pick it myself</a></div>
  </main>`;
}

/** The note at the top of a step that the photos led to. */
export function foundNote(route: string): string {
  const f = store.getFound();
  if (!f || f.route !== route) return "";
  return `<div class="found">${f.extra ?? ""}<p>${f.text}</p></div>`;
}

/** Everything the app saw, as a file Dan can send (only when he taps the button). */
export async function shareReading() {
  const saved = store.getRead();
  if (!saved) return;
  const r = currentReading();
  const json = JSON.stringify({ app: "where-was-i", ...saved, colours: r?.fit.colours, problem: r?.problem, advice: r?.advice, doubtful: r?.fit.doubtful, screen: [innerWidth, innerHeight], agent: navigator.userAgent }, null, 1);
  // When the app comes from Dan's PC (npm run phone), send it straight there.
  const btn = document.querySelector<HTMLElement>("[data-share]");
  try {
    const res = await fetch("/save-reading", { method: "POST", headers: { "Content-Type": "application/json" }, body: json });
    if (res.ok) { if (btn) btn.textContent = "Sent to your PC ✓"; return; }
  } catch { /* not served from the PC: share the file instead */ }
  const blob = new Blob([json], { type: "application/json" });
  const file = new File([blob], `cube-reading-${new Date(saved.at).toISOString().slice(0, 16).replace(/[:T]/g, "-")}.json`, { type: "application/json" });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: "What the cube app saw" }).catch(() => undefined);
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function when(at: number) {
  return new Date(at).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" });
}
