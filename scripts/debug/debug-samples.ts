// Debug helper: print the sticker samples under a given camera for photo 1.
import { readFileSync } from "node:fs";
import { sampleStickers } from "../../src/read/align";
import { median } from "../../src/read/colour";
import { nominalCam } from "../../src/read/geometry";
const img = { width: 480, height: 480, data: new Uint8Array(readFileSync(process.argv[2])) };
const cam = { ...nominalCam(480), ...JSON.parse(process.argv[3]) };
const s = sampleStickers(img, cam, +process.argv[4] as 1 | 2);
console.log([...s].map(([i, v]) => `${i}:${median(v).join(",")}`).join("  "));
