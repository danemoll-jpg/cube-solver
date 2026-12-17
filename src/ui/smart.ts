import { APP_ID } from "../app";
// "Connect my smart cube" (3x3, Round 3): a GAN smart cube over Bluetooth
// tells the app exactly where every sticker is, so there's nothing to check:
// the app jumps to the next step and keeps following as Dan turns the cube.
// Works in Chrome on Android and on a PC (not on the iPad: no Web Bluetooth).
// The fake cube (URL ?fakecube) stands in for a real one in tests.
import { stateToKociemba } from "../smart/facelets";
import { cube3 } from "../data/cube3";
import { Follower, OnTheWay } from "../smart/follow";
import { canBluetooth, connectGan, FakeCube, type CubeLink, type LinkEvents } from "../smart/link";
import * as store from "../store";
import { chunksHtml, nowText } from "./chunks";
import { liveHtml, type LiveView } from "./live";
import { foundNote, noteFor, playFor } from "./scanflow";
import { sendReport } from "./send";

type Header = (title: string, back?: string, route?: string) => string;
type Status = "off" | "picking" | "connecting" | "need-code" | "waiting" | "on" | "lost" | "error";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Wait this long after the last turn before showing a new step (no jumping mid-alg). */
const SETTLE_MS = 700;
/** After connecting, the cube should send its colours within this time. */
const WAIT_MS = 8000;

let status: Status = "off";
let link: CubeLink | null = null;
let follower = new Follower();
let name = "";
let model = "";
let battery: number | null = null;
let error = "";
let paused = false;
let pending = false; // a new step is waiting while paused
let lastRoute: string | null = null;
let askCodeNow = false; // "Type the code again": ask before trying by itself
let codeAnswer: ((code: string | null) => void) | null = null;
let settleTimer: number | null = null;
let waitTimer: number | null = null;
let batteryTimer: number | null = null;
let rerender: () => void = () => {};
let appVersion = "";
/** What the cube said, for "Send what the cube says": its first and latest strings and the last turns. */
interface Said {
  first: string | null; last: string | null; strings: number; moves: { m: string; at: number }[];
  /** Everything the cube sent, newest last (up to 150). */
  events: { at: number; type: string; move?: string; serial?: number; facelets?: string; applied?: string }[];
  asks: number; noReply: number;
  /** Times the cube's string disagreed with the turns we had followed. */
  mismatches: { at: number; followed: string; cube: string }[];
}
const newSaid = (): Said => ({ first: null, last: null, strings: 0, moves: [], events: [], asks: 0, noReply: 0, mismatches: [] });
let said: Said = newSaid();
const logEvent = (e: Said["events"][number]) => { said.events.push(e); if (said.events.length > 150) said.events.shift(); };
/** The card on screen and the cubes on the way through its moves. */
const onWay = new OnTheWay();
/** Partway through the card's moves: how far. */
let progress: { done: number; total: number; alg: string } | null = null;
/** The algs of a card route like /3x3/oll/c/oll-35 (none for other screens). */
function algsFor(route: string): string[] {
  const m = /^\/3x3\/([^/]+)\/c\/([^/]+)$/.exec(route);
  return m ? cube3.stages.find((st) => st.id === m[1])?.cases?.find((c) => c.id === m[2])?.algs ?? [] : [];
}
/** Asked the cube for its string after it went still, waiting for the answer. */
let asked = 0;
let lastMoveAt = 0;
/** Counts connections, so events from an old one are ignored. */
let gen = 0;

const isFake = () => new URLSearchParams(location.search).has("fakecube");
/** Smart cube can work here (or the fake one for tests). */
export const available = () => canBluetooth() || isFake();
export const active = () => status !== "off";

/** replay: the card's animation needs other moves now (the first turn of the top changed) */
export function init(render: () => void, version = "", replay: (alg: string) => void = () => undefined) { rerender = render; appVersion = version; onReplay = replay; }
let onReplay: (alg: string) => void = () => undefined;

// ---------- connecting ----------
/** Tapped "Connect": must run straight from the tap (the browser's cube list needs it). */
export function connect() {
  if (["picking", "connecting", "need-code", "waiting", "on"].includes(status)) return;
  cleanup();
  status = "picking";
  error = "";
  follower = new Follower();
  lastRoute = null;
  pending = false;
  battery = null;
  model = "";
  said = newSaid();
  asked = 0;
  onWay.clear();
  progress = null;
  const mine = ++gen;
  const live = () => mine === gen && link !== null;
  const on: LinkEvents = {
    facelets: (str, serial) => {
      if (!live()) return;
      said.first ??= str; said.last = str; said.strings++;
      logEvent({ at: Date.now(), type: "FACELETS", serial, facelets: str });
      const followed = follower.moves > 0 ? follower.rawString() : null;
      if (!follower.facelets(str, serial)) return;
      if (followed && followed !== str) {
        said.mismatches.push({ at: Date.now(), followed, cube: str });
        if (said.mismatches.length > 20) said.mismatches.shift();
      }
      asked = 0;
      if (status === "waiting") { status = "on"; clearWait(); refresh(); }
      refreshLive();
      // the cube is always right; but don't jump while Dan is still turning
      settleSoon(Math.max(0, SETTLE_MS - (Date.now() - lastMoveAt)));
    },
    move: (m, serial) => {
      if (!live()) return;
      lastMoveAt = Date.now();
      said.moves.push({ m, at: lastMoveAt });
      if (said.moves.length > 50) said.moves.shift();
      const r = follower.move(m, serial);
      logEvent({ at: lastMoveAt, type: "MOVE", move: m, serial, applied: String(r) });
      if (r === false) void link?.ask("FACELETS").catch(() => undefined);
      else refreshLive();
      settleSoon(SETTLE_MS);
    },
    battery: (b) => { if (!live()) return; battery = Math.max(0, Math.min(100, Math.round(b))); refreshBar(); },
    hardware: (h) => {
      if (!live() || !h) return;
      model = h;
      store.setSmartCube({ name, model, at: Date.now() });
      refreshBar();
    },
    disconnect: () => {
      if (!live() || status === "off" || status === "error") return;
      cleanup();
      status = "lost";
      refresh();
    },
  };
  const started = isFake() ? fakeLink(on) : connectGan(on, askCode);
  started.then(async (l) => {
    if (mine !== gen || status === "off") { void l.disconnect(); return; } // gave up meanwhile
    link = l;
    name = l.name;
    status = "waiting";
    store.setSmartCube({ name, model: store.getSmartCube()?.name === name ? store.getSmartCube()!.model : "", at: Date.now() });
    refresh();
    waitTimer = window.setTimeout(noColours, WAIT_MS);
    await l.ask("HARDWARE").catch(() => undefined);
    await l.ask("BATTERY").catch(() => undefined);
    await l.ask("FACELETS").catch(() => undefined);
    batteryTimer = window.setInterval(() => void link?.ask("BATTERY").catch(() => undefined), 60_000);
  }).catch((e) => {
    if (mine !== gen || status === "off") return;
    cleanup();
    status = "error";
    error = plainError(e);
    refresh();
  });
  refresh();
}

async function fakeLink(on: LinkEvents): Promise<CubeLink> {
  const w = window as unknown as { __fakeCube?: FakeCube };
  const start = new URLSearchParams(location.search).get("fakecube");
  const fake = w.__fakeCube ?? new FakeCube(start && start.length === 54 ? start : undefined);
  if (start === "silent") fake.talks = false; // acts like a cube with the wrong code
  w.__fakeCube = fake;
  fake.attach(on);
  await new Promise((r) => setTimeout(r, 300));
  if (fake.talks === false && !store.getCubeCode(fake.name) && !(await askCode(fake.name, true)))
    throw new Error("Unable to determine cube MAC address"); // same as the real library
  return fake;
}

/** The library asks for the cube's code (MAC address). First quietly, then (last) from Dan. */
async function askCode(deviceName: string, last: boolean): Promise<string | null> {
  name = deviceName;
  const saved = store.getCubeCode(deviceName);
  if (!last && saved && !askCodeNow) return saved;
  if (!last && !askCodeNow) {
    status = "connecting"; // the library now tries to find the code by itself (up to 10 s)
    refresh();
    return null;
  }
  askCodeNow = false;
  status = "need-code";
  if (location.hash !== "#/3x3/smart") location.hash = "#/3x3/smart";
  else rerender();
  return new Promise((res) => (codeAnswer = res));
}

/** Dan typed the code and tapped Save (or Cancel = null). */
export function submitCode(raw: string | null): string | null {
  if (raw === null) { codeAnswer?.(null); codeAnswer = null; return null; }
  const hex = raw.toUpperCase().replace(/[^0-9A-F]/g, "");
  if (hex.length !== 12) return "That doesn't look right: it should be 12 letters and numbers (0–9, A–F), like AB:12:CD:34:EF:56.";
  const code = hex.match(/../g)!.join(":");
  store.setCubeCode(name, code);
  status = "connecting";
  codeAnswer?.(code);
  codeAnswer = null;
  refresh();
  return null;
}

function noColours() {
  if (status !== "waiting") return;
  const l = link;
  cleanup();
  status = "error";
  error = "I'm connected, but the cube isn't sending its colours. If you typed the cube's code, it may be wrong: tap “Type the cube's code again”. Otherwise switch the cube off and on and try again.";
  void l?.disconnect().catch(() => undefined);
  refresh();
}

export function disconnect() {
  const l = link;
  cleanup();
  status = "off";
  error = "";
  void l?.disconnect().catch(() => undefined);
  refresh();
}

/** "Type the cube's code again": forget the saved code; the next Connect asks for it. */
export function retypeCode() {
  store.setCubeCode(name, null);
  askCodeNow = true;
  error = "";
  status = "off";
  rerender();
}

function cleanup() {
  if (settleTimer !== null) clearTimeout(settleTimer);
  if (batteryTimer !== null) clearInterval(batteryTimer);
  clearWait();
  settleTimer = batteryTimer = null;
  codeAnswer?.(null);
  codeAnswer = null;
  link = null;
}
function clearWait() { if (waitTimer !== null) clearTimeout(waitTimer); waitTimer = null; }

function plainError(e: unknown): string {
  const n = (e as { name?: string })?.name ?? "";
  const msg = String((e as { message?: string })?.message ?? e);
  if (n === "NotFoundError" && /cancel/i.test(msg)) return "No cube was picked. Tap Connect, then pick your cube in the list.";
  if (n === "NotFoundError" || /adapter|not available|unavailable/i.test(msg)) return "Bluetooth seems to be off. Turn Bluetooth on, then tap Connect again.";
  if (n === "SecurityError" || n === "NotAllowedError") return "The browser didn't allow Bluetooth. Open the app in Chrome from its https:// address, then try again.";
  if (/MAC address/i.test(msg)) return "Without the cube's code I can't talk to it. Tap Connect and type the code when I ask.";
  if (/BLE services|unsupported/i.test(msg)) return "That doesn't look like a GAN smart cube I know how to read.";
  return "I couldn't connect. Is the cube switched on and charged? Give it a twist to wake it, then tap Connect again.";
}

// ---------- following ----------
function settleSoon(ms: number) {
  if (settleTimer !== null) clearTimeout(settleTimer);
  settleTimer = window.setTimeout(settle, ms);
}

function settle() {
  settleTimer = null;
  if (status !== "on") return;
  if (paused) { pending = true; refreshBar(); return; }
  // turns were followed since the cube's last string: ask the cube for its own string and wait for it
  // (it replaces what we followed); after two tries without an answer, go with the turns we followed
  if (follower.moves > 0 && asked < 2) {
    asked++;
    said.asks++;
    logEvent({ at: Date.now(), type: "ASK" });
    void link?.ask("FACELETS").catch(() => undefined);
    settleSoon(1500);
    return;
  }
  if (follower.moves > 0) { said.noReply++; logEvent({ at: Date.now(), type: "NO-REPLY" }); }
  asked = 0;
  const r = follower.step(store.getMode("3x3"));
  if (!r) return;
  // partway through the card's moves (e.g. the first R of an OLL alg lifts a cross edge): stay on the card
  if (lastRoute && r.route !== lastRoute && onWay.route === lastRoute) {
    const w = onWay.where(r.cube);
    logEvent({ at: Date.now(), type: w ? `ON-THE-WAY ${w.done}/${w.total}` : `STEP ${r.route}` });
    if (w) { progress = w; showChunks(); return refreshBar(); }
  }
  progress = null;
  store.setFound({ route: r.route, ...noteFor(r.found, r.cube, "cube"), at: Date.now() });
  const here = location.hash.replace(/^#/, "");
  if (r.route !== lastRoute || here === "/3x3/smart") {
    if (r.route !== lastRoute) onWay.set(r.route, r.cube, algsFor(r.route));
    lastRoute = r.route;
    if (here !== r.route) { location.hash = "#" + r.route; return; }
  }
  if (here !== r.route) return refreshBar(); // Dan is looking at something else; the step hasn't changed
  if (here === "/3x3/found") return rerender();
  const note = document.querySelector("main .found:not(.big)");
  const shown = document.getElementById("chunks")?.dataset.alg;
  if (note) note.outerHTML = foundNote(here, shown);
  const player = document.getElementById("player"), play = shown ? playFor(here, shown) : "";
  if (player && play && player.dataset.alg !== play) { player.dataset.alg = play; onReplay(play); }
  showChunks();
  refreshBar();
}

/** On the card: highlight the named chunk the next move is in ("Sexy move"), done ones greyed. */
export function showChunks() {
  const box = document.getElementById("chunks");
  if (!box || status !== "on" || location.hash.replace(/^#/, "") !== lastRoute) return;
  const alg = progress?.total ? progress.alg : box.dataset.alg!;
  box.innerHTML = chunksHtml(alg, progress?.total ? progress.done : 0);
}

export function togglePause() {
  paused = !paused;
  if (!paused && pending) { pending = false; settle(); }
  refreshBar();
}

/** "Send what the cube says": everything the cube sent, to the PC (only when Dan taps it). */
export async function sendCube() {
  const cube = follower.cube();
  const step = follower.step(store.getMode("3x3"));
  const json = JSON.stringify({
    app: APP_ID, version: appVersion, kind: "smart-cube", at: new Date().toISOString(),
    status, name, model, protocol: link?.protocol ?? null, battery,
    // the cube's own strings (white top, URFDLB) and the app's reading of the latest (yellow top)
    firstFacelets: said.first, facelets: said.last, stringsReceived: said.strings,
    appCube: cube ? stateToKociemba(cube) : null, step: step?.route ?? null, stepKind: step?.found.kind ?? null,
    movesSinceString: follower.moves, lastMoves: said.moves,
    asksForString: said.asks, askedButNoReply: said.noReply, mismatches: said.mismatches, events: said.events,
    agent: navigator.userAgent,
  }, null, 1);
  const btn = document.querySelector<HTMLElement>("[data-smart-send]");
  const how = await sendReport(json, `smart-cube-${Date.now()}.json`, "What my smart cube says");
  if (btn) btn.textContent = how === "pc" ? "Sent ✓" : how === "shared" ? "Shared ✓" : "Saved as a file ✓";
}

/** "My cube is solved, but the app says it isn't": the cube remembers this as solved. */
export async function resetSolved() {
  if (!link) return;
  await link.ask("RESET").catch(() => undefined);
  said.moves = [];
  await link.ask("FACELETS").catch(() => undefined);
  lastRoute = null; // show the (now solved) cube even if Dan is elsewhere
}

// ---------- on screen ----------
function refresh() {
  const here = location.hash.replace(/^#/, "");
  if (here === "/3x3/smart" || here === "/3x3" || here === "/3x3/") rerender();
  else refreshBar();
}

function refreshBar() {
  if (status !== "on") document.getElementById("livecube")?.remove();
  const bar = document.getElementById("smartbar");
  if (bar) bar.outerHTML = bar_();
  else if (document.getElementById("smartinfo")) rerender();
}

const cubeName = () => esc(model || name || "your cube");
const batteryText = () => (battery === null ? "" : ` · 🔋 ${battery}%`);

/** The strip at the top of 3x3 screens while a smart cube is connected. */
function bar_(): string {
  if (status === "off") return `<span id="smartbar" hidden></span>`;
  let inner: string;
  if (status === "on")
    inner = `🔗 <b>${cubeName()}</b>${batteryText()} · ${paused ? (pending ? "Paused — your cube has moved on" : "Paused") : progress ? (progress.total ? `Doing the moves (${progress.done} of ${progress.total}) · ${esc(nowText(progress.alg, progress.done))}` : "Top lined up — now do the moves") : "Following your turns"}
      <button type="button" class="chip small" data-smart-pause aria-pressed="${paused}">${paused ? "Follow again" : "Pause following"}</button>
      ${resetOffer()}
      <span class="strip-links"><button type="button" class="linkish" data-smart-send>Send what the cube says</button> · <a href="#/3x3/smart">More</a></span>`;
  else if (status === "lost") inner = `The smart cube disconnected. <button type="button" class="chip small" data-smart-connect>Connect again</button>`;
  else if (status === "error") inner = `${esc(error)} <a href="#/3x3/smart">More</a>`;
  else inner = `🔗 Connecting to the smart cube… <a href="#/3x3/smart">More</a>`;
  return `<div id="smartbar" class="banner smartbar">${inner}</div>`;
}
/** Right after connecting, if the cube says it isn't solved: it may just have lost track. */
function looksOff(): boolean {
  const r = follower.step(store.getMode("3x3"));
  return !!r && r.found.kind !== "solved" && said.moves.length < 3;
}
function resetOffer(): string {
  const btn = `<button type="button" class="chip small reset" data-smart-reset>My cube is solved — reset it</button>`;
  return looksOff() ? `<p class="reset-line">Cube looks scrambled? If it's actually solved, tap this: ${btn}</p>` : `<span class="reset-line quiet">${btn}</span>`;
}
/** The live cube under the strip (only while connected and the cube's state is known). */
export const live = () => (status === "on" ? liveHtml(follower.cube()) : "");
let liveFrame = 0;
/** Redraw the live cube on the next frame (many turns in a row = one redraw). */
function refreshLive() {
  if (liveFrame) return;
  liveFrame = requestAnimationFrame(() => {
    liveFrame = 0;
    const box = document.getElementById("livecube");
    if (box) box.outerHTML = live();
    else if (status === "on" && document.getElementById("smartbar")) document.getElementById("smartbar")!.insertAdjacentHTML("afterend", live());
  });
}
export const bar = () => (status === "off" ? "" : bar_());

/** On the 3x3 start screen. */
export function startButton(): string {
  if (!available()) return `<p class="hint-line center">Smart cube works in Chrome on Android or your PC.</p>`;
  if (status === "on") return `<a class="btn big alt" href="#${lastRoute ?? "/3x3/smart"}">🔗 Smart cube connected — show my step</a>`;
  return `<button type="button" class="btn big alt" data-smart-connect>🔗 Connect my smart cube</button>`;
}

const HOW_TO_FIND = `<details class="algs"><summary>Where do I find the code?</summary><ul class="tips">
  <li>It's the cube's Bluetooth address: six pairs of letters and numbers, like <b>AB:12:CD:34:EF:56</b>.</li>
  <li>In Chrome on a PC: open a new tab, type <b>chrome://bluetooth-internals</b>, tap <b>Devices</b>, then <b>Start scan</b>. Your cube's name (it starts with GAN) has its code under “Address”.</li>
  <li>In the GAN app, it may show in the cube's info.</li>
  <li>Or let Chrome find it by itself next time: open <b>chrome://flags</b>, search for <b>Web Bluetooth new permissions backend</b>, turn it on and restart Chrome.</li>
</ul></details>`;

/** The smart cube screen: connect, the code question, what's connected, and controls. */
export function screen(header: Header): string {
  const top = header("Smart cube", "/3x3");
  if (!available())
    return `${top}<main><p class="lead">Smart cube works in Chrome on Android or your PC.</p><p class="hint-line">This browser can't use Bluetooth (on an iPad no browser can). You can still show me the cube with the camera.</p><a class="btn" href="#/3x3">Back</a></main>`;
  let body = "";
  switch (status) {
    case "off":
    case "error":
      body = `${error ? `<p class="warn">${esc(error)}</p>` : ""}
        <p class="lead">Switch your smart cube on (give it a twist to wake it), then tap Connect. Chrome shows a list: pick your cube.</p>
        <button type="button" class="btn big" data-smart-connect>🔗 Connect my smart cube</button>
        ${error && /colours/.test(error) ? `<p class="small-links"><button type="button" class="linkish" data-smart-retype>Type the cube's code again</button></p>` : ""}`;
      break;
    case "picking":
      body = `<p class="lead">Pick your cube in the list Chrome shows (its name starts with GAN).</p>`;
      break;
    case "connecting":
      body = `<p class="lead">Connecting to <b>${esc(name || "your cube")}</b>…</p><p class="hint-line">This can take up to 10 seconds the first time.</p>`;
      break;
    case "need-code":
      body = `<p class="lead">To talk to <b>${esc(name || "your cube")}</b> I need its code. I only ask once: it's saved on this device.</p>
        <form id="codeform" class="codeform"><input id="cubecode" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="AB:12:CD:34:EF:56" aria-label="The cube's code">
        <button type="submit" class="btn">Save</button></form>
        <p class="warn" id="codeerr" hidden></p>
        ${HOW_TO_FIND}
        <p class="small-links"><button type="button" class="linkish" data-smart-cancel>Cancel</button></p>`;
      break;
    case "waiting":
      body = `<p class="lead">Connected to <b>${cubeName()}</b>. Waiting for the cube's colours…</p>`;
      break;
    case "lost":
      body = `<p class="warn">The smart cube disconnected. Is it still switched on and charged?</p>
        <button type="button" class="btn big" data-smart-connect>🔗 Connect again</button>`;
      break;
    case "on": {
      body = `${live()}<div id="smartinfo" class="found big"><p>🔗 Connected: <b>${cubeName()}</b>${batteryText()}</p>
          <p class="hint-line">${name && model && model !== name ? `Bluetooth name: ${esc(name)}` : ""}</p></div>
        <div class="actions">
          <a class="btn big" href="#${lastRoute ?? "/3x3/smart"}">Show my next step</a>
          <button type="button" class="chip" data-smart-pause aria-pressed="${paused}">${paused ? "Follow again" : "Pause following"}</button>
          <button type="button" class="chip" data-smart-reset>My cube is solved — reset it</button>
          <button type="button" class="chip" data-smart-disconnect>Disconnect</button>
        </div>
        <p class="hint-line">As you turn the cube, the step changes by itself. Pause following if the screen moves on while you're reading.</p>
        <p class="hint-line">Wrong step? A smart cube can lose track if it was turned while switched off. If your cube is <b>really solved</b> right now, tap “My cube is solved — reset it”.</p>
        <p class="small-links"><button type="button" class="linkish" data-smart-send>Send what the cube says</button></p>`;
      break;
    }
  }
  return `${top}<main class="smart">${body}</main>`;
}

/** Hook up the code form after the screen is on the page. */
export function afterRender() {
  const form = document.getElementById("codeform") as HTMLFormElement | null;
  if (!form) return;
  const input = document.getElementById("cubecode") as HTMLInputElement;
  const saved = store.getCubeCode(name);
  if (saved) input.value = saved;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const err = submitCode(input.value);
    const box = document.getElementById("codeerr")!;
    if (err) { box.textContent = err; box.hidden = false; }
  });
}

/** Clicks on smart cube buttons (from main.ts). True if handled. */
export function onClick(t: HTMLElement): boolean {
  if (t.closest("[data-smart-connect]")) { connect(); if (location.hash !== "#/3x3/smart") location.hash = "#/3x3/smart"; return true; }
  if (t.closest("[data-smart-pause]")) { togglePause(); if (location.hash === "#/3x3/smart") rerender(); return true; }
  if (t.closest("[data-smart-disconnect]")) { disconnect(); return true; }
  if (t.closest("[data-smart-retype]")) { retypeCode(); return true; }
  if (t.closest("[data-smart-cancel]")) { submitCode(null); return true; }
  if (t.closest("[data-smart-reset]")) { void resetSolved(); return true; }
  if (t.closest("[data-smart-send]")) { void sendCube(); return true; }
  const lv = t.closest<HTMLElement>("[data-live]");
  if (lv) { store.setLiveView(lv.dataset.live as LiveView); const box = document.getElementById("livecube"); if (box) box.outerHTML = live(); return true; }
  return false;
}
