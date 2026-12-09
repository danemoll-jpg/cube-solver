// The camera screen: live picture with a cube-shaped guide on top. Dan lines
// the cube up with the guide and presses the button; we keep the middle
// square of the picture. If the browser won't give us the camera, a normal
// "take a photo" button is the fallback.
import { guideLines, nominalCam, project } from "../read/geometry";
import type { Img } from "../read/colour";

export const SIZE = 480; // photos are read at this size (square)

export interface Shot { img: Img; jpeg: string; live: boolean }

/** The guide drawn over the camera picture: outline, grid, and the colours that should face each way. */
export function guideSvg(photo: 1 | 2): string {
  const S = 100;
  const cam = nominalCam(S);
  const { outline, grid } = guideLines(cam);
  const pt = (p: [number, number]) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
  // faint colour on each face so it's obvious which way round to hold it
  const [a, b, c, d, e, f] = outline; // back-left-top, back-right-top, right-bottom-back, front-bottom, left-bottom, left-top-front
  const topFront = project(cam, [1.5, 1.5, 1.5]); // the corner nearest the camera
  const left = photo === 1 ? "#009b48" : "#0046ad";
  const right = photo === 1 ? "#ff5800" : "#c41e3a";
  return `<svg class="guide" viewBox="0 0 ${S} ${S}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <polygon points="${[a, b, topFront, f].map(pt).join(" ")}" fill="#ffd500" fill-opacity=".22"/>
    <polygon points="${[f, topFront, d, e].map(pt).join(" ")}" fill="${left}" fill-opacity=".25"/>
    <polygon points="${[topFront, b, c, d].map(pt).join(" ")}" fill="${right}" fill-opacity=".25"/>
    ${grid.map(([p, q]) => `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="#fff" stroke-opacity=".7" stroke-width=".35"/>`).join("")}
    <polygon points="${outline.map(pt).join(" ")}" fill="none" stroke="#fff" stroke-width=".9" stroke-linejoin="round"/>
  </svg>`;
}

let stream: MediaStream | null = null;

export async function startCamera(video: HTMLVideoElement): Promise<boolean> {
  stopCamera();
  if (!navigator.mediaDevices?.getUserMedia) return false;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 1280 } },
      audio: false,
    });
  } catch {
    return false;
  }
  video.srcObject = stream;
  video.setAttribute("playsinline", "");
  video.muted = true;
  await video.play().catch(() => undefined);
  return true;
}

export function stopCamera() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
}

/** Middle square of a picture, scaled to SIZE — the part the guide covers. */
function squareFrom(src: CanvasImageSource, w: number, h: number, live: boolean): Shot {
  const s = Math.min(w, h);
  const cv = document.createElement("canvas");
  cv.width = cv.height = SIZE;
  const ctx = cv.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, SIZE, SIZE);
  const id = ctx.getImageData(0, 0, SIZE, SIZE);
  return { img: { width: SIZE, height: SIZE, data: id.data }, jpeg: cv.toDataURL("image/jpeg", 0.8), live };
}

export function snap(video: HTMLVideoElement): Shot | null {
  if (!video.videoWidth) return null;
  return squareFrom(video, video.videoWidth, video.videoHeight, true);
}

export async function fromFile(file: File): Promise<Shot> {
  const bmp = await createImageBitmap(file);
  return squareFrom(bmp, bmp.width, bmp.height, false);
}
