// Headless end-to-end check of the face scan: Edge with a fake camera that
// plays a video of the five sides (npm run scan:video), against the built
// app (`npx vite preview --host 127.0.0.1`). Waits for the scan to capture
// all five sides by itself, then "Yes, that's my cube" → the step.
// Run: node scripts/check-scan.mjs [video.y4m] [shotsDir]
import { chromium } from "playwright-core";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const video = resolve(process.argv[2] ?? "test-photos/scan-video/normal.y4m");
const out = process.argv[3] ?? "shots-tmp/scan";
mkdirSync(out, { recursive: true });
// v6.7: the cubes' last layer from three photos: <3x3|2x2>-last-<scene>.y4m
const lastCube = video.match(/[\\/](3x3|2x2)-last-[a-z-]+\.y4m$/)?.[1];
const sq = lastCube ? undefined : video.match(/-(2x2|4x4)\.y4m$/)?.[1];
// shaped scans (Round 12): <pid>-<scene>.y4m from make-shape-video.ts
const shaped = lastCube ? `${lastCube}/last` : video.match(/[\\/](pyraminx5?|megaminx|gigaminx|teraminx|[a-z]+kilominx|square1|square2|skewb)-[a-z-]+\.y4m$/)?.[1];
const two = !!sq;
const P = sq ?? shaped ?? "3x3";
const expected = readFileSync(join(dirname(video), sq || shaped ? `expected-${P.replace("/", "-")}.txt` : "expected.txt"), "utf8").trim();
const exe = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
const base = process.env.BASE ?? "http://127.0.0.1:4173/";
const browser = await chromium.launch({
  executablePath: exe, headless: true,
  args: ["--mute-audio", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${video}`],
});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ["camera"] });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.goto(base + `#/${P}/scan/${shaped && !/-last-/.test(video) ? "all" : "new"}`); // (the cubes' "last" pages have no "all") // shaped: the whole puzzle unless it's a last-side video (v6.6)
const t0 = Date.now();
let shot = 0;
const says = new Set();
while (Date.now() - t0 < (+process.env.CHECK_SECS || 60) * 1000) {
  const hash = await page.evaluate(() => location.hash);
  if (hash === `#/${P}/check`) break;
  const say = await page.locator("#say").textContent().catch(() => "");
  if (say) says.add(say.trim());
  const dbg = await page.evaluate(() => window.__scan ?? window.__scanx).catch(() => null);
  if (dbg && process.env.DEBUG) console.log(JSON.stringify(dbg));
  if (shot < 3 && Date.now() - t0 > 2500 + shot * 3000) await page.screenshot({ path: `${out}/scan-${++shot}.png` });
  await page.waitForTimeout(250);
}
const secs = ((Date.now() - t0) / 1000).toFixed(1);
const atCheck = (await page.evaluate(() => location.hash)) === `#/${P}/check`;
await page.screenshot({ path: `${out}/check.png`, fullPage: true });
let route = "(no check screen)";
let rings = -1;
if (atCheck) {
  rings = await page.locator('[stroke="#e11d48"]').count();
  const yes = page.locator(shaped ? "[data-yesx]" : two ? "[data-yes2]" : "[data-yes]");
  if (await yes.isEnabled()) { await yes.click(); await page.waitForTimeout(2500); route = (await page.evaluate(() => location.hash)).slice(1); }
  else route = "(Yes disabled: red rings)";
  await page.screenshot({ path: `${out}/step.png`, fullPage: true });
}
console.log(JSON.stringify({ video, atCheck, secs, rings, route, expected, right: route === expected, says: [...says].slice(0, 12), errors }, null, 1));
await browser.close();
process.exit(route === expected ? 0 : 1);
