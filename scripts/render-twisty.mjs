// Draws test cubes with cubing.js's own 3D renderer (perspective, shading),
// as photo 1 (yellow top, green left, orange right) and photo 2 (turned half
// way round), so the photo reader is tested on pictures it didn't draw itself.
// Needs a running `npx vite preview --host 127.0.0.1`.
// Run: node scripts/render-twisty.mjs <dir with twisty.json>
import { chromium } from "playwright-core";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2];
const list = JSON.parse(readFileSync(join(dir, "twisty.json"), "utf8"));
const exe = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ["--mute-audio"] });
const page = await (await browser.newContext({ viewport: { width: 520, height: 900 } })).newPage();
await page.goto((process.env.BASE ?? "http://127.0.0.1:4173/") + "#/3x3/pll/c/pll-t");
await page.waitForSelector("twisty-player", { timeout: 30000 });
await page.waitForTimeout(1500);
await page.evaluate(() => {
  // use the card's own player (already drawing), squared up and without controls
  const p = document.querySelector("twisty-player");
  p.id = "tp";
  p.controlPanel = "none";
  const holder = p.parentElement;
  holder.id = "stage";
  holder.querySelectorAll(".alg-viewer,.player-bar").forEach((e) => e.remove());
  window.scrollTo(0, holder.getBoundingClientRect().top + window.scrollY);
});
let k = 0;
for (const t of list) {
  for (const n of [1, 2]) {
    const lat = 26 + ((k * 7) % 14), lon = (n === 1 ? 45 : 225) + (((k * 5) % 13) - 6);
    const bg = `hsl(${(k * 47) % 360} ${20 + ((k * 13) % 40)}% ${45 + ((k * 11) % 35)}%)`;
    await page.evaluate(({ setup, lat, lon, bg }) => {
      const p = document.getElementById("tp");
      document.getElementById("stage").style.background = bg; p.style.background = bg;
      p.experimentalSetupAlg = "z2 " + setup;
      p.alg = "";
      p.cameraLatitude = lat;
      p.cameraLongitude = lon;
      p.cameraDistance = 6 + (lat % 4) * 0.3;
    }, { setup: t.setup, lat, lon, bg });
    await page.waitForTimeout(700);
    await page.locator("#tp").screenshot({ path: join(t.dir, `${n}.png`) });
    k++;
  }
}
console.log(`rendered ${list.length} pairs`);
await browser.close();
