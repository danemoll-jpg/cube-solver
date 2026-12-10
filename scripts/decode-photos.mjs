// Turn every real photo pair in test-photos/ into raw pixels (1.rgba, 2.rgba:
// 480x480 RGBA, the same middle square the app reads), so `npm test` can read
// real photos without a JPEG decoder. Headless Edge does the decoding.
// Run: node scripts/decode-photos.mjs [test-photos]
import { chromium } from "playwright-core";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2] ?? "test-photos";
const exe = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
const find = (d, n) => ["jpg", "jpeg", "png"].map((x) => join(d, `${n}.${x}`)).find(existsSync);
const sub = (d) => readdirSync(d, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => join(d, x.name));
const sets = [...sub(dir), ...sub(dir).flatMap(sub)].filter((d) => find(d, 1) && find(d, 2) && (dir !== "test-photos" || !/synthetic/.test(d)));

const browser = await chromium.launch({ executablePath: exe, headless: true, args: ["--mute-audio"] });
const page = await browser.newPage();
for (const d of sets)
  for (const n of [1, 2]) {
    const f = find(d, n);
    const url = `data:image/${f.endsWith("png") ? "png" : "jpeg"};base64,${readFileSync(f).toString("base64")}`;
    const b64 = await page.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const S = 480, s = Math.min(img.width, img.height);
      const cv = document.createElement("canvas");
      cv.width = cv.height = S;
      const ctx = cv.getContext("2d");
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, S, S);
      const data = ctx.getImageData(0, 0, S, S).data;
      let bin = "";
      for (let i = 0; i < data.length; i += 0x8000) bin += String.fromCharCode(...data.subarray(i, i + 0x8000));
      return btoa(bin);
    }, url);
    writeFileSync(join(d, `${n}.rgba`), Buffer.from(b64, "base64"));
  }
console.log(`decoded ${sets.length} pair(s): ${sets.join(", ")}`);
await browser.close();
