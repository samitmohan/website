// Every internal link with a #fragment in the static export lands on a real id (CLAUDE.md blog check rule 4).
//
//   node scripts/anchors.mjs [out dir]
import fs from "node:fs";
import path from "node:path";

const out = process.argv[2] ?? "out";
const pages = {};
const walk = (d) => {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".html")) pages["/" + path.relative(out, p).replace(/(index)?\.html$/, "").replace(/\/$/, "")] = fs.readFileSync(p, "utf8");
  }
};
walk(out);
const ids = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const bad = new Set();
for (const [route, html] of Object.entries(pages)) {
  for (const [, href] of html.matchAll(/href="([^"]*#[^"]+)"/g)) {
    const [p, frag] = href.split("#");
    if (/^https?:|^mailto:/.test(p)) continue;
    const target = p === "" ? route : p.replace(/\/$/, "");
    const page = pages[target === "" ? "/" : target];
    if (!page) bad.add(`${route}: ${href} (no page)`);
    else if (!ids(page).has(decodeURIComponent(frag))) bad.add(`${route}: ${href}`);
  }
}
if (bad.size) {
  console.log([...bad].join("\n"));
  process.exit(1);
}
console.log(`ok   every in-page link resolves (${Object.keys(pages).length} pages)`);
