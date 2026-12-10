// Serve the built app to your phone / iPad over home Wi-Fi with HTTPS.
//   npm run phone            build, then serve on your Wi-Fi address
//   npm run phone -- --local only on this PC (127.0.0.1), for testing
//
// HTTPS needs a certificate the phone trusts. This makes a small private
// certificate authority ("Where Was I dev CA") in .certs/ the first time,
// and a server certificate for this PC's Wi-Fi address(es). Install the CA
// once on each device (instructions at http://<pc-address>:5080/). Without it
// the page still opens after a warning, but offline mode and "install" may not
// work. Nothing here is published to the internet.
import { build, preview } from "vite";
import forge from "node-forge";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { networkInterfaces, hostname } from "node:os";
import qrcode from "qrcode-terminal";

const local = process.argv.includes("--local");
const HTTPS_PORT = 5443, HELP_PORT = 5080;
const dir = new URL("../.certs/", import.meta.url);
mkdirSync(dir, { recursive: true });
const file = (n) => new URL(n, dir);

const ips = local ? ["127.0.0.1"] : Object.values(networkInterfaces()).flat()
  .filter((i) => i && i.family === "IPv4" && !i.internal && !i.address.startsWith("169.254."))
  .map((i) => i.address);
if (!ips.length) { console.error("No Wi-Fi/LAN address found. Is the PC on the network?"); process.exit(1); }
// Home network addresses (10.x, 192.168.x, 172.16–31.x) first; others (e.g. Tailscale 100.x) after.
// Only for what's shown: the certificate keeps the order in ips, so it isn't remade.
const homeNet = (ip) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
const shown = [...ips].sort((a, b) => Number(homeNet(b)) - Number(homeNet(a)));

const { pki, md } = forge;
function newCert(subject, issuer, signKey, pub, days, ext) {
  const c = pki.createCertificate();
  c.publicKey = pub;
  c.serialNumber = "01" + forge.util.bytesToHex(forge.random.getBytesSync(8));
  c.validity.notBefore = new Date(Date.now() - 60_000);
  c.validity.notAfter = new Date(Date.now() + days * 864e5);
  c.setSubject(subject); c.setIssuer(issuer); c.setExtensions(ext);
  c.sign(signKey, md.sha256.create());
  return c;
}

// 1. CA (made once, kept)
let caCert, caKey;
if (existsSync(file("ca.crt"))) {
  caCert = pki.certificateFromPem(readFileSync(file("ca.crt"), "utf8"));
  caKey = pki.privateKeyFromPem(readFileSync(file("ca.key"), "utf8"));
} else {
  console.log("Making a private certificate authority (once)…");
  const kp = pki.rsa.generateKeyPair(2048);
  const name = [{ name: "commonName", value: "Where Was I dev CA (" + hostname() + ")" }, { name: "organizationName", value: "Where Was I (local only)" }];
  caCert = newCert(name, name, kp.privateKey, kp.publicKey, 3650, [
    { name: "basicConstraints", cA: true, critical: true },
    { name: "keyUsage", keyCertSign: true, cRLSign: true, critical: true },
    { name: "subjectKeyIdentifier" },
  ]);
  caKey = kp.privateKey;
  writeFileSync(file("ca.crt"), pki.certificateToPem(caCert));
  writeFileSync(file("ca.key"), pki.privateKeyToPem(caKey));
}

// 2. Server certificate for the current addresses (remade when they change)
const want = ["localhost", ...ips].join(",");
let srvCert = existsSync(file("server.crt")) ? pki.certificateFromPem(readFileSync(file("server.crt"), "utf8")) : null;
const fresh = srvCert && existsSync(file("server.names")) && readFileSync(file("server.names"), "utf8") === want && srvCert.validity.notAfter > new Date(Date.now() + 7 * 864e5);
if (!fresh) {
  const kp = pki.rsa.generateKeyPair(2048);
  srvCert = newCert([{ name: "commonName", value: ips[0] }], caCert.subject.attributes, caKey, kp.publicKey, 397, [
    { name: "basicConstraints", cA: false },
    { name: "keyUsage", digitalSignature: true, keyEncipherment: true, critical: true },
    { name: "extKeyUsage", serverAuth: true },
    { name: "subjectAltName", altNames: [{ type: 2, value: "localhost" }, ...ips.map((ip) => ({ type: 7, ip }))] },
  ]);
  writeFileSync(file("server.crt"), pki.certificateToPem(srvCert));
  writeFileSync(file("server.key"), pki.privateKeyToPem(kp.privateKey));
  writeFileSync(file("server.names"), want);
}

// 3. Build and serve
if (!process.argv.includes("--no-build")) await build({ logLevel: "warn" });
const host = local ? "127.0.0.1" : "0.0.0.0";
// "Send to my PC" in the app posts what it saw here (only when Dan taps it).
const inbox = new URL("../test-photos/from-phone/", import.meta.url);
const saveReading = {
  name: "save-reading",
  configurePreviewServer(srv) {
    srv.middlewares.use("/save-reading", (req, res) => {
      if (req.method !== "POST") { res.statusCode = 405; return res.end(); }
      const parts = [];
      let size = 0;
      req.on("data", (c) => { size += c.length; if (size < 20e6) parts.push(c); });
      req.on("end", () => {
        try {
          const data = JSON.parse(Buffer.concat(parts).toString("utf8"));
          const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
          const out = new URL(`${stamp}/`, inbox);
          mkdirSync(out, { recursive: true });
          (data.photos || []).forEach((p, i) => {
            const m = /^data:image\/\w+;base64,(.*)$/.exec(p || "");
            const name = String((data.photoNames || [])[i] || `photo${i + 1}`).replace(/[^\w-]/g, "");
            if (m) writeFileSync(new URL(`${name}.jpg`, out), Buffer.from(m[1], "base64"));
          });
          writeFileSync(new URL("reading.json", out), JSON.stringify(data, null, 1));
          console.log(`Got a reading from the phone: test-photos/from-phone/${stamp}/`);
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end('{"ok":true}');
        } catch {
          res.statusCode = 400; res.end();
        }
      });
    });
  },
};
const server = await preview({
  plugins: [saveReading],
  preview: { host, port: HTTPS_PORT, strictPort: true, https: { key: readFileSync(file("server.key")), cert: readFileSync(file("server.crt")) } },
  logLevel: "warn",
});

// 4. Plain-HTTP help page that hands out the CA certificate
const caPem = readFileSync(file("ca.crt"));
createServer((req, res) => {
  // link to the app on the same address the setup page was opened on (home Wi-Fi or Tailscale)
  const asked = String(req.headers.host ?? "").replace(/:\d+$/, "");
  const appUrl = `https://${ips.includes(asked) ? asked : shown[0]}:${HTTPS_PORT}/`;
  if (req.url?.startsWith("/where-was-i-ca.crt")) {
    res.writeHead(200, { "Content-Type": "application/x-x509-ca-cert", "Content-Disposition": "attachment; filename=where-was-i-ca.crt" });
    return res.end(caPem);
  }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(`<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>Set up</title>
<body style="font-family:system-ui;max-width:560px;margin:auto;padding:16px;line-height:1.5">
<h2>Where Was I — phone setup (once per device)</h2>
<p><a href="/where-was-i-ca.crt" style="font-size:20px">1. Download the certificate</a></p>
<h3>Android</h3><ol><li>Settings → Security (or "Security &amp; privacy") → More / Encryption &amp; credentials → Install a certificate → <b>CA certificate</b> → Install anyway → pick <i>where-was-i-ca.crt</i> from Downloads.</li></ol>
<h3>iPad</h3><ol><li>Open this page in <b>Safari</b>, tap the link above → Allow.</li><li>Settings → <b>Profile Downloaded</b> → Install.</li><li>Settings → General → About → <b>Certificate Trust Settings</b> → turn on "Where Was I dev CA".</li></ol>
<p><a href="${appUrl}" style="font-size:20px">2. Open the app: ${appUrl}</a></p>
<p>Then add it to the home screen (Android: ⋮ → Install app / Add to Home screen; iPad: Share → Add to Home Screen).</p></body>`);
}).listen(HELP_PORT, host);

console.log(`\nWhere Was I is running (stop with Ctrl+C).\n`);
for (const ip of shown) console.log(`  App:   https://${ip}:${HTTPS_PORT}/`);
console.log(`  Setup: http://${shown[0]}:${HELP_PORT}/   ← open this first on the phone/iPad\n`);
if (!local) qrcode.generate(`http://${shown[0]}:${HELP_PORT}/`, { small: true });
process.on("SIGINT", () => { server.httpServer.close(); process.exit(0); });
