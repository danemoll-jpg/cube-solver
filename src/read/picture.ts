// The cube as the app read it, drawn the same way round as each photo, so
// Dan can compare it with his photo and tap any sticker that's wrong.
import type { Face } from "../cube/sim";
import { COLOURS } from "../cube/draw";
import { FACELETS, guideLines, nominalCam, project, viewPoint, type Photo } from "./geometry";

export function readSvg(colours: Face[], photo: Photo, ring: Set<number>, px = 150): string {
  const S = 100;
  const cam = { ...nominalCam(S), cy: S / 2, f: S * 0.205 };
  const pt = (p: [number, number]) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
  const parts = [`<polygon points="${guideLines(cam).outline.map(pt).join(" ")}" fill="#1f2328" stroke="#1f2328" stroke-width="1.2" stroke-linejoin="round"/>`];
  for (const f of FACELETS) {
    if (!f.photos.includes(photo)) continue;
    const a = f.n.findIndex((c) => c !== 0);
    const [b, c] = [0, 1, 2].filter((k) => k !== a);
    const quad = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
      const p = [f.pos[0] + f.n[0] * 0.5, f.pos[1] + f.n[1] * 0.5, f.pos[2] + f.n[2] * 0.5];
      p[b] += u * 0.44;
      p[c] += v * 0.44;
      return project(cam, viewPoint(p, photo));
    });
    const centre = f.i % 9 === 4;
    parts.push(`<polygon data-sticker="${f.i}" points="${quad.map(pt).join(" ")}" fill="${COLOURS[colours[f.i]]}"
      stroke="${ring.has(f.i) ? "#e11d48" : "#1f2328"}" stroke-width="${ring.has(f.i) ? 1.6 : 0.3}" stroke-linejoin="round" ${centre ? "" : 'class="tap"'}/>`);
  }
  return `<svg viewBox="0 0 ${S} ${S}" width="${px}" height="${px}" role="img" aria-label="The cube as the app read it">${parts.join("")}</svg>`;
}
