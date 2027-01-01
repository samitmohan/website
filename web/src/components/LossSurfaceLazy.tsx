"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

// The placeholder only holds the surface's box, so nothing shifts when three.js arrives. The caption
// comes with the canvas: on an empty box it pointed at nothing. LCP is the bio paragraph either way.
const placeholder = <div className="aspect-[3/2] w-full md:aspect-[4/3]" />;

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
