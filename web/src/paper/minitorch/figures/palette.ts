"use client";

import { useContext, useEffect, useState } from "react";
import { Near } from "./Lazy";

// The chart colours, read from paper.css (--c-*) so the stylesheet stays their one source. Recharts writes colours into
// SVG attributes; CSS variables there work in Chromium but are not checked in Safari or Firefox, so the charts get the
// resolved values instead, and read them again when the site's theme flips.
const NAMES = ["ink", "muted", "rule", "bg", "fwd", "grad", "gray", "cpu", "metal", "cuda", "ramp1", "ramp2", "ramp3"] as const;
export type Palette = Record<(typeof NAMES)[number], string>;

function read(): Palette {
  const s = getComputedStyle(document.querySelector(".paper") ?? document.documentElement);
  return Object.fromEntries(NAMES.map((n) => [n, s.getPropertyValue(`--c-${n}`).trim()])) as Palette;
}

/** The theme's chart colours; null on the server and in the first render, which draw no chart yet. */
export function usePalette(): Palette | null {
  const [palette, setPalette] = useState<Palette | null>(null);
  // Every chart waits for its palette, so a figure that is not near the screen yet stays undrawn.
  const near = useContext(Near);
  useEffect(() => {
    if (!near) return;
    const update = () => setPalette(read());
    update();
    const watch = new MutationObserver(update);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => watch.disconnect();
  }, [near]);
  return palette;
}
