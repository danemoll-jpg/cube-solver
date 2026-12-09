# Active Development Plan — Cube stuck-point reminder (working name: "Where Was I")

Goal: Dan is mid-solve on a puzzle, has forgotten a step after a break. He opens
the app on his phone, shows it the puzzle, and it tells him **only the next
step and its algorithm(s)** for *his* method. Not a full solver.

## Completed Tasks
* **Scoping (planning chat, 2026-12-09) — done.** Platform,
  stage-detection approach and puzzle order below; all Round 1 questions
  answered.
* **Round 1 build (Code, 2026-12-09) — items 1–6 built, not confirmed on
  device; item 7 waiting for Dan.** Status per item is under "Round 1" below.
* **Round 1 device check (Dan, iPad, 2026-12-09) — partial.** Picture-picking confirmed on device; photo flow rejected as confusing → Round 2.

## Current Objective (Focus Area)

### Questions for Dan
- **Q1. Method per puzzle — ANSWERED 2026-12-09.** 3x3 = **CFOP** (cross, F2L,
  OLL, PLL). Other puzzles: Dan learned them from these videos and isn't sure
  they have separate "methods"; the stages come from the videos:
  - Square-1: https://www.youtube.com/watch?v=xITr2WFqado (playlist PL8lBWCGyXQRxR4VHbqTpMwu_uv_elPgsk)
  - Megaminx (Dan extended it to the bigger minxes): https://www.youtube.com/watch?v=oVRooYDvRqg (same playlist)
  - Pyraminx: series starting at https://www.youtube.com/watch?v=-NWxjFEHvQk
  The planning chat could not open YouTube from its tools (2026-12-09), so the
  stage lists for those puzzles still need to be written from the videos
  (Dan, or a later round with transcript access). 2x2 / big cubes: GUESS
  2x2 = layer-by-layer with 3x3 last-layer algs, big cubes = reduction + CFOP.
- **Q1b. Full or 2-look OLL/PLL — ANSWERED 2026-12-09:** Dan is "pretty
  sure" he uses the full sets. Ship full OLL (57) + full PLL (21) as the
  default; keep 2-look as a fallback view, and let Dan tick "algs I use" so
  each case shows his own alg.
- **Q2. Device — ANSWERED 2026-12-09.** Android phone, plus an iPad. Fits the
  web-app plan; test on both (iPad Safari camera/install behaviour differs).
- **Q3. Stage detection in v1 — DECIDED 2026-12-09: photo + guided tap.**
  Dan: "It can ask? I more or less know what I am doing, I just forget and
  then I don't remember the names of most of the moves." So every question
  and choice is a **picture of the cube state**, never a stage/case/alg name.
  Names (e.g. "T-perm", "OLL 45") appear only as small labels. Each alg is
  shown as an **animation** plus notation, so Dan can follow the moves
  without reading notation.

### Approach (agreed 2026-12-09)
- **Platform: installable phone web app (PWA).** Opens the camera, works offline
  once loaded, no app-store step, same code on iPhone and Android, easy to
  test from a PC. Hosting later on GitHub Pages (free) — only with Dan's OK.
- **Puzzle drawings and alg animations: cubing.js** (`<twisty-player>`), which
  already draws 2x2–7x7, megaminx, pyraminx, Square-1 and more, so we don't
  build 3D ourselves. Licence and exact puzzle list (Master Pyraminx,
  Gigaminx/Teraminx/etc., Square-2) TO CONFIRM in Round 1 item 1.
- **Stage detection, three steps over three rounds:**
  1. *Guided tap (Round 1):* Dan picks the puzzle, takes a photo (kept as a
     visual note of where he left off), then answers 1–3 picture questions
     ("Which of these looks like your top face?"). Each method stage has a
     thumbnail; tapping it shows the next step + alg(s). Works for every
     puzzle from day one and can't misread colours.
  2. *Colour reading (Round 2):* photo of the 3x3 top face (+ side strip)
     → read sticker colours → name the OLL/PLL case. Dan confirms/corrects
     the tapped colour grid before it answers (lighting is unreliable).
  3. *More puzzles (later):* 2x2, then big-cube last layer/parity cases.
     Megaminx/Square-1/pyraminx photo reading only if Round 2 proves reliable.
- **Data: one file per puzzle** (puzzle → method → stages → cases → algs,
  with a recognition picture and a one-line hint). Dan can edit his own algs
  without touching code. This file is the heart of the app.

### Round 2 — the app reads the cube from photos (3x3) + plain-words pass (planned 2026-12-09, NOT started)
Why: Dan's Round 1 test on iPad (2026-12-09): "I tried by finding the current
configuration and that works. But taking a picture is confusing. It should be
able to see how it looks from the pics. I don't understand the questions it
asks me." So the photo must do the work, and any question must be plain.

1. **Two-photo capture with a guide.** Camera screen with an outline of a cube
   seen corner-on (top + two sides). Photo 1: yellow top, green+orange sides
   facing the camera ("hold it like the picture"). Photo 2: turn the whole cube
   half way round (blue+red facing). Together they show the top and all four
   sides fully = everything except the bottom. Words on screen are short
   instructions, never cube terms. Shutter only; no other choices.
2. **Colour reading.** Sample each sticker inside the guide. Classify colours
   against the six centre stickers of *this* photo (so lighting/cube brand
   don't matter), with a fallback to fixed colour ranges. Store the raw samples
   with each photo so misreads can be diagnosed (keep a "share debug" export).
3. **Work out the stage automatically** from the read state: which F2L pairs
   are done, which OLL case, which PLL case (any AUF), or "solved". Assume the
   bottom (white) is solved once cross + F2L look solved from the sides. Jump
   straight to the existing reminder card for that case.
4. **One plain check, optional.** Show the cube as the app read it next to the
   photo: "Is this your cube?" — Yes → reminder card. "Fix it" → tap a wrong
   sticker to cycle its colour. If the read is impossible (e.g. 10 reds), say
   "I couldn't read that — try more light / hold it closer" and retake.
5. **Plain words everywhere.** Rewrite every question and button in the
   picture-picking flow into everyday words (e.g. "Which picture looks like
   the top of your cube?"), no "OLL/PLL/F2L/pair/slot/AUF" in the main text;
   those stay as small grey labels. Keep picture-picking as a "Pick it
   myself" button (Dan says that flow works).
6. **Test set.** Add `test-photos/` (gitignored if large) with Dan's own
   photos once he sends some, plus synthetic renders; a test reads each and
   must get the right case. Report read accuracy as a number.
7. **Dan's device check** on iPad (Chrome) and Android: take the two photos of
   a mid-solve cube in normal room light; does it land on the right step?
   Record as "confirmed on device" only after Dan says so.

Later in the same direction (not this round): **GAN smart cube over Bluetooth**
(Dan's main 3x3 is a GAN, model TBD, battery dead 2026-12-09) — reads the exact
state with no photos, Android Chrome only (iPad browsers are all WebKit = no
Web Bluetooth; Bluefy might work, untested). Library candidate:
gan-web-bluetooth (afedotov). Round 3 once Dan gives the model.

### Round 1 — status (2026-12-09)
All "done" items are **built, not confirmed on device** (checked only in a
headless browser on the PC, phone-sized screen).
1. **Done.** Vite + TypeScript PWA; cubing.js 0.66.1, licence MPL-2.0 OR
   GPL-3.0-or-later (fine for this app). Puzzle list in CLAUDE.md.
2. **Done.** Data format in `src/data/types.ts`; 3x3 CFOP in `src/data/cube3.ts`:
   cross tips, F2L 41, OLL 57, PLL 21, plus 2-look sets (3 + 7 OLL, 2 + 4 PLL).
   2x2 done too (`src/data/cube2.ts`: first layer tips, 7 + 2 cases). Every
   picture is drawn from its alg, and `npm test` checks every alg (keeps what's
   solved, all cases different). "I use this" ticks saved on the device.
   Caveats: OLL numbers/PLL names typed from memory and not compared to a
   printed chart (pictures can't be wrong, labels could be); F2L algs were
   generated (short R U R' / F' U F style), numbered in the app's own order,
   one alg each — swap in Dan's own; 2x2 method still a GUESS.
3. **Done.** Home screen: 3x3 and 2x2 enabled; 4x4–7x7, Megaminx, Pyraminx,
   Square-1 shown greyed "later".
4. **Done.** Optional photo (kept on the phone as a note) → stage pictures →
   shape question (OLL: yellow-edge shape; PLL: matching corners; F2L: where
   the pair is) → case pictures → card with picture, hint, animation (play,
   step, scrub, loop, slow, tap a move to jump) and a "Next step" peek. Names
   are small grey labels only. Full ↔ 2-look switch on the stage screen.
5. **Done.** "📌 Pin" on every step screen; reopening the app goes straight
   back to the pinned step with a "Start over" link.
6. **Done.** Installable (manifest + icons) and offline (service worker
   precaches everything incl. animations). Checked headless: page and
   animation load with the network off.
7. **Partly checked by Dan on iPad (2026-12-09).** Picking the cube state by pictures works (confirmed on device). Photo flow: confusing — Dan expected the app to read the cube from the photo, and didn't understand the questions it asks. Camera / install / offline / pin not yet reported. Android not yet checked. → Round 2.

### For Dan to check (Round 1, item 7)
On the PC: run `npm run phone` in the project folder. If Windows asks about
the firewall for Node.js, allow **Private networks** only. Then on each device
(Android phone, iPad), on the same Wi-Fi:
- [ ] Open the **Setup** address it prints (or scan the QR code), install the
      certificate as the page says, then open the **App** address. No warning?
- [ ] Camera: on the 3x3 screen tap "Take a photo" — does the camera open,
      and does the photo show afterwards?
- [ ] Install: add to home screen; does it open full-screen with the icon?
- [ ] Offline: open a few cards, turn on airplane mode, reopen from the home
      screen — do the pictures and animations still work?
- [ ] Pin: pin a step, close the app fully, reopen — back on that step?
- [ ] Pictures: do the stage/case pictures look like your real cube held
      yellow-top, green-front? Is any OLL/PLL label wrong vs. your chart?
- [ ] Algs: are these the algs you use? (Tell Code which to change, or edit
      `src/data/cube3.ts`.) Is the 2x2 guess (white layer, then 7 + 2 algs) right?
- [ ] Animation: readable on the phone? Speed OK (there's a Slow button)?

### Round 1 — guided reminder, 3x3 CFOP (+ 2x2) (original brief)
1. Set up the PWA project (Vite + TypeScript), add cubing.js; confirm its
   licence and which of Dan's puzzles it can draw (write the list into
   CLAUDE.md).
2. Data format for puzzle/method/stage/case/alg, plus 3x3 CFOP data: cross
   (tips only), F2L (41 cases), OLL (full 57, 2-look as fallback), PLL (full 21, 2-look as fallback), each
   case with a recognition picture. 2x2 data if time allows (else deferred,
   with reason). "Algs I use" ticks per case, saved on the device.
3. Home screen: pick a puzzle (only puzzles with data are enabled).
4. "Where am I" flow: optional photo → stage pictures → case pictures →
   reminder card with just that step's alg(s), an animation that plays the
   moves (step-by-step and loop), and a "next step" peek. No screen may
   require Dan to know a stage, case or alg name; names are secondary labels.
5. "Pin" a stage, so reopening the app after a break goes straight back to it.
6. Works offline and installs to the home screen.
7. Check on Dan's Android phone and iPad (camera, install, offline) —
   record as "confirmed on device" separately from "built".

## Next Steps (Do Not Start Yet)
- **Round 3 — GAN smart cube over Bluetooth** (see note at the end of Round 2). Deferred: waiting for Dan's cube model and a charged battery.
- **Round 4 — big cubes 4x4–7x7** (reduction stages + OLL/PLL parity algs,
  the usual "I forgot this" spot). Deferred: needs Dan's method.
- **Round 5 — Megaminx family** (3x3 up to 7x7-style: Megaminx, Master
  Kilominx/Gigaminx-type — exact models TO CONFIRM with Dan), **Square-1 /
  Square-2**, **Pyraminx (3x3) and Master/5-layer Pyraminx.** Deferred: same
  guided flow, just data; order by which Dan forgets most.
- **AI photo reading (e.g. sending the photo to a vision model) — deferred,
  undecided.** Could cover puzzles colour-reading can't, but needs an API key
  and costs per photo; revisit after Round 2.
- **Full solver — DECIDED: won't be built.** Dan wants a reminder of the next
  step, not a solution.

## Technical Notes / Blockers
- Repo: https://github.com/danemoll-jpg/cube-solver (created by Dan
  2026-12-09), local clone C:\Users\danmo\cube-solver. Don't publish/host
  anything (e.g. GitHub Pages) without Dan's OK.
- A single photo shows at most 3 faces of a cube, so full-state reading from
  one photo is not possible; stage detection must lean on the method (what's
  already solved) and on Dan confirming. Last-layer cases need only the top
  face + side stickers, which is why Round 2 starts there.
- Camera access needs HTTPS (or localhost) on phones.
