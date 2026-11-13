// Exercises the interactive pieces in a real browser against the static export.
//
//   npx serve out -l 3211 &
//   node scripts/interact.mjs [baseUrl]
//
// Each check prints ok/FAIL; the script exits non-zero if any fail.
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:3211";
const browser = await chromium.launch();
let failed = 0;

async function check(name, fn, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    const detail = await fn(page);
    if (errors.length) throw new Error(errors.join("; "));
    console.log(`ok   ${name}${detail ? ` (${detail})` : ""}`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${name}: ${e.message.split("\n")[0]}`);
  }
  await ctx.close();
}

const expect = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

await check("double-click switches theme and it survives a reload", async (page) => {
  await page.goto(base + "/about");
  const before = await page.getAttribute("html", "data-theme");
  await page.mouse.dblclick(1300, 600);
  await page.waitForTimeout(800);
  const after = await page.getAttribute("html", "data-theme");
  expect(after && after !== before, `theme stayed ${before}`);
  await page.reload();
  const persisted = await page.getAttribute("html", "data-theme");
  expect(persisted === after, `reload gave ${persisted}`);
  return `${before} -> ${after}`;
});

await check("widget mounts after client-side navigation", async (page) => {
  await page.goto(base + "/blog");
  await page.click('a[href="/blog/microgpt"]');
  await page.waitForURL("**/blog/microgpt");
  const root = page.locator("#microgpt-stepper");
  await root.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => (document.getElementById("microgpt-stepper")?.children.length ?? 0) > 0, null, { timeout: 5000 });
  return `${await root.locator("*").count()} nodes`;
});

await check("project card opens its write-up", async (page) => {
  await page.goto(base + "/projects");
  await page.waitForTimeout(1200);
  await page.locator("button", { hasText: "minitorch" }).first().click();
  const dialog = page.getByRole("dialog", { name: "minitorch" });
  await dialog.waitFor({ timeout: 3000 });
  const fade = await page.evaluate(() => document.documentElement.hasAttribute("data-write-up-open"));
  expect(fade, "chrome did not fade");
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached", timeout: 3000 });
});

await check("home widget responds: softmax temperature flattens the bars", async (page) => {
  await page.goto(base + "/");
  await page.getByRole("heading", { name: "Widgets" }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(1200);
  const toy = page.locator("figure:has(input[type=range])").first();
  const top = () => toy.locator("span.font-mono").first().innerText();
  const before = await top();
  await toy.locator('input[type="range"]').fill("4");
  await page.waitForTimeout(300);
  const after = await top();
  expect(parseInt(after) < parseInt(before), `top prob ${before} -> ${after}`);
  return `${before} -> ${after}`;
});

await check("home: post widget opens in a sheet and mounts", async (page) => {
  await page.goto(base + "/");
  await page.getByRole("heading", { name: "Widgets" }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  const row = page.locator("figure").first().locator("xpath=..");
  await row.evaluate((r) => (r.scrollLeft = r.scrollWidth));
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: /open it/ }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor({ timeout: 3000 });
  await page.waitForFunction(() => (document.querySelector('[role="dialog"] [id]')?.children.length ?? 0) > 0, null, { timeout: 5000 });
});

await check("footer garden grows under the pointer and clears", async (page) => {
  await page.goto(base + "/about");
  // Instant: the site's CSS smooth scrolling would otherwise still be gliding when the baseline is read.
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  const canvas = page.locator("footer canvas");
  const box = await canvas.boundingBox();
  // Pixels that are not the background colour (sampled at the corner): sticker plus growth.
  const ink = () => canvas.evaluate((c) => {
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    const [r, g, b] = [d[0], d[1], d[2]];
    let n = 0;
    for (let i = 0; i < d.length; i += 16) if (Math.abs(d[i] - r) + Math.abs(d[i + 1] - g) + Math.abs(d[i + 2] - b) > 30) n++;
    return n;
  });
  const sticker = await ink();
  for (let k = 0; k < 24; k++) await page.mouse.move(box.x + 60 + k * 30, box.y + 40 + (k % 5) * 30, { steps: 3 });
  await page.waitForTimeout(1200);
  const grown = await ink();
  expect(grown > sticker * 1.1, `no growth: ${sticker} -> ${grown}`);
  await page.getByRole("radio", { name: "jacaranda" }).click();
  await page.waitForTimeout(700); // the band fades over 500ms
  const bg = await page.locator("footer").evaluate((f) => getComputedStyle(f).backgroundColor);
  expect(bg === "rgb(239, 234, 246)", `palette did not repaint the band: ${bg}`);
  await page.getByRole("button", { name: "clear" }).click();
  await page.waitForTimeout(300);
  const cleared = await ink();
  expect(cleared <= sticker * 1.02, `clear left growth behind: ${sticker} vs ${cleared}`);
  return `${sticker} -> ${grown} -> ${cleared}`;
});

await check("first visit is light; double-click flips to dark and it survives a reload", async (page) => {
  await page.goto(base + "/about");
  const theme = () => page.getAttribute("html", "data-theme");
  expect((await theme()) === "light", `first visit on a dark-mode OS got ${await theme()}`);
  await page.waitForTimeout(400);
  await page.mouse.dblclick(1200, 300);
  await page.waitForTimeout(900);
  expect((await theme()) === "dark", "double-click did not flip to dark");
  await page.reload();
  await page.waitForTimeout(400);
  expect((await theme()) === "dark", `after a reload: theme ${await theme()}`);
  return "light -> dark, kept";
}, { colorScheme: "dark" });

await check("interviews: noindex, search and level filter narrow the list, a question link opens it", async (page) => {
  await page.goto(base + "/interviews");
  const robots = await page.getAttribute('meta[name="robots"]', "content");
  expect(/noindex/.test(robots ?? ""), `robots meta is ${robots}`);
  const count = () => page.locator("[data-iv-q][data-d]:not([hidden])").count();
  const all = await count();
  await page.getByRole("searchbox", { name: "Search the interview guide" }).fill("kv cache");
  await page.waitForTimeout(200);
  const searched = await count();
  expect(searched > 0 && searched < all, `search "kv cache" left ${searched} of ${all}`);
  await page.getByRole("searchbox", { name: "Search the interview guide" }).fill("");
  await page.getByRole("button", { name: "hard", exact: true }).click();
  const hard = await count();
  const wrong = await page.locator('[data-iv-q][data-d]:not([hidden]):not([data-d="hard"])').count();
  expect(hard > 0 && hard < all && wrong === 0, `hard filter: ${hard} shown, ${wrong} not hard`);
  const id = await page.locator("details[id]").nth(5).getAttribute("id");
  await page.goto(base + "/interviews#" + id);
  await page.waitForTimeout(400);
  expect(await page.locator(`details[id="${id}"]`).evaluate((d) => d.open), `#${id} did not open`);
  return `${all} questions, "kv cache" -> ${searched}, hard -> ${hard}`;
});

// The crayon box starts tucked away (layout.tsx ships data-crayons="hidden"); its sticks are inert until shown.
const showCrayons = async (page) => {
  await page.getByRole("button", { name: "show the crayons" }).click();
  await page.waitForTimeout(450);
};

await check("default accent is ubuntu purple; choosing crimson sticks after a reload", async (page) => {
  await page.goto(base + "/about");
  await showCrayons(page);
  const state = () => page.evaluate(() => [document.documentElement.dataset.accent ?? "none", getComputedStyle(document.documentElement).getPropertyValue("--accent").trim()]);
  const [attr, light] = await state();
  expect(attr === "ubuntu" && light === "#77216f", `first visit: data-accent ${attr}, accent ${light}`);
  const checked = await page.getByRole("radio", { name: "site colour: ubuntu purple" }).getAttribute("aria-checked");
  expect(checked === "true", `wheel shows ubuntu purple checked: ${checked}`);
  await page.getByRole("button", { name: "switch light and dark" }).click();
  await page.waitForTimeout(800);
  const [, dark] = await state();
  expect(dark === "#e08fd3", `dark-mode accent ${dark}`);
  await page.getByRole("radio", { name: "site colour: crimson red" }).click();
  await page.reload();
  const [after, red] = await state();
  expect(after === "none" && red === "#ff4d6d", `after choosing crimson and reloading: data-accent ${after}, accent ${red}`);
  return `ubuntu ${light} light / ${dark} dark; crimson kept as ${red}`;
});

await check("phone: the corner knob fans the colours out and one sticks after a reload", async (page) => {
  await page.goto(base + "/about");
  await page.getByRole("button", { name: "colour and light switches" }).click();
  await page.waitForTimeout(600);
  await page.getByRole("radio", { name: "site colour: darth vader black" }).click();
  await page.reload();
  expect((await page.getAttribute("html", "data-accent")) === "vader", "accent not restored on reload");
  return "vader kept";
}, { viewport: { width: 390, height: 844 } });

await check("left rail: a crayon changes the accent and it survives a reload", async (page) => {
  await page.goto(base + "/about");
  await showCrayons(page);
  const accent = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim());
  const before = await accent();
  await page.getByRole("radio", { name: "site colour: swag blue" }).click();
  const after = await accent();
  expect(after !== before, `accent stayed ${before}`);
  await page.reload();
  expect((await page.getAttribute("html", "data-accent")) === "swag-blue", "accent not restored on reload");
  return `${before} -> ${after}`;
});

await check("left rail: the crayons start hidden, › shows them, ‹ hides them, and each choice survives a reload", async (page) => {
  await page.goto(base + "/about");
  const box = page.locator("#crayon-box");
  const left = async () => (await box.boundingBox()).x + (await box.boundingBox()).width;
  expect((await left()) <= 0, `first visit: the crayons reach ${await left()}px in`);
  expect(await box.evaluate((el) => el.inert), "first visit: hidden crayons can take focus");
  await showCrayons(page);
  expect((await left()) > 40, "› did not bring the crayons out");
  await page.reload();
  expect((await page.getAttribute("html", "data-crayons")) === null, "shown crayons hid again after a reload");
  await page.getByRole("button", { name: "hide the crayons" }).click();
  await page.waitForTimeout(450);
  expect((await left()) <= 0, `the crayons still reach ${await left()}px in`);
  expect(await box.evaluate((el) => el.inert), "hidden crayons can still take focus");
  const moon = await page.getByRole("button", { name: "switch light and dark" }).boundingBox();
  expect(moon && moon.x >= 0, "the light switch went with the crayons");
  await page.reload();
  expect((await page.getAttribute("html", "data-crayons")) === "hidden", "hidden crayons came back after a reload");
  return "hidden first, shown and kept, hidden and kept";
});

await check("phone: the colour knob drops out of view while reading down, and comes back on scrolling up", async (page) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/blog/microgpt");
  const knob = page.getByRole("button", { name: "colour and light switches" });
  const top = async () => (await knob.boundingBox()).y;
  expect((await top()) < 844, "the knob starts out of view");
  for (let i = 0; i < 5; i++) await page.mouse.wheel(0, 400);
  await page.waitForTimeout(500);
  expect((await top()) >= 844, `while reading down the knob still sits at y=${await top()}`);
  await page.mouse.wheel(0, -300);
  await page.waitForTimeout(500);
  expect((await top()) < 844, "scrolling up did not bring the knob back");
  await page.setViewportSize({ width: 1440, height: 900 });
  return "out while reading, back on scroll up";
});

await check("the home intro is plain text on first paint, no typing animation", async (page) => {
  await page.goto(base + "/");
  const intro = await page.locator("header h1").first().innerText();
  expect(/^I.m Samit, an AI scientist at beltech\.ai\.$/.test(intro), `intro: "${intro}"`);
  return intro;
});

await check("post figures open full screen and any click closes them", async (page) => {
  await page.goto(base + "/blog/nn");
  const fig = page.locator(".prose [data-zoom]").first();
  expect((await page.locator(".prose [data-zoom]").count()) > 0, "no zoomable figures on /blog/nn");
  await fig.scrollIntoViewIfNeeded();
  await fig.click();
  const box = await page.locator("dialog.zoom[open] > *").boundingBox();
  expect(box && box.width > 620, `enlarged width ${box?.width}`);
  await page.mouse.click(20, 20);
  expect((await page.locator("dialog.zoom[open]").count()) === 0, "overlay stayed open");
  await fig.focus();
  await page.keyboard.press("Enter");
  expect((await page.locator("dialog.zoom[open]").count()) === 1, "Enter did not open the figure");
  await page.keyboard.press("Escape");
  expect((await page.locator("dialog.zoom[open]").count()) === 0, "Escape did not close it");
  return `${Math.round(box.width)}px wide`;
});

await check("j and k step through post headings, t goes to the top", async (page) => {
  await page.goto(base + "/blog/nn");
  // PostExtras tags the figures and adds its key handler in one effect: once a figure is tagged, j is heard.
  await page.waitForSelector(".prose [data-zoom]");
  const ids = [];
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("j");
    await page.waitForTimeout(900);
    ids.push(await page.evaluate(() => [...document.querySelectorAll(".prose h2[id], .prose h3[id]")].find((h) => Math.abs(h.getBoundingClientRect().top - 96) < 6)?.id));
  }
  expect(ids.every(Boolean) && new Set(ids).size === 3, `j landed on ${ids.join(", ")}`);
  await page.keyboard.press("k");
  await page.waitForTimeout(900);
  const back = await page.evaluate(() => [...document.querySelectorAll(".prose h2[id], .prose h3[id]")].find((h) => Math.abs(h.getBoundingClientRect().top - 96) < 6)?.id);
  expect(back === ids[1], `k landed on ${back}, expected ${ids[1]}`);
  await page.keyboard.press("t");
  await page.waitForTimeout(900);
  expect((await page.evaluate(() => scrollY)) === 0, "t did not reach the top");
  return ids.join(" -> ");
});

await check("a crayon wears down each time it is picked", async (page) => {
  await page.goto(base + "/about");
  await showCrayons(page);
  // ubuntu starts selected and pulled 20px further out; measure it unselected, as it ends.
  await page.getByRole("radio", { name: "site colour: crimson red" }).first().click();
  await page.waitForTimeout(400);
  const width = () => page.evaluate(() => {
    const b = document.querySelector('[role=radio][aria-label="site colour: ubuntu purple"] svg');
    return b.getBoundingClientRect().right;
  });
  const before = await width();
  // ubuntu is the default, so start away from it: three real picks of ubuntu.
  for (const name of ["swag blue", "ubuntu purple", "swag blue", "ubuntu purple", "swag blue", "ubuntu purple"]) await page.getByRole("radio", { name: `site colour: ${name}` }).first().click();
  await page.getByRole("radio", { name: "site colour: crimson red" }).first().click();
  await page.waitForTimeout(400);
  const after = await width();
  expect(before - after >= 4 && before - after <= 6, `tip moved ${before - after}px, want 4.5 (3 picks x 1.5px)`);
  return `tip ${(before - after).toFixed(1)}px shorter after 3 picks`;
});

await browser.close();
process.exit(failed ? 1 : 0);
