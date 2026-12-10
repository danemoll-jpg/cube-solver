// "Connect my smart cube" (3x3, Round 3): a GAN smart cube over Bluetooth
// tells the app exactly where every sticker is, so there's nothing to check:
// the app jumps to the next step and keeps following as Dan turns the cube.
// Works in Chrome on Android and on a PC (not on the iPad: no Web Bluetooth).
// The fake cube (URL ?fakecube) stands in for a real one in tests.
import { Follower } from "../smart/follow";
import { canBluetooth, connectGan, FakeCube, type CubeLink, type LinkEvents } from "../smart/link";
import * as store from "../store";
import { noteFor } from "./scanflow";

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
/** Counts connections, so events from an old one are ignored. */
let gen = 0;

const isFake = () => new URLSearchParams(location.search).has("fakecube");
/** Smart cube can work here (or the fake one for tests). */
export const available = () => canBluetooth() || isFake();
export const active = () => status !== "off";

export function init(render: () => void) { rerender = render; }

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
  const mine = ++gen;
  const live = () => mine === gen && link !== null;
  const on: LinkEvents = {
    facelets: (str) => {
      if (!live() || !follower.facelets(str)) return;
      if (status === "waiting") { status = "on"; clearWait(); refresh(); }
      settleSoon(0);
    },
    move: (m) => {
      if (!live()) return;
      if (!follower.move(m)) { void link?.ask("FACELETS").catch(() => undefined); return; }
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
  if (follower.moves > 0) void link?.ask("FACELETS").catch(() => undefined); // re-check against the cube's own state
  const r = follower.step(store.getMode("3x3"));
  if (!r) return;
  store.setFound({ route: r.route, ...noteFor(r.found, r.cube, "cube"), at: Date.now() });
  const here = location.hash.replace(/^#/, "");
  if (r.route !== lastRoute || here === "/3x3/smart") {
    lastRoute = r.route;
    if (here !== r.route) { location.hash = "#" + r.route; return; }
  }
  if (here !== r.route) return; // Dan is looking at something else; the step hasn't changed
  if (here === "/3x3/found") return rerender();
  const note = document.querySelector("main .found:not(.big)");
  if (note) note.outerHTML = `<div class="found">${store.getFound()?.extra ?? ""}<p>${store.getFound()?.text ?? ""}</p></div>`;
}

export function togglePause() {
  paused = !paused;
  if (!paused && pending) { pending = false; lastRoute = null; settle(); }
  refreshBar();
}

/** "My cube is solved, but the app says it isn't": the cube remembers this as solved. */
export async function resetSolved() {
  if (!link) return;
  await link.ask("RESET").catch(() => undefined);
  await link.ask("FACELETS").catch(() => undefined);
}

// ---------- on screen ----------
function refresh() {
  const here = location.hash.replace(/^#/, "");
  if (here === "/3x3/smart" || here === "/3x3" || here === "/3x3/") rerender();
  else refreshBar();
}

function refreshBar() {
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
    inner = `🔗 <b>${cubeName()}</b>${batteryText()} · ${paused ? (pending ? "Paused — your cube has moved on" : "Paused") : "Following your turns"}
      <button type="button" class="chip small" data-smart-pause aria-pressed="${paused}">${paused ? "Follow again" : "Pause following"}</button>`;
  else if (status === "lost") inner = `The smart cube disconnected. <button type="button" class="chip small" data-smart-connect>Connect again</button>`;
  else if (status === "error") inner = `${esc(error)} <a href="#/3x3/smart">More</a>`;
  else inner = `🔗 Connecting to the smart cube… <a href="#/3x3/smart">More</a>`;
  return `<div id="smartbar" class="banner smartbar">${inner}</div>`;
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
      body = `<div id="smartinfo" class="found big"><p>🔗 Connected: <b>${cubeName()}</b>${batteryText()}</p>
          <p class="hint-line">${name && model && model !== name ? `Bluetooth name: ${esc(name)}` : ""}</p></div>
        <div class="actions">
          <a class="btn big" href="#${lastRoute ?? "/3x3/smart"}">Show my next step</a>
          <button type="button" class="chip" data-smart-pause aria-pressed="${paused}">${paused ? "Follow again" : "Pause following"}</button>
          <button type="button" class="chip" data-smart-disconnect>Disconnect</button>
        </div>
        <p class="hint-line">As you turn the cube, the step changes by itself. Pause following if the screen moves on while you're reading.</p>
        <details class="algs"><summary>The app says the wrong step?</summary><ul class="tips">
          <li>A smart cube can lose track if it was turned while switched off. If your cube is <b>really solved</b> right now, tap below and the cube will remember this as solved.</li>
          <li><button type="button" class="chip" data-smart-reset>My cube is solved right now</button></li>
        </ul></details>`;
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
  return false;
}
