// The moves of a card as named chunks ("Sledgehammer · Sexy move ×2"),
// with the chunk the smart cube is in highlighted.
import { chunkAt, splitAlg, type Chunk } from "../data/triggers";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** One line naming the chunks, e.g. "Sledgehammer · Sexy move ×2" (unnamed parts as their moves). */
export function chunkLine(alg: string): string {
  return splitAlg(alg).map((c) => (c.name ? c.name + (c.times > 1 ? ` ×${c.times}` : "") : c.moves.join(" "))).join(" · ");
}

/** Turning the whole puzzle in between (y: the front goes to your left, like U). */
const WHOLE: Record<string, string> = { y: "Whole puzzle, a quarter to the left", "y'": "Whole puzzle, a quarter to the right", y2: "Whole puzzle, half way round" };

/** The chunk boxes; `done` = moves already done (smart cube), highlights the chunk the next move is in. */
export function chunksHtml(alg: string, done: number | null = null): string {
  const chunks = splitAlg(alg);
  const at = done === null ? null : chunkAt(chunks, done);
  let k = 0;
  const boxes = chunks.map((c: Chunk) => {
    const len = c.moves.length * c.times;
    const state = done === null ? "" : done >= k + len ? "done" : at?.chunk === c ? "now" : "";
    k += len;
    const name = c.name ? `<b>${esc(c.name)}${c.times > 1 ? ` ×${c.times}` : ""}</b>` : `<b class="plain">${WHOLE[c.moves.join(" ")] ? WHOLE[c.moves.join(" ")] : c.moves.length === 1 ? "then" : c.moves.length <= 3 ? "setup" : "moves"}</b>`;
    return `<span class="chunk ${state}">${name}<small>${esc(c.moves.join(" "))}</small></span>`;
  });
  return boxes.join("");
}

/** "Now: Sexy move (2 of 2) · next: U'" for the strip. */
export function nowText(alg: string, done: number): string {
  const chunks = splitAlg(alg);
  const at = chunkAt(chunks, done);
  if (!at) return "";
  const moves = chunks.flatMap((c) => Array.from({ length: c.times }, () => c.moves).flat());
  const name = at.chunk.name ? `Now: ${at.chunk.name}${at.chunk.times > 1 ? ` (${at.go} of ${at.chunk.times})` : ""}` : "";
  return [name, `next: ${moves[done]}`].filter(Boolean).join(" · ");
}
