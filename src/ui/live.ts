// Dan (2026-12-10): "I just think I should be able to see the cube as is."
// While the smart cube is connected, its real current state is shown near the
// top of every 3x3 page: two small 3D views (front and back-from-below, so all
// six sides show) or a flat net of all six sides. Our own SVGs, redrawn on each
// turn: cheap, no 3D player to re-create.
import { COLOURS, isoSvg } from "../cube/draw";
import { applyAlg, type Face, type State } from "../cube/sim";
import { stateToKociemba } from "../smart/facelets";
import * as store from "../store";

export type LiveView = "3d" | "flat" | "hidden";

/** All six sides laid out flat: top above front; left, front, right, back in a row; bottom below. */
export function netSvg(s: State, px = 300): string {
  const str = stateToKociemba(s); // URFDLB, each face as seen from outside (the usual net)
  const at: Record<Face, [number, number]> = { U: [1, 0], L: [0, 1], F: [1, 1], R: [2, 1], B: [3, 1], D: [1, 2] };
  const cells: string[] = [];
  (["U", "R", "F", "D", "L", "B"] as Face[]).forEach((f, fi) => {
    const [cx, cy] = at[f];
    for (let k = 0; k < 9; k++) {
      const x = cx * 3.2 + (k % 3), y = cy * 3.2 + Math.floor(k / 3);
      cells.push(`<rect x="${x + 0.05}" y="${y + 0.05}" width=".9" height=".9" rx=".12" fill="${COLOURS[str[fi * 9 + k] as Face]}" stroke="#1f2328" stroke-width=".06"/>`);
    }
  });
  const w = 4 * 3.2 - 0.2, h = 3 * 3.2 - 0.2;
  return `<svg class="net" viewBox="-0.1 -0.1 ${w + 0.2} ${h + 0.2}" width="${px}" height="${(px * (h + 0.2)) / (w + 0.2)}" role="img" aria-label="All six sides of your cube">${cells.join("")}</svg>`;
}

/** The live cube box (empty string when there's no cube). */
export function liveHtml(s: State | null): string {
  if (!s) return "";
  const view = store.getLiveView();
  const btn = (v: LiveView, label: string) => `<button type="button" class="chip small" data-live="${v}" aria-pressed="${view === v}">${label}</button>`;
  const pics =
    view === "hidden" ? ""
    : view === "flat" ? `<div class="live-pics">${netSvg(s)}</div>`
    : `<div class="live-pics"><figure>${isoSvg(s, 3, "full", "top", 120)}<figcaption>front</figcaption></figure><figure>${isoSvg(applyAlg(s, "y2"), 3, "full", "bottom", 120)}<figcaption>back, from below</figcaption></figure></div>`;
  return `<section id="livecube" class="livecube"><div class="live-head"><b>Your cube now</b>${view === "hidden" ? btn("3d", "Show") : btn("3d", "3D") + btn("flat", "Flat") + btn("hidden", "Hide")}</div>${pics}</section>`;
}
