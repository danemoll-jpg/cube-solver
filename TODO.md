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
* **Round 2 build (Code, 2026-12-09) — items 1–5 built, not confirmed on device; item 6 half done (fake photos yes, Dan's photos not yet); item 7 waiting for Dan.** Status per item under "Round 2 — status".
* **Round 2 device check (Dan, iPad, 2026-12-09) — failed on the first real photo (dan-01):** the outline locked onto the lit laptop keyboard behind the cube, and the screen wrongly said the cube was held the wrong way. → Round 2 fix.
* **Round 2 fix (Code, 2026-12-09) — items 2–8 built, not confirmed on device.** Status per item under "Round 2 fix — status".
* **Round 2 fix device check (Dan, 2026-12-10, v2.1) — failed (dan-02):** good light, plain background, still the wrong cube; lining up the corner-on outline is the real problem. → Round 2b.
* **Round 2b (Code, 2026-12-10) — items 1–6 done: straight-on face scan with auto-capture; old two-photo reader deleted. Built, not confirmed on device.** Status per item under "Round 2b — status".
* **Round 2b device check (Dan, iPad, 2026-12-10) — Dan: "it's fine".** Dan
  said the scan was fine and asked to move on. He didn't go through the
  checklist item by item, and no "Send what the app saw" scan was received, so
  the colour check is still tuned on fake scans plus dan-01/dan-02 tops only.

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

### Round 3 — GAN smart cube over Bluetooth (planned 2026-12-10, in progress)
Why: Dan's main 3x3 is a GAN smart cube (model unknown; battery was dead on
2026-12-09). Reading it over Bluetooth gives the exact cube state with no
camera at all. Web Bluetooth works in **Chrome on Android and on the Windows
PC**, but not on the iPad (every iPad browser is WebKit). Dan uses Chrome.
1. Add **gan-web-bluetooth** (afedotov, MIT). It supports GAN Gen2, Gen3 and
   Gen4 cubes (GAN356 i Carry / i3 / i Carry 2, GAN12 ui / Maglev, GAN14 ui,
   Mini ui, MoYu AI 2023). Record the licence and version in CLAUDE.md.
2. On the 3x3 screen, add a **"Connect my smart cube"** button, shown only
   where `navigator.bluetooth` exists. Elsewhere (iPad), show one plain line:
   "Smart cube works in Chrome on Android or your PC."
3. **Connect flow:** use the browser's device picker. Some GAN cubes need the
   cube's MAC address. Try to get it automatically first (watchAdvertisements
   / manufacturer data). If that isn't possible, ask once in plain words where
   to find it (GAN app → cube info) and save it on the device. Show the cube's
   name and battery level once connected. Handle disconnect and reconnect, and
   show plain errors ("Is the cube switched on and charged?").
4. **State → step:** convert the cube's facelets to the app's scheme (yellow
   top, green front; the cube may report white-top). Reuse the existing
   stage/case detection from the face scan. Jump to the step, then **keep
   following live**: as Dan turns the cube, update the step (e.g. OLL done →
   PLL card). No "Is this your cube?" check is needed, because the state is
   exact. Add a "Pause following" toggle so the screen doesn't jump while he
   reads.
5. **Fake cube for tests:** a fake connection that plays facelet strings and
   moves, so everything can be tested headless. Tests cover every OLL/PLL case,
   F2L states, solved, and white-top vs yellow-top conversion.
6. **Dan's check** (cube charged): Chrome on Android and on the PC. Does it
   connect, show the model, and land on the right step? Does it follow as he
   turns? Record the model name.
7. Housekeeping: move the Round 1, Round 2 and Round 2 fix sections word for
   word into TODO-ARCHIVE.md (per Dan's process; TODO.md has grown past 450
   lines). Update CLAUDE.md, restart `npm run phone`, bump the version text.

### Round 2b — straight-on face scan — status (2026-12-10)
Why: Dan's 2nd real test (dan-02, v2.1, good light, plain background) was
still wrong, and Dan: "part of the problem is that it is so hard to line up."
What went wrong in dan-02 (eye check: same case as dan-01, OLL 23):
- Photo 2's outline drifted to yaw 69° (outside the 35–55° grid) and sampled
  the table; its brown/grey "top" passed the gate (score 0.21 < 0.40) because
  brown counted as "yellow-ish" (hue 35–100, saturation ≥ 0.12).
- Photo 1's top was right (7 yellow, 2 orange), but its side samples sat a row
  too low (elev 0.58 vs 0.32 in photo 2).
- **Why the final colours overrode clear samples:** each top sticker's vote
  was the *product* of both photos' votes, so photo 2's table samples
  out-voted photo 1 (sticker 1: clearly yellow in photo 1, but photo 2 had
  sampled an orange sticker there → fused vote "red"). Then the piece fit
  picked whole pieces to suit those votes, which also turned sticker 6
  (clearly orange) blue. Only 3 stickers were "doubtful" (< 4), so no warning.

All items are **built, not confirmed on device** (headless checks on the PC).

1. **Done.** Straight-on face scan with auto-capture (`src/ui/scanflow.ts`,
   `src/read/grid.ts`, `src/read/scan.ts`): one big dashed square over the live
   camera, nine dots that show the colour each reads, live. It searches
   around the square (size ±25%, position ±22%, tilt about ±10°, slight perspective
   OK) for nine even sticker patches with a clear colour change just outside
   the cube's edge. When the middle is a side still needed and all nine dots
   hold steady for 0.5 s, it captures by itself (buzz + white flash); the
   dots ring green when it's about to. "Take it now" captures by hand. No
   live camera → "Take a photo of this side" per side.
2. **Done.** Order: yellow first ("Tip the cube so the yellow side faces the
   camera, with green at the bottom"), then "Now turn it so green faces you,
   yellow still on top" etc., one line per step with a small picture of the
   side and where yellow/green is. Each side is known by its middle, so any
   order works (orange vs red told apart at the end: whichever way makes a
   real cube, ties → the redder middle is red). If the yellow side was held
   turned, it tries all four turns. No white side needed. Then "Is this your
   cube?" (kept, per the CLAUDE.md rule) → one tap → the step.
3. **Done.** The cube-solving step never overrides a clear sample
   (`src/read/faces.ts`): the screen shows exactly what was read; only unsure
   samples (grey, dark, shiny, far from every middle) are filled in from the
   pieces, with a red ring. If clear samples can't make a real cube: red
   rings on them, "These colours can't all be on a real cube", **the Yes
   button is disabled**, and each side with a ring gets "Scan this side
   again". Never a different cube.
4. **Done.** Colour check (`src/read/classify.ts`), thresholds measured on
   dan-01/dan-02 (numbers in the file): yellow needs hue 40–75 (or 34–40 if
   saturation ≥ 0.85, a deep yellow under a warm lamp) **and** brightness ≥
   0.6 × the brightest sticker on that side — dan-02's brown/grey table
   (hue 22–37 or saturation < 0.10, brightness 109–138 next to 244) is never
   yellow. Colours are matched by hue first (a shine or shadow changes
   strength, not hue), against each side's own middle; a second pass
   re-learns each colour from all clearly read stickers. "Send what the app
   saw" kept: now 5 side pictures + all samples + grid positions (the PC
   saves them as yellow.jpg … red.jpg + reading.json).
   *New scans for measuring: none yet — Dan's first scans will be.*
5. **Done — old two-photo reader deleted** (not kept behind "Pick it
   myself"). Why: it failed on both real tests, the lining-up is the real
   problem, and "Pick it myself" already is the fallback that works; a third
   path would only confuse. It stays in git history (commit 4e4a7a2).
   Tests: `src/read/scan.test.ts` renders straight-on fake faces and prints
   accuracy; dan-01/dan-02 top faces are colour-classifier regression tests
   (`src/read/classify.test.ts`, as numbers — no photos committed).
6. **Done.** Phone server restarted with the new build; home screen says
   **"Version 2.2 — scan one side at a time"**.

**Accuracy (fake straight-on scans, `npm test`, 66 mid-solve cubes per scene;
the test keeps reading frames like the live camera, up to 8 per side):**
| scene | right step | + right, red rings to check | "scan again" | wrong but ringed | confidently wrong | auto-captured |
|---|---|---|---|---|---|---|
| normal | **66/66 (100%)** | 0 | 0 | 0 | **0** | 330/330 |
| dim, warm lamp | 44/66 (67%) | 22 | 0 | 0 | **0** | 330/330 |
| glare (moves when tilted) | 50/66 (76%) | 9 | 6 | 1 | **0** | 326/330 |
| off the guide (size/position/tilt/perspective) | 65/66 (98.5%) | 0 | 1 | 0 | **0** | 330/330 |
| shine that never moves (info) | 1/36 | 8 | 18 | 9 | **0** | 113/180 |
- Empty table: 0/20 captured. Real tops: dan-02 9/9 right; dan-01 (blown-out
  top) 0/9 read, 9/9 unsure, 0 wrong — and its pale middle wouldn't
  auto-capture.
- Browser end-to-end (headless Edge, fake camera video of an OLL 23 cube,
  red shown before orange): normal → all 5 sides auto-captured in 15.5 s, no
  rings, Yes → `/3x3/oll/c/oll-23` ✓; dim → same, 1 red ring ✓.

Known limits: the fake scenes are flat drawings (no 3D edges, real phone
noise, auto-exposure); a shine that never moves mostly ends in "scan
again"; dim light often needs a look at a red ring (usually orange vs red, or
white that looks brown under a warm lamp); the yellow side must be held with
yellow facing the camera (any turn) and the sides with yellow on top.

### For Dan to check (Round 2b)
Phone server is running with the new build. On the iPad or phone (Chrome),
same Wi-Fi: **https://10.0.0.224:5443/** — the home screen should say
**"Version 2.2"** (if not, close the app fully and reopen).
- [ ] 3x3 → "Show me your cube": do the dots follow the cube and show the
      right colours? Does it capture by itself (buzz/flash) when you hold
      still, roughly filling the square?
- [ ] Is lining up easy now? Anything confusing in the words or the little
      pictures?
- [ ] Same cube as dan-01/dan-02 (headlights?): does "Is this your cube?"
      match, and does Yes go to the right step? Red rings: were they on
      stickers that really were hard to see?
- [ ] Whatever happens, tap "Send what the app saw" — it lands in
      test-photos/from-phone/ on the PC (5 side pictures) and gives real
      numbers to tune the colour check.
- [ ] dan-01 / dan-02: was the top really the "headlights" case (OLL 23)?

### Round 2 fix — status (2026-12-09)
Why: Dan's first real export (dim room, lit laptop + keyboard behind a
stickerless cube): the fit chose f=69/59 up and right of the guide, so all 9
top samples were keyboard grey; the align scores were never checked; grey
became white; and the "hold" warning gave the wrong advice.
All items are **built, not confirmed on device** (headless checks on the PC).

**Accuracy now (right step, no warning):**
- **Real photos: 1/1** — dan-01 reads as "top: headlights" (OLL 23), first two
  layers done, both in `npm test` (Node) and in the browser. That answer is
  **Claude's eye check of the photos, not yet confirmed by Dan**:
  `test-photos/dan-01/expected.txt` is left empty for Dan to fill in.
- Fake, `npm test` (360 px): normal **65/66 (98.5%)**, hard **64/66 (97.0%)**
  (was 90.9%), new **desk** scene (dim stickerless cube held close, washed-out
  top, lit laptop + keyboard behind) **35/44 (79.5%)** + 6 more right but
  shown with "check the red rings"; **0 confidently wrong** on normal and desk,
  1 on hard (oll-17). Wrong hold: **18/20 right advice**, 2 "couldn't see
  clearly", 0 wrong advice. Empty desk (no cube): **8/8 "couldn't see clearly"**.
- Fake, browser (480 px, `npm run photos:check`): drawn 30/30, cubing.js 3D
  30/30, desk 26/30 (the other 4 warned), **0 wrong with no warning**.
- Typical fit scores (lower = better; the gate is 0.40): normal median 0.04
  (max 0.19), hard 0.05 (max 0.25), desk 0.23 (max 0.33), dan-01 0.24 / 0.31;
  the old keyboard fit 0.44 / 0.48; empty desks median 0.47.

0. **Done, nothing to commit.** The work in progress (wide search, read.test,
   /save-reading) was already in commit 34c45b0 and pushed; the tree was
   clean. Note: that commit has *one* yaw angle (45°), not three; the
   3-angle grid is added in this fix (35/45/55°).
1. **Done.** test-photos/dan-01 (1.jpg, 2.jpg, the export .json, empty
   expected.txt; gitignored). `npm run photos:decode` turns real pairs into
   raw pixels (1.rgba/2.rgba) so `npm test` reads them too
   (`test/real-photos.test.ts`, skipped when there are none).
2. **Done.** The fit stays near the guide: centre within ±15% of the frame,
   size ±25%, and a penalty for outline area outside the guide (grown 20%).
   Edges are now measured relative to local brightness (`edges.ts`), so a
   dim cube's seams count as much as a lit keyboard's.
3. **Done.** Sticker colours are scored while fitting (`colourScore` in
   `align.ts`): even, coloured (or bright-white) patches are good, grey ones
   cost, the top middle must be yellow-ish (incl. washed-out cream), the top
   mostly yellow-ish, and the side middles green/orange (photo 1) or
   blue/red (photo 2). Each photo keeps its best few fits and the pair whose
   tops (seen in both photos) agree is chosen.
4. **Done.** Gate (`index.ts`): fit score over 0.40, top middle not
   yellow-ish, under 75% of stickers clearly coloured, or side middles that
   can't belong to one cube → "I couldn't see the cube clearly. Fill the
   outline with the cube and try again." — the photos only, no reading. Also
   "check the red rings" now from 4 doubtful stickers (was 5).
5. **Done.** White = bright and colourless compared with the rest of the
   cube and with its own face; a strongly coloured sample can't be white;
   a grey sample is marked doubtful (red ring), never a confident white.
6. **Done.** "Held wrong" only when the middles are clearly seen and fit one
   real cube; it says what it saw and what to do (white/other on top, photos
   swapped, photo 2 not turned, photo 2 only a quarter turn — judged from the
   top pattern — or cube held a quarter off). Shown without a reading.
7. **Done.** Desk / empty-desk / wrong-hold fake pairs in `npm test` (and
   `npm run photos:desk` for the browser); real and fake accuracy printed
   separately. dan-01 gives the correct cube (per the eye check).
8. **Done.** Phone server restarted with the new build (home screen says
   "Version 2.1"). `npm test` now takes ~4 min.

Known limits: one real photo pair so far; desk scene still ~1 in 5 warned
rather than read; reading takes ~1.5 s for both photos on the PC (phone
not measured); if Dan holds the cube wrong *and* the middles are hard to
see, he gets "couldn't see clearly" rather than the hold advice.

### For Dan to check (Round 2 fix) — superseded by Round 2b (the two-photo reader is gone)
Phone server is running with the new build. On the iPad (Chrome), same
Wi-Fi: **https://10.0.0.224:5443/** — the home screen should say
**"Version 2.1"** (if not, close the app fully and reopen).
- [ ] dan-01: was your cube's top the "headlights" case (OLL 23 — two top
      corners showing yellow on the same side, orange side)? If not, tell
      Code the right step (or write it into test-photos/dan-01/expected.txt).
- [ ] Same spot, same light: take the two photos again, cube filling the
      outline. Right step, or "I couldn't see the cube clearly"? Either is
      OK; a confident wrong step is not.
- [ ] Hold it wrong on purpose once (e.g. skip turning it for photo 2):
      does the advice say the right thing?
- [ ] Whatever happens, tap "Send what the app saw" — it lands in
      test-photos/from-phone/ on the PC and becomes a test case.

### Round 2 — status (2026-12-09)
All "done" items are **built, not confirmed on device** (checked only headless
on the PC: unit tests, plus the built app in headless Edge at phone size).

**Read accuracy (right step reached, from photo pair to card):**
- Drawn fake photos, browser end-to-end: **12/12 (100%)**.
- cubing.js 3D renders (a different renderer, real perspective/shading),
  browser end-to-end: **30/30 (100%)**.
- Unit test, 66 fake pairs, normal light: **98.5%** right step (99.9% of
  stickers right); "hard" set (glare spot, tinted light, more tilt, noise):
  **90.9%** right step (98.1% of stickers).
- **Dan's real photos: 0 tested — none yet.** Real-world accuracy is unknown
  until items 6/7; expect it lower than the numbers above.

1. **Done.** "📷 Show me your cube" is now the first 3x3 screen. Live camera
   with a cube outline (top + two sides, faintly coloured yellow / green /
   orange, then blue / red for photo 2) and one round shutter button. If the
   browser won't give the live camera, a "Take photo" button opens the
   camera app instead (the reader then searches a wider area).
2. **Done.** Reader in `src/read/`: fits a camera model to each photo by
   lining the cube's grid lines up with edges and dark seams in the picture
   (`align.ts`, `edges.ts`), samples each sticker, classifies colours
   against this cube's own centres in this light (`colour.ts`; shadow-proof,
   white-balance corrected; a second pass uses every sticker of a colour, so
   a glared centre doesn't spoil it), then fits a real cube piece by piece
   (`fit.ts`), which outvotes single misread stickers. Raw samples, camera
   fits and both photos are kept on the phone with the last reading;
   "Share what the app saw" sends them as a .json file (share sheet, or
   download). Runs in a Web Worker; about 0.4 s per photo on the PC.
3. **Done.** `stage.ts`: cross (bottom-row side stickers vs. centres),
   F2L (finds a gap whose case is in the data and says which colours to
   face: "turn the whole cube so orange faces you and blue is on your
   right"), OLL / PLL (any top turn), "just turn the top once to the left",
   solved, and "a piece is stuck in the wrong gap". Follows the 2-look
   switch. Jumps straight to the existing reminder card, with a green note
   on top showing the cube as read.
4. **Done.** "Is this your cube?": each photo next to the cube as read,
   drawn the same way round. "Yes, that's my cube" / "Fix it" (tap a
   sticker to change its colour; red ring = not sure) / "Take the photos
   again". Plain warnings for "held a different way round" and "I couldn't
   read that well — try more light, or hold it closer".
5. **Done.** Screen titles are plain ("Bottom two rows", "Yellow top",
   "Match the sides"); slot / pair / layer / headlights / OLL / PLL / F2L are
   gone from the main text (kept as small grey labels; OLL shape names like
   "Sune" moved into the label). 2-look switch: "Top in one go / Top in two
   goes". "Pick it myself from pictures" kept. Still not plain: the move
   letters (R U R') under each animation — they are the moves themselves.
6. **Half done.** Fake-photo tests are in `npm test` (`src/read/read.test.ts`)
   and in the browser (`npm run photos:check`, see test-photos/README.md).
   `test-photos/` is gitignored except its README. **Not done: Dan's own
   photos** — none sent yet; drop pairs into test-photos/ (layout in the
   README) and the same check reports their accuracy.
7. **Not done — waiting for Dan** (see "For Dan to check (Round 2)").

Known limits: never tried on a real photo; stickerless GAN look, dim rooms
and busy backgrounds untested; the "held wrong" check only looks for yellow
on top and green on the left; F2L card pictures still use green and orange
even when the note says to face other colours (the note says "match the
shape"); reading speed on a phone not measured.

### For Dan to check (Round 2, item 7)
The phone server is running again with the new build (if not: `npm run
phone`). On the iPad (Chrome) and the Android phone, same Wi-Fi, open
**https://10.0.0.224:5443/** (setup page: http://10.0.0.224:5080/).
- [ ] 3x3 → "Show me your cube": does the live camera show with the outline?
      (If it asks for camera permission, allow it.)
- [ ] Take the two photos of a cube in the middle of a solve, normal room
      light. Does "Is this your cube?" match your cube?
- [ ] "Yes, that's my cube": does it land on the right step?
- [ ] If anything was wrong: tap "Share what the app saw" and send that file
      to Code (it holds both photos and what the app saw in them).
- [ ] Try once in dim light and once with the cube further away.
- [ ] Are all the words on screen clear? Any question you didn't understand?
- [ ] Bonus: put 5–10 photo pairs (any step) into test-photos/ on the PC with
      the step they should show (README there), for a real accuracy number.

### Round 2 — the app reads the cube from photos (3x3) + plain-words pass (planned 2026-12-09)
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
