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
- Photo reading (Round 2+) always ends in a colour grid Dan can correct
  before the app answers; never trust a raw read.
- Mark anything unverified on a real phone as "built, not confirmed on device".
- Everything saved stays on the device (localStorage: pin, photo, "I use
  this" ticks, 2-look switch).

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
- Testing on Dan's PC: headless only, silent, one heavy job at a time.

## Where things stand
**Always check `TODO.md` for the current objective before starting work.**
Round 1 (guided reminder, 3x3 CFOP + 2x2) built 2026-12-09; on Dan's iPad the picture-picking works, the photo flow was confusing. **Current: Round 2 — the app reads the 3x3 from two photos and jumps to the right step; plain words everywhere** (TODO.md). Then GAN Bluetooth (Android Chrome only). Dan uses Chrome, not Safari. Nothing is hosted; GitHub Pages only with Dan's OK.
Repo: github.com/danemoll-jpg/cube-solver, local C:\Users\danmo\cube-solver.
