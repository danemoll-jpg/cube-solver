import "./style.css";
import { APP_NAME } from "./app";
import { registerSW } from "virtual:pwa-register";
import { isoSvg } from "./cube/draw";
import { headlights, ollEdgeShape, f2lGroup } from "./cube/ll";
import { caseState, solved } from "./cube/sim";
import { findPuzzle, groupRoute, GROUPS, LATER, METHODS } from "./data";
import type { AlgCase, Mask, Puzzle, Stage } from "./data/types";
import * as store from "./store";
import { mountPlayer } from "./ui/player";
import { stopCamera } from "./ui/camera";
import * as flow from "./ui/scanflow";
import * as smart from "./ui/smart";
import * as flow2 from "./ui/scanflow2";
import * as flowX from "./ui/scanflowX";
import { cubeLastDef, minxDef, pyraDef, skewbDef, sq1Def } from "./ui/scanDefs";
import { screenSq1Map } from "./ui/sq1map";
import { sendStuck } from "./ui/autoshot";
import { chunkLine, chunksHtml } from "./ui/chunks";
import { casePic, minx, progressSvgs, solvedPic, sq1, stagePic } from "./pics";
const foundNote = flow.foundNote;

/** The picture list for a puzzle (the 3x3's first screen is "show me your cube"). */
const listRoute = (p: Puzzle) => `/${p.id}/pick`;
/** Puzzles with a "Show me your cube" start screen (camera); the rest start at the pictures. */
const SCANS = new Set(["3x3", "2x2", "4x4", "5x5", "6x6", "7x7", "pyraminx", "pyraminx5", "megaminx", "gigaminx", "teraminx", "masterkilominx", "elitekilominx", "square1", "skewb"]);
/** Puzzles read side by side in scan order (scanflow2.ts): the 2x2 and the 4x4. */
const SQUARE = new Set(["2x2", "4x4", "5x5", "6x6", "7x7"]);
/** Other puzzles with a camera scan (scanflowX.ts, Round 12), by their scan description. */
const SHAPED: Record<string, () => flowX.ScanDef> = {
  pyraminx: () => pyraDef(findPuzzle("pyraminx")!, 3),
  pyraminx5: () => pyraDef(findPuzzle("pyraminx5")!, 5),
  megaminx: () => minxDef(findPuzzle("megaminx")!),
  gigaminx: () => minxDef(findPuzzle("gigaminx")!),
  teraminx: () => minxDef(findPuzzle("teraminx")!),
  masterkilominx: () => minxDef(findPuzzle("masterkilominx")!),
  elitekilominx: () => minxDef(findPuzzle("elitekilominx")!),
  square1: () => sq1Def(findPuzzle("square1")!),
  skewb: () => skewbDef(findPuzzle("skewb")!),
};

registerSW({ immediate: true });
/** Shown on the home screen; bump it with every build Dan should check. */
const VERSION = "6.9";

const app = document.getElementById("app")!;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// ---------- pictures: src/pics.ts ----------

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
            "corner-top-edge-slot": { text: "Corner on top, edge already in the gap", mask: "f2l-pair" },
            "corner-slot-edge-top": { text: "Corner in the gap, edge on top", mask: "f2l-pair" },
            "both-slot": { text: "Both in the gap, but the wrong way", mask: "f2l-pair" },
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
    <span class="nav">${back !== undefined ? `<a class="back" href="#${back}" aria-label="Back">‹</a>` : `<span class="back"></span>`}${back !== undefined ? `<a class="home" href="#/" aria-label="Home" title="Home"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h4.5v-6h4v6h4.5V9.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg></a>` : ""}</span>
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

// ---------- screens ----------
function home() {
  // one tile per kind of puzzle (picture of its first puzzle, how many inside); tap to see them
  const groups = GROUPS.map(
    (g) => `<a class="tile" href="#/g/${g.id}">${solvedPic(g.puzzles[g.id === "cubes" ? 1 : 0], 84)}<span>${esc(g.name)}</span><small>${g.puzzles.length} puzzles</small></a>`,
  ).join("");
  const later = LATER.map((l) => `<div class="tile off" aria-disabled="true">${laterIcon(l.icon)}<span>${esc(l.name)}</span><small>later</small></div>`).join("");
  return `${header(APP_NAME)}
    <main><p class="lead">Which kind of puzzle are you solving?</p><div class="tiles">${groups}${later}</div><p class="version">Version ${VERSION} — new: Square-1 corners as adj / diag</p></main>`;
}

function groupScreen(id: string) {
  const g = GROUPS.find((x) => x.id === id);
  if (!g) return home();
  const puzzles = g.puzzles.map(
    (p) => { const m = findPuzzle(store.getMethod(p.id)) ?? p; return `<a class="tile" href="#/${m.id}">${solvedPic(p, 84)}<span>${esc(p.name)}</span><small>${esc(m.method)}</small></a>`; },
  ).join("");
  return `${header(g.name, "/")}<main><p class="lead">Which one?</p><div class="tiles">${puzzles}</div></main>`;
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
  const route = listRoute(p);
  const mode = store.getMode(p.id);
  const toggle = p.hasTwoLook
    ? `<div class="seg" role="group" aria-label="How you finish the top">
        <button type="button" data-mode="full" aria-pressed="${mode === "full"}">Top in one go<small>more moves to remember</small></button>
        <button type="button" data-mode="2look" aria-pressed="${mode === "2look"}">Top in two goes<small>fewer moves to remember</small></button></div>`
    : "";
  // Round 11: Reduction / Yau for the 4x4
  const base = Object.keys(METHODS).find((k) => METHODS[k].some((m) => m.id === p.id));
  const methods = base
    ? `<div class="seg" role="group" aria-label="Method">${METHODS[base].map((m) => `<a role="button" href="#/${m.id}/pick" data-method="${base}:${m.id}" aria-pressed="${m.id === p.id}">${esc(m.name)}<small>${m.id === base ? "the usual way" : "cross early"}</small></a>`).join("")}</div>`
    : "";
  // v5.3: pick by picture. Each step = the puzzle with what's done in colour, the rest grey.
  const list = stagesFor(p);
  const stages = list
    .map((st) => `<a class="step" href="#/${p.id}/${st.id}" aria-label="${esc(st.looksLike)}"><span class="pics">${progressSvgs(p, list, st, 112).join("")}</span><span class="step-text">Next: ${esc(st.title)}<small>${esc(st.label)}</small></span></a>`)
    .join("");
  return `${header(p.name, SCANS.has(p.id) ? `/${p.id}` : groupRoute(p.id), route)}<main>${pinnedBanner(route)}
    ${methods}<p class="lead">Which picture looks most like your ${p.shape && p.shape !== "cube" ? "puzzle" : "cube"}?</p><p class="legend"><span class="sw on"></span>coloured = already done <span class="sw"></span>grey = not done yet (any colours)</p><div class="steps">${stages}</div>${toggle}</main>`;
}

function stageScreen(p: Puzzle, st: Stage) {
  if (!st.cases) return card(p, st, null);
  const route = `/${p.id}/${st.id}`;
  const groups = groupsFor(st);
  if (groups) {
    const rows = groups
      .map((g) => `<a class="row" href="#${route}/g/${g.id}">${casePic(p, st, g.cases[0], 96, g.mask)}<span>${esc(g.text)}<small>${g.cases.length} pictures</small></span></a>`)
      .join("");
    const q = st.grouping === "f2l-place"
      ? "Find the corner and edge that belong in the gap at the front, on the right. Where are they?"
      : st.grouping === "pll-headlights"
        ? "Look at the two top corners on each side. Are they the same colour?"
        : "Look at the top. What shape do the yellow edges make?";
    return `${header(st.title, listRoute(p), route)}<main>${pinnedBanner(route)}<p class="lead">${esc(q)}</p><div class="rows">${rows}</div>${parityExtras(p, st)}</main>`;
  }
  return caseGrid(p, st, st.cases, route, listRoute(p));
}

/**
 * On the 3x3's yellow-top (OLL) and match-the-sides (PLL) pages: the big
 * cube's parity cases, when Dan came from a big cube's "solve it like a
 * 3x3"; otherwise a small "none of these match?" line. Dan, 2026-12-11: on
 * his 4x4, "Match the sides" had nothing for two edges swapped.
 */
function parityExtras(p: Puzzle, st: Stage): string {
  if (p.id !== "3x3") return "";
  const kind = st.id.startsWith("oll") ? "oll" : st.id.startsWith("pll") ? "pll" : null;
  if (!kind) return "";
  const from = store.getBigFrom();
  const big = from ? findPuzzle(from) : undefined;
  if (!big) {
    return `<p class="none-match">None of these match? On a 3x3 every case is here: turn the top a bit more and look again. <a href="#/4x4/parity">Solving a 4x4? Its parity pictures are here.</a></p>`;
  }
  const even = big.size % 2 === 0;
  const pst = even ? big.stages.find((s) => s.id === "parity")! : big.stages.find((s) => s.id === "edges")!;
  const cases = (pst.cases ?? []).filter((c) => (even ? c.id.startsWith(`${kind}-parity`) : kind === "oll" && c.id.startsWith("l2e-parity")));
  const bar = `<p class="none-match">Solving your ${esc(big.name)}. <button type="button" class="linkish" data-notbig>I'm on a 3x3</button></p>`;
  if (!cases.length) return bar;
  const tiles = cases.map((c) => `<a class="case" href="#/${big.id}/${pst.id}/c/${c.id}">${casePic(big, pst, c, 104)}<small>${esc(c.label)}</small></a>`).join("");
  return `<h2 class="extra-h">None of these? On a ${esc(big.name.replace(/ cube$/, ""))} it can also be one of these (parity):</h2><div class="cases">${tiles}</div>${bar}`;
}

function caseGrid(p: Puzzle, st: Stage, cases: AlgCase[], route: string, back: string) {
  const turn = st.ask ? st.ask : st.caseView === "ll" ? "Turn the top until one of these matches, then tap it." : "Hold the empty gap at the front, on the right. Turn the top until one of these matches, then tap it.";
  const tiles = cases
    // a label with a line break (Square-1 corners: "adj" over "diag" = top layer over bottom) is shown big, stacked
    .map((c) => `<a class="case" href="#/${p.id}/${st.id}/c/${c.id}">${casePic(p, st, c, 104)}${c.label.includes("\n") ? `<span class="stack">${esc(c.label.split(" · ").pop()!)}</span>` : `<small>${esc(c.label)}</small>`}</a>`)
    .join("");
  const tips = st.tips && cases === st.cases ? `<details class="tips-box"><summary>Tips</summary><ul class="tips">${st.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></details>` : "";
  return `${header(st.title, back, route)}<main>${pinnedBanner(route)}<p class="lead">${esc(turn)}</p><div class="cases${minx(p) || sq1(p) ? " wide" : ""}">${tiles}</div>${parityExtras(p, st)}${tips}</main>`;
}

function card(p: Puzzle, st: Stage, c: AlgCase | null) {
  const route = c ? `/${p.id}/${st.id}/c/${c.id}` : `/${p.id}/${st.id}`;
  const list = stagesFor(p);
  const idx = list.findIndex((s) => s.id === st.id);
  const next = list[idx + 1];
  const backTo = c ? `/${p.id}/${st.id}` : listRoute(p);
  let body = "", first: string | undefined;
  if (c) {
    const key = `${p.id}/${c.id}`;
    const mine = store.getMine(key).filter((a) => c.algs.includes(a));
    const shown = mine.length ? mine : c.algs;
    first = shown[0];
    const algs = c.algs
      .map((a, i) => `<li><button type="button" class="alg ${a === shown[0] ? "on" : ""}" data-alg="${esc(a)}">${esc(a)}<small class="chunk-line">${esc(chunkLine(a))}</small></button>
        <label class="tick"><input type="checkbox" data-mine="${esc(key)}" data-i="${i}" ${mine.includes(a) ? "checked" : ""}> I use this</label></li>`)
      .join("");
    // Dan asked for the names (2026-12-10): the case's nickname big, and the moves as named chunks
    const [num, nick] = c.label.includes(" · ") ? c.label.split(" · ") : /perm/.test(c.label) ? ["", c.label] : [c.label, ""];
    body = `<div class="case-head">${casePic(p, st, c, 132)}<div>${nick ? `<p class="case-name">${esc(nick)}</p>` : ""}<p class="hint">${esc(c.hint ?? "")}</p>${num ? `<small class="label">${esc(num)}</small>` : ""}</div></div>
      <div class="chunks" id="chunks" data-alg="${esc(shown[0])}">${chunksHtml(shown[0])}</div>${p.letters ? `<p class="hint-line">${esc(p.letters)}</p>` : ""}
      <div id="player" class="player" data-alg="${esc(flow.playFor(route, shown[0]))}"><p class="loading">Loading animation…</p></div>
      <details class="algs" ${c.algs.length > 1 ? "open" : ""}><summary>Moves${c.algs.length > 1 ? ` (${c.algs.length} versions)` : ""}</summary><ul>${algs}</ul></details>`;
  } else {
    body = `<div class="case-head"><span class="pics">${progressSvgs(p, stagesFor(p), st, 112).join("")}</span><div><p class="hint">Your cube looks like this (grey = not done yet).</p><small class="label">${esc(st.label)}</small></div></div>
      <ul class="tips">${(st.tips ?? []).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
      ${st.link ? `<a class="btn" href="#${esc(st.link.route)}">${esc(st.link.text)}</a>` : ""}`;
  }
  const again = st.id === "f2l" ? `<a class="row small" href="#/${p.id}/f2l">${stagePic(p, st, 64)}<span>Another gap still empty? Do the next one the same way.</span></a>` : "";
  const peek = next
    ? `<a class="row small" href="#/${p.id}/${next.id}">${stagePic(p, next, 64)}<span>${esc(next.goal)}<small>${esc(next.label)}</small></span></a>`
    : `<p class="done">${esc(p.finish)}</p>`;
  return `${header(st.title, backTo, route)}<main>${pinnedBanner(route)}
    ${foundNote(route, first)}<p class="goal">${esc(st.goal)}</p>${body}
    <h2>Next step</h2>${again}${peek}</main>`;
}

// ---------- router ----------
function render() {
  const route = location.hash.replace(/^#/, "") || "/";
  const [, pid, sid, kind, id] = route.split("/");
  const p = pid ? findPuzzle(pid) : undefined;
  const st = p && sid ? p.stages.find((s) => s.id === sid) : undefined;
  const scan = p?.id === "3x3" && sid === "scan";
  const sq = !!p && SQUARE.has(p.id);
  if (sq) flow2.use(p!.id);
  const scan2 = sq && sid === "scan";
  const shaped = !!p && !!SHAPED[p.id];
  if (shaped) flowX.use(SHAPED[p!.id]());
  // v6.7: the cubes' last layer from three photos, on the shared shape screens (#/3x3/last/scan …)
  const lastCube = !!p && (p.id === "3x3" || p.id === "2x2") && sid === "last";
  if (lastCube) flowX.use(cubeLastDef(p!.id === "3x3" ? 3 : 2));
  const scanX = (shaped && sid === "scan") || (lastCube && kind === "scan");
  if (!scanX) flowX.stopLoopX();
  if (!scan) flow.stopLoop();
  if (!scan2) flow2.stopLoop2();
  if (!scan && !scan2 && !scanX) stopCamera();
  if (p && p.size > 3 && p.shape !== "pyraminx") store.setBigFrom(p.id);
  else if (!p || p.id === "2x2") store.setBigFrom(null);
  let html: string;
  if (pid === "g") html = groupScreen(sid ?? "");
  else if (!p) html = home();
  else if (lastCube && kind === "scan") {
    html = flowX.scanScreenX(header, id);
    if (id === "new") history.replaceState(null, "", `#/${p.id}/last/scan`);
  }
  else if (lastCube && kind === "check") html = flowX.checkScreenX(header);
  else if (lastCube && kind === "found") html = flowX.foundScreenX(header);
  else if (lastCube) { location.replace(`#/${p.id}${kind === "pick" ? "/pick" : ""}`); return; }
  else if (p.id === "3x3" && !sid) html = flow.readStart(header, isoSvg(solved(), 3, "full", "top", 120), smart.startButton());
  else if (scan) {
    html = flow.scanScreen(header, kind);
    if (kind === "new") history.replaceState(null, "", "#/3x3/scan"); // a reload continues, not restarts
  }
  else if (sq && !sid) html = flow2.readStart2(header, solvedPic(p, 120));
  else if (scan2) {
    html = flow2.scanScreen2(header, kind);
    if (kind === "new") history.replaceState(null, "", `#/${p.id}/scan`);
  }
  else if (shaped && !sid) html = flowX.readStartX(header, solvedPic(p, 120));
  else if (scanX) {
    html = flowX.scanScreenX(header, kind);
    if (kind === "new" || kind === "all") history.replaceState(null, "", `#/${p.id}/scan`);
  }
  else if (shaped && sid === "check") html = flowX.checkScreenX(header);
  else if (shaped && sid === "found") html = flowX.foundScreenX(header);
  else if (sq && sid === "check") html = flow2.checkScreen2(header);
  else if (sq && sid === "found") html = flow2.foundScreen2(header);
  else if (p.id === "3x3" && sid === "smart") html = smart.screen(header);
  else if (p.id === "3x3" && sid === "check") html = flow.checkScreen(header);
  else if (p.id === "3x3" && sid === "found") html = flow.foundScreen(header);
  else if (p.id === "square1" && sid === "shape") html = screenSq1Map(header, p.id, kind, id, listRoute(p));
  else if (!st) html = whereAmI(p);
  else if (kind === "g") {
    const g = groupsFor(st)?.find((x) => x.id === id);
    html = g ? caseGrid(p, st, g.cases, route, `/${p.id}/${st.id}`) : stageScreen(p, st);
  } else if (kind === "c") {
    const c = st.cases?.find((x) => x.id === id);
    html = c ? card(p, st, c) : stageScreen(p, st);
  } else html = stageScreen(p, st);
  // while a smart cube is connected, a strip on every 3x3 screen says so (and has Pause)
  if (p?.id === "3x3" && sid !== "smart" && !scan) html = html.replace(/<main[^>]*>/, (m) => m + smart.bar() + smart.live());
  app.innerHTML = html;
  if (p?.id === "3x3" && sid === "smart") smart.afterRender();
  smart.showChunks();
  if (!keepScroll) window.scrollTo(0, 0);
  keepScroll = false;
  if (scan) flow.startScanScreen();
  if (scan2) void flow2.startScanScreen2();
  if (scanX) void flowX.startScanScreenX();
  const holder = document.getElementById("player");
  const tw = p?.twisty;
  if (holder && p && tw && tw === "square2") holder.innerHTML = `<p class="loading">No animation for the Square-2 (the animation library can't show it): follow the moves above, one at a time.</p>`;
  else if (holder && p && tw && tw !== "square2") {
    mountPlayer(holder, tw, holder.dataset.alg!, p.size, holder.dataset.setup).then((h) => (playerHandle = h)).catch((e) => {
      holder.innerHTML = `<p class="loading">Animation couldn't load (${esc(String(e))}).</p>`;
    });
  }
}
let playerHandle: { setAlg(a: string): void } | null = null;
let keepScroll = false;

app.addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  if (smart.onClick(t)) return;
  const pinBtn = t.closest<HTMLElement>("[data-pin]");
  if (pinBtn) {
    const r = pinBtn.dataset.pin!;
    store.setPin(store.getPin()?.route === r ? null : r);
    render();
    return;
  }
  if (t.closest("[data-unpin]")) { store.setPin(null); sessionStorage.removeItem("wwi.fromPin"); }
  const methodBtn = t.closest<HTMLElement>("[data-method]");
  if (methodBtn) { const [base, id] = methodBtn.dataset.method!.split(":"); store.setMethod(base, id); } // the link then opens it
  const modeBtn = t.closest<HTMLElement>("[data-mode]");
  if (modeBtn) {
    const pid = location.hash.split("/")[1];
    store.setMode(pid, modeBtn.dataset.mode as store.Mode);
    render();
    return;
  }
  if (t.closest("[data-capture]")) { flow.captureNow(); return; }
  if (t.closest("[data-notbig]")) { store.setBigFrom(null); keepScroll = true; render(); return; }
  if (t.closest("[data-capture2]")) { flow2.captureNow2(); return; }
  if (t.closest("[data-sendstuck]")) { void sendStuck(VERSION); return; }
  if (t.closest("[data-capturex]")) { flowX.captureNowX(); return; }
  const stickerX = t.closest<SVGElement>("[data-stickerx]");
  if (stickerX) { flowX.onStickerX(+stickerX.dataset.stickerx!); keepScroll = true; render(); return; }
  if (t.closest("[data-editx]")) { flowX.toggleEditX(); keepScroll = true; render(); return; }
  if (t.closest("[data-yesx]")) { location.hash = "#" + flowX.onYesX(); return; }
  if (t.closest("[data-sharex]")) { void flowX.shareReadingX(VERSION); return; }
  const sticker2 = t.closest<SVGElement>("[data-sticker2]");
  if (sticker2 && document.querySelector("main.check")) { flow2.onSticker2(+sticker2.dataset.sticker2!); keepScroll = true; render(); return; }
  if (t.closest("[data-edit2]")) { flow2.toggleEdit2(); keepScroll = true; render(); return; }
  if (t.closest("[data-yes2]")) { location.hash = "#" + flow2.onYes2(); return; }
  if (t.closest("[data-share2]")) { void flow2.shareReading2(VERSION); return; }
  const sticker = t.closest<SVGElement>("[data-sticker].tap");
  if (sticker && document.querySelector("main.check")) {
    flow.onSticker(+sticker.dataset.sticker!);
    keepScroll = true;
    render();
    return;
  }
  if (t.closest("[data-edit]")) { flow.toggleEdit(); keepScroll = true; render(); return; }
  if (t.closest("[data-yes]")) { location.hash = "#" + flow.onYes(); return; }
  if (t.closest("[data-share]")) { flow.shareReading(VERSION); return; }
  const algBtn = t.closest<HTMLElement>("[data-alg]");
  if (algBtn && algBtn.classList.contains("alg")) {
    document.querySelectorAll(".alg.on").forEach((b) => b.classList.remove("on"));
    algBtn.classList.add("on");
    const here = location.hash.replace(/^#/, "");
    const play = flow.playFor(here, algBtn.dataset.alg!);
    playerHandle?.setAlg(play);
    document.getElementById("player")!.dataset.alg = play;
    const note = document.querySelector("main .found:not(.big)");
    if (note && store.getFound()?.turns) note.outerHTML = foundNote(here, algBtn.dataset.alg!); // each version can need its own first turn
    const ch = document.getElementById("chunks");
    if (ch) { ch.dataset.alg = algBtn.dataset.alg!; ch.innerHTML = chunksHtml(algBtn.dataset.alg!); }
  }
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
  if (t.dataset.scanfile !== undefined && t.files?.[0]) await flow.onScanFile(t.files[0]);
  if (t.dataset.scanfile2 !== undefined && t.files?.[0]) await flow2.onScanFile2(t.files[0]);
  if (t.dataset.scanfilex !== undefined && t.files?.[0]) await flowX.onScanFileX(t.files[0]);
});

smart.init(() => { keepScroll = true; render(); }, VERSION, (alg) => playerHandle?.setAlg(alg));
window.addEventListener("hashchange", render);
// Reopening the app after a break: go straight back to the pinned step.
const pin = store.getPin();
if (pin && (!location.hash || location.hash === "#/" || location.hash === "#")) {
  sessionStorage.setItem("wwi.fromPin", "1");
  location.replace("#" + pin.route);
}
render();
