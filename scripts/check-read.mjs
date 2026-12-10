// Headless end-to-end check of "show me your cube": for each folder of photos
// (1.jpg/png + 2.jpg/png + expected.txt holding the route the app should
// land on), hand the photos to the app's photo button and see where it goes.
// Needs `npm run build` and a running `npx vite preview --host 127.0.0.1`.
// Run: node scripts/check-read.mjs <photosDir> [screenshotDir]
import { chromium } from "playwright-core";
import { existsSync, readdirSync, readFileSync, mkdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";

const dir = process.argv[2] ?? "test-photos";
const shots = process.argv[3];
if (shots) mkdirSync(shots, { recursive: true });
const exe = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
const base = process.env.BASE ?? "http://127.0.0.1:4173/";
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ["--mute-audio"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const find = (d, n) => ["jpg", "jpeg", "png"].map((x) => join(d, `${n}.${x}`)).find(existsSync);

// every folder (two levels deep) holding a photo pair
const sub = (d) => readdirSync(d, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => join(d, x.name));
const sets = [...sub(dir), ...sub(dir).flatMap(sub)].filter((d) => find(d, 1) && find(d, 2)).sort();
let right = 0, noReading = 0, confidentWrong = 0;
const rows = [];
for (const [k, d] of sets.entries()) {
  const expected = existsSync(join(d, "expected.txt")) ? readFileSync(join(d, "expected.txt"), "utf8").trim() : null;
  await page.goto(base + "#/3x3/look/1");
  await page.evaluate(() => localStorage.removeItem("wwi.read.3x3"));
  await page.waitForSelector("input[data-file='1']", { state: "attached", timeout: 15000 });
  if (shots && k === 0) await page.screenshot({ path: `${shots}/look-1.png` });
  await page.setInputFiles("input[data-file='1']", find(d, 1));
  await page.waitForSelector("input[data-file='2']", { state: "attached", timeout: 15000 });
  await page.setInputFiles("input[data-file='2']", find(d, 2));
  await page.waitForFunction(() => location.hash === "#/3x3/check", null, { timeout: 60000 });
  await page.waitForTimeout(200);
  const warn = await page.evaluate(() => document.querySelector(".warn")?.textContent?.trim() ?? "");
  if (shots && k === 0) await page.screenshot({ path: `${shots}/check.png`, fullPage: true });
  // "couldn't see clearly" / "held the wrong way" screens show no reading and no Yes button
  const hasYes = await page.$("[data-yes]");
  if (hasYes) { await page.click("[data-yes]"); await page.waitForTimeout(400); }
  const got = hasYes ? await page.evaluate(() => location.hash.slice(1)) : warn.startsWith("I couldn't see") ? "(couldn't see clearly)" : "(held wrong)";
  if (shots && k < 3) await page.screenshot({ path: `${shots}/result-${k}.png`, fullPage: true });
  const ok = expected ? got === expected : null;
  if (ok) right++;
  if (!hasYes) noReading++;
  if (expected && hasYes && !ok && !warn) confidentWrong++;
  rows.push(`${ok === null ? "?" : ok ? "ok " : "BAD"} ${basename(dirname(d))}/${basename(d)}  got ${got}${expected && !ok ? `  expected ${expected}` : ""}${warn ? `  [${warn.slice(0, 60)}]` : ""}`);
}
console.log(rows.join("\n"));
console.log(`\n${right}/${sets.length} landed on the right step, ${noReading} showed "couldn't see clearly" / "held wrong", ${confidentWrong} wrong with no warning. Page errors: ${errors.length ? errors.join(" | ") : "none"}`);
await browser.close();
