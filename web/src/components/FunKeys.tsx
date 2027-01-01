"use client";

import { useEffect } from "react";

/**
 * Easter egg: typing "fun" anywhere outside a text field goes to /fun, which vercel.json redirects to the
 * personal site. There is no <a> for it on purpose, so the work site shows and crawls no link to the other one.
 */
export function FunKeys() {
  useEffect(() => {
    let typed = "";
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]")) return;
      typed = (typed + e.key.toLowerCase()).slice(-3);
      if (typed === "fun") location.href = "/fun";
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  return null;
}
