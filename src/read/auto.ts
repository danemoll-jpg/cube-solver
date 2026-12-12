// When to take the photo by itself — one rule for every puzzle (v6.2; Dan:
// "can it do an auto-pic every time", his real pyraminx never set it off).
// What was wrong: every sticker had to be perfect in every frame, so one
// shine blocked the photo for good, and one shaky frame started the wait over.
// Now: the side must be found and held for NEED_MS; a bad frame only
// takes a little off the time; a shine makes it wait a bit longer (NEED_SHINY_MS) and
// then it's taken anyway. Each sticker's colour comes from the frames where
// it was clear; one that never was is passed on as "uneven", so the reader
// treats it as unsure (red ring), never as a colour it's certain of.
import type { RGB } from "./colour";

export const NEED_MS = 600;
export const NEED_SHINY_MS = 1300;
/** More unsure stickers than this share: don't take it, say why. */
export const MAX_UNSURE = 0.5;
/** Movement between two frames, as a share of the picture, that still counts as holding still. */
const MOVE = 0.08;

export interface AutoFrame {
  /** time (ms) */
  t: number;
  /** what would be taken (the side); a different one starts over */
  key: string;
  /** the side was found (fits the outline) and may be taken now */
  found: boolean;
  rgb: RGB[];
  /** per sticker: a shine, too dark, or an edge under the dot */
  unsure: boolean[];
  /** per sticker: a shine or an edge under the dot (as the readers want it) */
  uneven: boolean[];
  /** where it is, as shares of the picture */
  x: number; y: number;
}
export interface AutoResult { /** 0–1: how full the outline is */ progress: number; take: { samples: RGB[]; uneven: boolean[] } | null }

const apart = (a: RGB, b: RGB) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
const med = (cs: RGB[]): RGB => { const m = (i: number) => cs.map((c) => c[i]).sort((a, b) => a - b)[cs.length >> 1]; return [m(0), m(1), m(2)]; };

export class AutoShot {
  private held = 0;
  private last = -1;
  private frames: AutoFrame[] = [];
  reset() { this.held = 0; this.last = -1; this.frames = []; }
  feed(f: AutoFrame): AutoResult {
    const dt = this.last < 0 ? 0 : Math.min(400, f.t - this.last);
    this.last = f.t;
    const prev = this.frames[this.frames.length - 1];
    if (prev && prev.key !== f.key) { this.held = 0; this.frames = []; }
    const enough = f.unsure.filter(Boolean).length <= f.unsure.length * MAX_UNSURE;
    if (!f.found || !enough) {
      this.held = Math.max(0, this.held - dt); // a blink of bad picture costs its own time, not the whole wait
      if (!this.held) this.frames = [];
      return { progress: this.progress(), take: null };
    }
    const p = this.frames[this.frames.length - 1];
    if (p) {
      const sure = f.rgb.map((_, k) => k).filter((k) => !f.unsure[k] && !p.unsure[k]);
      const same = sure.filter((k) => apart(f.rgb[k], p.rgb[k]) < 90).length;
      const still = Math.hypot(f.x - p.x, f.y - p.y) < MOVE && same >= sure.length * 0.8;
      if (still) this.held += dt; else { this.held = 0; this.frames = []; }
    }
    this.frames.push(f);
    if (this.frames.length > 12) this.frames.shift();
    if (this.frames.length < 3 || this.held < this.need()) return { progress: Math.min(0.95, this.progress()), take: null };
    const samples = f.rgb.map((_, k) => med((this.clear(k).length ? this.clear(k) : this.frames).map((x) => x.rgb[k])));
    const uneven = f.rgb.map((_, k) => !this.clear(k).length && this.frames.some((x) => x.uneven[k]));
    return { progress: 1, take: { samples, uneven } };
  }
  /** frames where sticker k was clear (at least two, or it isn't trusted) */
  private clear(k: number) { const c = this.frames.filter((x) => !x.unsure[k]); return c.length >= 2 ? c : []; }
  private need() { return this.frames.length && this.frames[0].rgb.every((_, k) => this.clear(k).length) ? NEED_MS : NEED_SHINY_MS; }
  private progress() { return Math.min(1, this.held / this.need()); }
}

/**
 * The side just taken, still in view? Compared on the stickers that are clear
 * now, allowing for the camera changing its brightness and a shine that moved
 * (else the same side would be taken twice).
 */
export function sameSide(now: RGB[], last: RGB[] | undefined, unsure: boolean[] = []): boolean {
  if (!last || last.length !== now.length) return false; // a Square-1's sides have different numbers of stickers
  const ks = now.map((_, k) => k).filter((k) => !unsure[k]);
  if (ks.length < now.length / 2) return false;
  const lum = (c: RGB) => c[0] + c[1] + c[2] + 3;
  const ratios = ks.map((k) => lum(last[k]) / lum(now[k])).sort((a, b) => a - b);
  const g = Math.max(0.75, Math.min(1.33, ratios[ratios.length >> 1]));
  const off = ks.filter((k) => apart(now[k].map((v) => v * g) as RGB, last[k]) >= 70 && apart(now[k], last[k]) >= 70).length;
  return off <= Math.floor(now.length * 0.15);
}
