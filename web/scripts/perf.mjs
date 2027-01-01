// How fast the site feels, measured in Chromium with the CPU slowed 4x (a mid-range phone): per route, the first
// paint, the largest paint, the main thread blocked while loading, the frames while scrolling the whole page, and
// the work the browser did during that scroll; then the time from clicking a post in /blog to its title showing.
//
//   node scripts/perf.mjs [base url] [route ...]
//
// Point it at the static export (`npx serve out -l 3211`). Headless Chromium paints in software, so compare runs
// with each other, not with a phone.
import { chromium } from "playwright";

const args = process.argv.slice(2);
const base = args[0] ?? "http://localhost:3211";
const routes = args.length > 1 ? args.slice(1) : ["/", "/blog", "/blog/microgpt", "/blog/minitorch", "/about"];
const CPU = 4;

const browser = await chromium.launch();
const rows = [];
const failures = [];
for (const route of routes) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });
  await cdp.send("Performance.enable");
  await page.addInitScript(() => {
    window.__long = 0;
    window.__lcp = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__long += Math.max(0, e.duration - 50)))).observe({ type: "longtask", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__lcp = e.startTime))).observe({ type: "largest-contentful-paint", buffered: true });
  });
  // A fresh tab spends 2-3 s (at 4x) setting up fonts on its first line of text, on any site, even a page that says
  // only "hello". Warm the tab on the same origin first, so the numbers below are the route's own. "load" fires before
  // that first paint; leaving then moves the stall onto the route, so wait for the warm page to paint.
  await page.route("**/__warm", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<p>warm</p>" }));
  await page.goto(base + "/__warm", { waitUntil: "load" });
  await page.waitForFunction(() => performance.getEntriesByName("first-contentful-paint").length > 0, null, { timeout: 15000 });
  await page.goto(base + route, { waitUntil: "load" });
  await page.waitForTimeout(2500);
  const load = await page.evaluate(() => ({
    fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0,
    lcp: window.__lcp,
    blocked: window.__long,
    nodes: document.getElementsByTagName("*").length,
  }));

  // Scroll top to bottom at a steady reading-skim pace, timing every frame.
  const metrics = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const before = await metrics();
  await page.evaluate(() => {
    window.__frames = [];
    let last = performance.now();
    const tick = (t) => {
      window.__frames.push(t - last);
      last = t;
      if (window.__frames.length < 100000) window.__raf = requestAnimationFrame(tick);
    };
    window.__raf = requestAnimationFrame(tick);
  });
  // Links to posts must not prefetch them (CLAUDE.md): a post's payload is 0.1-1 MB, and a page linking to five of
  // them downloaded every one while the reader scrolled past.
  const prefetched = new Set();
  page.on("request", (r) => {
    const m = r.url().match(/\/blog\/([^/]+)\/__next\..*\.txt/);
    if (m && "/blog/" + m[1] !== route) prefetched.add("/blog/" + m[1]);
  });
  const height = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const steps = Math.min(120, Math.max(20, Math.ceil(height / 300)));
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, height / steps);
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(300);
  const frames = await page.evaluate(() => {
    cancelAnimationFrame(window.__raf);
    return window.__frames.slice(2);
  });
  const after = await metrics();
  const sorted = [...frames].sort((a, b) => a - b);
  rows.push({
    route,
    "first paint ms": Math.round(load.fcp),
    "largest paint ms": Math.round(load.lcp),
    "blocked ms": Math.round(load.blocked),
    nodes: load.nodes,
    "scroll frames": frames.length,
    "median frame ms": +sorted[Math.floor(sorted.length / 2)]?.toFixed(1),
    "p95 frame ms": +sorted[Math.floor(sorted.length * 0.95)]?.toFixed(1),
    "frames > 50ms": frames.filter((f) => f > 50).length,
    "script ms": Math.round((after.ScriptDuration - before.ScriptDuration) * 1000),
    "style ms": Math.round((after.RecalcStyleDuration - before.RecalcStyleDuration) * 1000),
    "layout ms": Math.round((after.LayoutDuration - before.LayoutDuration) * 1000),
    "task ms": Math.round((after.TaskDuration - before.TaskDuration) * 1000),
    "posts prefetched": prefetched.size,
  });
  if (prefetched.size) failures.push(`${route} prefetched ${[...prefetched].join(", ")} without a click`);
  await ctx.close();
}
console.table(rows);

// Client navigation: /blog -> the first post, as a reader clicks it.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });
  await page.goto(base + "/blog", { waitUntil: "networkidle" });
  const link = page.locator('main li a[href^="/blog/"]').first();
  const href = await link.getAttribute("href");
  const t0 = Date.now();
  await link.click();
  await page.waitForURL("**" + href);
  await page.locator("h1").first().waitFor();
  console.log(`click /blog -> ${href}: ${Date.now() - t0} ms to the new title`);
  await ctx.close();
}
await browser.close();
if (failures.length) {
  console.log(failures.join("\n"));
  process.exit(1);
}
