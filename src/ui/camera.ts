// The live camera: start/stop, and grab the middle square of the picture at
// the analysis size (the same square the viewfinder shows).
import type { Img } from "../read/colour";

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

const cv = typeof document !== "undefined" ? document.createElement("canvas") : null;

/** Middle square of a video frame or picture, scaled to `size` × `size`. */
export function grab(src: CanvasImageSource, w: number, h: number, size: number): Img | null {
  if (!cv || !w || !h) return null;
  const s = Math.min(w, h);
  cv.width = cv.height = size;
  const ctx = cv.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, size, size);
  const id = ctx.getImageData(0, 0, size, size);
  return { width: size, height: size, data: id.data };
}

/** The last grabbed square as a small JPEG (for the check screen and "send what the app saw"). */
export const lastJpeg = () => cv?.toDataURL("image/jpeg", 0.75) ?? "";

/** The whole middle square as a JPEG, bigger than the app reads it (only for "Send what the app saw"). */
export function snap(video: HTMLVideoElement, size: number): string {
  const s = Math.min(video.videoWidth, video.videoHeight), c = document.createElement("canvas");
  if (!s) return "";
  c.width = c.height = Math.min(size, s);
  c.getContext("2d")!.drawImage(video, (video.videoWidth - s) / 2, (video.videoHeight - s) / 2, s, s, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}

export async function fileImage(file: File): Promise<ImageBitmap> {
  return createImageBitmap(file);
}
