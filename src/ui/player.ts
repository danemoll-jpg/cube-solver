// The alg animation (cubing.js <twisty-player>). Loaded only when a reminder
// card opens, so the first screens stay quick. Colours match the pictures:
// yellow on top, green in front (the "z2" turn of cubing.js's white-top cube).
import { getLoop, getSlow, setLoop, setSlow } from "../store";

type Twisty = typeof import("cubing/twisty");
let twisty: Promise<Twisty> | null = null;
const load = () => (twisty ??= import("cubing/twisty"));

export interface PlayerHandle { setAlg(alg: string): void }

export async function mountPlayer(host: HTMLElement, puzzle: "3x3x3" | "2x2x2" | "4x4x4" | "5x5x5" | "6x6x6" | "7x7x7" | "pyraminx" | "megaminx" | "gigaminx" | "teraminx" | "masterkilominx" | "elitekilominx" | "square1" | "skewb", alg: string, layers = 3, setup?: string): Promise<PlayerHandle> {
  const { TwistyPlayer, TwistyAlgViewer } = await load();
  // bigger pyraminxes: cubing.js's puzzle-geometry, cut into `layers` equal layers
  // (its moves "2U", "1-2U" mean the same as ours; checked against our simulator)
  const big = puzzle === "pyraminx" && layers > 3;
  const tera = puzzle === "teraminx" || puzzle === "elitekilominx"; // not a named cubing.js puzzle: its puzzle-geometry description (as our data)
  // Master / Elite Kilominx = Gigaminx / Teraminx without the middle piece of each edge: hide those pieces
  const noMid = puzzle === "masterkilominx" ? "EDGES2" : puzzle === "elitekilominx" ? "EDGES3" : "";
  const minx = ["megaminx", "gigaminx", "teraminx", "masterkilominx", "elitekilominx"].includes(puzzle);
  const desc = "t " + Array.from({ length: layers - 1 }, (_, k) => `v ${(-1 + (4 * (k + 1)) / layers).toFixed(6)}`).join(" ");
  const player = new TwistyPlayer({
    ...(big ? { experimentalPuzzleDescription: desc } : tera ? { experimentalPuzzleDescription: "d f 0.64 f 0.76 f 0.88" } : { puzzle: puzzle === "masterkilominx" ? "gigaminx" : puzzle }),
    ...(noMid ? { experimentalStickeringMaskOrbits: `${noMid}:${"X".repeat(30)}` } : {}),
    alg,
    // setup given (the Square-1 shape map): start from that position and play the moves forward
    experimentalSetupAlg: setup !== undefined ? setup : puzzle === "megaminx" ? "x2" : puzzle === "pyraminx" || puzzle === "square1" || minx ? "" : "z2", // pyraminx: green front, yellow bottom already; megaminx: grey on top; bigger minxes: white on top
    experimentalSetupAnchor: setup !== undefined ? "start" : "end",
    background: "none",
    controlPanel: "bottom-row",
    hintFacelets: "none",
    backView: "none",
    viewerLink: "none",
    tempoScale: getSlow() ? 0.5 : 1,
  });
  player.className = "twisty";
  const viewer = new TwistyAlgViewer({ twistyPlayer: player });
  viewer.className = "alg-viewer";

  const bar = document.createElement("div");
  bar.className = "player-bar";
  bar.innerHTML = `
    <button type="button" class="chip" data-act="loop" aria-pressed="${getLoop()}">🔁 Loop</button>
    <button type="button" class="chip" data-act="slow" aria-pressed="${getSlow()}">🐢 Slow</button>`;
  bar.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest("button");
    if (!b) return;
    const on = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", String(on));
    if (b.dataset.act === "loop") {
      setLoop(on);
      if (on) player.play();
    } else {
      setSlow(on);
      player.tempoScale = on ? 0.5 : 1;
    }
  });

  let restart: number | undefined;
  player.experimentalModel.coarseTimelineInfo.addFreshListener((info) => {
    if (info.atEnd && !info.playing && getLoop()) {
      clearTimeout(restart);
      restart = window.setTimeout(() => {
        if (!host.isConnected || !getLoop()) return;
        player.jumpToStart();
        player.play();
      }, 900);
    }
  });

  host.replaceChildren(player, viewer, bar);
  // play once on open so Dan sees the moves straight away
  setTimeout(() => host.isConnected && player.play(), 600);
  return {
    setAlg(a: string) {
      player.alg = a;
      player.jumpToStart();
      setTimeout(() => player.play(), 300);
    },
  };
}
