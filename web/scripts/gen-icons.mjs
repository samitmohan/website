// The favicons: a mirror ball simplified to big tiles, because the nav's real one (DiscoBall.tsx) is mud at 16px.
// Lit as in the dark theme: pink from the left, white from above, blue from the right.
//
//   npm run icons      Output is committed, so a deploy never depends on this running.
import { writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const OUT = path.join(import.meta.dirname, "..", "public");
const R = 31;
const rad = (d) => (d * Math.PI) / 180;
const LIGHTS = [[-0.62, 0.1, 0.78, [255, 70, 180]], [0.1, 0.62, 0.78, [255, 255, 255]], [0.62, -0.15, 0.77, [80, 135, 255]]];

// Tiles 30 degrees square, seen from the front: about 4px wide in the middle of a 16px icon.
const tiles = [];
for (let lat = -90; lat < 90; lat += 30) {
  for (let lon = -75; lon < 75; lon += 30) {
    const corner = (la, lo) => `${(32 + R * Math.cos(rad(la)) * Math.sin(rad(lo))).toFixed(1)} ${(32 - R * Math.sin(rad(la))).toFixed(1)}`;
    const la = rad(lat + 15), lo = rad(lon + 15);
    const n = [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)];
    const rgb = [88, 88, 100];
    for (const [x, y, z, c] of LIGHTS) {
      const k = Math.max(0, n[0] * x + n[1] * y + n[2] * z) ** 7;
      c.forEach((v, i) => (rgb[i] += v * k));
    }
    const g = 2; // degrees of dark gap on each side
    const pts = [corner(lat + g, lon + g), corner(lat + 30 - g, lon + g), corner(lat + 30 - g, lon + 30 - g), corner(lat + g, lon + 30 - g)];
    tiles.push(`<path fill="rgb(${rgb.map((v) => Math.min(255, Math.round(v)))})" d="M${pts.join("L")}Z"/>`);
  }
}
const ball = `<circle cx="32" cy="32" r="${R}" fill="#26222e"/>${tiles.join("")}`;
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}</svg>\n`;

writeFileSync(path.join(OUT, "icon.svg"), svg(ball));
const png = (file, px, body) => sharp(Buffer.from(svg(body)), { density: 72 * (px / 64) * 4 }).resize(px, px).png({ compressionLevel: 9 }).toFile(path.join(OUT, file));
await png("icon0.png", 32, ball);
await png("icon1.png", 192, ball);
// iOS paints no ground of its own, so this one is opaque: the ball on the dark theme's ground.
await png("apple-touch-icon.png", 180, `<rect width="64" height="64" fill="#0c090c"/><g transform="translate(8 8) scale(.75)">${ball}</g>`);
