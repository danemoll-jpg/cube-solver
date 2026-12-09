import "./style.css";
import { registerSW } from "virtual:pwa-register";
import { isoSvg, llSvg, type Mask } from "./cube/draw";
import { headlights, ollEdgeShape, f2lGroup } from "./cube/ll";
import { applyAlg, caseState, solved, type State } from "./cube/sim";
import { findPuzzle, LATER, PUZZLES } from "./data";
import type { AlgCase, Puzzle, Stage, View } from "./data/types";
import * as store from "./store";
import { mountPlayer } from "./ui/player";

registerSW({ immediate: true });

const app = document.getElementById("app")!;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// ---------- pictures ----------
function draw(p: Puzzle, s: State, view: View, mask: Mask, px: number) {
  if (view === "ll") return llSvg(s, p.size, mask, px);
  if (view === "bottom") return llSvg(applyAlg(s, "z2"), p.size, mask, px); // cube turned over, front still facing you
  return isoSvg(s, p.size, mask, "top", px);
}
const stagePic = (p: Puzzle, st: Stage, px = 96) =>
  draw(p, applyAlg(solved(), st.picture.setup), st.picture.view, st.picture.mask, px);
const casePic = (p: Puzzle, st: Stage, c: AlgCase, px = 96, mask?: Mask) =>
  draw(p, caseState(c.algs[0]), st.caseView ?? "ll", mask ?? st.caseMask ?? "full", px);

// ---------- picture groups (the "which shape?" question) ----------
interface Group { id: string; text: string; mask: Mask; cases: AlgCase[] }
function groupsFor(st: Stage): Group[] | null {
  if (!st.grouping || !st.cases) return null;
  const defs: Record<string, { text: string; mask: Mask }> =
    st.grouping === "oll-edges"
      ? {
          cross: { text: "Yellow edges make a cross", mask: "eo" },
          line: { text: "Yellow edges make a line", mask: "eo" },
          L: { text: "Yellow edges make an L", mask: "eo" },
          dot: { text: "No yellow edges on top (just the centre)", mask: "eo" },
        }
      : st.grouping === "pll-headlights"
        ? {
            h4: { text: "Corners match on every side", mask: "pll-corners" },
            h1: { text: "Corners match on one side only", mask: "pll-corners" },
            h0: { text: "Corners match on no side", mask: "pll-corners" },
          }
        : {
            "top-white-side": { text: "Both on top, white facing a side", mask: "f2l-pair" },
            "top-white-up": { text: "Both on top, white facing up", mask: "f2l-pair" },
            "corner-top-edge-slot": { text: "Corner on top, edge already in the slot", mask: "f2l-pair" },
            "corner-slot-edge-top": { text: "Corner in the slot, edge on top", mask: "f2l-pair" },
            "both-slot": { text: "Both in the slot, but wrong", mask: "f2l-pair" },
          };
  const keyOf = (c: AlgCase) => {
    const s = caseState(c.algs[0]);
    if (st.grouping === "oll-edges") return ollEdgeShape(s);
    if (st.grouping === "pll-headlights") return "h" + headlights(s, 3);
    return f2lGroup(s);
  };
  return Object.entries(defs)
    .map(([id, d]) => ({ id, ...d, cases: st.cases!.filter((c) => keyOf(c) === id) }))
    .filter((g) => g.cases.length);
}

function stagesFor(p: Puzzle): Stage[] {
  const mode = p.hasTwoLook ? store.getMode(p.id) : "full";
  return p.stages.filter((s) => s.modes.includes(mode));
}

// ---------- layout bits ----------
function header(title: string, back?: string, route?: string) {
  const pin = store.getPin();
  const pinned = route && pin?.route === route;
  return `<header class="top">
    ${back !== undefined ? `<a class="back" href="#${back}" aria-label="Back">‹</a>` : `<span class="back"></span>`}
    <h1>${esc(title)}</h1>
    ${route ? `<button type="button" class="pin ${pinned ? "on" : ""}" data-pin="${esc(route)}">${pinned ? "📌 Pinned" : "📌 Pin"}</button>` : "<span></span>"}
  </header>`;
}

function pinnedBanner(route: string) {
  const pin = store.getPin();
  if (!pin || pin.route !== route || !sessionStorage.getItem("wwi.fromPin")) return "";
  const when = new Date(pin.at).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" });
  return `<div class="banner">You pinned this step (${esc(when)}). <a href="#/" data-unpin>Start over</a></div>`;
}

function photoBlock(p: Puzzle, compact = false) {
  const ph = store.getPhoto(p.id);
  if (ph) {
    const when = new Date(ph.at).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" });
    return `<div class="photo ${compact ? "compact" : ""}">
      <img src="${ph.data}" alt="Your photo of the cube">
      <div><small>Your photo · ${esc(when)}</small>
      ${compact ? "" : `<label class="chip">📷 Retake<input type="file" accept="image/*" capture="environment" data-photo="${p.id}" hidden></label>
      <button type="button" class="chip" data-delphoto="${p.id}">Remove</button>`}</div></div>`;
  }
  if (compact) return "";
  return `<div class="photo empty"><label class="btn">📷 Take a photo of your cube<input type="file" accept="image/*" capture="environment" data-photo="${p.id}" hidden></label>
    <small>Optional — keeps a picture of where you stopped.</small></div>`;
}

// ---------- screens ----------
function home() {
  const puzzles = PUZZLES.map(
    (p) => `<a class="tile" href="#/${p.id}">${isoSvg(solved(), p.size, "full", "top", 84)}<span>${esc(p.name)}</span><small>${esc(p.method)}</small></a>`,
  ).join("");
  const later = LATER.map((l) => `<div class="tile off" aria-disabled="true">${laterIcon(l.icon)}<span>${esc(l.name)}</span><small>later</small></div>`).join("");
  return `${header("Where was I?")}
    <main><p class="lead">Which puzzle are you solving?</p><div class="tiles">${puzzles}${later}</div></main>`;
}

function laterIcon(kind: string) {
  const g = "#c7ccd3";
  const shapes: Record<string, string> = {
    big: `<rect x="10" y="10" width="60" height="60" rx="6" fill="${g}"/><path d="M25 10v60M40 10v60M55 10v60M10 25h60M10 40h60M10 55h60" stroke="#fff" stroke-width="2"/>`,
    minx: `<polygon points="40,6 74,31 61,72 19,72 6,31" fill="${g}"/>`,
    pyra: `<polygon points="40,8 74,70 6,70" fill="${g}"/>`,
    sq1: `<polygon points="20,10 60,10 70,40 60,70 20,70 10,40" fill="${g}"/>`,
  };
  return `<svg viewBox="0 0 80 80" width="84" height="84">${shapes[kind] ?? ""}</svg>`;
}

function whereAmI(p: Puzzle) {
  const route = `/${p.id}`;
  const mode = store.getMode(p.id);
  const toggle = p.hasTwoLook
    ? `<div class="seg" role="group" aria-label="Last layer algs">
        <button type="button" data-mode="full" aria-pressed="${mode === "full"}">Full OLL/PLL</button>
        <button type="button" data-mode="2look" aria-pressed="${mode === "2look"}">2-look (fewer algs)</button></div>`
    : "";
  const stages = stagesFor(p)
    .map((st) => `<a class="row" href="#/${p.id}/${st.id}">${stagePic(p, st)}<span>${esc(st.looksLike)}<small>${esc(st.label)}</small></span></a>`)
    .join("");
  return `${header(p.name, "/", route)}<main>${pinnedBanner(route)}${photoBlock(p)}
    <p class="lead">Which looks most like your cube?</p><div class="rows">${stages}</div>${toggle}</main>`;
}

function stageScreen(p: Puzzle, st: Stage) {
  if (!st.cases) return card(p, st, null);
  const route = `/${p.id}/${st.id}`;
  const groups = groupsFor(st);
  if (groups) {
    const rows = groups
      .map((g) => `<a class="row" href="#${route}/g/${g.id}">${casePic(p, st, g.cases[0], 96, g.mask)}<span>${esc(g.text)}<small>${g.cases.length} cases</small></span></a>`)
      .join("");
    const q = st.grouping === "f2l-place"
      ? "Find the corner and edge for the front-right slot. Where are they?"
      : st.grouping === "pll-headlights"
        ? "Look at the two top corners on each side. Do they match?"
        : "Look at the top. What shape do the yellow edges make?";
    return `${header(st.label, `/${p.id}`, route)}<main>${pinnedBanner(route)}<p class="lead">${esc(q)}</p><div class="rows">${rows}</div></main>`;
  }
  return caseGrid(p, st, st.cases, route, `/${p.id}`);
}

function caseGrid(p: Puzzle, st: Stage, cases: AlgCase[], route: string, back: string) {
  const turn = st.caseView === "ll" ? "Turn the top until one of these matches, then tap it." : "Turn the top until one of these matches, then tap it. (Front-right slot = the one facing you on the right.)";
  const tiles = cases
    .map((c) => `<a class="case" href="#/${p.id}/${st.id}/c/${c.id}">${casePic(p, st, c, 104)}<small>${esc(c.label)}</small></a>`)
    .join("");
  return `${header(st.label, back, route)}<main>${pinnedBanner(route)}<p class="lead">${esc(turn)}</p><div class="cases">${tiles}</div></main>`;
}

function card(p: Puzzle, st: Stage, c: AlgCase | null) {
  const route = c ? `/${p.id}/${st.id}/c/${c.id}` : `/${p.id}/${st.id}`;
  const list = stagesFor(p);
  const idx = list.findIndex((s) => s.id === st.id);
  const next = list[idx + 1];
  const backTo = c ? `/${p.id}/${st.id}` : `/${p.id}`;
  let body = "";
  if (c) {
    const key = `${p.id}/${c.id}`;
    const mine = store.getMine(key).filter((a) => c.algs.includes(a));
    const shown = mine.length ? mine : c.algs;
    const algs = c.algs
      .map((a, i) => `<li><button type="button" class="alg ${a === shown[0] ? "on" : ""}" data-alg="${esc(a)}">${esc(a)}</button>
        <label class="tick"><input type="checkbox" data-mine="${esc(key)}" data-i="${i}" ${mine.includes(a) ? "checked" : ""}> I use this</label></li>`)
      .join("");
    body = `<div class="case-head">${casePic(p, st, c, 132)}<div><p class="hint">${esc(c.hint ?? "")}</p><small class="label">${esc(c.label)}</small></div></div>
      <div id="player" class="player" data-alg="${esc(shown[0])}"><p class="loading">Loading animation…</p></div>
      <details class="algs" ${c.algs.length > 1 ? "open" : ""}><summary>Moves${c.algs.length > 1 ? ` (${c.algs.length} versions)` : ""}</summary><ul>${algs}</ul></details>`;
  } else {
    body = `<div class="case-head">${stagePic(p, st, 132)}<div><p class="hint">Your cube looks like this.</p><small class="label">${esc(st.label)}</small></div></div>
      <ul class="tips">${(st.tips ?? []).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
  }
  const again = st.id === "f2l" ? `<a class="row small" href="#/${p.id}/f2l">${stagePic(p, st, 64)}<span>Another slot still empty? Pick the next pair.</span></a>` : "";
  const peek = next
    ? `<a class="row small" href="#/${p.id}/${next.id}">${stagePic(p, next, 64)}<span>${esc(next.goal)}<small>${esc(next.label)}</small></span></a>`
    : `<p class="done">${esc(p.finish)}</p>`;
  return `${header(c ? st.label : st.label, backTo, route)}<main>${pinnedBanner(route)}
    <p class="goal">${esc(st.goal)}</p>${body}${photoBlock(p, true)}
    <h2>Next step</h2>${again}${peek}</main>`;
}

// ---------- router ----------
function render() {
  const route = location.hash.replace(/^#/, "") || "/";
  const [, pid, sid, kind, id] = route.split("/");
  const p = pid ? findPuzzle(pid) : undefined;
  const st = p && sid ? p.stages.find((s) => s.id === sid) : undefined;
  let html: string;
  if (!p) html = home();
  else if (!st) html = whereAmI(p);
  else if (kind === "g") {
    const g = groupsFor(st)?.find((x) => x.id === id);
    html = g ? caseGrid(p, st, g.cases, route, `/${p.id}/${st.id}`) : stageScreen(p, st);
  } else if (kind === "c") {
    const c = st.cases?.find((x) => x.id === id);
    html = c ? card(p, st, c) : stageScreen(p, st);
  } else html = stageScreen(p, st);
  app.innerHTML = html;
  window.scrollTo(0, 0);
  const holder = document.getElementById("player");
  if (holder && p) {
    mountPlayer(holder, p.twisty, holder.dataset.alg!).then((h) => (playerHandle = h)).catch((e) => {
      holder.innerHTML = `<p class="loading">Animation couldn't load (${esc(String(e))}).</p>`;
    });
  }
}
let playerHandle: { setAlg(a: string): void } | null = null;

app.addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  const pinBtn = t.closest<HTMLElement>("[data-pin]");
  if (pinBtn) {
    const r = pinBtn.dataset.pin!;
    store.setPin(store.getPin()?.route === r ? null : r);
    render();
    return;
  }
  if (t.closest("[data-unpin]")) { store.setPin(null); sessionStorage.removeItem("wwi.fromPin"); }
  const modeBtn = t.closest<HTMLElement>("[data-mode]");
  if (modeBtn) {
    const pid = location.hash.split("/")[1];
    store.setMode(pid, modeBtn.dataset.mode as store.Mode);
    render();
    return;
  }
  const algBtn = t.closest<HTMLElement>("[data-alg]");
  if (algBtn && algBtn.classList.contains("alg")) {
    document.querySelectorAll(".alg.on").forEach((b) => b.classList.remove("on"));
    algBtn.classList.add("on");
    playerHandle?.setAlg(algBtn.dataset.alg!);
  }
  const del = t.closest<HTMLElement>("[data-delphoto]");
  if (del) { store.setPhoto(del.dataset.delphoto!, null); render(); }
});

app.addEventListener("change", async (e) => {
  const t = e.target as HTMLInputElement;
  if (t.dataset.mine) {
    const key = t.dataset.mine;
    const pid = key.split("/")[0];
    const p = findPuzzle(pid)!;
    const c = p.stages.flatMap((s) => s.cases ?? []).find((x) => `${pid}/${x.id}` === key)!;
    const boxes = [...document.querySelectorAll<HTMLInputElement>(`input[data-mine="${CSS.escape(key)}"]`)];
    store.setMine(key, boxes.filter((b) => b.checked).map((b) => c.algs[+b.dataset.i!]));
  }
  if (t.dataset.photo && t.files?.[0]) {
    store.setPhoto(t.dataset.photo, { data: await shrink(t.files[0]), at: Date.now() });
    render();
  }
});

async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 640 / Math.max(bmp.width, bmp.height));
  const cv = document.createElement("canvas");
  cv.width = Math.round(bmp.width * scale);
  cv.height = Math.round(bmp.height * scale);
  cv.getContext("2d")!.drawImage(bmp, 0, 0, cv.width, cv.height);
  return cv.toDataURL("image/jpeg", 0.75);
}

window.addEventListener("hashchange", render);
// Reopening the app after a break: go straight back to the pinned step.
const pin = store.getPin();
if (pin && (!location.hash || location.hash === "#/" || location.hash === "#")) {
  sessionStorage.setItem("wwi.fromPin", "1");
  location.replace("#" + pin.route);
}
render();
