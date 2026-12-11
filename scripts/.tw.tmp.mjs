import { chromium } from "playwright-core";
import { existsSync } from "node:fs";
const exe = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
const b = await chromium.launch({ executablePath: exe, headless: true });
const page = await b.newPage({ viewport: { width: 1500, height: 330 } });
const errs = []; page.on("console", (m) => errs.push(m.type() + " " + m.text())); page.on("pageerror", (e) => errs.push(String(e)));
await page.goto("http://127.0.0.1:4173/#/3x3/pll/c/pll-t");
await page.waitForFunction(() => customElements.get("twisty-player"), null, { timeout: 30000 });
const list = (process.env.ALGS ?? "FRL|frl|2FRL|1-3FRL|U|FDR").split("|");
await page.evaluate((list) => {
  const D = "t v 0 v 1 v 2";
  document.body.innerHTML = "";
  for (const a of list) {
    const w = document.createElement("div"); w.style.cssText = "display:inline-block;width:210px;text-align:center";
    const P = customElements.get("twisty-player");
    const p = new P({ experimentalPuzzleDescription: D, alg: a, background: "none", controlPanel: "none", hintFacelets: "floating" });
    p.style.cssText = "width:200px;height:200px";
    w.append(p); const t = document.createElement("p"); t.textContent = a; w.append(t); document.body.append(w);
    setTimeout(() => p.jumpToEnd(), 1500);
  }
}, list);
await page.waitForTimeout(5000);
await page.screenshot({ path: process.env.OUT ?? "shots-tmp/pyra4-tw.png" });
console.log(errs.filter((e) => !e.startsWith("log")).slice(0, 5));
await b.close();
