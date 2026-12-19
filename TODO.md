# Active Development Plan — Cube Solver (renamed from "Where Was I" 2026-12-17)

Goal: Dan is mid-solve on a puzzle, has forgotten a step after a break. He opens
the app on his phone, shows it the puzzle, and it tells him **only the next
step and its algorithm(s)** for *his* method. Not a full solver.




## Round 11 — grouped home screen, 5x5 scan, Yau (versions 4.9 →)
Dan (2026-12-11): "go ahead and do the 5x5 and yau. Also, on the main screen instead of listing every cube, can we group it by type then you drill down to see the options?"
1. [x] Home screen by kind (v4.9): Cubes, Megaminx family, Pyraminx, Square-1 and Square-2; each tile a picture and how many puzzles; tap for the list (`#/g/<id>`, `GROUPS` in `src/data/index.ts`). Back from a puzzle goes to its group; pins and the smart cube are unchanged. Built, not confirmed on device.
2. [x] 5x5 camera scan (v5.0): the 4x4's screens and order (top, front, then turn the cube for right, back, left), 25 dots; pieces fitted (`src/read/facesN.ts`: corners, edge halves, edge middles that can flip, two groups of middles, and the fixed middles as one of the 24 ways of holding it — so it reads right however the cube is held); step (`stageN.ts`): middles, edges, last-edge parity (outer halves swapped), then the 3x3 step (a paired 5x5 has no 3x3 parity). Fake scans (`src/read/scan5.test.ts`): normal 92% right step, glare 79% (+1 ringed), dim 29% (+71% right with red rings), off the guide 33% (+8% ringed, 58% "scan again"); 0 confidently wrong in all four. 6x6/7x7 stay picture-only: they need more edge and middle groups fitted, not done. Built, not confirmed on device.
3. [x] Yau for the 4x4 (v5.1, `yau4()` in `src/data/big.ts`, id "4x4yau"): a Reduction / Yau switch on the 4x4 page (remembered on the device; the Cubes list opens the chosen one; Reduction stays the default). Steps: white and yellow middles, three cross edges (pictures from below), the last four middles (white tipped to the right, z' … z, so Rw moves keep white, yellow and the cross), the last cross edge, the other eight edges (3-2-3; moves that keep the cross), the 3x3 stage from the first two layers, parity. Every alg checked in `src/data/yau.test.ts` to keep what is done. Also fixed the Reduction tip for the last four middles (white and yellow must be left and right, not top and bottom; tested). Built, not confirmed on device.
4. [x] 5x5 Yau (v5.2, Dan picked "Add 5x5 Yau"; `yau(5)`, id "5x5yau"): same switch and steps as the 4x4 Yau, plus the last-edge flip in the edges step; no parity step (a paired 5x5 has none). Every alg checked in `src/data/yau.test.ts` to keep the cross, the middles and the edge middles. The switch now opens the picture list of either method. Built, not confirmed on device.

## Round 10 — Square-1, then Square-2 (versions 4.7, 4.8)
Dan learned the Square-1 from Tingman's "HOW TO SOLVE A SQUARE-1 (Explained As Clearly As Possible!)" (youtu.be/xITr2WFqado; read as text only: its step list and moves). Dan said yes to the Square-2 too.
1. [x] Square-1 simulator `src/cube/sq1.ts` (24 wedges + the middle's flip), tested equal to cubing.js's Square-1 for random legal algs; colours = cubing.js's (red front, so pictures and animation agree). Pictures `src/cube/drawSq1.ts`: top from above, bottom seen through the top (front at the bottom of both), the cut dashed, the middle layer as a bar.
2. [x] Square-1 steps (v4.7, `src/data/sq1.ts`): cube shape (five star cases, scallop/scallop, barrel/barrel, kite/kite; grey shape-only pictures), yellow corners up (two cases; the video does this by feel, moves from `scripts/sq1-search.ts`), yellow edges up (EO swap, M2), corners into place (5 cases), edges into place (the "magical" adj/adj alg), parity (the long alg), middle layer (equator flip). Every move list checked in `src/data/sq1.test.ts`. Fixed from the video's list: Adj/diag needs a last "/", the equator flip has no last "/", Adj/solved and Diag/solved end with (3,0). Star moves are ours (shortest found), not the video's. The optional mid-solve parity alg isn't used (it doesn't end in a cube shape as listed). Built, not confirmed on device.
3. [x] Square-2 (v4.8, `src/data/sq2.ts`): from Jaap's Puzzle Page (text): every corner cut in half, 12 thin pieces per layer, middle like the Square-1, "/" always possible. Our simulator = the Square-1's without the corner rule (`applySq2`). Method is ours (Dan hasn't said his): put the corner halves together (three moves, each a pure 3-cycle found by `scripts/sq2-search.ts`: top piece down, bottom piece up, three on top), then the Square-1's steps (on paired halves every Square-1 move does the same; tested). No animation: moves as text with a note. Every alg checked on our simulator (`src/data/sq2.test.ts`). Built, not confirmed on device.

## Round 9 — megaminx family (3 → 4 → 5 → 6 → 7 layers; versions 4.1 →)
Dan's list "3, 4, 5, 6, 7" is his megaminx family: Megaminx, Master Kilominx, Gigaminx, Elite Kilominx, Teraminx. He learned from J Perm's "How to Solve a Megaminx! [Beginner Tutorial]" (youtu.be/oVRooYDvRqg; the playlist link he gave doesn't open).
1. [x] Megaminx (v4.1, `src/data/megaminx.ts`): white star, white corners, 2nd-layer edges, next corners, next edges, upper corners, upper edges, grey star, grey edges (Sune / Anti-Sune), grey corners in place (3-cycle), grey corners turned (R' FR' R FR ×2 / ×4). Simulator `src/cube/minx.ts` = cubing.js's own pieces and moves (generated by `scripts/gen-minx.mjs`, test against cubing.js); pictures = cubing.js's flat net. Algs from `scripts/minx-search.ts`. Built, not confirmed on device; the step order is from memory of the video (no transcript), so ask Dan.
2. [x] Gigaminx first (v4.2, `src/data/minxN.ts`): it is a named cubing.js puzzle, so the simulator is exact. Reduction: star centres (2R U 2R' U', may mix later pieces), centres between the points (8-move commutator, pure), pair the edges (wing 3-cycle U F U' 2F U F' U' 2F', pure), then "Solve it like a megaminx" (link). Test: simulator = cubing.js; each alg moves 3 pieces of its kind; any setup turns reach every piece. Built, not confirmed on device.
3. [x] Teraminx (v4.3): cubing.js puzzle-geometry "d f 0.64 f 0.76 f 0.88" for both our simulator and the animation (tested equal). Six centre groups (the first two with 4-move commutators that may mix later groups, the rest pure 8-move ones), inner then outer edge pairing (pure wing 3-cycles), then like a megaminx (outer 3 layers together). Group names are just numbers; the pictures show which pieces. Built, not confirmed on device.
v4.6: pyraminx pictures draw the four sides apart with a dark outline (Dan: "there are more layers on the ones shown" — the joined net looked like one big pyraminx: the 3-layer net is a 6-row triangle). Counts were right: 9 and 25 per side (tested, pictures and animation).
v4.4: fixed the "Solve it like a megaminx" tip on the Gigaminx/Teraminx: turn only the OUTER layer (an inner layer breaks the centres; tested). It wrongly said to turn 2–3 layers together.
4. [x] Master Kilominx (4) and Elite Kilominx (6), v4.5. From Dan's photos (fixed middle cap; cap + ring of 5 + 5 star points; 4 / 6 stickers along an edge): modelled as the Gigaminx / Teraminx without the middle piece of each edge (`scripts/gen-minx.mjs` drops that orbit, like cubing.js's Kilominx is its Megaminx without edges; the animation hides those pieces with a stickering mask). A deep cut through the middle ("d f 0 f x") was tried and rejected: its caps move. Same centre and edge moves as Giga/Tera; new last step "Two edges swapped" (parity: without edge middles the edge pairs can end in an odd swap). Swap algs built from the wing 3-cycle by BFS over setups (28 moves; Elite 44 with 2nd+3rd layers together), tested pure. Built, not confirmed on device; geometry matches the photos' piece counts but the real puzzles' cuts aren't verified.

**v4.0 (2026-12-11): Dan only owns the 3- and 5-layer pyraminx** (the 3–7 list was his megaminx family). The 4-, 6- and 7-layer are built but hidden — Dan doesn't own these (`HIDDEN` in `src/data/index.ts`; code, tests and links kept).

## Round 8 — bigger pyraminxes, one at a time (4 → 5 → 6 → 7 layers; versions 3.6 →)
Each one its own version, pushed to main. Method: our own, made only of moves that touch just one step's pieces ("commutators", found with `scripts/pyra-search.ts`, all checked in `src/data/pyraN.test.ts`); order after Dan's 5-layer videos where possible.
1. [x] 4 layers (v3.6, `src/data/pyraN.ts`): tips (1U), middles (1-2U), centres (3U / 3U', two pairs 3U 3L'), inner edges (two 3-cycles + a 2-flip, 15 moves), outer edges (4-move 3-cycles, e.g. 2U 3L 2U' 3L'). Animation: cubing.js puzzle-geometry with our layer cuts; its move names (1U, 2U, 1-2U) are the same as ours and were checked against our simulator. Every case is reachable (checked: the inner-edge moves reach all 11 520 inner-edge states).
2. [x] 5 layers (v3.7): middles, side centres (4U), then the videos' order: inner edges (3U 3L 3U' 3L', 2-flip 8 moves), outer edges (2U 4L 2U' 4L'), 2nd-layer edges (3U 4L 3U' 4L'), centres (8-move 3-cycles), tips last. Middles and side centres come first because they decide each side's colour and only whole inner layers move the side centres. Checked: every alg touches only its step's pieces, and with outer-layer setups the 3-cycles reach every piece of their kind.
3. [x] 6 layers (v3.8): same order as the 5-layer, built from a small table in `pyraN.ts` (BIG[6]): one 3-cycle per group of pieces (+ its undo), the middle 2nd-layer edges also "Two flipped (looks like parity)". No real parity on pyraminxes: every turn is a 3-cycle, so pieces only ever need 3-cycles and 2-flips. A test checks each group of pieces is reachable with these moves plus outer-layer setups (and fails if a group is left out).
4. [x] 7 layers (v3.9): same order, from BIG[7] in `pyraN.ts`: middles, side centres (5U), edges (inner 4477 with a pure 2-flip, middle 3577, outer 2677), 2nd-layer edges, five groups of centres (the 24 "between" centres are two separate groups, each with its own move list). Same tests as the 6-layer.

## Round 7 — Pyraminx (version 3.5, 2026-12-11)
Dan has pyraminxes with 3, 4, 5 and 7 layers per edge ("i have 3,4,5, and 7 edges/layers"). He learned from Brent Richter's series "Yuxin 5x5 Pyraminx Tips Tutorial" (part 1: https://www.youtube.com/watch?v=-NWxjFEHvQk). The titles (read from YouTube; no transcript) give that method's order for the 5-layer (Professor) Pyraminx: 1 inner edges, 2 outer edges, 3 second-layer inner edges, 4 orienting the edge corners, 5 other cases, 6 rotating the top corners, 7–12 and 14 the centres (lining up, swapping the last one, a centre-edge parity case), 13 another case.
1. [x] Our own pyraminx sticker simulator, any number of layers (`src/cube/pyra.ts`, pictures `drawP.ts`). Its turns were checked against the cubing.js animation (U, U', R, L, B pictures); tests in `src/data/pyraminx.test.ts`.
2. [x] 3-layer Pyraminx (`src/data/pyraminx.ts`): tips, middles (the 3-colour pieces under the tips), bottom layer (yellow side + its edges), last 3 edges; pictures, plain words, names where standard. Method: the common beginner layer-first method — **a guess**: Dan's videos are for the 5-layer one. Algs found by a shortest-move search in our simulator, plus the well-known Flip (R' L R L' U L' U' L) and Sledge (R' L R L'). Last edges: 5 cases, which the test shows is every case. Names "Three round", "Round and flipped" are ours.
3. [x] Picture-picking; Pyraminx on the home screen. Camera scan: not this round (triangles need a new grid finder).
4. [ ] **Not this round** — 4-layer (Master), 5-layer (Professor), 6- and 7-layer (Dan has all of them): if cubing.js can animate them and the simulator can check the algs, a reduction-style path (centres → edges → solve as a pyraminx); otherwise Next Steps, with why. Found: cubing.js can draw the 4-layer ("master pyraminx") and 5-layer ("professor pyraminx") through its experimental puzzle-geometry, and 6/7 layers can be described the same way; our simulator already turns 4–7 layers (tested). Missing: matching puzzle-geometry's move names to ours for the animations, and the steps/algs for the bigger ones (Dan's 5-layer series order is above; its moves aren't readable without the videos). Proposed as the next round: 4-layer first.
5. [x] Tests, version 3.5, notes, pushed to main (Pages).

### For Dan to check (Round 7)
1. Home screen (Version 3.5): Pyraminx tile. Do the steps (tips, middles, yellow bottom, last three edges) match how you solve it?
2. Do the flat pictures make sense (front in the middle, left and right sides beside it, bottom below)?
Built, not confirmed on device.

## Round 6 — big cubes: 4x4 first, then 5x5–7x7 (version 3.2, 2026-12-11)
Dan: "ok next". Method: **reduction** (centres → pair the edges → solve as a 3x3 with his CFOP) — the coordinator is confirming with Dan; if he says Yau, the data changes. Items:
1. [x] Our own sticker simulator for 4x4–7x7 (`src/cube/simN.ts`, SiGN notation: R, Rw, 3Rw, 2R inner slice, x y z; lower-case r/l… not used). As a 3x3 it agrees with the 3x3 simulator.
2. [x] 4x4 data (`src/data/cube4.ts`): centres (tips + bar-insert pictures), pair the edges (slice–flip–slice, flip a pair, last two edges), "now solve it like a 3x3" (link to the 3x3 steps), parity with big names: OLL parity (one flipped edge) and PLL parity (two edges swapped), with how to spot each.
3. [x] 5x5, 6x6, 7x7 data (`src/data/big.ts`, one recipe for all sizes). Checked by the simulator (`src/data/big.test.ts`): the parity algs change only the one or two top edges; edge pairing never breaks the middles. Findings: the common long OLL parity alg (Rw U2 x Rw U2 …) keeps the first two layers but also changes the top, so it's the second choice; the pure one (2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2) is shown first. PLL parity "2R2 U2 2R2 Uw2 2R2 Uw2" leaves the top a half turn off; shown with the U2. 6x6: OLL parity on both edge rings, PLL parity only on the inner ring (the outer-ring version I tried moved the middles, so it's left out and the card says so). 5x5/7x7: last-edge parity (one or both rings on the 7x7).
4. [x] Pictures for big cubes (any size) and picture-picking for each, plain words, big names, named chunks.
5. [x] Camera scan for the 4x4 (Round 6b, v3.3; Dan: "i do it the first way but interested in yau" — reduction confirmed; 2x2 scan: Dan tested on his real cube before 2026-12-11, OK). Same screens as the 2x2 (`src/ui/scanflow2.ts`, now for both), 16 dots, sides by order. `src/read/facesN.ts` fits 8 corners, 24 edge halves (each can sit only one way round in a place) and 24 middles; `src/read/stageN.ts` says middles / pair edges / OLL parity / PLL parity, or the 3x3 step (same finder as the 3x3). Fake scans (`src/read/scanN.test.ts`, 31 cubes each): normal 100% right; dim 39% right + 58% right with red rings; glare 94% + 3% ringed, 1 wrong but ringed; off the guide 90% + 10% "scan again"; 0 confidently wrong anywhere; empty table never captured. Browser check with a fake camera: OLL parity found. A shiny yellow that reads white is never trusted on the 4x4 (its middles can't catch it). 5x5+ scan: not built — the grid takes any size, but the piece-fitting and step finder are 4x4-only for now.
6. [x] Tests, big cubes on the home screen, version 3.2, notes, pushed to main (Pages).

### Round 6c (v3.4, 2026-12-11) — parity on the 3x3 pages
Dan, on his 4x4 at "Match the sides": "This misses my scenario… Corners are correct", then "Blue corners green center, red corners orange center, green corners red centers, orange corners blue center" (all four edges wrong, criss-cross: a PLL parity case).
- [x] After "Solve it like a 3x3" on a big cube, the 3x3 yellow-top and match-the-sides pages also show that cube's parity pictures ("None of these? On a 4x4…"), with "I'm on a 3x3" to hide them. On a plain 3x3: a small "None of these match?" line with a link to the 4x4 parity pictures.
- [x] 4x4 PLL parity: every way the top edges can be wrong with corners done (up to turning the whole cube): across, next to each other, criss-cross (Dan's), one step round (both ways). Each = PLL parity + a 3x3 U-perm (or two). Checked sticker by sticker; Dan's exact case is a test.
- [x] Parity tip: "If no picture matches: put two wrong edges at the front and back, do PLL parity, then look again."
- [x] Named chunks "PLL parity", "OLL parity", "Ua-perm".
- Not done: the 4x4 camera scan still sends every PLL parity case to the "across" card (the rule above still works from there).

### For Dan to check (Round 6)
1. Home screen (Version 3.2): 4x4, 5x5, 6x6, 7x7 tiles. Open the 4x4: do the four pictures (middles, edges, 3x3 stage, parity) make sense?
2. OLL parity and PLL parity cards: does the picture look like what you see when parity happens? Are these the algs you use?
3. 4x4 camera scan (v3.3): "Show me your cube" on the 4x4 page, white side on the bottom, same order as the 2x2. Does it find the right step (middles, edges, parity, or the 3x3 step)?
Built, not confirmed on device.

## Round 5 — the 2x2, properly (version 3.1, 2026-12-10)
Dan confirmed his 2x2 method: "white layer first", then the top. Items:
1. [x] Data (`src/data/cube2.ts`): method marked confirmed. White layer: 5 pictures of the front-right white corner (on top, white facing right / you / up; in its gap twisted two ways), each "repeat the Sexy move" (×1–×5, shown as "Sexy move ×5") plus a short way; tips under the pictures. Yellow top: the 7 cases with big nicknames (Sune, Anti-Sune, H, Pi, U/headlights, T, L/bowtie). Top corners: adjacent / diagonal swap. Named chunks as on the 3x3.
2. [x] Camera scan (`src/ui/scanflow2.ts`, `src/read/faces2.ts`, `scan2.ts`, `stage2.ts`): 4 dots, auto-capture. No middles on a 2x2, so the sides are known by order: top (side facing you at the bottom of the square), front, then turn the whole cube a quarter to the left for right, back, left. Colours: each sticker named by its own look, orange/red split by hue, then the 3x3 classifier with those as references; corners fitted (every corner once, twists add up). The step is found whichever way the cube is held (all 24 holds). "Is this your cube?" with tap-to-fix, red rings, rescan a side; never a different cube.
3. [x] "Pick it myself" for the 2x2 (`#/2x2/pick`), plain words, same as the 3x3.
4. [x] Tests: `src/read/scan2.test.ts` fake 2x2 scans — normal 100% right, dim 80% + 20% right with red rings, glare 85% + 10% ringed + 1 "scan again", off the guide 100%; 0 confidently wrong; empty table never captures. Every case found in all 24 holds; every white-layer alg checked by the simulator. Browser end-to-end with a fake camera (`npm run scan:video -- test-photos/scan-video normal 2x2`, then `npm run scan:check -- test-photos/scan-video/normal-2x2.y4m`): Anti-Sune found.
5. [x] Version 3.1, pushed to main (Pages).

### For Dan to check (Round 5)
1. Open https://danemoll-jpg.github.io/cube-solver/ (home says "Version 3.1"), tap the 2x2, "Show me your cube": top, front, then turn the whole cube left three times.
2. Does "Is this your cube?" match? Tap "Send what the app saw" if not.
3. Try a white corner on top: does the picture and "Sexy move ×N" match what drops it in?
Built, not confirmed on device.

## Round 4 — online (GitHub Pages), version 3.0 (2026-12-10)
Dan said "sounds good" to: push 2.9, put the app online, then a 2x2 round (not started).
- [x] Workflow `.github/workflows/pages.yml`: on every push to main → quick tests (cube, data, smart) → build → publish dist/ to https://danemoll-jpg.github.io/cube-solver/. Pages turned on (source: GitHub Actions).
- [x] Only dist/ is published (app code, icons, service worker); test-photos/, .certs/, logs are gitignored and never in dist.
- [x] "Send what the cube says" / "Share what the app saw": from the PC (npm run phone) still posts to the PC; online it opens the phone's share sheet with the file, else downloads it (`src/ui/send.ts`).
- [x] Relative paths ("./") so the same build works at / (phone server) and /cube-solver/ (Pages); hash routes, so no 404s.

### For Dan to check (Round 4)
1. Android Chrome: open https://danemoll-jpg.github.io/cube-solver/ (home says "Version 3.0"), menu → Add to Home screen, open it from there, connect the cube.
2. iPad: same link, Share → Add to Home Screen (no smart cube on the iPad: no Bluetooth in browsers there).
3. Turn Wi-Fi off once it's loaded: the app should still open.
Built, not confirmed on device.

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
* **Round 3 build (Code, 2026-12-10) — items 1–5 and 7 done: "Connect my
  smart cube" (GAN over Bluetooth), follows the cube live. Built, not
  confirmed on device; item 6 waiting for Dan (charged cube).** Status per
  item under "Round 3 — status".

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

### Round 3 — GAN smart cube over Bluetooth (planned 2026-12-10; built 2026-12-10, see status below)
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

### Round 3 — status (2026-12-10)
All "done" items are **built, not confirmed on device**: checked only
headless on the PC with a fake cube (no real Bluetooth device was touched).
Home screen says **"Version 2.3 — smart cube"**.

1. **Done.** gan-web-bluetooth **3.0.2** (afedotov, **MIT**), pinned; it
   brings rxjs 7 and aes-js. Loaded only when Dan taps Connect (its own
   chunk, precached for offline). Recorded in CLAUDE.md.
2. **Done.** 3x3 start screen: "🔗 Connect my smart cube" under "Show me your
   cube", only where `navigator.bluetooth` exists. Elsewhere (iPad, Safari,
   Firefox) one plain line: "Smart cube works in Chrome on Android or your
   PC." (Headless check with Bluetooth removed: line shown, no button.)
3. **Done** (`src/ui/smart.ts`, screen `#/3x3/smart`). Chrome's own cube
   list (names starting GAN / MG / AiCube). The cube's code (MAC address):
   first a code saved on this device for that cube, then the library tries
   to read it by itself (watchAdvertisements, up to 10 s — in Chrome this
   usually needs the flag "Web Bluetooth new permissions backend"), then it
   **asks Dan once** in plain words with "Where do I find the code?" (Chrome's
   chrome://bluetooth-internals → Devices → Start scan → Address; the GAN
   app; or the flag), checks it's 12 hex digits, and saves it per cube.
   Shows the model (from the cube) and battery (asked every minute) in a
   strip on every 3x3 screen. Disconnect → "The smart cube disconnected" +
   "Connect again" (Chrome needs a tap and its list again; the code is
   remembered). Plain errors: no cube picked, Bluetooth off, not allowed,
   no code, not a GAN cube, "Is the cube switched on and charged? Give it a
   twist to wake it", and "connected but the cube isn't sending its colours"
   (likely a wrong code → "Type the cube's code again").
   *Not done:* reconnecting without Chrome's list (needs
   `navigator.bluetooth.getDevices()`, still behind a Chrome flag).
4. **Done** (`src/smart/facelets.ts`, `follow.ts`). The cube's 54-letter
   string (white top, red right) becomes the app's cube (yellow top, orange
   right: z2, white↔yellow, red↔orange); turns are followed move by move
   and re-checked against the cube's own string once the cube is still.
   Uses the same step finder as the face scan (`findStep`), so 2-look
   mode works too. No "Is this your cube?" (the state is exact). Follows
   live: **0.7 s after the last turn** the step updates (so it never jumps
   mid-alg); the note says "From your cube: …". **"Pause following"** in the
   strip; while paused it says "Paused — your cube has moved on", and
   "Follow again" catches up. Extra: "The app says the wrong step? → My cube
   is solved right now" tells the cube to remember solved (GAN cubes can lose
   track if turned while off).
5. **Done.** Fake cube (`FakeCube` in `src/smart/link.ts`; in the app with
   URL `?fakecube=<54 letters>`, or `?fakecube=silent` for a cube with the
   wrong code). `src/smart/smart.test.ts` (12 tests): matches the library's
   own example string (F R), round trips, refuses impossible strings,
   white-top vs yellow-top (turning the cube's white face breaks the cross;
   its yellow face = "just turn the top"), **every OLL (57) and PLL (21)
   case × 4 top turns, full and 2-look**, 127 mid-solve cubes incl. F2L,
   solved, scrambled — all the same step as the face scan; moves followed
   exactly; an OLL and every face-turn-only PLL alg played through end in
   the next step / solved. Browser end-to-end `npm run smart:check`
   (headless Edge, fake cube): **18/18** — connect → OLL card, model +
   battery shown, alg → PLL/solved, no jump mid-alg, back again, pause
   holds + catches up, disconnect + reconnect, code asked / bad code
   refused / wrong code → plain error, no-Bluetooth line, solved screen.
   Full `npm test` 36/36; face scan end-to-end still right (oll-23);
   offline check OK.
6. **Not done — waiting for Dan** (needs the charged cube and a real
   Bluetooth connection; Code doesn't connect to real devices). See "For Dan
   to check (Round 3)".
7. **Done.** Round 1, Round 2 and Round 2 fix sections moved word for word to
   **TODO-ARCHIVE.md**. CLAUDE.md updated, version text "2.3", phone server
   restarted with the new build.

Version 2.9 (2026-12-10, Dan: "I just think I should be able to see the cube as is"; pattern detection declined): while the smart cube is connected, "Your cube now" under the strip on every 3x3 page shows the real cube live — 3D (front + back from below, all six sides) or a flat net, or hidden; redrawn on each turn (own SVGs, no 3D player). Dan's 21:21 report was a checkerboard pattern, followed exactly.

Version 2.8 (2026-12-10, Dan: "can we show the name of the move… the actual name of the set of moves (ie sexy move)"): trigger names in `src/data/triggers.ts` (Sexy move, Sledgehammer, Sune… — unsure names marked there); every card shows its moves as named chunks and the case nickname big (number small); with the smart cube the strip says "Now: Sexy move (2 of 2) · next: U'" and the chunk is highlighted. 103 of 144 algs have a named chunk. Not done: a separate big "next move" box with plain-word directions (superseded by Dan's correction).

Version 2.7 (2026-12-10, from Dan's two "Send what the cube says" files, GANi4_B05F, Gen4): the cube and the app were both right — his R (the cube's L) is the first turn of OLL 35 and really lifts a white-cross edge, so the step finder said "White cross" mid-alg. Now, while the cube is partway through the card's moves (after any top turns to line up), the app stays on the card and the strip says "Doing the moves (k of n)"; regression test built from the real strings. Also: the GAN i4 sends its full string about once a second, and every turn is confirmed by it.

Version 2.6 (2026-12-10, after Dan: "this button isn't there"): the strip on every 3x3 page now has "Send what the cube says · More" (before, More only showed while connecting).

Version 2.5 (2026-12-10, after Dan: right step on connecting (OLL 35), one turn later "White cross" and it stayed wrong): turn maths checked against the library (all 12 turns from OLL 35 match, "D" = his yellow top keeps the top step); cause not proven on the PC — likely a turn counted twice (GAN cubes can send the new string before the turn's own message) plus no fresh string after; now turns carry the cube's change number and are never applied twice, and after the cube goes still the app asks for the cube's own string and waits for it (asks twice, then uses the followed turns) before changing the step; "Send what the cube says" now includes every event, asks/answers and any disagreement. Browser check 25/25.

Version 2.4 (2026-12-10, after Dan: cube solved but the app showed it scrambled): the conversion is now also checked against gan-web-bluetooth's own facelet function on 200 random turn sequences (all match, so the cube itself had most likely lost track); "My cube is solved — reset it" is now in the smart-cube strip on every 3x3 screen (with "Cube looks scrambled? If it's actually solved, tap this:" right after connecting) and on the Smart cube screen; new "Send what the cube says" (raw strings, model, protocol Gen2/3/4, last 50 turns → test-photos/from-phone/). Browser check 22/22.

Fix (2026-12-10, after Dan: "Link is not working for my android"): the setup page at :5080 linked to the Tailscale address (100.x); it now links to the address it was opened on (home Wi-Fi 10.0.0.224 first in the console too).

Known limits: only the fake cube has been tested; which GAN model Dan has is
unknown (Gen2/3/4 are supported by the library; older GAN 356i "v1" cubes
are not); the code question may be needed in Chrome without the flag; the
picture of the cube's state is always drawn yellow-top, whichever way Dan
holds the cube (the F2L note says which colours to put in front/right).

### For Dan to check (Round 3)
Charge the GAN cube first. Use **Chrome on the Android phone**, then
**Chrome on the PC** (not the iPad: no browser there can use Bluetooth).
Phone: same Wi-Fi, **https://10.0.0.224:5443/** — the home screen should
say **"Version 2.3 — smart cube"** (if not, close the app fully and reopen).
PC: open the same address in Chrome on the PC (if Chrome warns about the
certificate, install it from the setup page http://10.0.0.224:5080, as on the phone).
- [ ] 3x3 → "🔗 Connect my smart cube" → does Chrome's list show your cube?
      Pick it. Did it connect by itself, or ask for the cube's code? If it
      asked: could you find the code with "Where do I find the code?"
- [ ] Once connected: what model name and battery does the strip show?
      **Tell Code the model name** (also the Bluetooth name under it).
- [ ] Mid-solve: does it land on the right step without any questions?
- [ ] Turn the cube through an alg: does the step change by itself when you
      stop (e.g. yellow top done → "every side matches" card)? Too fast or
      too slow?
- [ ] "Pause following": does the screen stay put while you turn? "Follow
      again" catches up?
- [ ] Switch the cube off (or walk away): does it say it disconnected, and
      does "Connect again" work?
- [ ] On the iPad: the 3x3 screen should just say "Smart cube works in
      Chrome on Android or your PC."
- [ ] If the step is wrong but the cube is really solved: "The app says the
      wrong step? → My cube is solved right now" — does that fix it?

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

### Older rounds
Round 1, Round 2 and Round 2 fix (status, "For Dan to check" lists, original briefs) are in **TODO-ARCHIVE.md**, word for word.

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

## Round 12 — pick the step by picture (v5.3)
Dan, 2026-12-11: "little complicated to decide where we are based on the descriptions. Would like to set up pics".
- [x] Every "where are you?" list (all cubes incl. Reduction/Yau, megaminx family, pyraminxes, Square-1/2) now shows each step as a big picture of the puzzle with only what is already done in colour and the rest grey; the text is a short "Next: …" under it. Cubes get two views (from above and from below, so the white side shows). One line at the top explains coloured = done, grey = not done yet.
- [x] What counts as done per step lives in `src/data/progress.ts` (one table; bigger megaminxes and pyraminxes worked out from their steps). Kept as example pictures (the shape matters, or "everything done but…"): Square-1 shape, Square-2 corner halves, big-cube / kilominx / Square-1 parity, megaminx "turn the grey corners".
- [x] Checked on the simulators (`src/data/progress.test.ts`): a step's own moves never change anything its picture shows as done, and each step shows at least as much done as the one before.
- Built, not confirmed on device.


## Round 13 — photo scans for every puzzle (v5.4 on)
Dan, 2026-12-11: "well specifically I meant to be able to take the pic", then "doesnt matter just do them all in any order".
Same style as the cube scans: one side at a time, straight on, an outline with live dots, auto-capture, then "Is this your puzzle?" with red rings and tap-to-fix (never a different puzzle), then the step.
- [x] **Pyraminx (3 layers), v5.4.** Four sides by order: front (tip up), a third to the left twice, then tipped back so the bottom faces the camera, pointing down. Pieces fitted (tips and the pieces under them turn in place; edges swap and flip), held any of the 12 ways. Steps: tips → middles → bottom → last edges → solved. Generic code for any shape of side: `src/read/shapes.ts` (finder), `src/ui/scanflowX.ts` (screens), `src/ui/scanDefs.ts` (per puzzle), `src/read/pyraScan.ts` (pyraminx, any layers). Fake photos (`src/read/scanP.test.ts`, 42 pyraminxes per scene): normal 100% right step; dim 97.6% (1 "scan again"); glare 2.4% + 92.9% right with red rings (shine makes stickers unsure); off the guide 64.3% + 1 ringed, 14 "scan again"; **0 confidently wrong anywhere**; empty table never taken. Browser check with a fake camera (`scripts/make-shape-video.ts` + `npm run scan:check -- test-photos/scan-video/pyraminx-normal.y4m`): normal and dim → right step; a shine that never moves isn't taken ("Take it now" is there); a side shown far off the outline is skipped and the next side taken in its place → red rings, Yes disabled. Built, not confirmed on device.
- [x] **5-layer pyraminx, v5.5.** Same four sides (25 stickers each). Step finder for the bigger pyraminxes (`findStepPN`): each side's colour from its three-colour middles, then the first step whose pieces are wrong (every alg in the data file lands on its own step, held any of 12 ways). The dot search got faster (one thing at a time from the best few starts, ~5x) and now also lines up on the dark lines between stickers. Fake photos (26 per scene): normal 100% right step; dim 73% (the rest "scan again"); glare 38% (the rest: a shine stops the auto-take, "Take it now" is there); off the guide 12% (the rest not taken: it says "Fill the outline"); **0 confidently wrong**. 3-layer after the same change: normal, dim and off-guide 100%. Browser fake camera: normal → right step; dim: one side never taken in a minute (safe, but dim light is the weak spot). Built, not confirmed on device.
- [x] **6x6 and 7x7, v5.6.** Same screens and code as the 4x4/5x5 (36 / 49 dots per side, sides by order). Inner wings fitted with every inner layer's turns; 7x7 last-edge parity tells outer halves from inner halves. The grid search for these two looks around the best few starts, stays near the outline's size and needs every side of the square to show the cube's edge (a grid one row off fooled it before). Fake photos (16 / 15 cubes per scene): 6x6 normal 100%, glare 100%, dim 6% + 88% right with red rings, off the guide 12% + 6 ringed, 8 "scan again"; 7x7 normal 100%, glare 80% + 2 ringed, dim 10 of 15 right with red rings, 4 "scan again", off the guide mostly "scan again"; **0 confidently wrong**. Not checked in a browser with a fake camera video. Built, not confirmed on device.
- [x] **Megaminx, v5.7.** 12 photos: the grey side from above (side facing you at the bottom), the five sides round it turning a fifth to the left (grey at the top), then turned over: the white side from above and its five sides the same way. Which side faced you after turning it over is worked out (all five ways fitted; if two ways fit almost equally and give different puzzles, every white-half sticker is ringed). No colour scheme assumed: each side's fixed middle is that side's colour reference. Pieces fitted (corners 3 ways, edges 2), step from the simulator's step of each wrong piece, grey face split into star / edges in place / corners in place / corners turned (any turn of the top). Generic over the family's geometry (`src/read/minxScan.ts`). Fake photos with cubing.js's 12 colours (`src/read/scanM.test.ts`, 21 per scene): normal 62% right step + 6 right with red rings, 2 "scan again"; dim 1 + 14 ringed right, 6 "scan again"; glare: a shine stops the auto-take (18 not taken); off the guide 48% + 8 ringed, 3 "scan again"; **0 confidently wrong**; empty table never taken. Browser fake camera (12 sides): right step, 2 red rings. Built, not confirmed on device.
- [x] **Gigaminx, Teraminx, Master and Elite Kilominx, v5.8.** Same 12 photos as the megaminx but held white on top (as cubing.js starts them). The step: each step's kind of piece in order (middles by their side's colour, edge pieces by matching the rest of their edge), then "solve it like a megaminx"; kilominx parity = whole edges swapped an odd number of times. Colours: each photo's exposure is worked out from its clearly coloured stickers, so white and grey (which differ only in brightness) are told apart and a photo whose brightest sticker is grey doesn't turn grey white (this also helped the megaminx: normal 71%, off the guide 81%). Many small stickers: a finer search and a bigger picture (280/360 px). Fake photos (`src/read/scanMN.test.ts`, 5–11 per puzzle per scene) — normal: Gigaminx 4/5 + 1 ringed right; Master Kilominx 4/6 + 2; Teraminx 5/10 + 4, 1 wrong but ringed; Elite Kilominx 6/11 + 2, 1 "scan again", 2 not taken. Dim: mostly right with red rings or "scan again". Glare and off the guide: the Teraminx/Elite mostly won't take the picture (a blurry or shiny picture of 60 tiny stickers is refused, not guessed). **0 confidently wrong everywhere.** Browser fake camera (Teraminx, 12 sides): right step, 3 red rings; with a blurred picture it wasn't taken. Built, not confirmed on device.
- [x] **Square-1, v5.9** (`src/read/sq1Scan.ts`). Cube shape only (before that: pick the step by picture): every corner and edge sits at a fixed spot. Six photos: the top (side facing you at the bottom of the picture), the four sides turning a quarter left, then the bottom (tipped backwards). The bottom is needed: with both edges of one colour in the bottom layer, only it says which is the yellow one. How it's held (as told, turned half round, tipped over, or both) is fitted; the middle layer's left half, which never turns over, tells them apart. Pieces fitted (corners by their two side colours in order, edges), step: corner colours → edge colours → corners in place (any quarter turns of the layers) → edges → parity (odd edge swap) → middle. Fake photos (`src/read/scanSq.test.ts`, 19 per scene, any hold): normal 100%; dim 53% + 9 right with red rings; glare 58%, 8 not taken; off the guide 100%; **0 confidently wrong**; empty table never taken. Browser fake camera: right step, no rings. Built, not confirmed on device.
- [x] **Square-1 shape map, v6.0** (Dan 2026-12-12: the old first step was very hard to understand; he sent a shape-map chart). Our own map, worked out from the shape alone (`src/cube/sq1shapes.ts`): all 170 top/bottom shape pairs, at most 7 slices from a cube. "Get it into a cube" now asks how many corners are on top, then (if there are many) which top layer, then shows the matching pairs coloured by slices to go, mirror twins side by side. Tap one: your shape → the same shape lined up with the red cut line → after the slice, with Next until it's a cube, then on to the colours (`src/ui/sq1map.ts`). Every arrow checked on the simulator (`src/cube/sq1shapes.test.ts`). Built, not confirmed on device.
- [x] **Square-1 shape map fixes, v6.1** (Dan 2026-12-12: "they seem to not come out as expected", photos of one step). Checked his case: square top, 4 corners in a row below → the app's slice gives 5 corners / 3 corners, which is exactly what his puzzle did, so the moves were right but the pictures were hard to match: "after the slice" was drawn turned round, the bottom was drawn as if seen through the top, nothing said which side faces you or how far to turn. Now: the bottom is drawn as you see it tipped backwards; the half that turns over is shaded; "Your shape → Line it up → After the slice" are drawn exactly as the puzzle sits; turns in clicks (30°) with (a,b); "after the slice: X corners on top, Y below"; cubing.js animation of the line-up and slice. Every shape and arrow cross-checked against cubing.js's own Square-1 (`src/cube/sq1shapes.test.ts`). Built, not confirmed on device.
- [x] **Photos take themselves, every puzzle, v6.2** (Dan 2026-12-12: "can it do an auto-pic every time", he had to tap for the pyraminx). Cause (found on new lifelike pictures, no real photo to check against): every sticker had to be perfect in every frame, so one shiny sticker blocked the photo for as long as it was there; also the 4x4/5x5 dots settled a row off in about half of them. Now one shared rule for all scanners, better line-up of the cube dots, a green outline that fills, plain reasons, a big tick and a buzz (no buzz on an iPad: it can't), and "Send what the app saw" after 8 seconds. Built, not confirmed on device.
  - [ ] For Dan: scan the real pyraminx again. If a side isn't taken by itself within about 8 seconds, tap "Send what the app saw".
- [x] **"Hold it like this" words match the moves, every puzzle, v6.3** (Dan 2026-12-12, 2x2 "Match the sides": the text said the matching corners go at the back, the moves need them on the left). Pictures were always right (drawn from the moves); the words were typed by hand. Every place word on every case card is now checked on the simulators (`src/data/holds.test.ts`). Fixed: 2x2 adjacent + all yellow-top hints; 3x3 2-look L-shape (said back and left, is front and right), labels of OLL 3–6, 18, 19, 21–23, 51, full-row side for every PLL; big cubes: bringing a middle bar in needed different moves per side (the old ones didn't bring in the bar shown), "flip the front-right edge", 6x6 whole-edge parity moves (old ones did only the inner halves); pyraminx last-edge directions and the 4/5-layer places; megaminx star/corner facings; Square-1 headlights layer, three swapped cases added. After a scan (2x2, 3x3, big cubes' 3x3 stage, 4x4 parity, smart cube) the card says which way to turn the top first, shows Dan's cube before and after, and the animation starts with that turn (`src/read/lineup.ts`, every case × every turn in `lineup.test.ts`). Built, not confirmed on device.
- [x] **Skewb, v6.4** (Dan 2026-12-12: "I want to add support for solving a skewb"). In the Cubes group. Method is a guess (Dan hasn't said): white side, yellow corners up, yellow middle up, last four middles; after the white side it's all Sledgehammers (`UR' F UR F'`) and whole turns. `src/data/skewb.ts`, sim `src/cube/skewb.ts` (= cubing.js's, tested), pictures `drawS.ts`, moves found by `scripts/skewb-search.ts`; the cards cover every position (tested). Built, not confirmed on device.
- [x] **Skewb photo scan, v6.5**: five photos with the shared auto-photo (top, front, then a quarter to the left each time), held any way, colour check with tap-to-fix, then the exact card with how to hold it (`src/read/skewbScan.ts`, `scanK.test.ts`: doing what it says solves 300 random scrambles; fake photos 0 confidently wrong). Built, not confirmed on device.
- [x] **v6.6 (Dan 2026-12-17):** renamed **Cube Solver** (`src/app.ts`); Home button in every header; megaminx family = **one photo of the grey side** by default (`src/read/minxLast.ts`, `scanML.test.ts`: seen from straight above, the five sides round it squashed to 0.447; everything below taken as done, only the grey side's pieces fitted; bigger ones once like a megaminx get the megaminx's step), "Scan the whole …" kept; Dan's edge alg R2 U2 R2' U R2 U2 R2' (he remembered "…U2'" without the last R2') added as the missing case: two done edges apart (the app only had them next to each other). Built, not confirmed on device.
- [x] **v6.7: 3x3 and 2x2 last layer from three photos** (top, side facing you, a quarter to the left), the default; "Scan the whole cube" kept (`src/read/cubeLast.ts`: every real last layer tried, 4 holds; `scanCL.test.ts`; routes `#/3x3/last/…` on the shared shape screens). Always three: the top alone can't tell twists or swaps. Built, not confirmed on device.
- [x] **v6.8: big-cube OLL parity = Dan's own move** (2026-12-18, three parts from his video: r' U2 l F2 l' F2 | r2 U2 r U2 r' U2 | F2 r2 F2, r/l = 2R/2L inner slices; `danFlip` in `src/data/big.ts`), first on every OLL-parity / last-edge card for 4x4–7x7; the old moves and a no-back-turn one (`noBackFlip`, Rw U2 x …) kept. Checked in big.test.ts on our simulator and cubing.js. Built, not confirmed on device.
- [x] **v6.9: Square-1 corners into place = "adj" / "diag" / "done"** (Dan 2026-12-19: not headlights, stacked, top line = top layer): picture mask "cp" (top above bottom, arrow between the corners to swap; `cpKind`/`cpSwap` in `src/cube/sq1.ts`), labels checked against the simulator in `sq1.test.ts`. Built, not confirmed on device.
- [ ] **Last side for the big cubes' 3x3 stage, Skewb, Pyraminx, Square-1** (asked 2026-12-17).
- [ ] **Square-2: deferred.** Its corner halves move one by one, so a layer usually holds any mix of halves and edges and isn't square; a one-square-side-at-a-time photo can't capture most real positions until the late steps. Picking by picture stays.
