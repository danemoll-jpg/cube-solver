// Start and stop this project's background servers BY THEIR OWN PID only
// (2026-12-11: Dan asked whether we were killing his Jukebox app). A server
// started here writes its pid to .pids/<name>.pid; "stop" stops exactly that
// pid, and only if that process is still this project's server (its command
// line names this folder). Never by process name, port or a pattern.
//   node scripts/bg.mjs start preview   (vite preview on 127.0.0.1:4173)
//   node scripts/bg.mjs start phone     (scripts/phone.mjs, output in phone.log)
//   node scripts/bg.mjs stop preview|phone
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [cmd, name] = process.argv.slice(2);
const SERVERS = {
  preview: { args: [join(root, "node_modules", "vite", "bin", "vite.js"), "preview", "--host", "127.0.0.1"], log: null },
  phone: { args: [join(root, "scripts", "phone.mjs"), ...process.argv.slice(4)], log: join(root, "phone.log") },
};
const def = SERVERS[name];
if (!def || !["start", "stop"].includes(cmd)) { console.error("usage: node scripts/bg.mjs start|stop preview|phone"); process.exit(2); }
const pidFile = join(root, ".pids", `${name}.pid`);

/** The command line of a pid (Windows), or null if it isn't running. */
function commandLine(pid) {
  try {
    const out = execFileSync("powershell.exe", ["-NoProfile", "-Command", `(Get-CimInstance Win32_Process -Filter "ProcessId=${Number(pid)}").CommandLine`], { encoding: "utf8" }).trim();
    return out || null;
  } catch { return null; }
}
const ours = (pid) => { const c = commandLine(pid); return !!c && c.toLowerCase().includes(root.toLowerCase()); };

if (cmd === "start") {
  if (existsSync(pidFile) && ours(readFileSync(pidFile, "utf8"))) { console.log(`${name} already running (pid ${readFileSync(pidFile, "utf8")})`); process.exit(0); }
  mkdirSync(dirname(pidFile), { recursive: true });
  const out = def.log ? openSync(def.log, "a") : "ignore";
  const child = spawn(process.execPath, def.args, { cwd: root, detached: true, windowsHide: true, stdio: ["ignore", out, out] });
  writeFileSync(pidFile, String(child.pid));
  child.unref();
  console.log(`${name} started (pid ${child.pid})`);
} else {
  if (!existsSync(pidFile)) { console.log(`${name}: nothing started from here`); process.exit(0); }
  const pid = Number(readFileSync(pidFile, "utf8"));
  if (ours(pid)) { process.kill(pid); console.log(`${name} stopped (pid ${pid})`); }
  else console.log(`${name}: pid ${pid} is no longer this project's server; left alone`);
  rmSync(pidFile);
}
