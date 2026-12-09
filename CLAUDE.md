# Project Context & Rules — Cube stuck-point reminder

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
- Colour scheme everywhere: yellow top, white bottom, green front, orange
  right, red left, blue back. Animations get it from setup "z2" on
  cubing.js's white-top cube.
- Hosting (later, with Dan's OK): GitHub Pages. Camera needs HTTPS.
- No API keys in v1.

## Code Style & Architecture
- All puzzle knowledge lives in data files (`src/data/<puzzle>.ts` or JSON):
  puzzle → method → stages → cases → algs, each with a recognition picture and
  a one-line hint. Screens never hard-code algs. Dan edits these files.
  Case pictures are drawn by undoing the case's first alg, so a picture can't
  disagree with its alg; `npm test` checks every alg.
- The app shows **only the next step**, never a full solution.
- Dan doesn't remember stage/alg names: every choice is made by picture of
  the cube state; every alg is shown as an animation. Names are small labels.
- Photo reading (3x3, `src/read/`) always ends in "Is this your cube?" where
  Dan can tap-fix colours before the app answers; never trust a raw read.
  Photo 1 = yellow top, green left, orange right; photo 2 = turned half way
  round (blue left, red right). The bottom is never seen: the cross counts
  as done when the side stickers of the bottom row match their centres.
- Screen text: plain words only. Stage/case names (OLL, F2L, Sune, T-perm…)
  appear only as small grey labels. Each stage has a plain `title`.
- Mark anything unverified on a real phone as "built, not confirmed on device".
- Everything saved stays on the device (localStorage: pin, last photo
  reading incl. both photos, "I use this" ticks, 2-look switch). "Share what
  the app saw" only sends a file when Dan taps it.

## Commands
- `npm install` · `npm run dev` (PC only) · `npm run build` · `npm test`
  (vitest: simulator + checks every alg in the data files).
- `npm run phone` — build and serve on home Wi-Fi over HTTPS (app on port
  5443; plain-http setup page with the CA certificate on port 5080).
  `npm run phone -- --local` = this PC only (127.0.0.1). Certificates live in
  `.certs/` (gitignored, never commit). Binding to Wi-Fi can raise a Windows
  firewall prompt, so only Dan runs it without `--local`.
- Headless checks (no windows): `npx vite preview --host 127.0.0.1` in the
  background, then `npm run shots -- <dir>` (phone-size screenshots, Edge
  headless) and `node scripts/check-pwa.mjs` (offline + pin).
- `npm run gen:f2l` — regenerate the F2L algs (prints them for cube3.ts).
- Photo reader checks (preview running on 127.0.0.1:4173):
  `npm run photos:check` (every pair in test-photos/, two levels deep),
  `npm run photos:fake` (30 drawn pairs), `npm run photos:twisty`
  (redraw them with cubing.js 3D). Fake camera: Edge flags
  `--use-fake-device-for-media-stream --use-file-for-fake-video-capture=x.y4m`
  (make-test-photos writes a camera.y4m). `npm test` takes ~90 s (reads
  132 fake photo pairs). In Git Bash set MSYS_NO_PATHCONV=1 before
  `ROUTES=/3x3,... npm run shots` or the first route gets mangled.
- Restarting the phone server for Dan: Start-Process node scripts/phone.mjs
  -WindowStyle Hidden (stdout to phone.log); the firewall already allows it.
  Home Wi-Fi address 10.0.0.224 (the 100.x address it also prints is
  another network).
- Testing on Dan's PC: headless only, silent, one heavy job at a time.

## Where things stand
**Always check `TODO.md` for the current objective before starting work.**
Round 1 (guided reminder, 3x3 CFOP + 2x2) built 2026-12-09; on Dan's iPad the picture-picking works, the photo flow was confusing. Round 2 built 2026-12-09: the app reads the 3x3 from two photos and jumps to the step; plain words everywhere. 100% right step on 42 fake/rendered pairs in the browser; **untested on real photos — built, not confirmed on device.** **Current: Dan's device check of Round 2** (TODO.md, "For Dan to check (Round 2)"). Then Round 3, GAN Bluetooth (Android Chrome only) — only with Dan's go. Dan uses Chrome, not Safari. Nothing is hosted; GitHub Pages only with Dan's OK.
Repo: github.com/danemoll-jpg/cube-solver, local C:\Users\danmo\cube-solver.
