// Captures the home page's loss surface mid-sweep, pink and blue, for the home link-preview card (gen-og.mjs).
//
//   npx serve out -l 3211 &
//   node scripts/og-surface.mjs [base url] && npm run og
import path from "node:path";
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:3211";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1.5 });
await page.goto(base + "/");
const canvas = page.locator("figure canvas").first();
await canvas.waitFor({ timeout: 10000 });
// The surface alone, 800x600, over everything else.
await page.addStyleTag({ content: `figure:has(canvas) > div { position: fixed !important; inset: 0 auto auto 0; width: 800px !important; height: 600px !important; z-index: 99; background: var(--bg); } section:has(figure canvas) { transform: none !important; translate: none !important; left: 0 !important; }` });
await page.waitForTimeout(3500); // the opening drop has rolled out
await page.locator('button[aria-label="switch light and dark"]').dispatchEvent("click");
await page.waitForTimeout(950);
await page.screenshot({ path: path.join(import.meta.dirname, "art", "og-surface.png"), clip: { x: 0, y: 0, width: 800, height: 600 } });
await browser.close();
