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

export interface Photo { data: string; at: number }
export const getPhoto = (puzzle: string) => get<Photo | null>(`photo.${puzzle}`, null);
export const setPhoto = (puzzle: string, p: Photo | null) => set(`photo.${puzzle}`, p);

export const getSlow = () => get<boolean>("slow", false);
export const setSlow = (v: boolean) => set("slow", v);
export const getLoop = () => get<boolean>("loop", false);
export const setLoop = (v: boolean) => set("loop", v);
