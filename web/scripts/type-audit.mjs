// Readability audit of the rendered site: every sitemap route,
// in light and dark, at desktop and phone widths. Measures each visible run of text
// in the browser, not the CSS: font size, the x-height of the face that actually
// renders it, colour against the composited background, and for running text the
// characters per line and the leading.
//
// Size is judged by x-height, not px: faces differ by up to a third at the same px
// (Source Sans 3 0.486em; the site used Newsreader at 0.426em until 2026-11-06).
//
// Fails on: text under 11px; x-height under 5.8px (12px Source Sans 3); running text (3+ lines)
// with x-height under 6.8px (14px Source Sans 3); contrast under WCAG AA
// (4.5:1, or 3:1 at 24px / 18.66px bold); paragraphs averaging over 90 characters a
// line; leading under 1.4; post SVG figure labels rendering under 8px at 1440 (font-size x
// the figure's screen scale; type rules above skip SVG). Prints a size histogram as the summary.
//
//   node scripts/type-audit.mjs [base url] [--json out.json] [route ...]
//
// Point it at the static export (`npx serve out -l 3211`).
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const jsonAt = args.indexOf("--json");
const jsonOut = jsonAt > -1 ? args.splice(jsonAt, 2)[1] : null;
const base = args[0] ?? "http://localhost:3211";
const routes =
  args.length > 1
    ? args.slice(1)
    : [
        ...[...(await (await fetch(base + "/sitemap.xml")).text()).matchAll(/<loc>https?:\/\/[^/<]+(\/[^<]*)?<\/loc>/g)].map((m) => m[1] || "/"),
      ];

const modes = [
  { name: "desktop light", viewport: { width: 1440, height: 900 }, theme: "light" },
  { name: "desktop dark", viewport: { width: 1440, height: 900 }, theme: "dark" },
  { name: "phone light", viewport: { width: 390, height: 844 }, theme: "light", mobile: true },
];

// Runs in the page. Returns one record per visible element that owns text.
function measure() {
  const cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  // Any CSS colour (color-mix, oklab, color(srgb ...)) to straight RGBA via the canvas.
  const rgba = (c) => {
    cv.clearRect(0, 0, 1, 1);
    cv.fillStyle = "#000";
    cv.fillStyle = c;
    cv.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = cv.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  // x-height in px of the face the element renders in, measured off a real "x".
  const xh = new Map();
  const xHeight = (s) => {
    const font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    if (!xh.has(font)) {
      cv.font = font;
      xh.set(font, +cv.measureText("x").actualBoundingBoxAscent.toFixed(2));
    }
    return xh.get(font);
  };
  const over = ([r, g, b, a], [R, G, B]) => [r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a)];
  const lum = (c) => {
    const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  // Composite every background from the root down to the element. A gradient or image
  // anywhere in the chain makes the background unknown, so contrast is not judged.
  // An ancestor only counts if the text sits inside its box: a label positioned below
  // a bar is drawn on the page, not on the bar.
  const background = (el) => {
    const r = el.getBoundingClientRect();
    const [cx, cy] = [r.left + r.width / 2, r.top + r.height / 2];
    const layers = [];
    for (let n = el; n; n = n.parentElement) {
      const box = n.getBoundingClientRect();
      if (n !== document.documentElement && n !== document.body && (cx < box.left || cx > box.right || cy < box.top || cy > box.bottom)) continue;
      const s = getComputedStyle(n);
      // Scroll shadows (globals.css) are the only backgrounds attached `local`; their colour is the real background.
      if (s.backgroundImage !== "none" && !s.backgroundImage.startsWith("url(\"data:image/svg") && !s.backgroundAttachment.includes("local")) return null;
      const c = rgba(s.backgroundColor);
      if (c[3] > 0) layers.push(c);
      if (c[3] === 1) break;
    }
    let bg = [255, 255, 255];
    for (const l of layers.reverse()) bg = over(l, bg);
    return bg;
  };
  const opacity = (el) => {
    let o = 1;
    for (let n = el; n; n = n.parentElement) o *= +getComputedStyle(n).opacity;
    return o;
  };
  const name = (el) => {
    const bits = [];
    for (let n = el, i = 0; n && i < 2 && n !== document.body; n = n.parentElement, i++) {
      const cls = [...n.classList].filter((c) => !/[[\]:/]/.test(c)).slice(0, 3).join(".");
      bits.unshift(n.tagName.toLowerCase() + (cls ? "." + cls : ""));
    }
    return bits.join(" > ");
  };
  const BLOCK = /^(block|list-item|table-cell|flex|grid|flow-root)$/;

  const out = [];
  for (const el of document.querySelectorAll("body *")) {
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").replace(/\s+/g, " ").trim();
    if (!own) continue;
    // sub and sup are sized off their parent on purpose; math has its own metrics.
    if (el.closest("svg, .katex, canvas, script, style, noscript, .sr-only, sub, sup, [data-audit-skip]")) continue;
    const s = getComputedStyle(el);
    const b = el.getBoundingClientRect();
    if (s.visibility === "hidden" || s.display === "none" || b.width < 2 || b.height < 2) continue;
    const op = opacity(el);
    if (op < 0.05) continue;
    const fg = rgba(s.color);
    if (fg[3] === 0) continue;
    const bg = background(el);
    const fs = parseFloat(s.fontSize);
    const weight = +s.fontWeight;
    const lh = s.lineHeight === "normal" ? fs * 1.2 : parseFloat(s.lineHeight);
    const rec = {
      name: name(el),
      text: own.slice(0, 60),
      chars: own.length,
      fs,
      xh: xHeight(s),
      weight,
      family: s.fontFamily.split(",")[0].replace(/["']/g, "").trim(),
      // Disabled controls are exempt from contrast (WCAG 1.4.3).
      contrast: bg && !el.closest(":disabled, [aria-disabled=true]") ? +ratio(over([fg[0], fg[1], fg[2], fg[3] * op], bg), bg).toFixed(2) : null,
      large: fs >= 24 || (fs >= 18.66 && weight >= 700),
    };
    // Running text: a block with no block children, three or more lines of it.
    const kids = [...el.children].some((k) => BLOCK.test(getComputedStyle(k).display));
    if (BLOCK.test(s.display) && !kids) {
      // Visible characters only: KaTeX keeps a hidden MathML copy of every formula.
      let all = "";
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) if (!w.currentNode.parentElement.closest(".katex-mathml")) all += w.currentNode.textContent;
      all = all.replace(/\s+/g, " ").trim();
      const lines = Math.round(b.height / lh);
      if (lines >= 3 && all.length > 160) {
        rec.cpl = Math.round(all.length / lines);
        rec.leading = +(lh / fs).toFixed(2);
      }
    }
    out.push(rec);
  }
  // Figure labels shrink with their figure: rendered px is the font-size times the SVG's scale on screen.
  for (const t of document.querySelectorAll(".prose svg text")) {
    const m = t.getScreenCTM();
    const b = t.getBoundingClientRect();
    if (!m || b.width < 1 || !t.textContent.trim() || getComputedStyle(t).visibility === "hidden" || t.closest("[data-audit-skip]")) continue;
    out.push({ name: name(t.ownerSVGElement), text: t.textContent.trim().slice(0, 60), svgPx: +(parseFloat(getComputedStyle(t).fontSize) * Math.hypot(m.a, m.b)).toFixed(2) });
  }
  return out;
}

const browser = await chromium.launch();
const records = [];
const run = async (mode) => {
  const ctx = await browser.newContext({
    viewport: mode.viewport,
    deviceScaleFactor: 1,
    isMobile: !!mode.mobile,
    hasTouch: !!mode.mobile,
    colorScheme: mode.theme,
    reducedMotion: "reduce",
  });
  await ctx.addInitScript((t) => { try { localStorage.setItem("theme", t); } catch {} }, mode.theme);
  const page = await ctx.newPage();
  for (const route of routes) {
    await page.goto(base + route, { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
      scrollTo(0, 0);
    });
    await page.waitForTimeout(600);
    for (const r of await page.evaluate(measure)) records.push({ ...r, route, mode: mode.name });
  }
  await ctx.close();
};
await Promise.all(modes.map(run));
await browser.close();

// Rules. Each failing record is grouped by element signature so one CSS rule reads as one line.
const rules = [
  ["text under 11px", (r) => r.fs < 11, (r) => `${r.fs}px`],
  ["x-height under 5.8px", (r) => r.xh < 5.8, (r) => `${r.xh}px x at ${r.fs}px ${r.family}`],
  ["contrast under AA", (r) => r.contrast !== null && r.contrast < (r.large ? 3 : 4.5), (r) => `${r.contrast}:1 at ${r.fs}px`],
  ["running text with x-height under 6.8px", (r) => r.cpl && r.xh < 6.8, (r) => `${r.xh}px x at ${r.fs}px ${r.family}`],
  ["lines over 90 characters", (r) => r.cpl > 90, (r) => `${r.cpl} cpl`],
  ["leading under 1.4", (r) => r.cpl && r.leading < 1.4, (r) => `${r.leading}`],
  // Desktop only: on a phone every wide figure scales below this, and the zoom dialog is the fix there.
  ["post figure label under 8px on desktop", (r) => r.svgPx < 8 && r.mode === "desktop light", (r) => `${r.svgPx}px`],
];
let failures = 0;
for (const [label, test, show] of rules) {
  const hits = records.filter(test);
  if (!hits.length) { console.log(`ok   ${label}`); continue; }
  failures += hits.length;
  const groups = Map.groupBy(hits, (r) => `${r.name} | ${show(r)}`);
  console.log(`FAIL ${label}: ${hits.length} runs, ${groups.size} distinct`);
  for (const [key, g] of [...groups].sort((a, b) => b[1].length - a[1].length)) {
    const where = [...new Set(g.map((r) => r.route))];
    const modesSeen = [...new Set(g.map((r) => r.mode))].join(", ");
    console.log(`     ${String(g.length).padStart(4)}x ${key}  "${g[0].text}"  [${where.slice(0, 3).join(" ")}${where.length > 3 ? ` +${where.length - 3}` : ""}] (${modesSeen})`);
  }
}

// Share of visible characters at each size, desktop light only so modes do not triple-count.
const desk = records.filter((r) => r.mode === "desktop light" && !r.svgPx);
const total = desk.reduce((n, r) => n + r.chars, 0);
const bySize = Map.groupBy(desk, (r) => Math.round(r.fs * 2) / 2);
console.log(`\nsize histogram, desktop light, ${total} characters on ${routes.length} routes`);
for (const [fs, g] of [...bySize].sort((a, b) => a[0] - b[0])) {
  const n = g.reduce((s, r) => s + r.chars, 0);
  const fams = [...new Set(g.map((r) => r.family))].join(", ");
  console.log(`  ${String(fs).padStart(5)}px ${(100 * n / total).toFixed(1).padStart(5)}%  ${fams}`);
}
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(records));
console.log(failures ? `\n${failures} failing runs` : "\nall readability checks pass");
process.exit(failures ? 1 : 0);
