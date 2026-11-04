"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

// The placeholder has the real caption, so the first paint already shows it
// instead of waiting for the three.js chunk (it was the LCP element at 6.0s).
const placeholder = (
  <figure className="relative">
    <div className="aspect-[3/2] w-full rounded-[var(--radius)]" />
    <figcaption className="pointer-events-none absolute inset-x-3 bottom-2">
      <span className="meta">click the surface to drop a ball</span>
    </figcaption>
  </figure>
);

const LossSurface = dynamic(() => import("./LossSurface").then((m) => m.LossSurface), {
  ssr: false,
  loading: () => placeholder,
});

/** three.js is the heaviest chunk on the site; it is fetched only once the page has loaded and gone idle. */
export function LossSurfaceLazy() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Safari has no requestIdleCallback; a short timeout after load stands in for it.
    let cancel = () => {};
    const go = () => {
      if ("requestIdleCallback" in window) {
        const id = requestIdleCallback(() => setReady(true), { timeout: 3000 });
        cancel = () => cancelIdleCallback(id);
      } else {
        const id = setTimeout(() => setReady(true), 200);
        cancel = () => clearTimeout(id);
      }
    };
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
    return () => {
      window.removeEventListener("load", go);
      cancel();
    };
  }, []);

  return ready ? <LossSurface /> : placeholder;
}
