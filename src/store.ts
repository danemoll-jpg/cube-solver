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
/** Which method a puzzle is solved with (Round 11: "4x4" → "4x4" reduction or "4x4yau"). */
export const getMethod = (puzzle: string) => get<string>(`method.${puzzle}`, puzzle);
export const setMethod = (puzzle: string, id: string) => set(`method.${puzzle}`, id);
export const getMode = (puzzle: string) => get<Mode>(`mode.${puzzle}`, "full");
export const setMode = (puzzle: string, m: Mode) => set(`mode.${puzzle}`, m);

/**
 * The last face scan (3x3): per side, a small JPEG of what the camera saw,
 * the nine colour samples and where the grid sat (so a misread can be looked
 * into later: "Send what the app saw"), how the scans fit on the cube, and
 * any sticker colours Dan corrected by tapping (by sticker number 0–44).
 */
export interface SavedScan {
  samples: [number, number, number][];
  uneven?: boolean[];
  jpeg?: string;
  grid?: { cx: number; cy: number; size: number; rot: number };
  manual?: boolean;
}
export interface SavedRead {
  v: 2;
  at: number;
  scans: Record<string, SavedScan>;
  layout: { turn: number; warmAIsOrange: boolean };
  fixed: Record<number, string>;
}
/** Older saves (two corner-on photos, before Round 2b) are dropped. */
export const getRead = () => { const r = get<SavedRead | null>("read.3x3", null); return r && r.v === 2 ? r : null; };
export const setRead = (r: SavedRead | null) => set("read.3x3", r);

/** What the scan said, shown as a note on the step they led to. */
export interface Found {
  route: string; text: string; at: number; extra?: string;
  /** per alg of the case: the turn of the top that comes first, and the one that finishes (src/read/lineup.ts) */
  turns?: Record<string, { pre: string; post: string }>;
  /** Dan's own cube after each of those first turns ("" = as it is now) */
  pics?: Record<string, string>;
}
export const getFound = () => get<Found | null>("found", null);
export const setFound = (f: Found | null) => set("found", f);

/** A side the auto-photo couldn't take within 8 s: the last one, until Dan sends it (or the next one). */
export interface Stuck { pid: string; side: string; at: number; secs: number; why: Record<string, number>; jpeg: string; [more: string]: unknown }
export const getStuck = () => get<Stuck | null>("stuck", null);
export const setStuck = (s: Stuck) => set("stuck", s);

export const getSlow = () => get<boolean>("slow", false);
export const setSlow = (v: boolean) => set("slow", v);
export const getLoop = () => get<boolean>("loop", false);
export const setLoop = (v: boolean) => set("loop", v);

/** The smart cube last connected (so Dan can tell us the model). */
export interface SmartCube { name: string; model: string; at: number }
export const getSmartCube = () => get<SmartCube | null>("smartcube", null);
export const setSmartCube = (c: SmartCube | null) => set("smartcube", c);
/** Each smart cube's code (its Bluetooth MAC address), by its Bluetooth name. Only if Dan typed it. */
export const getCubeCode = (name: string) => get<string | null>(`cubecode.${name}`, null);
export const setCubeCode = (name: string, code: string | null) => set(`cubecode.${name}`, code);

/** How the live smart cube is shown: 3D, flat net, or hidden. */
export const getLiveView = () => get<"3d" | "flat" | "hidden">("liveview", "3d");
export const setLiveView = (v: "3d" | "flat" | "hidden") => set("liveview", v);

/** The last 2x2 face scan (Round 5): five sides by order shown, and Dan's colour fixes (sticker 0–19). */
export interface SavedRead2 { v: 1; at: number; scans: Record<string, SavedScan>; fixed: Record<number, string>; /** v6.6: "last" = only the last side was shown */ mode?: "last" | "all" }
/** The last face scan of a 2x2 or 4x4 ("read.2x2", "read.4x4"). */
export const getReadSq = (pid: string) => { const r = get<SavedRead2 | null>(`read.${pid}`, null); return r && r.v === 1 ? r : null; };
export const setReadSq = (pid: string, r: SavedRead2 | null) => set(`read.${pid}`, r);
export const getRead2 = () => getReadSq("2x2");
export const setRead2 = (r: SavedRead2 | null) => setReadSq("2x2", r);

/** Big cube whose "solve it like a 3x3" Dan is on (the 3x3 pages then also show its parity pictures). */
export const getBigFrom = () => get<string | null>("bigFrom", null);
export const setBigFrom = (pid: string | null) => set("bigFrom", pid);
