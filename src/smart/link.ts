// The connection to a smart cube: the real one (a GAN cube over Bluetooth,
// through gan-web-bluetooth) or a fake one that plays cube strings and moves,
// so everything can be tested without a cube. Both speak in the cube's own
// names (white on top); facelets.ts turns them into the app's cube.
import { applyAlg, solved } from "../cube/sim";
import { stateToKociemba, kociembaToState } from "./facelets";

export interface LinkEvents {
  /** serial: the cube's change counter (0–255) for the last change this string includes. */
  facelets(str: string, serial?: number): void;
  /** move like "R" or "R'" (cube's own names, white on top); serial: this change's number. */
  move(move: string, serial?: number): void;
  battery(percent: number): void;
  hardware(model: string): void;
  disconnect(): void;
}

export interface CubeLink {
  /** Bluetooth name, e.g. "GAN12ui_1A2B". */
  name: string;
  /** Which GAN protocol it speaks (Gen2 / Gen3 / Gen4), if known. */
  protocol?: string;
  ask(what: "FACELETS" | "BATTERY" | "HARDWARE" | "RESET"): Promise<void>;
  disconnect(): Promise<void>;
}

/** Asks for the cube's code (MAC address). last = true: the app couldn't find it by itself. */
export type AskCode = (deviceName: string, last: boolean) => Promise<string | null>;

/** True where this browser can talk Bluetooth (Chrome on Android and PCs; not iPad). */
export const canBluetooth = () => typeof navigator !== "undefined" && !!navigator.bluetooth;

/** Connect to a real GAN cube. Must be called straight from a tap (the browser shows its cube list). */
export async function connectGan(on: LinkEvents, askCode: AskCode): Promise<CubeLink> {
  const { connectGanCube } = await import("gan-web-bluetooth");
  const conn = await connectGanCube((device, last) => askCode(device.name ?? "", !!last));
  conn.events$.subscribe((e) => {
    switch (e.type) {
      case "FACELETS": on.facelets(e.facelets, e.serial); break;
      case "MOVE": on.move(e.move.trim(), e.serial); break;
      case "BATTERY": on.battery(e.batteryLevel); break;
      case "HARDWARE": on.hardware(e.hardwareName ?? ""); break;
      case "DISCONNECT": on.disconnect(); break;
    }
  });
  return {
    name: conn.deviceName,
    protocol: await protocolOf(conn).catch(() => "unknown"),
    ask: (what) => conn.sendCubeCommand({ type: `REQUEST_${what}` } as Parameters<typeof conn.sendCubeCommand>[0]),
    disconnect: () => conn.disconnect(),
  };
}

/** GAN protocol generation, from the Bluetooth services the cube offers (for "Send what the cube says"). */
async function protocolOf(conn: unknown): Promise<string> {
  const device = (conn as { device?: BluetoothDevice }).device;
  const services = (await device?.gatt?.getPrimaryServices()) ?? [];
  const ids = services.map((x) => x.uuid.toLowerCase());
  if (ids.some((u) => u.startsWith("6e400001"))) return "Gen2";
  if (ids.some((u) => u.startsWith("8653000a"))) return "Gen3";
  if (ids.some((u) => u.startsWith("00000010-0000-fff7"))) return "Gen4";
  return "unknown";
}

/** A pretend cube, for tests and the headless browser check (URL ?fakecube). */
export class FakeCube implements CubeLink {
  name = "GAN-FAKE";
  protocol = "fake";
  battery = 77;
  model = "Fake cube";
  /** Set to false to act like a cube with the wrong code (sends nothing). */
  talks = true;
  /** Act like a real GAN cube that sends its new string before the turn's own message. */
  stringFirst = false;
  /** Act like a cube that doesn't answer when asked for its string. */
  deaf = false;
  /** The cube's change counter (0–255). */
  serial = 0;
  private on: LinkEvents | null = null;
  constructor(public facelets = stateToKociemba(solved())) {}
  attach(on: LinkEvents) { this.on = on; }
  async ask(what: "FACELETS" | "BATTERY" | "HARDWARE" | "RESET") {
    if (!this.on || !this.talks) return;
    if (what === "RESET") this.facelets = stateToKociemba(solved());
    if (what === "FACELETS" && !this.deaf) this.on.facelets(this.facelets, this.serial);
    if (what === "BATTERY") this.on.battery(this.battery);
    if (what === "HARDWARE") this.on.hardware(this.model);
  }
  /** Turn the cube (moves in the cube's own names, white on top). */
  play(alg: string) {
    for (const m of alg.trim().split(/\s+/).filter(Boolean)) {
      for (const one of m.endsWith("2") ? [m[0], m[0]] : [m]) {
        this.facelets = stateToKociemba(applyAlg(kociembaToState(this.facelets), one));
        this.serial = (this.serial + 1) & 0xff;
        if (!this.talks) continue;
        if (this.stringFirst) this.on?.facelets(this.facelets, this.serial);
        this.on?.move(one, this.serial);
      }
    }
  }
  /** Jump to a cube string (as if the cube was turned while not connected). */
  set(str: string) { this.facelets = str; this.serial = (this.serial + 1) & 0xff; if (this.talks) this.on?.facelets(str, this.serial); }
  async disconnect() { this.on?.disconnect(); this.on = null; }
}
