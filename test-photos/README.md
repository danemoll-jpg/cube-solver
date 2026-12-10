# Test photos

Photo pairs the reader is checked against. Photos themselves are not committed
(they're big and may be personal); only this note is.

Layout: one folder per cube, e.g. `test-photos/dan-01/`
- `1.jpg` — yellow on top, green on the left, orange on the right
- `2.jpg` — same cube turned half way round (blue left, red right)
- `expected.txt` — where the app should land, e.g. `/3x3/oll/c/oll-27`
  (open the right step in the app and copy the part after `#`)

Run (headless, no windows):
1. `npm run build` then `npx vite preview --host 127.0.0.1` in the background
2. `npm run photos:check` (all folders here) — prints ok/BAD per folder and a total

Fake photos for a quick check: `npm run photos:fake` writes 30 drawn pairs to
`test-photos/synthetic/`; `npm run photos:twisty` redraws them with cubing.js's
own 3D renderer into `test-photos/synthetic-twisty/` (needs the preview running).

Real pairs in `npm test` too: `npm run photos:decode` writes `1.rgba`/`2.rgba`
(raw pixels, decoded by headless Edge) next to each real pair; then
`test/real-photos.test.ts` reads them. `npm run photos:desk` writes 30 dim
desk scenes (lit laptop + keyboard behind the cube) to
`test-photos/synthetic-desk/`. An empty `expected.txt` means "not known yet".
