# Project Context & Rules — Cube stuck-point reminder

## Tech Stack
- Phone-first installable web app (PWA): Vite + TypeScript, no backend.
- cubing.js (`<twisty-player>`) for puzzle drawings and alg animations.
  Licence and supported-puzzle list: TO CONFIRM in Round 1 item 1.
- Hosting (later, with Dan's OK): GitHub Pages. Camera needs HTTPS.
- No API keys in v1.

## Code Style & Architecture
- All puzzle knowledge lives in data files (`src/data/<puzzle>.ts` or JSON):
  puzzle → method → stages → cases → algs, each with a recognition picture and
  a one-line hint. Screens never hard-code algs. Dan edits these files.
- The app shows **only the next step**, never a full solution.
- Dan doesn't remember stage/alg names: every choice is made by picture of
  the cube state; every alg is shown as an animation. Names are small labels.
- Photo reading (Round 2+) always ends in a colour grid Dan can correct
  before the app answers; never trust a raw read.
- Mark anything unverified on a real phone as "built, not confirmed on device".

## Commands
- Not set up yet (Round 1 item 1 adds: `npm install`, `npm run dev`,
  `npm run build`, `npm test`).

## Where things stand
**Always check `TODO.md` for the current objective before starting work.**
Nothing built yet. Scoping done 2026-12-09. Dan: 3x3 = CFOP; devices =
Android phone + iPad. Full OLL/PLL sets. Detection = photo + picture-based tap.
Round 1 (guided 3x3 CFOP reminder) is ready to build.
Repo: github.com/danemoll-jpg/cube-solver, local C:\Users\danmo\cube-solver.
