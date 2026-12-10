// Debug helper: find the camera that puts known cube points on given photo pixels.
// Run: npx vite-node scripts/debug-solve.ts '<[[x,y,z,px,py],...]>'
import { refine } from "../../src/read/align";
import { nominalCam, project, type Cam } from "../../src/read/geometry";
const pts: number[][] = JSON.parse(process.argv[2]);
const err = (c: Cam) => pts.reduce((a, p) => { const [x, y] = project(c, p.slice(0, 3)); return a + (x - p[3]) ** 2 + (y - p[4]) ** 2; }, 0) / pts.length;
let best = { cam: nominalCam(480), score: Infinity };
best.score = err(best.cam);
for (let i = 0; i < 4; i++) best = refine(err, best, 79, 1, { f: [30, 200], cx: [0, 480], cy: [0, 600] });
console.log(JSON.stringify(Object.fromEntries(Object.entries(best.cam).map(([k, v]) => [k, +v.toFixed(3)]))), "rms px", Math.sqrt(best.score).toFixed(1));
