// Headless screenshots of the main screens at phone size. Never opens a
// visible window. Needs `npm run build` and a running `npx vite preview`
// (localhost:4173). Run: npm run shots -- <outDir>
import { chromium } from "playwright-core";
import { existsSync, mkdirSync } from "node:fs";

const out = process.argv[2] ?? "shots";
mkdirSync(out, { recursive: true });
const exe = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
].find(existsSync);
const base = process.env.BASE ?? "http://localhost:4173/";
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ["--mute-audio", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

const shots = (process.env.ROUTES ?? "/,/3x3,/3x3/oll,/3x3/oll/g/cross,/3x3/oll/c/oll-27,/3x3/pll,/3x3/f2l,/3x3/f2l/g/top-white-side,/3x3/cross,/2x2,/2x2/top,/2x2/sides/c/adjacent").split(",");
for (const r of shots) {
  await page.goto(base + "#" + r);
  await page.waitForTimeout(r.includes("/c/") ? 4000 : 400);
  const name = r.replace(/\//g, "_").replace(/^_/, "") || "home";
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
}
console.log(JSON.stringify({ errors }, null, 1));
await browser.close();
