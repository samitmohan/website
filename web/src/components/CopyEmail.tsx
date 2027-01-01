"use client";

import { useState } from "react";

/** The address as a chip: a click copies it and says so. Without clipboard access it falls back to mailto. */
export function CopyEmail({ email, className }: { email: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <a
      className={className}
      href={`mailto:${email}`}
      onClick={(e) => {
        if (!navigator.clipboard) return;
        e.preventDefault();
        navigator.clipboard.writeText(email).then(
          () => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          },
          () => (location.href = `mailto:${email}`),
        );
      }}
    >
      {/* Both labels share one grid cell, so the chip keeps the address's width while it says "copied". */}
      <span className="inline-grid">
        <span className={`[grid-area:1/1] ${copied ? "invisible" : ""}`}>{email}</span>
        <span className={`[grid-area:1/1] text-center ${copied ? "" : "invisible"}`} aria-live="polite">
          {copied ? "copied" : ""}
        </span>
      </span>
    </a>
  );
}
