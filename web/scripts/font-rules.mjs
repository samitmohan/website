// Gloock (font-serif) ships one face: regular 400. Any class list pairing it with italic
// or a bold weight renders a browser-faked face. Exit 1 on any hit.
// node scripts/font-rules.mjs
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const root = new URL("../src", import.meta.url).pathname;
const files = [];
const walk = (d) => readdirSync(d).forEach((n) => { const p = path.join(d, n); statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(n) && files.push(p); });
walk(root);

let bad = 0;
for (const f of files) {
  readFileSync(f, "utf8").split("\n").forEach((line, i) => {
    for (const m of line.matchAll(/className=\{?[`"]([^`"]*)[`"]/g)) {
      const cls = m[1].split(/\s+/);
      if (cls.includes("font-serif") && cls.some((c) => c === "italic" || /^font-(medium|semibold|bold|extrabold|black)$/.test(c))) {
        bad++;
        console.log(`FAIL ${path.relative(root, f)}:${i + 1} ${m[1]}`);
      }
    }
  });
}
console.log(bad ? `${bad} faked Gloock faces` : `ok   no italic or bold on font-serif across ${files.length} files`);
process.exit(bad ? 1 : 0);
