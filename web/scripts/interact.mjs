// Exercises the interactive pieces in a real browser against the static export.
//
//   npx serve out -l 3211 &
//   node scripts/interact.mjs [baseUrl]
//
// Each check prints ok/FAIL; the script exits non-zero if any fail.
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:3211";
const browser = await chromium.launch();
const [part, parts] = (process.argv[3] ?? "1/1").split("/").map(Number); // e.g. 1/2 and 2/2 side by side
let failed = 0;
let nth = 0;

async function check(name, fn, opts = {}) {
  if (nth++ % parts !== part - 1) return;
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

await check("the disco ball rolls across its slot, flips the theme, then stops drawing", async (page) => {
  await page.goto(base + "/about");
  const button = page.getByRole("button", { name: "switch light and dark" });
  const ball = button.locator("canvas").last();
  const pixels = () => ball.evaluate((c) => c.toDataURL());
  const x0 = (await ball.boundingBox()).x;
  await button.click();
  await page.mouse.move(700, 450);
  await page.waitForTimeout(2500);
  expect((await page.getAttribute("html", "data-theme")) === "dark", "click did not flip to dark");
  const x1 = (await ball.boundingBox()).x;
  expect(Math.abs(x1 - x0 - 30) < 1, `ball moved ${x1 - x0}px, not 30`);
  const rest = await pixels();
  await page.waitForTimeout(300);
  expect((await pixels()) === rest, "still drawing at rest");
});

await check("phone: the light switch is one tap away, and the nav leaves while reading down", async (page) => {
  await page.goto(base + "/blog");
  const button = page.getByRole("button", { name: "switch light and dark" });
  await button.tap();
  await page.waitForTimeout(900);
  expect((await page.getAttribute("html", "data-theme")) === "dark", "a tap did not flip to dark");
  await page.evaluate(() => scrollTo({ top: 900, behavior: "instant" }));
  await page.waitForTimeout(500);
  const b = await button.boundingBox();
  expect(b.y + b.height < 0, `while reading down the switch still sits at y=${b.y}`);
  await page.evaluate(() => scrollBy({ top: -200, behavior: "instant" }));
  await page.waitForTimeout(500);
  expect((await button.boundingBox()).y >= 0, "scrolling up did not bring the nav back");
}, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

await check("lights out sweeps colour over the loss surface, then leaves it in ink", async (page) => {
  await page.goto(base + "/");
  const canvas = page.locator("figure canvas").first();
  await canvas.waitFor({ timeout: 8000 });
  await page.waitForTimeout(3500); // the opening drop has rolled out
  await page.getByRole("button", { name: "reset" }).click(); // the accent ball and trail are coloured too
  // Saturated pixels in a screenshot of the surface's upper half (no caption there).
  const coloured = async () => {
    const b = await canvas.boundingBox();
    const png = (await page.screenshot({ clip: { x: b.x, y: b.y, width: b.width, height: b.height * 0.8 } })).toString("base64");
    return page.evaluate(async (src) => {
      const img = new Image();
      img.src = "data:image/png;base64," + src;
      await img.decode();
      const c = new OffscreenCanvas(img.width, img.height).getContext("2d");
      c.drawImage(img, 0, 0);
      const d = c.getImageData(0, 0, img.width, img.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 60) n++;
      return n;
    }, png);
  };
  await page.getByRole("button", { name: "switch light and dark" }).click();
  await page.mouse.move(300, 700);
  await page.waitForTimeout(900);
  const lit = await coloured();
  await page.waitForTimeout(3000);
  const rest = await coloured();
  expect(lit > 500 && rest < lit / 20, `coloured pixels: ${lit} mid-sweep, ${rest} after`);
  // Hovering the ball in the dark lights the surface faintly; leaving it lets the light go.
  await page.getByRole("button", { name: "switch light and dark" }).hover();
  await page.waitForTimeout(1500);
  const glow = await coloured();
  await page.mouse.move(300, 700);
  await page.waitForTimeout(2200);
  const gone = await coloured();
  expect(glow > 100 && gone < glow / 10, `coloured pixels: ${glow} while hovering the ball, ${gone} after`);
  return `${lit} coloured pixels mid-sweep, ${rest} after; ${glow} while hovering the ball, ${gone} after`;
});

await check("light switch: three quick clicks flip three times, and a hovered ball keeps turning through them", async (page) => {
  await page.goto(base + "/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2500);
  const b = await page.getByRole("button", { name: "switch light and dark" }).boundingBox();
  await page.mouse.move(b.x + 30, b.y + 16);
  await page.evaluate(() => {
    window.seen = { flips: 0, stops: 0 };
    addEventListener("themechange", () => window.seen.flips++);
    addEventListener("discospin", (e) => (window.seen.stops += !e.detail));
  });
  for (let k = 0; k < 3; k++) {
    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.move(b.x + 30 + (k % 2), b.y + 16);
    await page.waitForTimeout(250);
  }
  const { flips, stops } = await page.evaluate(() => window.seen);
  expect(flips === 3 && stops === 0, `${flips} flips, hover lost ${stops} times`);
});

await check("footer: the same garden stays through a page change", async (page) => {
  await page.setViewportSize({ width: 1280, height: 2600 }); // tall enough to have the footer in view
  await page.goto(base + "/", { waitUntil: "domcontentloaded" });
  const garden = page.locator("footer canvas");
  await garden.waitFor({ timeout: 8000 });
  await garden.evaluate((c) => (c.dataset.kept = c.width));
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "about" }).click();
  await page.waitForURL(/\/about/);
  const [kept, now] = await garden.evaluate((c) => [c.dataset.kept, String(c.width)]);
  expect(kept === now, `the garden was ${kept}px wide, now ${now}px`);
});

await check("theme switch: the whole page has changed on the reveal's first frame", async (page) => {
  await page.goto(base + "/");
  await page.waitForTimeout(1500);
  const ball = page.getByRole("button", { name: "switch light and dark" });
  const settled = () => page.evaluate(() => [document.querySelector("footer"), document.body].map((el) => getComputedStyle(el).backgroundColor).join());
  for (const way of ["dark", "light"]) {
    await page.evaluate(() => {
      window.first = new Promise((done) => addEventListener("themechange", () => requestAnimationFrame(() => done({
        colours: [document.querySelector("footer"), document.body].map((el) => getComputedStyle(el).backgroundColor).join(),
        fading: document.getAnimations().filter((a) => a instanceof CSSTransition && /color/.test(a.transitionProperty)).length,
      })), { once: true }));
    });
    await ball.click();
    const first = await page.evaluate(() => window.first);
    await page.waitForTimeout(1500);
    expect(first.fading === 0, `to ${way}: ${first.fading} colours still fading`);
    expect(first.colours === (await settled()), `to ${way}: opened on ${first.colours}, ended on ${await settled()}`);
  }
});

await check("404: the run starts at NaN, and a lower learning rate converges and shows the way home", async (page) => {
  await page.goto(base + "/no-such-page");
  const home = page.getByRole("link", { name: "converged, go home" });
  expect(/NaN/.test(await page.locator("main [aria-live]").innerText()), "does not start diverged");
  expect((await home.count()) === 0, "the way home shows before converging");
  const lr = page.getByRole("slider", { name: /learning rate/ });
  await lr.fill("0.05");
  expect((await home.count()) === 0, "a crawling run counts as converged");
  await lr.fill("1.5");
  await home.click();
  await page.waitForURL(base + "/");
});

await check("about: the stackgrad diagram waits, plays when scrolled to, and plays again on hover", async (page) => {
  await page.goto(base + "/about");
  const fig = page.locator("#projects .project-face");
  const running = () => fig.evaluate((f) => f.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length);
  await page.waitForTimeout(400);
  expect(await fig.evaluate((f) => f.classList.contains("wait")), "not waiting off screen");
  await fig.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  expect((await running()) > 0, "did not play on scroll");
  await page.waitForTimeout(2500);
  expect((await running()) === 0, "still playing");
  await fig.hover();
  await page.waitForTimeout(200);
  expect((await running()) > 0, "hover did not replay it");
}, { viewport: { width: 1000, height: 600 } });

await check("about shows stackgrad as the one project, and nothing links to /projects", async (page) => {
  await page.goto(base + "/about");
  const names = await page.locator("#projects h3").allInnerTexts();
  expect(names.join() === "stackgrad", `projects: ${names}`);
  expect((await page.locator('a[href^="/projects"]').count()) === 0, "a link to /projects is left");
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
  // Switch palette first, so the bare-sticker baseline and the cleared count are measured in the same colours.
  await page.getByRole("radio", { name: "jacaranda" }).click();
  await page.waitForTimeout(700); // the band fades over 500ms
  const bg = await page.locator("footer").evaluate((f) => getComputedStyle(f).backgroundColor);
  expect(bg === "rgb(239, 234, 246)", `palette did not repaint the band: ${bg}`);
  // The sticker boils: every 120ms frame is drawn a little differently, up to 8% in ink. Compare the lightest of 12 frames.
  const bare = async () => {
    let least = Infinity;
    for (let k = 0; k < 12; k++) {
      least = Math.min(least, await ink());
      await page.waitForTimeout(125);
    }
    return least;
  };
  const sticker = await bare();
  for (let k = 0; k < 24; k++) await page.mouse.move(box.x + 60 + k * 30, box.y + 40 + (k % 5) * 30, { steps: 3 });
  await page.waitForTimeout(1200);
  const grown = await ink();
  expect(grown > sticker * 1.1, `no growth: ${sticker} -> ${grown}`);
  await page.getByRole("button", { name: "clear" }).click();
  await page.waitForTimeout(300);
  const cleared = await bare();
  expect(cleared <= sticker * 1.05, `clear left growth behind: ${sticker} vs ${cleared}`);
  return `${sticker} -> ${grown} -> ${cleared}`;
});

await check("first visit follows the device; a flip overrides it and survives a reload", async (page) => {
  await page.goto(base + "/about");
  const theme = () => page.getAttribute("html", "data-theme");
  expect((await theme()) === "dark", `first visit on a dark-mode OS got ${await theme()}`);
  await page.waitForTimeout(400);
  await page.mouse.dblclick(1200, 300);
  await page.waitForTimeout(900);
  expect((await theme()) === "light", "double-click did not flip to light");
  await page.reload();
  await page.waitForTimeout(400);
  expect((await theme()) === "light", `after a reload: theme ${await theme()}`);
  return "dark -> light, kept";
}, { colorScheme: "dark" });

await check("phone: the contents strip comes with the nav mid-post, opens, marks the section in view, and jumps", async (page) => {
  await page.goto(base + "/blog/math");
  const button = page.getByRole("button", { name: /^contents/ });
  const sheet = page.locator("nav#contents");
  expect(!(await button.isVisible()), "the strip shows at the top, next to the list itself");
  await page.waitForTimeout(1500);
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight / 2, behavior: "instant" }));
  await page.waitForTimeout(500);
  expect((await button.boundingBox()).y < 0, "the strip stays over the text while reading down");
  await page.evaluate(() => scrollBy({ top: -200, behavior: "instant" }));
  await page.waitForTimeout(500);
  await button.click();
  const mark = sheet.locator("[aria-current]");
  await mark.waitFor();
  const [m, s] = [await mark.boundingBox(), await sheet.boundingBox()];
  expect(m.y >= s.y && m.y + m.height <= s.y + s.height + 1, "the current section is scrolled out of the list");
  const first = sheet.locator("a").first();
  const id = (await first.getAttribute("href")).slice(1);
  await first.click();
  expect(!(await sheet.isVisible()), "the list stays open after a jump");
  await page.waitForFunction((id) => Math.abs(document.getElementById(id).getBoundingClientRect().top - 96) < 40, id, { timeout: 5000 });
}, { viewport: { width: 390, height: 844 }, hasTouch: true });

await check("the home intro is plain text on first paint, no typing animation", async (page) => {
  await page.goto(base + "/");
  const intro = await page.locator("h1[data-hero]").first().innerText();
  expect(/^Hey, I.m Samit, an AI scientist at beltech\.ai\.$/.test(intro), `intro: "${intro}"`);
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

await check("huffman widget builds the post's code and the right averages", async (page) => {
  await page.goto(base + "/blog/compression-is-intelligence");
  const w = page.locator("#cii-huffman");
  const want = { "½ ¼ ⅛ ⅛": ["0,10,110,111", "1.750"], "¼ each": ["00,01,10,11", "2.000"], "five symbols": ["11,00,01,100,101", "2.200"], "one at 0.97": ["1,010,011,00", "1.050"] };
  for (const [preset, [codes, avg]] of Object.entries(want)) {
    await w.getByRole("button", { name: preset }).click();
    while (await w.getByRole("button", { name: "Merge next" }).isEnabled()) await w.getByRole("button", { name: "Merge next" }).click();
    // Codewords sit under the leaves, drawn in symbol order A, B, C, ...
    const got = await w.evaluate((el) => [...el.querySelectorAll("svg text")].filter((t) => t.style.fontSize === "16px").map((t) => t.textContent).join(","));
    const shown = await w.locator(".cii-ro").first().locator(".v").textContent();
    expect(got === codes, `${preset}: codes ${got}, want ${codes}`);
    expect(shown === avg, `${preset}: average ${shown}, want ${avg}`);
  }
  return "4 presets";
});

await check("shannon game counts guesses and keeps j/k/t from scrolling the page", async (page) => {
  await page.goto(base + "/blog/compression-is-intelligence");
  const w = page.locator("#cii-shannon");
  await w.locator(".cii-game").scrollIntoViewIfNeeded();
  await w.locator(".cii-game").focus();
  const y0 = await page.evaluate(() => scrollY);
  for (const c of "i thought i ") await page.keyboard.press(c === " " ? "Space" : c);
  await page.keyboard.press("z");
  expect(await w.locator('[data-k="z"]').isDisabled(), "wrong guess z not crossed out");
  await w.locator('[data-k="w"]').click();
  const nums = await w.locator(".cii-ch i").allTextContents();
  const ro = Object.fromEntries(await w.locator(".cii-ro").evaluateAll((els) => els.map((e) => [e.querySelector(".k").textContent, e.querySelector(".v").textContent])));
  expect(nums.slice(0, 13).join("") === "1".repeat(12) + "2", `guess counts ${nums.join("")}`);
  // 12 letters on the first guess, 1 on the second: bounds 2/13 and H(12/13, 1/13).
  expect(ro["your bits per letter, Shannon's bounds"] === "0.15 to 0.39", `bounds ${ro["your bits per letter, Shannon's bounds"]}`);
  expect((await page.evaluate(() => scrollY)) === y0, "typing scrolled the page");
  return `${ro["letters guessed"]}, ${ro["your bits per letter, Shannon's bounds"]}`;
});

await check("contents rail opens the sub-sections of the section in view, and only those", async (page) => {
  await page.goto(base + "/blog/nn");
  const rail = page.locator('aside[aria-label="Contents"]');
  await rail.waitFor();
  // The first h3 outside the first section, so it must start closed; and every heading of its section.
  const { target, section } = await page.evaluate(() => {
    const groups = [];
    for (const h of document.querySelectorAll(".prose h2[id], .prose h3[id]"))
      if (h.tagName === "H2" || !groups.length) groups.push([h]);
      else groups.at(-1).push(h);
    const g = groups.slice(1).find((g) => g.length > 1);
    return { target: g?.[1].id, section: g?.map((h) => h.id) };
  });
  expect(target, "no h3 outside the first section on /blog/nn");
  const link = rail.locator(`a[href="#${target}"]`);
  expect((await link.count()) === 0, `#${target} listed before its section is reached`);
  // Instant jumps, repeated: smooth scroll and lazy images above the heading move it after the first one.
  for (let i = 0; i < 3; i++) {
    await page.evaluate((id) => document.getElementById(id).scrollIntoView({ block: "start", behavior: "instant" }), target);
    await page.waitForTimeout(400);
  }
  expect((await link.count()) === 1, `#${target} still closed after scrolling to it`);
  const current = (await rail.locator("a[aria-current]").getAttribute("href"))?.slice(1);
  expect(section.includes(current), `rail marks #${current}, outside the section of #${target}`);
  const shown = await rail.locator("a").count();
  const all = await page.locator(".prose h2[id], .prose h3[id]").count();
  expect(shown < all, `rail lists all ${all} headings; other sections' sub-sections should stay closed`);
  return `#${target}, ${shown} of ${all} headings listed`;
});

await check("contents rail stays on screen and keeps the current heading in view on the longest post", async (page) => {
  await page.goto(base + "/blog/torch");
  await page.locator('aside[aria-label="Contents"]').waitFor();
  const bad = await page.evaluate(async () => {
    const aside = document.querySelector('aside[aria-label="Contents"]');
    const out = [];
    for (let y = 0; y < document.documentElement.scrollHeight; y += 500) {
      scrollTo({ top: y, behavior: "instant" });
      await new Promise((r) => setTimeout(r, 60));
      if (getComputedStyle(aside).opacity === "0") continue;
      const box = aside.getBoundingClientRect(), cur = aside.querySelector("[aria-current]")?.getBoundingClientRect();
      if (box.bottom > innerHeight) out.push(`y=${y}: rail ends at ${Math.round(box.bottom)} of ${innerHeight}`);
      if (cur && (cur.top < box.top - 1 || cur.bottom > box.bottom + 1)) out.push(`y=${y}: current heading scrolled out of the rail`);
    }
    return out;
  });
  expect(bad.length === 0, bad.slice(0, 3).join("; "));
}, { viewport: { width: 1280, height: 800 } });

await check("home loss surface: Enter or Space drops a ball without scrolling the page", async (page) => {
  await page.goto(base + "/");
  const surface = page.getByRole("button", { name: /^Loss surface/ });
  await surface.waitFor({ timeout: 8000 });
  const caption = page.locator("figure figcaption .meta").first();
  expect(/click to drop a ball/.test(await caption.innerText()), "hint missing before any drop");
  await surface.focus();
  // Focus smooth-scrolls a below-the-fold surface into view; read y0 only once that scroll has settled.
  let y0 = -1;
  for (let y = await page.evaluate(() => scrollY); y !== y0; y = await page.evaluate(() => scrollY)) {
    y0 = y;
    await page.waitForTimeout(150);
  }
  await page.keyboard.press(" ");
  await page.waitForTimeout(300);
  expect((await page.evaluate(() => scrollY)) === y0, "Space scrolled the page");
  expect(/sgd/.test(await caption.innerText()), `caption after Space: "${await caption.innerText()}"`);
  await page.keyboard.press("Enter");
  return (await caption.innerText()).replace(/\s+/g, " ");
});

await check("posts end with a reply-by-email link that names the post", async (page) => {
  await page.goto(base + "/blog/nn");
  const title = await page.locator("h1.page-title").innerText();
  const href = await page.getByRole("link", { name: "reply by email" }).getAttribute("href");
  expect(href === `mailto:samitmohan@gmail.com?subject=${encodeURIComponent(`Re: ${title}`)}`, `href ${href}`);
  return decodeURIComponent(href.split("subject=")[1]);
});

await browser.close();
process.exit(failed ? 1 : 0);
