// Headless check of offline + pin behaviour against `vite preview`
// (localhost:4173). Run: node scripts/check-pwa.mjs [screenshotDir]
import { chromium } from "playwright-core";
const out = process.argv[2];
const browser = await chromium.launch({ executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true, args: ["--mute-audio", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const base = process.env.BASE ?? "http://127.0.0.1:4173/";
const result = {};
await page.goto(base);
await page.evaluate(() => navigator.serviceWorker.ready);
await page.reload(); // now controlled by the service worker
await page.waitForTimeout(1500);
result.controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
result.manifest = await page.evaluate(async () => (await (await fetch(document.querySelector("link[rel=manifest]").href)).json()).short_name);

await ctx.setOffline(true);
await page.goto(base + "#/3x3/pll/c/pll-t");
await page.waitForTimeout(4000);
result.offlineCard = await page.evaluate(() => !!document.querySelector("twisty-player") && !document.querySelector(".loading"));
if (out) await page.screenshot({ path: `${out}/offline-card.png` });

await page.click("[data-pin]");
await page.goto("about:blank");
await page.goto(base);
await page.waitForTimeout(1500);
result.afterReopen = await page.evaluate(() => location.hash);
result.banner = await page.evaluate(() => document.querySelector(".banner")?.textContent?.trim() ?? null);
if (out) await page.screenshot({ path: `${out}/reopen-pinned.png` });
console.log(JSON.stringify(result, null, 1));
await browser.close();
