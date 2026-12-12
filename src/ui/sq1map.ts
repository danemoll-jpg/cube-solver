// Square-1 "get it into a cube" as a shape map (v6.0, Dan: the old first step
// was very hard to understand). Find your shape by its outline (top layer
// above, bottom layer below, both seen from above), tap it, line it up as the
// picture shows (red line = the cut), slice, and follow the arrows to the cube.
// Every shape and arrow comes from `shapeMap()` (checked on the simulator).
import { canon, layerWords, mirrorKey, setupAlg, shapeMap, slashShape, turnShape, type Layer, type ShapeNode } from "../cube/sq1shapes";

type Header = (title: string, back?: string, route?: string) => string;
let MAP: Map<string, ShapeNode> | null = null;
const map = () => (MAP ??= shapeMap());
const enc = (k: string) => k.replace("/", "_");
const dec = (s: string) => s.replace("_", "/");
const corners = (s: Layer) => (s.match(/a/g) ?? []).length;

/** Box colours by slices to go (light, with the number written on each box too). */
const DIST_BG = ["#dcfce7", "#d9f99d", "#fef9c3", "#fde68a", "#fed7aa", "#fecaca", "#fbcfe8", "#e9d5ff"];
const DIST_EDGE = ["#16a34a", "#65a30d", "#ca8a04", "#d97706", "#ea580c", "#dc2626", "#db2777", "#9333ea"];

// ---------- drawing (our own outlines from the real piece shapes) ----------
const R1 = 1 / Math.cos(Math.PI / 12), R2 = Math.SQRT2;
const P = (deg: number, r: number) => { const a = (deg * Math.PI) / 180; return `${(Math.cos(a) * r).toFixed(3)},${(Math.sin(a) * r).toFixed(3)}`; };
/** One layer: wedge i of the top starts at 105° + 30°·i and runs clockwise (looking down, the side facing you at the bottom).
 *  The bottom is drawn as you see it after tipping the puzzle backwards (top away from you, right stays right):
 *  worked out as seen through the top (wedge 12+i from 105° − 30°·i), then flipped top-to-bottom. */
function layerSvg(s: Layer, bottom: boolean, cy: number, cut = false): string {
  const out: string[] = [];
  // the half that turns over in a slice (right of the cut), lightly shaded
  if (cut) out.push(`<polygon points="${[285, 315, 345, 15, 45, 75, 105].map((d) => P(d, 1.5)).join(" ")}" fill="#fde2e7" stroke="none"/>`);
  const start = (i: number) => (bottom ? 105 - 30 * i : 105 + 30 * i), dir = bottom ? -1 : 1;
  for (let i = 0; i < 12; i++) {
    const a = start(i);
    if (s[i] === "e") out.push(`<polygon points="0,0 ${P(a, R1)} ${P(a + 30 * dir, R1)}" fill="#d6dbe1"/>`);
    else if (s[i] === "a") out.push(`<polygon points="0,0 ${P(a, R1)} ${P(a + 30 * dir, R2)} ${P(a + 60 * dir, R1)}" fill="#8b95a1"/>`);
  }
  // the cut: a straight line through the middle at 105° / 285°, the same plane on both layers
  if (cut) out.push(`<line x1="${P(285, 1.55).split(",").join('" y1="')}" x2="${P(105, 1.55).split(",").join('" y2="')}" stroke="#e11d48" stroke-width="0.1" stroke-dasharray="0.24 0.12"/>`);
  return `<g transform="translate(0 ${cy})${bottom ? " scale(1 -1)" : ""}" stroke="#1f2328" stroke-width="0.06" stroke-linejoin="round">${out.join("")}</g>`;
}
/** Top above, bottom below; with the red cut line when it's lined up to slice. */
export function shapeSvg(top: Layer, bottom: Layer, px: number, cut = false, label = "Square-1 shape", marks = false): string {
  // marks: which side faces you, under each layer
  const mark = (y: number, t: string) => `<text x="0" y="${y}" font-size="0.3" text-anchor="middle" fill="#57606a">${t}</text>`;
  const H = marks ? 7.3 : 6.3, gap = marks ? 3.6 : 3.1;
  return `<svg viewBox="-1.6 -1.6 3.2 ${H}" width="${px}" height="${Math.round((px * H) / 3.2)}" role="img" aria-label="${label}">${layerSvg(top, false, 0, cut)}${marks ? mark(1.85, "top ▼ side facing you") : ""}${layerSvg(bottom, true, gap, cut)}${marks ? mark(gap + 1.85, "bottom, tipped back") : ""}</svg>`;
}
/** A layer turned so that as many corners as can sit square do (just for looking at; turning doesn't change a shape). */
function upright(s: Layer, bottom: boolean): Layer {
  let best = s, score = -1;
  for (let r = 0; r < 12; r++) {
    const t = r ? s.slice(12 - r) + s.slice(0, 12 - r) : s;
    const sc = [...t].filter((ch, i) => ch === "a" && (bottom ? i % 3 === 1 : i % 3 === 0)).length;
    if (sc > score) { score = sc; best = t; }
  }
  return best;
}
const nodeSvg = (n: ShapeNode, px: number) => shapeSvg(upright(n.top, false), upright(n.bottom, true), px, false, `top ${layerWords(n.top)}, bottom ${layerWords(n.bottom)}`);
/** The node turned the way its slice needs. */
function linedUp(n: ShapeNode): [Layer, Layer] { return turnShape(n.top, n.bottom, n.turn![0], n.turn![1]); }

const distTag = (d: number) => `<span class="dist" style="background:${DIST_BG[d]};border-color:${DIST_EDGE[d]}">${d === 0 ? "Cube ✓" : `${d} slice${d === 1 ? "" : "s"} to go`}</span>`;
const tile = (n: ShapeNode, pid: string) =>
  `<a class="case shape-tile" href="#/${pid}/shape/s/${enc(n.key)}" style="background:${DIST_BG[n.dist]};border:2px solid ${DIST_EDGE[n.dist]}">${nodeSvg(n, 64)}<small>${n.dist ? `${n.dist} to go` : "cube ✓"}</small></a>`;

// ---------- screens ----------
export function screenSq1Map(header: Header, pid: string, kind?: string, id?: string, back = `/${pid}`): string {
  if (kind === "s" && id && map().has(dec(id))) return pathScreen(header, pid, map().get(dec(id))!);
  const nodes = [...map().values()];
  const counts = [...new Set(nodes.map((n) => corners(n.top)))].sort((a, b) => a - b);
  const [pickS, topPick] = kind === "top" ? (id ?? "").split(".") : [];
  const pick = kind === "top" ? +pickS : NaN;
  const chips = counts.map((c) => `<a class="chip ${c === pick ? "on" : ""}" href="#/${pid}/shape/top/${c}">${c}</a>`).join("");
  const corner = `<svg viewBox="-0.2 -1.6 1.8 1.8" width="34" height="34" aria-hidden="true"><polygon points="0,0 ${P(-75, R1)} ${P(-45, R2)} ${P(-15, R1)}" fill="#8b95a1" stroke="#1f2328" stroke-width="0.08"/></svg>`;
  let body: string;
  if (kind === "all") {
    const rows = [...new Set(nodes.map((n) => n.dist))].sort((a, b) => a - b).map((d) => {
      const ns = order(nodes.filter((n) => n.dist === d));
      return `<h2>${distTag(d)}</h2><div class="cases shapes">${ns.map((n) => tile(n, pid)).join("")}</div>`;
    });
    body = `<p class="lead">Every shape a Square-1 can take, by how many slices it is from a cube.</p>${rows.join("")}`;
  } else if (Number.isFinite(pick) && !topPick && new Set(nodes.filter((n) => corners(n.top) === pick).map((n) => n.top)).size > 3) {
    // many: first the top layer's shape on its own
    const tops = orderLayers([...new Set(nodes.filter((n) => corners(n.top) === pick).map((n) => n.top))]);
    body = `<p class="lead">Which is your <b>top</b> layer, seen from above? (Turning it doesn't change its shape.)</p><div class="cases shapes">${tops.map((t) => `<a class="case shape-tile" href="#/${pid}/shape/top/${pick}.${t}">${layerOnlySvg(upright(t, false), 70)}</a>`).join("")}</div>`;
  } else if (Number.isFinite(pick)) {
    const ns = order(nodes.filter((n) => corners(n.top) === pick && (!topPick || n.top === topPick)));
    body = `<p class="lead">${topPick ? "Now which <b>bottom</b> layer (the lower picture) is yours? Look at it by tipping the puzzle backwards (top away from you)." : "Which one is yours? Top layer above (looking down on it), bottom layer below (as you see it when you <b>tip the puzzle backwards</b>, top away from you)."} Turning a layer doesn't change its shape. Mirror twins sit side by side. If none fit, turn the puzzle over and count again.</p><div class="cases shapes">${ns.map((n) => tile(n, pid)).join("")}</div>`;
  } else body = `<p class="lead">Only the shape matters here, not the colours.</p>`;
  return `${header("Get it into a cube", topPick ? `/${pid}/shape/top/${pick}` : kind ? `/${pid}/shape` : back)}<main>
    <p class="lead">${corner} How many <b>corners</b> (the big wedges) are on <b>top</b>?</p>
    <div class="chips shape-chips">${chips}</div>${body}
    ${kind === "all" ? "" : `<p class="small"><a href="#/${pid}/shape/all">Show the whole map</a></p>`}</main>`;
}

/** One layer on its own (for picking the top first). */
function layerOnlySvg(s: Layer, px: number): string {
  return `<svg viewBox="-1.6 -1.6 3.2 3.2" width="${px}" height="${px}" role="img" aria-label="${layerWords(s)}">${layerSvg(s, false, 0)}</svg>`;
}
/** Layers with mirror twins side by side. */
function orderLayers(ls: Layer[]): Layer[] {
  const flip = (x: Layer) => canon(x.split("").reverse().join("").replace(/ba/g, "AB").toLowerCase()).s;
  const out: Layer[] = [];
  for (const l of [...ls].sort()) { if (out.includes(l)) continue; out.push(l); const m = flip(l); if (ls.includes(m) && !out.includes(m)) out.push(m); }
  return out;
}

/** Mirror twins next to each other; closest to a cube first; then by the bottom's corners. */
function order(ns: ShapeNode[]): ShapeNode[] {
  const out: ShapeNode[] = [], seen = new Set<string>();
  const sorted = [...ns].sort((a, b) => a.dist - b.dist || corners(a.bottom) - corners(b.bottom) || a.key.localeCompare(b.key));
  for (const n of sorted) {
    if (seen.has(n.key)) continue;
    out.push(n); seen.add(n.key);
    const m = map().get(mirrorKey(n.key));
    if (m && !seen.has(m.key) && ns.includes(m)) { out.push(m); seen.add(m.key); }
  }
  return out;
}

function pathScreen(header: Header, pid: string, n: ShapeNode): string {
  const back = `/${pid}/shape/top/${corners(n.top)}.${n.top}`;
  if (!n.dist) return `${header("Cube shape ✓", back)}<main><div class="case-head">${nodeSvg(n, 90)}<div><p class="case-name">It's a cube</p><p class="hint">Both layers are squares. Next: the colours.</p></div></div>
    <a class="btn big" href="#/${pid}/corners-ud">Next: yellow corners up, white down →</a></main>`;
  const [t, b] = linedUp(n), next = map().get(n.next!)!;
  const [ta, bc] = n.turn!;
  const clicks = (k: number, what: string) => k === 0 ? `Leave the <b>${what}</b> as it is.` : `Turn the <b>${what}</b> ${Math.abs(k)} click${Math.abs(k) === 1 ? "" : "s"} ${k > 0 ? "clockwise ↻" : "anticlockwise ↺"}${Math.abs(k) === 6 ? " (half a turn)" : ""}${what === "bottom" ? " (as you look at the bottom)" : ""}.`;
  const [at, ab] = slashShape(t, b);
  // the rest of the way, small
  const chain: ShapeNode[] = [];
  for (let x: ShapeNode | undefined = next; x; x = x.next ? map().get(x.next) : undefined) chain.push(x);
  const mirror = map().get(mirrorKey(n.key));
  return `${header("Get it into a cube", back)}<main>
    <p>${distTag(n.dist)}</p>
    <div class="shape-steps">
      <figure>${shapeSvg(n.top, n.bottom, 92, true, "your shape", true)}<figcaption>Your shape</figcaption></figure>
      <span class="arrow">→</span>
      <figure>${shapeSvg(t, b, 92, true, "lined up to slice", true)}<figcaption><b>Line it up</b></figcaption></figure>
      <span class="arrow">→</span>
      <figure>${shapeSvg(at, ab, 92, true, "after the slice", true)}<figcaption>After the slice</figcaption></figure>
    </div>
    <p class="check-line">After the slice: <b>${corners(at)} corners on top</b>, <b>${corners(ab)} below</b>${corners(at) === corners(ab) ? "" : " (count them to check)"}.</p>
    <ol class="steps">
      <li>Hold it so the <b style="color:#e11d48">red line</b> (the cut in the middle layer) matches your puzzle: the shaded half is the one that turns over, on your <b>right</b>. Then make yours look like <b>Your shape</b>.</li>
      <li>${clicks(ta, "top")} ${clicks(bc, "bottom")} One click = one edge's width (30°). Now it looks like <b>Line it up</b>. <small class="label">(${ta},${bc})</small></li>
      <li><b>Slice</b>: turn the shaded right half over (half a turn), top and bottom together. <small class="label">/</small></li>
      <li>${next.dist ? "Then tap Next and do the same again." : "That's a cube ✓"}</li>
    </ol>
    <div id="player" class="player" data-alg="${esc(ta || bc ? `(${ta},${bc}) /` : "/")}" data-setup="${esc(setupAlg(map(), n))}"><p class="loading">Loading animation…</p></div>
    <a class="btn big" href="#/${pid}/shape/s/${enc(next.key)}">${next.dist ? "Next →" : "It's a cube →"}</a>
    ${chain.length > 1 ? `<h2>The way to the cube</h2><div class="shape-chain">${chain.map((x) => `<a href="#/${pid}/shape/s/${enc(x.key)}">${nodeSvg(x, 40)}</a>`).join('<span class="arrow">→</span>')}</div>` : ""}
    ${mirror && mirror.key !== n.key ? `<p class="small">Yours is the mirror image of this? <a href="#/${pid}/shape/s/${enc(mirror.key)}">Use its twin</a>.</p>` : ""}
    <p class="small">${esc(layerWords(n.top))} on top, ${esc(layerWords(n.bottom))} below.</p>
  </main>`;
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export const _forTests = { canon, linedUp };
