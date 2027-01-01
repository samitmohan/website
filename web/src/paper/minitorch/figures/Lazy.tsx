"use client";

import { createContext, useEffect, useRef, useState, type ReactNode } from "react";

/** Whether a figure has come near the screen yet. Outside a <Lazy> it always has. */
export const Near = createContext(true);

/**
 * Holds a figure's charts, data fetch and graph back until it comes within a screen of the viewport. Drawn at load,
 * the post's ten charts measured and rendered in one long task (median 346 ms at 4x CPU in the 2026-11-26 audit). The
 * server-rendered markup stays as it is, so nothing shifts.
 */
export function Lazy({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      setNear(true);
      io.disconnect();
    }, { rootMargin: "100% 0px" });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  return <div ref={ref}><Near value={near}>{children}</Near></div>;
}
