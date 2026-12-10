// Debug helper: screenshot an overlay HTML (from debug-read.ts) to a PNG, headless.
import { chromium } from "playwright-core";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const exe = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
const b = await chromium.launch({ executablePath: exe, headless: true });
const p = await b.newPage({ viewport: { width: 960, height: 480 } });
await p.goto(pathToFileURL(resolve(process.argv[2])).href);
await p.screenshot({ path: process.argv[3] });
await b.close();
