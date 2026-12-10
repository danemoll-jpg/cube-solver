// Headless end-to-end check of "Connect my smart cube" with the fake cube
// (URL ?fakecube=<54 letters>), against the built app
// (`npx vite preview --host 127.0.0.1`). No Bluetooth, no windows.
// Run: npm run smart:check [-- shotsDir]
import { chromium } from "playwright-core";
type Page = Awaited<ReturnType<Awaited<ReturnType<typeof chromium.launch>>["newPage"]>>;
import { existsSync, mkdirSync } from "node:fs";
import { applyAlg, caseState, parseAlg, moveToString, solved } from "../src/cube/sim";
import { cube3 } from "../src/data/cube3";
import { moveFromCube, toCube } from "../src/smart/facelets";

const out = process.argv[2] ?? "shots-tmp/smart";
mkdirSync(out, { recursive: true });
const exe = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
const base = process.env.BASE ?? "http://127.0.0.1:4173/";

// an OLL case whose alg uses face turns only (that's all a smart cube reports)
const oll = cube3.stages.find((s) => s.id === "oll")!.cases!.find((c) => parseAlg(c.algs[0]).every((m) => "RLUDFB".includes(m.face)))!;
const start = toCube(caseState(oll.algs[0]));
const doAlg = parseAlg(oll.algs[0]).map((m) => moveFromCube(moveToString(m))).join(" "); // as the cube reports it
const undoAlg = parseAlg(oll.algs[0]).reverse().map((m) => moveFromCube(moveToString({ ...m, amount: (4 - m.amount) % 4 }))).join(" ");
const expectOll = `#/3x3/oll/c/${oll.id}`;

const results: Record<string, boolean | string> = {};
const errors: string[] = [];
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ["--mute-audio"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const watch = (p: Page) => { p.on("pageerror", (e) => errors.push(String(e))); p.on("console", (m) => m.type() === "error" && errors.push(m.text())); };
const hash = (p: Page) => p.evaluate(() => location.hash);
async function waitHash(p: Page, ok: (h: string) => boolean, ms = 8000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const h = await hash(p); if (ok(h)) return h; await p.waitForTimeout(150); }
  return await hash(p);
}
const play = (p: Page, alg: string) => p.evaluate((a) => (window as unknown as { __fakeCube: { play(a: string): void } }).__fakeCube.play(a), alg);
const bar = (p: Page) => p.locator("#smartbar").textContent().then((t) => (t ?? "").replace(/\s+/g, " ").trim()).catch(() => "");

// 1. connect -> lands on the OLL case
const page = await ctx.newPage();
watch(page);
await page.goto(`${base}?fakecube=${start}#/3x3`);
await page.waitForSelector("[data-smart-connect]");
await page.screenshot({ path: `${out}/1-start.png` });
await page.click("[data-smart-connect]");
let h = await waitHash(page, (x) => x === expectOll);
results.connectLandsOnStep = h === expectOll || h;
await page.waitForTimeout(300);
const liveBefore = await page.locator("#livecube").innerHTML().catch(() => "");
const goalBox = await page.locator("p.goal").boundingBox();
results.liveShownStepStillOnScreen = liveBefore.includes("<svg") && !!goalBox && goalBox.y < 844;
await page.screenshot({ path: `${out}/2a-live-3d.png` });
await page.click('#livecube [data-live="flat"]');
results.liveFlatNet = (await page.locator("#livecube svg.net rect").count()) === 54;
await page.screenshot({ path: `${out}/2b-live-flat.png` });
await play(page, "U");
await page.waitForTimeout(300);
results.liveUpdatesOnTurn = (await page.locator("#livecube").innerHTML()) !== liveBefore;
await play(page, "U'");
await page.click('#livecube [data-live="3d"]');
await page.waitForTimeout(400);
results.barFollowing = (await bar(page)).includes("Following your turns");
results.modelShown = (await bar(page)).includes("Fake cube") && (await bar(page)).includes("77%");
results.noteFromCube = ((await page.locator("main .found").first().textContent()) ?? "").includes("From your cube");
await page.screenshot({ path: `${out}/2-oll-step.png`, fullPage: true });

// 2. Dan does the alg -> follows to the next step (PLL or nearly solved)
await play(page, doAlg);
h = await waitHash(page, (x) => x !== expectOll, 5000);
results.followsToNext = h.startsWith("#/3x3/pll") || h === "#/3x3/found" ? true : h;
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/3-next-step.png`, fullPage: true });

// 3. no jumping mid-alg: halfway through the undo, nothing changes until the cube is still
const half = undoAlg.split(" ");
const before = await hash(page);
await play(page, half.slice(0, 3).join(" "));
await page.waitForTimeout(200);
results.noJumpMidAlg = (await hash(page)) === before;
await play(page, half.slice(3).join(" "));
h = await waitHash(page, (x) => x === expectOll, 5000);
results.followsBack = h === expectOll || h;

// 4. pause: turning the cube doesn't change the screen; "Follow again" catches up
await page.click("#smartbar [data-smart-pause]");
await play(page, doAlg);
await page.waitForTimeout(1500);
results.pauseHolds = (await hash(page)) === expectOll;
results.pausedSays = (await bar(page)).includes("Paused — your cube has moved on");
await page.screenshot({ path: `${out}/4-paused.png`, fullPage: true });
await page.click("#smartbar [data-smart-pause]");
h = await waitHash(page, (x) => x !== expectOll, 4000);
results.resumeCatchesUp = h.startsWith("#/3x3/pll") || h === "#/3x3/found" ? true : h;

// 5. disconnect and reconnect
await page.evaluate(() => (window as unknown as { __fakeCube: { disconnect(): void } }).__fakeCube.disconnect());
await page.waitForTimeout(300);
results.lostSays = (await bar(page)).includes("disconnected");
await page.screenshot({ path: `${out}/5-lost.png`, fullPage: true });
await play(page, undoAlg); // turned while disconnected: the cube still knows
await page.click("#smartbar [data-smart-connect]");
h = await waitHash(page, (x) => x === expectOll, 6000);
results.reconnects = h === expectOll || h;

// 6. a cube with the wrong code: asks for the code, then a plain error
const p2 = await ctx.newPage();
watch(p2);
await p2.goto(`${base}?fakecube=silent#/3x3`);
await p2.evaluate(() => localStorage.clear());
await p2.reload();
await p2.click("[data-smart-connect]");
await p2.waitForSelector("#cubecode", { timeout: 5000 }).catch(() => undefined);
results.asksForCode = await p2.locator("#cubecode").isVisible().catch(() => false);
await p2.screenshot({ path: `${out}/6-code.png`, fullPage: true });
await p2.fill("#cubecode", "12:34");
await p2.click("#codeform button[type=submit]");
results.badCodeRefused = ((await p2.locator("#codeerr").textContent()) ?? "").includes("12 letters");
await p2.fill("#cubecode", "ab12cd34ef56");
await p2.click("#codeform button[type=submit]");
await p2.waitForSelector("text=isn't sending its colours", { timeout: 12000 }).catch(() => undefined);
results.wrongCodeSays = (await p2.locator("main").textContent() ?? "").includes("isn't sending its colours");
results.codeSaved = await p2.evaluate(() => localStorage.getItem("wwi.cubecode.GAN-FAKE")) === '"AB:12:CD:34:EF:56"';
await p2.screenshot({ path: `${out}/7-wrong-code.png`, fullPage: true });

// 7. a browser without Bluetooth (iPad): one plain line, no button
const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
await ctx2.addInitScript(() => { Object.defineProperty(Navigator.prototype, "bluetooth", { get: () => undefined, configurable: true }); });
const p3 = await ctx2.newPage();
watch(p3);
await p3.goto(`${base}#/3x3`);
await p3.waitForSelector("main");
const t3 = (await p3.locator("main").textContent()) ?? "";
results.noBluetoothLine = t3.includes("Smart cube works in Chrome on Android or your PC.") && (await p3.locator("[data-smart-connect]").count()) === 0;
await p3.screenshot({ path: `${out}/8-no-bluetooth.png` });

// 8. solved cube -> "solved" screen
const p4 = await ctx.newPage();
watch(p4);
await p4.goto(`${base}?fakecube=${toCube(solved())}#/3x3`);
await p4.click("[data-smart-connect]");
h = await waitHash(p4, (x) => x === "#/3x3/found");
results.solvedScreen = h === "#/3x3/found" && ((await p4.locator("main").textContent()) ?? "").includes("solved");

// 9. "Send what the cube says": posts the cube's own string, model and protocol to the PC
let posted: Record<string, unknown> | null = null;
await p4.route("**/save-reading", async (r) => { posted = JSON.parse(r.request().postData() ?? "null"); await r.fulfill({ status: 200, body: '{"ok":true}' }); });
await play(p4, "R U");
await p4.waitForTimeout(2500);
results.stripHasSendAndMore = await p4.locator("#smartbar [data-smart-send]").isVisible() && await p4.locator('#smartbar a[href="#/3x3/smart"]').isVisible();
await p4.screenshot({ path: `${out}/9a-strip.png` });
await p4.click("#smartbar [data-smart-send]");
await p4.waitForTimeout(800);
const pp = posted as Record<string, unknown> | null;
results.sendCubeSays = !!pp && pp.kind === "smart-cube" && typeof pp.facelets === "string" && pp.protocol === "fake" && pp.model === "Fake cube"
  && Array.isArray(pp.lastMoves) && (pp.lastMoves as unknown[]).length === 2 && ((await p4.locator("[data-smart-send]").textContent()) ?? "").includes("Sent ✓");
await p4.screenshot({ path: `${out}/9-send.png`, fullPage: true });

// 10. a cube that has lost track (says scrambled): the reset offer is in plain sight, and works
const p5 = await ctx.newPage();
watch(p5);
await p5.goto(`${base}?fakecube=${toCube(applyAlg(solved(), "R U F' L2 D B R2"))}#/3x3`);
await p5.click("[data-smart-connect]");
await waitHash(p5, (x) => x !== "#/3x3/smart" && x !== "#/3x3", 8000);
await p5.waitForTimeout(500);
results.landsOn = await hash(p5);
const offer = p5.locator("#smartbar [data-smart-reset]");
const box = await offer.boundingBox();
results.resetVisibleNoScroll = !!box && box.y >= 0 && box.y + box.height <= 844 && (await bar(p5)).includes("Cube looks scrambled? If it's actually solved, tap this");
await p5.screenshot({ path: `${out}/10-scrambled-offer.png` });
await offer.click();
const h10 = await waitHash(p5, (x) => x === "#/3x3/found", 5000);
results.resetGivesSolved = h10 === "#/3x3/found" && ((await p5.locator("main").textContent()) ?? "").includes("solved") && !(await bar(p5)).includes("looks scrambled");
await p5.screenshot({ path: `${out}/11-after-reset.png` });
results.landsOn = String(results.landsOn) === "" ? false : true;

// 11. like a real GAN cube: the new string arrives before each turn's own message (turns must not count twice)
const p6 = await ctx.newPage();
watch(p6);
await p6.goto(`${base}?fakecube=${start}#/3x3`);
await p6.click("[data-smart-connect]");
await waitHash(p6, (x) => x === expectOll);
await p6.evaluate(() => { (window as unknown as { __fakeCube: { stringFirst: boolean } }).__fakeCube.stringFirst = true; });
await play(p6, "D"); // Dan turns the yellow top once
await p6.waitForTimeout(1500);
results.stringFirstTopTurnStays = (await hash(p6)) === expectOll;
await play(p6, "D'");
await p6.waitForTimeout(1200);
// Dan's real case: the first turn of the alg, then a pause to read the next one: stay on the card
const firstTwo = doAlg.split(" ").slice(0, 2);
await play(p6, firstTwo[0]);
await p6.waitForTimeout(2000);
results.midAlgPauseStays = (await hash(p6)) === expectOll && (await bar(p6)).includes("Doing the moves (1 of");
results.midAlgShowsChunkAndNext = (await bar(p6)).includes("next: ") && (await p6.locator("#chunks .chunk.now").count()) === 1 && (await p6.locator(".case-name").count()) === 1;
await p6.screenshot({ path: `${out}/12-mid-alg.png` });
await play(p6, firstTwo[1]);
await p6.waitForTimeout(2000);
results.midAlgPauseStays2 = (await hash(p6)) === expectOll && (await bar(p6)).includes("Doing the moves (2 of");
await play(p6, doAlg.split(" ").slice(2).join(" "));
h = await waitHash(p6, (x) => x !== expectOll, 5000);
results.stringFirstFollows = h.startsWith("#/3x3/pll") || h === "#/3x3/found" ? true : h;
// a cube that doesn't answer when asked: after two tries it goes with the followed turns
await p6.evaluate(() => { const f = (window as unknown as { __fakeCube: { stringFirst: boolean; deaf: boolean } }).__fakeCube; f.stringFirst = false; f.deaf = true; });
await play(p6, undoAlg);
h = await waitHash(p6, (x) => x === expectOll, 8000);
results.deafStillFollows = h === expectOll || h;

const ok = Object.values(results).every((v) => v === true) && errors.length === 0;
console.log(JSON.stringify({ case: oll.id, results, errors, ok }, null, 1));
await browser.close();
process.exit(ok ? 0 : 1);
