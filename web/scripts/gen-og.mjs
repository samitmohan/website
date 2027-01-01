#!/usr/bin/env node
/**
 * Generates the Open Graph cards into public/og/ - one for the site, one per
 * post.
 *
 * Run by hand (`npm run og`). Output is committed like the other generated
 * art, so a deploy never depends on this running.
 *
 * It replaces two Next route files that used `new ImageResponse(<jsx/>)` from
 * next/og. That is satori underneath, so this is the same renderer with the
 * framework taken out: satori returns SVG, sharp writes the PNG, and both were
 * already dependencies of this repo.
 *
 * Source Sans 3 comes from scripts/fonts/*.ttf because satori parses
 * ttf/otf and not the woff2 that next/font serves.
 */
import { mkdirSync, readFileSync } from "fs";
import path from "path";
import satori from "satori";
import sharp from "sharp";
import { getAllPosts, formatPostDate } from "../src/lib/blog.ts";

const HERE = import.meta.dirname;
const FONTS = path.join(HERE, "fonts");
const OUT = path.join(HERE, "..", "public", "og");

const W = 1200;
const H = 630;

/* Straight off the palette in globals.css: paper and accent of the light theme. */
const GROUND = "#F8F3F7";
const INK = "#111111";
const INK_2 = "#6B6A66";
const INK_4 = "#8D8B85";
const ACCENT = "#77216F";

const fonts = [
  { name: "Source Sans 3", data: readFileSync(path.join(FONTS, "SourceSans3-Regular.ttf")), weight: 400, style: "normal" },
  { name: "Source Sans 3", data: readFileSync(path.join(FONTS, "SourceSans3-Bold.ttf")), weight: 700, style: "normal" },
];

const el = (type, style, children) => ({ type, props: { style, children } });

/**
 * satori has no block layout, so every container states display: flex. A div
 * with two children and no display is a satori error, not a browser's
 * best guess.
 */
function card({ title, sub, footer, titleSize }) {
  return el(
    "div",
    {
      width: "100%",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      padding: "72px 80px",
      background: GROUND,
      color: INK,
      fontFamily: "Source Sans 3",
    },
    [
      el("div", { display: "flex", alignItems: "center", gap: "14px", fontSize: 18, letterSpacing: 2, color: INK_4 }, [
        el("div", { width: 14, height: 14, borderRadius: 7, background: ACCENT, display: "flex" }, []),
        el("div", { display: "flex", fontSize: 26, letterSpacing: 0 }, "samitmohan.in"),
      ]),
      /* marginTop rather than gap: satori accepts `gap` and then ignores it
         on a column, so the description sat against the title's descenders. */
      el("div", { display: "flex", flexDirection: "column" }, [
        el("div", { display: "flex", fontSize: titleSize, fontWeight: 700, lineHeight: 1.05, letterSpacing: -1, color: INK }, title),
        sub
          ? el("div", { display: "flex", marginTop: 26, fontSize: 30, lineHeight: 1.4, color: INK_2 }, sub)
          : null,
      ].filter(Boolean)),
      el("div", { display: "flex", fontSize: 26, color: ACCENT }, footer),
    ],
  );
}

async function write(name, node) {
  const svg = await satori(node, { width: W, height: H, fonts });
  const file = path.join(OUT, `${name}.png`);
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(file);
  const bytes = readFileSync(file).length;
  console.log(`  public/og/${name}.png`.padEnd(46) + `${bytes} B`);
}

mkdirSync(OUT, { recursive: true });

/* The home card: the loss surface lit by the mirror ball, as the site draws it in the dark. The surface is a capture of
   the real one (scripts/art/og-surface.png), on the dark theme's own ground so its edges do not show. */
const dataUri = (png) => `data:image/png;base64,${png.toString("base64")}`;
const img = (src, style) => ({ type: "img", props: { src, style } });
// A feed shows the card at about a third of its size, so the thin lines are brightened; the ground (12, 9, 12) stays put.
const surface = await sharp(path.join(HERE, "art", "og-surface.png")).removeAlpha().linear([2, 2, 2], [-12, -9, -12]).png().toBuffer();
await write(
  "index",
  el("div", { width: "100%", height: "100%", display: "flex", position: "relative", background: "#0C090C", color: "#EDEDED", fontFamily: "Source Sans 3" }, [
    img(dataUri(surface), { position: "absolute", left: 450, top: 0, width: 800, height: 600 }),
    el("div", { position: "absolute", left: 72, top: 64, display: "flex", alignItems: "center", fontSize: 28, color: "#A1A1A1" }, [
      img(dataUri(readFileSync(path.join(HERE, "..", "public", "icon1.png"))), { width: 52, height: 52, marginRight: 16 }),
      el("div", { display: "flex" }, "samitmohan.in"),
    ]),
    el("div", { position: "absolute", left: 72, bottom: 64, width: 560, display: "flex", flexDirection: "column" }, [
      el("div", { display: "flex", fontSize: 92, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }, "samit mohan"),
      el("div", { display: "flex", marginTop: 16, fontSize: 30, lineHeight: 1.35, color: "#D4D4D4" }, "AI scientist at beltech.ai, running inference on 300 cameras across 27 cities."),
    ]),
  ]),
);

// One card per top-level page, so a shared /blog link does not look like the home page.
const PAGES = [
  ["blog", "Blog", "Notes on transformers, inference and training."],
  ["about", "About", "AI scientist at beltech.ai."],
];
for (const [name, title, sub] of PAGES) {
  await write(name, card({ title, sub, footer: "samit mohan", titleSize: 112 }));
}

for (const post of getAllPosts()) {
  /* Long titles get a smaller size rather than a clipped card. The thresholds
     are where 1040px of usable width runs out at each step, measured by
     rendering the longest title on the blog. */
  const n = post.title.length;
  const titleSize = n > 58 ? 60 : n > 38 ? 76 : 96;
  await write(
    post.slug,
    card({
      title: post.title,
      sub: post.description ?? "",
      footer: `${formatPostDate(post.date)} · ${post.readingTime} min`,
      titleSize,
    }),
  );
}
