"use client";

import { useEffect, useRef, useState } from "react";

/** An inlined SVG that plays its drawing once when it scrolls into view. Hovering plays it again (styles in the SVG). */
export function PlayInView({ svg, className }: { svg: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"" | "wait" | "play">("");
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setState("wait");
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setState("play");
        io.disconnect();
      },
      { threshold: 0.6 },
    );
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className={`project-face ${state} ${className ?? ""}`}
      // mt-land is the last stroke; dropping the class lets a hover start the drawing afresh.
      onAnimationEnd={(e) => e.animationName === "mt-land" && setState("")}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
