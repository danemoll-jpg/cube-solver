// Everything saved on the device (localStorage). Nothing leaves the phone.
const K = "wwi.";

function get<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(K + key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function set(key: string, v: unknown) {
  try {
    if (v === null || v === undefined) localStorage.removeItem(K + key);
    else localStorage.setItem(K + key, JSON.stringify(v));
  } catch {
    /* storage full (big photo) — ignore */
  }
}

export interface Pin { route: string; at: number }
export const getPin = () => get<Pin | null>("pin", null);
export const setPin = (route: string | null) => set("pin", route ? { route, at: Date.now() } : null);

/** Algs Dan ticked as "I use this", per case. */
export const getMine = (caseKey: string) => get<string[]>(`mine.${caseKey}`, []);
export const setMine = (caseKey: string, algs: string[]) => set(`mine.${caseKey}`, algs.length ? algs : null);

export type Mode = "full" | "2look";
export const getMode = (puzzle: string) => get<Mode>(`mode.${puzzle}`, "full");
export const setMode = (puzzle: string, m: Mode) => set(`mode.${puzzle}`, m);

/**
 * The last photo reading (3x3): both photos (small JPEGs), the colour samples
 * and camera fits (so a misread can be looked into later: "Share what the
 * app saw"), and any sticker colours Dan corrected by tapping.
 */
export interface SavedRead {
  at: number;
  photos: [string, string];
  live: boolean;
  samples: { 1: Record<number, [number, number, number]>; 2: Record<number, [number, number, number]> };
  cams: [unknown, unknown];
  alignScores: [number, number];
  /** fit details per photo, for "send what the app saw" */
  quality?: unknown;
  fixed: Record<number, string>;
}
export const getRead = () => get<SavedRead | null>("read.3x3", null);
export const setRead = (r: SavedRead | null) => set("read.3x3", r);

/** What the photos said, shown as a note on the step they led to. */
export interface Found { route: string; text: string; at: number; extra?: string }
export const getFound = () => get<Found | null>("found", null);
export const setFound = (f: Found | null) => set("found", f);

export const getSlow = () => get<boolean>("slow", false);
export const setSlow = (v: boolean) => set("slow", v);
export const getLoop = () => get<boolean>("loop", false);
export const setLoop = (v: boolean) => set("loop", v);
