// WCAG contrast for the chrome, read from globals.css in light and dark.
// Checks: accent text (section heads) on paper, paper text on a selected pill,
// ink on the accent-tinted .chip and its hover, nav text on the paper, body/muted
// text on the paper-mixed surfaces. Exit 1 on any pair under 4.5.
// node scripts/contrast.mjs
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
const hex = (h) => (h.length === 4 ? "#" + [...h.slice(1)].map((c) => c + c).join("") : h);
const lum = (h) => {
  const c = hex(h).match(/\w\w/g).map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// color-mix(in srgb, a p%, b), per channel in gamma space, as browsers do for srgb.
const mix = (a, p, b) => "#" + [0, 1, 2].map((i) => {
  const [x, y] = [a, b].map((h) => parseInt(hex(h).slice(1 + 2 * i, 3 + 2 * i), 16));
  return Math.round(x * p + y * (1 - p)).toString(16).padStart(2, "0");
}).join("");

const block = (sel) => {
  const i = css.indexOf(sel + " {");
  if (i < 0) throw new Error(`no block ${sel}`);
  return css.slice(i, css.indexOf("}", i));
};
const vars = (s) => Object.fromEntries([...s.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})\b/g)].map((m) => [m[1], m[2]]));

const light = vars(block(":root"));
const dark = { ...light, ...vars(block(':root[data-theme="dark"]')) };
const themes = { purple: [light, dark] };

let bad = 0, n = 0;
const check = (label, fg, bg, min = 4.5) => {
  const r = ratio(fg, bg);
  n++;
  if (r < min) bad++;
  console.log(`${r < min ? "FAIL" : "ok  "} ${r.toFixed(2).padStart(5)}:1 ${label} (${fg} on ${bg})`);
};
for (const [id, modes] of Object.entries(themes)) {
  modes.forEach((t, i) => {
    const m = `${id} ${i ? "dark" : "light"}`;
    check(`${m}: accent heading on paper`, t.accent, t.bg);
    check(`${m}: paper on selected pill`, t.bg, t.accent);
    check(`${m}: ink on accent chip`, t.ink, mix(t.accent, 0.14, t.bg));
    check(`${m}: ink on hovered accent chip`, t.ink, mix(t.accent, 0.22, t.bg));
    check(`${m}: nav text on paper`, t.body, t.bg);
    // --surface / --surface-2 are mixed from ink and the theme paper (globals.css).
    check(`${m}: body on surface`, t.body, mix(t.ink, 0.04, t.bg));
    check(`${m}: muted on surface-2`, t.muted, mix(t.ink, 0.055, t.bg));
  });
}
// Interview difficulty chips (globals.css .iv-easy/.iv-med/.iv-hard) and the accent .badge.bf.
const levels = [["easy", "#3f8f3a", "#2f6e2b", "#8fd18a"], ["med", "#e8a317", "#8a5f00", "#f0c050"], ["hard", "#d9412b", "#b3321f", "#ff7a66"]];
for (const [id, [l, d]] of Object.entries(themes)) {
  for (const [lv, pig, lt, dk] of levels) {
    check(`${id} light: ${lv} chip`, lt, mix(pig, 0.14, l.bg));
    check(`${id} dark: ${lv} chip`, dk, mix(pig, 0.14, d.bg));
  }
  check(`${id} light: accent badge`, l.accent, mix(l.accent, 0.08, l.bg));
  check(`${id} dark: accent badge`, d.accent, mix(d.accent, 0.08, d.bg));
}
// Figure colour roles (--fig-*): strokes >= 3:1, inks >= 4.5:1, inks also on the role's 14% tint. surface-2 is the
// worst case of the papers a figure sits on (bg, surface, surface-2) in both modes.
for (const [id, modes] of Object.entries(themes)) {
  modes.forEach((t, i) => {
    const m = `${id} ${i ? "dark" : "light"}`, s2 = mix(t.ink, 0.055, t.bg);
    for (const r of ["input", "weight", "output", "grad", "focus", "target"]) {
      check(`${m}: fig ${r} stroke on surface-2`, t[`fig-${r}`], s2, 3);
      check(`${m}: fig ${r} ink on surface-2`, t[`fig-${r}-ink`], s2);
      check(`${m}: fig ${r} ink on its tint`, t[`fig-${r}-ink`], mix(t[`fig-${r}`], 0.14, s2));
    }
  });
}
console.log(`${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
