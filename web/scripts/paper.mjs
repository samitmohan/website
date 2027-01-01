// Checks /blog/minitorch, the markdown post with live figures from src/paper/minitorch, in the static export:
// no console or page errors and no sideways scroll in light and dark at desktop and phone widths; the
// post set in the site's reading font, its charts drawn in the theme's colours (and redrawn when the
// theme flips), its contents list matching its section headings; and every replayed figure producing its
// recorded output when clicked.
//
//   node scripts/paper.mjs [base url] [screenshot dir]
//
// Point it at the static export (`npx serve out -l 3211`).
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:3211";
const shots = process.argv[3];
const url = base + "/blog/minitorch";
const failures = [];
const expect = (ok, what) => {
  if (!ok) failures.push(what);
};

const browser = await chromium.launch();

const modes = [
  { name: "desktop light", viewport: { width: 1440, height: 900 }, theme: "light" },
  { name: "desktop dark", viewport: { width: 1440, height: 900 }, theme: "dark" },
  { name: "phone 390", viewport: { width: 390, height: 844 }, theme: "light", isMobile: true },
  { name: "phone 360", viewport: { width: 360, height: 760 }, theme: "dark", isMobile: true },
];
for (const m of modes) {
  const ctx = await browser.newContext({ viewport: m.viewport, isMobile: m.isMobile });
  await ctx.addInitScript((t) => localStorage.setItem("theme", t), m.theme);
  const page = await ctx.newPage();
  page.on("console", (msg) => msg.type() === "error" && failures.push(`${m.name}: console error: ${msg.text().slice(0, 200)}`));
  page.on("pageerror", (e) => failures.push(`${m.name}: page error: ${e.message}`));
  await page.goto(url, { waitUntil: "networkidle" });
  // Mobile emulation widens the layout viewport to fit wide content, so scrollWidth alone misses it: compare every
  // element that is not inside a sideways-scrolling box with the device width instead.
  const wide = await page.evaluate((w) => [...document.querySelectorAll("article.paper *")].filter((el) => {
    if (el.getBoundingClientRect().right <= w + 1) return false;
    for (let a = el.parentElement; a && a.tagName !== "ARTICLE"; a = a.parentElement) if (getComputedStyle(a).overflowX !== "visible") return false;
    return true;
  }).map((el) => `${el.tagName.toLowerCase()} in #${el.closest("[id]")?.id}`), m.viewport.width);
  expect(wide.length === 0, `${m.name}: wider than the screen: ${wide.slice(0, 5).join(", ")}`);
  const [font, site] = await page.locator("article.paper .md > p").first().evaluate((el) => [getComputedStyle(el).fontFamily, getComputedStyle(el.closest(".prose")).fontFamily]);
  expect(font === site, `${m.name}: post text is set in ${font}, not the site's reading font ${site}`);
  // type-audit skips SVG, so the figures' labels get their own floor: font size times the SVG's scale on screen.
  const small = await page.$$eval("article.paper figure svg text", (ts) => ts.map((t) => {
    const m = t.getScreenCTM();
    const px = parseFloat(getComputedStyle(t).fontSize) * (m ? Math.hypot(m.a, m.b) : 1);  // hypot: rotated labels too
    return [px, `"${t.textContent.slice(0, 20)}" in #${t.closest("figure").id}`];
  }).filter(([px]) => px > 0 && px < 10.95).map(([px, where]) => `${where} ${px.toFixed(1)}px`));
  expect(small.length === 0, `${m.name}: figure text under 11px: ${small.slice(0, 5).join(", ")}`);
  // The TinyStories run's train-loss line: the theme's forward colour, read from paper.css.
  await page.locator("#figure-run").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const stroke = await page.locator("#figure-run .recharts-line path").first().getAttribute("stroke");
  const fwd = m.theme === "dark" ? "#5f8fe8" : "#2456b8";
  expect(stroke === fwd, `${m.name}: the run figure draws in ${stroke}, expected ${fwd}`);
  if (shots) await page.screenshot({ path: `${shots}/${m.name.replace(" ", "-")}.png` });
  await ctx.close();
}

// The replays, in the order the post shows them. Each one is clicked and must end on the recorded result.
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on("pageerror", (e) => failures.push(`replays: page error: ${e.message}`));
await page.goto(url, { waitUntil: "networkidle" });
// The contents rail lists every section heading, in order, with its title. It also opens the sub-sections of the
// section in view; those are checked in interact.mjs, so they are left out here.
const heads = await page.$$eval("article.paper h2[id]", (hs) => hs.map((h) => [h.id, h.textContent]));
const sectionIds = new Set(heads.map(([id]) => id));
const rail = (await page.$$eval('aside[aria-label="Contents"] a', (as) => as.map((a) => [a.getAttribute("href").slice(1), a.textContent])))
  .filter(([id]) => sectionIds.has(id));
expect(heads.length === rail.length && heads.every(([id, text], i) => rail[i][0] === id && rail[i][1] === text),
  `contents rail ${JSON.stringify(rail)} does not match the headings ${JSON.stringify(heads)}`);

// Flipping the theme in place redraws the charts in the other palette.
await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
await page.locator("#figure-run").scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
const flipped = await page.locator("#figure-run .recharts-line path").first().getAttribute("stroke");
expect(flipped === "#5f8fe8", `after switching to dark, the run figure still draws in ${flipped}`);
await page.evaluate(() => (document.documentElement.dataset.theme = "light"));

const fig = (n) => page.locator(`#figure-${n}`);
const text = async (n) => (await fig(n).innerText()).replace(/\s+/g, " ");

async function check(n, what, act, wait, ok) {
  await fig(n).scrollIntoViewIfNeeded();
  await act(fig(n));
  await page.waitForTimeout(wait);
  const t = await text(n);
  expect(ok(t), `figure ${n} (${what}): ${t.slice(0, 160)}`);
  if (shots) await fig(n).screenshot({ path: `${shots}/figure-${n}.png` });
}

await check("autograd", "autograd", (f) => f.getByRole("button", { name: "Run backward" }).click(), 4000,
  (t) => t.includes("∂ -2") && t.includes("∂ 8") && !t.includes("∂ …"));
await check("autograd", "autograd, second expression", (f) => f.getByRole("button", { name: "x * x + x" }).click(), 2000,
  (t) => t.includes("∂ 7"));
await check("gradchecks", "gradient checks", (f) => f.getByRole("button", { name: "Run gradient checks" }).click(), 2000,
  (t) => /51 of 51 match, in [\d.]+ s/.test(t));
await check("tokenizer", "tokenizer", (f) => f.locator("select").selectOption("1"), 300, (t) => t.includes("Zor"));
await fig("heads").scrollIntoViewIfNeeded();
await page.waitForTimeout(500);
expect((await fig("heads").locator(".head-grid canvas").count()) === 64, "figure heads: expected 4 layers x 16 heads of thumbnails");
await check("generate", "generate", (f) => f.getByRole("button", { name: "Generate" }).click(), 1500,
  (t) => /tokens in [\d.]+ s \([\d.]+ tok\/s/.test(t) && t.includes("Once upon a time, there was a little"));
await check("chat", "chat", (f) => f.getByRole("button", { name: "Send" }).click(), 4500,
  (t) => t.includes("391") && /first token after [\d.]+ s/.test(t));
await check("rag", "retrieval", (f) => f.getByRole("button", { name: "Search and answer" }).click(), 1500,
  (t) => t.includes("Answer: German") && t.includes("Nikola Tesla"));
await check("agent", "agent", (f) => f.getByRole("button", { name: "Solve with the calculator" }).click(), 3000,
  (t) => t.includes("calculator 2 + (2 / 2) = 3") && t.includes("Final answer: 3"));

await browser.close();
if (failures.length) {
  console.log(failures.join("\n"));
  process.exit(1);
}
console.log(`post: ${modes.length} modes and 9 replays OK`);
