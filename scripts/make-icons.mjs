// Draws the app icon (a yellow-top cube face) as PNGs without any image
// library. Run: npm run icons
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
}
function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) raw.set(pixel(x / size, y / size), y * (size * 3 + 1) + 1 + x * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
const bg = [245, 244, 240], body = [31, 35, 40], Y = [255, 213, 0], G = [0, 155, 72], O = [255, 88, 0];
// 3x3 grid, mostly yellow with two unsolved stickers (the "where was I" spot)
const grid = [[Y, Y, Y], [Y, Y, G], [Y, O, Y]];
function pixel(u, v) {
  const m = 0.18, s = (1 - 2 * m) / 3, gap = 0.012;
  if (u < m - 0.02 || v < m - 0.02 || u > 1 - m + 0.02 || v > 1 - m + 0.02) return bg;
  const i = Math.floor((v - m) / s), j = Math.floor((u - m) / s);
  if (i < 0 || j < 0 || i > 2 || j > 2) return body;
  const fu = (u - m) / s - j, fv = (v - m) / s - i;
  if (fu < gap * 6 || fv < gap * 6 || fu > 1 - gap * 6 || fv > 1 - gap * 6) return body;
  return grid[i][j];
}
for (const [name, size] of [["icon-192.png", 192], ["icon-512.png", 512], ["apple-touch-icon.png", 180]])
  writeFileSync(new URL(`../public/${name}`, import.meta.url), png(size, pixel));
console.log("icons written");
