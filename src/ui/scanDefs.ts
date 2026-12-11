// What each non-cube puzzle's camera scan needs (Round 12): its sides in the
// order shown, how each side looks, how to read it and which step it is.
import { PCOLOURS } from "../cube/drawP";
import type { Side } from "../cube/pyra";
import { findStepP3, findStepPN, layoutP, readPyra, SLOTSP, type ScansP } from "../read/pyraScan";
import type { Puzzle } from "../data/types";
import type { ScanDef } from "./scanflowX";

const PYRA_ASK: Record<string, string> = {
  front: "Hold it with a <b>tip pointing up</b> and show me the side facing you, straight on.",
  right: "Turn the whole pyraminx <b>a third of a turn to the left</b> (tip still up). Show me the new side facing you.",
  left: "Turn it <b>a third to the left again</b>. Show me the side facing you.",
  bottom: "Turn it a third to the left once more (the first side is back in front). Then <b>tip it backwards</b>, top going away from you, until the <b>bottom</b> faces the camera, pointing down.",
};
const STEP_TEXT: Record<string, string> = {
  tips: "Your next step: <b>the tips</b>. Turn each little tip until it matches the colours under it.",
  middles: "The tips are done ✓. Next: <b>the middles</b> (the three-colour pieces under the tips).",
  bottom: "Tips and middles done ✓. Next: <b>the bottom layer</b>. Hold it with the yellow side on the bottom.",
  last: "The bottom layer is done ✓. Next: <b>the last three edges</b> on top.",
};

export function pyraDef(p: Puzzle, N: number): ScanDef {
  const pid = p.id;
  return {
    pid, noun: "pyraminx", slots: SLOTSP,
    slotName: { front: "First side", right: "Second side", left: "Third side", bottom: "Bottom" },
    layout: (slot) => layoutP(slot as never, N),
    index: (slot, k) => SLOTSP.indexOf(slot as never) * N * N + k,
    ask: (slot, redo) => (redo ? `Hold it the same way as before for this side. ${PYRA_ASK[slot]}` : PYRA_ASK[slot]),
    read: (scans, fixed) => readPyra(scans as ScansP, N, fixed as Record<number, Side>),
    palette: { F: PCOLOURS.F, L: PCOLOURS.L, R: PCOLOURS.R, D: PCOLOURS.D },
    step: (r) => {
      const st = (r as ReturnType<typeof readPyra>).state;
      const f = N === 3 ? findStepP3(st) : findStepPN(st, N, p.stages);
      if (f.kind === "solved") return { route: `/${pid}/found`, text: "Your pyraminx is <b>solved</b> 🎉" };
      const stage = p.stages.find((x) => x.id === f.stage);
      const i = stage ? p.stages.indexOf(stage) : 0;
      const text = N === 3 ? STEP_TEXT[f.stage] ?? "" : `${i ? `${p.stages.slice(0, i).map((x) => x.title).join(", ")} done ✓. ` : ""}Your next step: <b>${(stage?.title ?? f.stage).toLowerCase()}</b>.`;
      return { route: `/${pid}/${f.stage}`, text };
    },
  };
}
