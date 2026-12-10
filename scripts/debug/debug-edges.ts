// Debug helper: show the edge map and seam map of a decoded photo as an HTML page.
import { readFileSync, writeFileSync } from "node:fs";
import { edgeDistance, seamDistance } from "../../src/read/edges";
import { nominalCam } from "../../src/read/geometry";
const img = { width: 480, height: 480, data: new Uint8Array(readFileSync(process.argv[2])) };
const f = nominalCam(480).f;
const maps = [edgeDistance(img, Math.max(1, Math.round(f * 0.03))), seamDistance(img, Math.round(f * 0.35))];
const b64 = maps.map((m) => Buffer.from(m.d.map((v) => (v === 0 ? 255 : 0))).toString("base64"));
writeFileSync(process.argv[3], `<html><body style="margin:0;display:flex"><canvas id=a width=480 height=480></canvas><canvas id=b width=480 height=480></canvas><script>
const B=${JSON.stringify(b64)};["a","b"].forEach((id,k)=>{const c=document.getElementById(id).getContext("2d");const im=c.createImageData(480,480);const s=atob(B[k]);for(let i=0;i<s.length;i++){const v=s.charCodeAt(i);im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=v;im.data[i*4+3]=255}c.putImageData(im,0,0)})</script></body></html>`);
