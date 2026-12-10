// Reads the photos off the main thread so the screen stays smooth.
import { readPhotos } from "./index";
import type { Img } from "./colour";

self.onmessage = (e: MessageEvent<{ img1: Img; img2: Img; wide: boolean }>) => {
  try {
    const r = readPhotos(e.data.img1, e.data.img2, { wide: e.data.wide });
    // the State is plain data; send only what the screens need
    self.postMessage({ ok: true, samples: r.samples, cams: r.cams, alignScores: r.alignScores, quality: r.quality });
  } catch (err) {
    self.postMessage({ ok: false, error: String(err) });
  }
};
