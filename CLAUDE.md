# Project Context & Rules — Cube Solver (was "Where Was I"; renamed by Dan 2026-12-17, `src/app.ts`)

## Tech Stack
- Phone-first installable web app (PWA): Vite + TypeScript, no backend.
  vite-plugin-pwa makes the service worker (precaches everything, so the app
  and animations work offline after the first visit).
- cubing.js 0.66.1 (`<twisty-player>`) for alg animations only. Licence:
  MPL-2.0 OR GPL-3.0-or-later. Recognition pictures are our own SVGs
  (`src/cube/draw.ts`) drawn from our own sticker simulator
  (`src/cube/sim.ts`), not by cubing.js.
- cubing.js can animate Dan's puzzles: 2x2–7x7, Megaminx, Pyraminx, Square-1,
  Kilominx, Gigaminx, Master Tetraminx (plus Skewb, FTO, Clock). Through its
  experimental puzzle-geometry also Teraminx/Petaminx and bigger minxes, and
  Master/Professor Pyraminx. **Not supported: Square-2.**
- gan-web-bluetooth 3.0.2 (afedotov, MIT; pulls rxjs 7 + aes-js) for GAN
  smart cubes over Web Bluetooth (Gen2/Gen3/Gen4: GAN356 i Carry / i3 /
  i Carry 2, GAN12 ui / Maglev, GAN14 ui, Mini ui, MoYu AI 2023). Web
  Bluetooth = Chrome on Android and PCs only; never on the iPad.
- Colour scheme everywhere: yellow top, white bottom, green front, orange
  right, red left, blue back. Animations get it from setup "z2" on
  cubing.js's white-top cube.
- Hosting: GitHub Pages, https://danemoll-jpg.github.io/cube-solver/ (Dan's OK
  2026-12-10). **Deploy = push to main** (`.github/workflows/pages.yml`: quick
  tests, build, publish dist/). The repo is public: never commit test photos,
  certificates, logs or anything personal. Online, "Send…" buttons share or
  download the file (`src/ui/send.ts`); from `npm run phone` they post to the PC.
- No API keys in v1.

## Code Style & Architecture
- All puzzle knowledge lives in data files (`src/data/<puzzle>.ts` or JSON):
  puzzle → method → stages → cases → algs, each with a recognition picture and
  a one-line hint. Screens never hard-code algs. Dan edits these files.
  Case pictures are drawn by undoing the case's first alg, so a picture can't
  disagree with its alg; `npm test` checks every alg.
- The app shows **only the next step**, never a full solution.
- "Where are you?" lists (v5.3, Dan: descriptions too hard): each step = the solved puzzle
  with only what's done in colour, the rest grey (`src/data/progress.ts`, drawn by `src/pics.ts`,
  checked in `src/data/progress.test.ts`); text is a short "Next: …" label.
- Dan doesn't remember stage/alg names: every choice is made by picture of
  the cube state; every alg is shown as an animation. Names are small labels.
- Reading the cube (3x3, `src/read/`, Round 2b): a straight-on **face
  scan**, one side at a time, auto-capture (`src/ui/scanflow.ts`). Yellow
  first (green at the bottom), then the four sides with yellow on top, any
  order: each side is known by its middle. The bottom (white) is never seen:
  the cross counts as done when the side stickers of the bottom row match
  their centres. It always ends in "Is this your cube?" where Dan can
  tap-fix colours before the app answers; never trust a raw read.
  **The cube-solving step never overrides a clearly read sticker**: if the
  clear stickers can't make a real cube, show them with red rings, disable
  Yes and offer "Scan this side again" — never a different cube. Unsure
  stickers (grey, dark, shiny) may be filled in from the pieces, ringed.
  Brown/grey is never yellow. Thresholds (with the measurements behind
  them) live in `src/read/classify.ts`, `grid.ts`, `scan.ts`.
  The old corner-on two-photo reader was deleted in Round 2b (git history,
  commit 4e4a7a2); "Pick it myself" is the fallback.
- Reading the 2x2 (`src/read/faces2.ts`, `stage2.ts`, `src/ui/scanflow2.ts`,
  Round 5): same face scan with 4 dots. No middles, so sides are known by
  the order shown: top (front at the bottom of the square), front, then the
  whole cube turned a quarter left for right, back, left. Dan's 2x2 method
  is white layer first (confirmed 2026-12-10). The step finder tries all 24
  holds; the simulator's middles mean nothing for the 2x2.
- Big cubes 4x4–7x7 (`src/data/big.ts`, `src/cube/simN.ts`, `drawN.ts`, Round 6):
  reduction (middles, pair edges, 3x3 stage, parity). One recipe for all
  sizes; every alg is checked sticker by sticker in `src/data/big.test.ts`.
  SiGN notation: R, Rw, 3Rw, 2R (inner slice); never lower-case r/l.
  Dan confirmed reduction 2026-12-11; Yau for the 4x4 and 5x5 added as a second method
  (v5.1/v5.2, "4x4yau"/"5x5yau", Method switch on the 4x4/5x5 pages; `METHODS` in `src/data/index.ts`). 4x4 camera scan
  (Round 6b, `src/read/facesN.ts`, `stageN.ts`, screens shared with the 2x2
  in `scanflow2.ts`): 16 dots, sides by order, pieces fitted, then middles /
  edges / parity / the 3x3 step. 5x5 camera scan (Round 11, v5.0): same screens and
  code (`facesN.ts` fits edge middles and the fixed middles too; `stageN.ts` adds
  last-edge parity). 6x6/7x7 camera scan (v5.6, `src/read/scan67.test.ts`): same again;
  `grid.ts` searches harder for n ≥ 6.
- Pyraminx (Round 7, `src/data/pyraminx.ts`, sim `src/cube/pyra.ts` any
  number of layers, pictures `drawP.ts` opened out flat): WCA notation
  (U L R B two layers, u l r b tips), front green, left red, right blue,
  bottom yellow (same as cubing.js; no z2). Method is a guess (beginner,
  layer first). Bigger ones (`src/data/pyraN.ts`, Round 8): notation "2U"
  (one layer), "1-2U" (layers 1–2), "1U" (tip) — identical in cubing.js's
  puzzle-geometry (`player.ts` builds the description); never bare "U" there.
  Algs are commutators from `scripts/pyra-search.ts`.
- Photo scans for non-cube puzzles (Round 13, v5.4 on): `src/read/shapes.ts` finds any
  shape of side (cells as polygons; gate = score + outline contrast), `src/ui/scanflowX.ts`
  is the screens, `src/ui/scanDefs.ts` says per puzzle the sides in order, how to read
  and which step. Pyraminx (`src/read/pyraScan.ts`): front tip up, a third left twice,
  then the bottom pointing down (any number of layers; 5-layer v5.5, step by `findStepPN`);
  fake-photo accuracy in `src/read/scanP.test.ts`;
  browser check: `npx vite-node scripts/make-shape-video.ts -- test-photos/scan-video normal pyraminx`
  then `npm run scan:check -- test-photos/scan-video/pyraminx-normal.y4m`.
  Megaminx (v5.7, `src/read/minxScan.ts`, generic over the family): 12 photos, grey half
  then turned over (which side faced you is fitted), colours by each side's fixed middle
  (no scheme assumed); `src/read/scanM.test.ts`; video: `make-shape-video.ts … megaminx`.
  Gigaminx/Teraminx/Master+Elite Kilominx (v5.8): same reader, white on top, step by
  `findStepMinxN`; `src/read/scanMN.test.ts`; each photo's exposure fitted (white vs grey);
  Layout.px = bigger picture for many stickers; `CHECK_SECS=150 npm run scan:check …` (slow lock-on).
  **Grey side in one photo (v6.6, the default for the megaminx family; Dan: "just take a picture of the last side"):**
  `src/read/minxLast.ts` (top view built from the net, neighbours squashed by 0.447; rest assumed done, red rings if not;
  `ScanDef.last` = the quick scan, `scan/all` = every side), `scanML.test.ts`; video: `LAST=1 npx vite-node scripts/make-shape-video.ts … megaminx`
  then `npm run scan:check -- test-photos/scan-video/megaminx-last-normal.y4m`. Bigger minxes: weaker in dim light/glare.
  **3x3 / 2x2 last layer in three photos (v6.7, the default):** `src/read/cubeLast.ts` (top, front, a quarter left; all
  62,208 / 648 real last layers × 4 holds scored; lower rows must match or "not done"), `cubeLastDef` in `scanDefs.ts`, routes
  `#/3x3/last/scan|check|found` (`main.ts`), `scanCL.test.ts`; video `LAST=1 … make-shape-video.ts … 3x3` → `3x3-last-normal.y4m`.
  Square-1 (v5.9, `src/read/sq1Scan.ts`): cube shape only, 6 photos (top, 4 sides, bottom), hold
  fitted (4 ways) by the middle layer's fixed left half; `src/read/scanSq.test.ts`. Square-2 deferred.
- Skewb (v6.4, `src/data/skewb.ts`, sim `src/cube/skewb.ts`, pictures `drawS.ts`): corner letters as cubing.js: F UL UR U = top front
  right, front left, back right, back left; D L R B the same underneath; y = whole skewb. Yellow top, setup "z2".
  Beginner method is a guess; every position of every step has a card (`src/data/skewb.test.ts`).
  Photo scan (v6.5, `src/read/skewbScan.ts`, `scanK.test.ts`): 5 photos, held any way, `possible()` = real positions only,
  goes straight to the card; its colour step `sixColours` is shared with the Square-1. Video: `make-shape-video.ts … skewb`.
- **Hold instructions (v6.3):** any words about places (left, right, front, back, facing) in a case's `label`/`hint`
  must have a check in `src/data/holds.test.ts` (phrase → predicate on the simulator), or `npm test` fails. After a scan
  `src/read/lineup.ts` works out the turn of the top before (and after) the moves; stored in `Found.turns`/`pics`,
  shown by `foundNote`, put into the animation by `playFor`. In the app U = "once to the left", U' = "once to the right".
- **Auto-photo, one rule for every scanner (v6.2, Dan: "auto-pic every time"):** `src/read/auto.ts` (`AutoShot`:
  side found and held 0.6 s; with a shine 1.3 s, then taken anyway with those stickers "uneven" = unsure, red
  ring; a bad frame costs its own time, never starts over), shared screen `src/ui/autoshot.ts` (outline fills
  green, reason when waiting, flash + tick "side 2 of 4" + buzz; not taken in 8 s → last frame and reasons in
  store "stuck", "Send what the app saw"). "Is a side there?" = fit score + outer edges + the **lines between
  stickers** (`isSide` in `grid.ts`, `judgeShape` in `shapes.ts`): a messy room has none. Test any change on
  the lifelike hand-held pictures (`src/read/synthreal.ts`, `auto.test.ts`; videos: scene "hand" in both
  make-*-video scripts), not only the tidy fake ones: those never showed the problem.
- Square-1 "Get it into a cube" = shape map (v6.0): `src/cube/sq1shapes.ts` (all 170 shape pairs,
  shortest slices to a cube, from the shape alone), screens `src/ui/sq1map.ts` (corners on top → top
  layer → pairs coloured by distance → line up with the red cut, slice, next); arrows checked in
  `src/cube/sq1shapes.test.ts` (also against cubing.js). v6.1: bottom drawn tipped backwards (top away, right
  stays right), flipping half shaded, clicks + animation (`setupAlg`, player `setup` = start position).
- Smart cube (3x3, `src/smart/`, `src/ui/smart.ts`, Round 3): the cube's
  54-letter string is white-top/red-right; `facelets.ts` turns it into the
  app's cube (z2: white↔yellow, red↔orange). Moves are followed and the step
  updates 0.7 s after the last turn (never mid-alg), with "Pause following".
  Same step finder as the face scan; no "Is this your cube?" (exact state).
  The cube's code (MAC) is asked only if the library can't get it, and is
  saved per cube on the device. Never connect to a real Bluetooth device
  from the PC; test with the fake cube (`FakeCube`, URL `?fakecube=<54
  letters>` or `?fakecube=silent`).
- Screen text: plain words only. Stage/case names (OLL, F2L, Sune, T-perm…)
  appear only as small grey labels. **Relaxed by Dan 2026-12-10:** case
  nicknames (e.g. "Fish", "Aa-perm") are shown big on cards and moves are
  shown as named chunks ("Sledgehammer · Sexy move ×2", `src/data/triggers.ts`);
  stage names (OLL, F2L…) and case numbers stay small. Each stage has a plain `title`.
- Mark anything unverified on a real phone as "built, not confirmed on device".
- Everything saved stays on the device (localStorage: pin, last face
  scan incl. a small picture of each side, "I use this" ticks, 2-look switch,
  last smart cube's name/model, each smart cube's code). "Share what
  the app saw" only sends a file when Dan taps it.

## Commands
- `npm install` · `npm run dev` (PC only) · `npm run build` · `npm test`
  (vitest: simulator + checks every alg in the data files).
- `npm run phone` — build and serve on home Wi-Fi over HTTPS (app on port
  5443; plain-http setup page with the CA certificate on port 5080).
  `npm run phone -- --local` = this PC only (127.0.0.1). Certificates live in
  `.certs/` (gitignored, never commit). Binding to Wi-Fi can raise a Windows
  firewall prompt, so only Dan runs it without `--local`.
- Headless checks (no windows): `node scripts/bg.mjs start preview` (stop:
  `node scripts/bg.mjs stop preview`), then `npm run shots -- <dir>` (phone-size screenshots, Edge
  headless) and `node scripts/check-pwa.mjs` (offline + pin).
- Smart cube check (fake cube, no Bluetooth): `npm test` runs
  `src/smart/smart.test.ts`; with the preview running on 127.0.0.1:4173,
  `npm run smart:check` (headless Edge, screenshots in shots-tmp/smart).
- `npm run gen:f2l` — regenerate the F2L algs (prints them for cube3.ts).
- Face scan checks: `npm test` prints the fake-scan accuracy per scene
  (`src/read/scan.test.ts`: normal, dim, glare, off the guide; run with
  `--silent=false`) and the real-sticker regression (`classify.test.ts`:
  dan-01/dan-02 top faces as numbers). Browser end-to-end with a fake
  camera: `npm run scan:video -- test-photos/scan-video normal` writes a
  .y4m of five sides; with the preview running on 127.0.0.1:4173,
  `npm run scan:check -- test-photos/scan-video/normal.y4m` (Edge flags
  `--use-fake-device-for-media-stream --use-file-for-fake-video-capture`).
  `npm test` takes ~2 min. In Git Bash set MSYS_NO_PATHCONV=1 before
  `ROUTES=/3x3,... npm run shots` or the first route gets mangled.
- Restarting the phone server for Dan: `node scripts/bg.mjs stop phone` then
  `node scripts/bg.mjs start phone` (output in phone.log); the firewall already allows it.
  Home Wi-Fi address 10.0.0.224 (the 100.x address it also prints is
  another network).
- Testing on Dan's PC: headless only, silent, one heavy job at a time.
  Never steal focus. Never open a video page (YouTube etc.) in any browser,
  the app's built-in browser pane included: it autoplays with sound on Dan's
  PC (happened 2026-12-11). For video info use text only (oEmbed, page HTML,
  transcripts). Every headless browser gets --mute-audio.
- **Stopping processes (Dan, 2026-12-11: "do you keep killing my app… Jukebox"):**
  stop only a process this project started, by the exact PID recorded when it
  was started (`scripts/bg.mjs` keeps them in `.pids/`, and checks the command
  line still names this folder). Never by process name (node, chrome, msedge,
  python…), port, window title or command-line pattern; never touch anything
  outside C:\Users\danmo\cube-solver. Dan's other apps (Jukebox: node on port
  4300 + a Chrome player window; Racer/Unity) run on this PC all the time.

## Where things stand
**Always check `TODO.md` for the current objective before starting work.**
Finished rounds (1, 2, 2 fix) are in `TODO-ARCHIVE.md`, word for word.
Round 1 (guided reminder, 3x3 CFOP + 2x2) built 2026-12-09; on Dan's iPad the picture-picking works, the photo flow was confusing. Round 2 (read the 3x3 from two corner-on photos) and its fix failed on both of Dan's real tests (dan-01: keyboard; dan-02: outline drifted onto the table, brown read as yellow) — lining up the outline was the real problem. **Round 2b built 2026-12-10: straight-on face scan with auto-capture, the old reader deleted, the solving step can no longer override clear stickers.** Fake scans: normal 100% right step, off-guide 98.5%, dim 67% (+33% right with red rings), glare 76% (+14% ringed); 0 confidently wrong anywhere. Dan's check of 2b: "it's fine" (no scan sent yet). **Round 3 built 2026-12-10: "Connect my smart cube" (GAN over Web Bluetooth), follows the cube live with Pause; tested only with the fake cube (unit tests + 18/18 headless browser checks). Built, not confirmed on device** (home screen "Version 2.3 — smart cube"). **Current: Dan's check of Round 3 with his charged GAN cube in Chrome on Android and the PC** (TODO.md, "For Dan to check (Round 3)"); the cube model is still unknown. Dan uses Chrome, not Safari. **Round 5 built 2026-12-10 (v3.1): the 2x2 scan + white-layer corner pictures; built, not confirmed on device.** **Round 6 built 2026-12-11 (v3.2): 4x4–7x7 by reduction, picture-picking only; built, not confirmed on device.** **Round 7 (v3.5): Pyraminx (3 layers); built, not confirmed on device.** **Round 8: 4-layer pyraminx v3.6, 5-layer v3.7 (Dan's video order), 6-layer v3.8, 7-layer v3.9; built, not confirmed on device. v4.0: Dan owns only the 3- and 5-layer pyraminx, so 4/6/7 are hidden from home (`HIDDEN`).** **Round 9 (megaminx family): Megaminx v4.1 (`src/data/megaminx.ts`, sim `src/cube/minx.ts` built from cubing.js's own puzzle data, pictures `drawM.ts`); Gigaminx v4.2 and Teraminx v4.3 (`src/data/minxN.ts`, reduction then "like a megaminx", outer layer only — fixed v4.4); Master / Elite Kilominx v4.5 = Giga / Teraminx without edge middles, plus a two-edges-swapped parity step; built, not confirmed on device.** **Round 10: Square-1 v4.7 (`src/data/sq1.ts`, sim `src/cube/sq1.ts` = cubing.js's pieces, pictures `drawSq1.ts`; red front like cubing.js; Tingman's method, every alg checked); built, not confirmed on device. Square-2 v4.8 (`src/data/sq2.ts`, `applySq2`): pair the corner halves, then like the Square-1; no animation (text moves); built, not confirmed on device.** **Round 6b (v3.3): the 4x4 camera scan; built, not confirmed on device.** **v3.4: 4x4 parity pictures on the 3x3 pages after "Solve it like a 3x3" (store "bigFrom"), all corners-done PLL parity cases incl. Dan's criss-cross.** Online since v3.0 (Round 4) at the Pages link above; every push to main republishes it.
Repo: github.com/danemoll-jpg/cube-solver, local C:\Users\danmo\cube-solver.
