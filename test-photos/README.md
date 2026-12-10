# Test photos

Nothing in here is committed except this note (photos are big and may be
personal).

## Face scan (Round 2b on)
- `from-phone/<time>/` — what the phone sent with "Send what the app saw":
  `reading.json` (the nine colour samples of each side, where the grid sat,
  what the app showed) plus one picture per side (`yellow.jpg`, `green.jpg`,
  `orange.jpg`, `blue.jpg`, `red.jpg`).
- `scan-video/`, `scan-video-dim/` — fake camera videos for the headless
  browser check: `npm run scan:video -- <dir> [normal|dim|glare|offset]`, then
  (built app running: `npx vite preview --host 127.0.0.1` in the background)
  `npm run scan:check -- <dir>/<scene>.y4m`. It plays the five sides of a
  "headlights" cube (OLL 23) as the camera and checks the app gets there by
  itself. `expected.txt` holds the step.

## Old corner-on photo pairs (Round 2, retired)
- `dan-01/`, `dan-02/` — Dan's two real photo pairs from the old two-photo
  reader. They can't be replayed in the face scan; their top faces live on
  as numbers in `src/read/classify.test.ts` (colour classifier regression).
