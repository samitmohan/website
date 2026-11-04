// Crayon row marks: only on post lists, never clipped by the viewport edge.
// node scripts/crayon-marks.mjs http://localhost:3211
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:3211";
const routes = ["/", "/blog", "/blog/personal", "/blog/torch", "/things", "/interviews", "/projects", "/about"];
const widths = [390, 700, 1024, 1440];
const browser = await chromium.launch();
let bad = 0;
for (const w of widths) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 } });
  for (const r of routes) {
    await page.goto(base + r, { waitUntil: "networkidle" });
    const res = await page.evaluate(() => {
      const out = { marks: 0, stray: 0, minX: Infinity };
      for (const a of document.querySelectorAll("a")) {
        const s = getComputedStyle(a, "::before");
        if (!s.filter.includes("wax") || s.content === "none") continue;
        out.marks++;
        if (!a.closest(".crayon-list")) out.stray++;
        out.minX = Math.min(out.minX, a.getBoundingClientRect().left + parseFloat(s.left));
      }
      return out;
    });
    const fail = res.stray > 0 || (res.marks && res.minX < 4);
    if (fail) bad++;
    console.log(`${fail ? "FAIL" : "ok  "} ${String(w).padStart(4)} ${r.padEnd(16)} marks ${res.marks} stray ${res.stray} minX ${res.marks ? res.minX.toFixed(0) : "-"}`);
  }
  await page.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
