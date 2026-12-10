// "Send what the cube says" / "Share what the app saw".
// Served from Dan's PC (npm run phone): post it straight to the PC.
// Online (GitHub Pages) there is no PC to post to: share the file (phone's
// share sheet), or else download it. Nothing is ever sent without a tap.
export const onPages = () => location.hostname.endsWith("github.io");

export async function sendReport(json: string, fileName: string, title: string): Promise<"pc" | "shared" | "file"> {
  if (!onPages()) {
    try {
      const res = await fetch("save-reading", { method: "POST", headers: { "Content-Type": "application/json" }, body: json });
      if (res.ok) return "pc";
    } catch { /* not from the PC */ }
  }
  const file = new File([json], fileName, { type: "application/json" });
  if (navigator.canShare?.({ files: [file] })) {
    const ok = await navigator.share({ files: [file], title }).then(() => true, () => false);
    if (ok) return "shared";
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return "file";
}
