"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Heading } from "@/lib/markdown";

/**
 * Contents, two ways. Below xl: a strip in the nav once the first heading has gone by, naming the section in view and
 * opening the list; it leaves and returns with the nav, so it never sits on the text. From xl: pinned in the left margin, marking the heading in view. Sections are always listed; a
 * section's sub-sections open only while it is the one being read, so a post with 27 of them keeps a short rail.
 */
export function TocRail({ toc }: { toc: Heading[] }) {
  const [current, setCurrent] = useState(toc[0]?.id);
  const [hidden, setHidden] = useState(false);
  const [started, setStarted] = useState(false);
  const [nav, setNav] = useState<Element | null>(null);
  useEffect(() => setNav(document.querySelector("nav[aria-label=Main]")), []);
  useEffect(() => {
    const els = toc.map((h) => document.getElementById(h.id)).filter(Boolean) as HTMLElement[];
    const footer = document.querySelector("footer");
    const onScroll = () => {
      const line = innerHeight * 0.3;
      let cur = els[0]?.id;
      for (const el of els) if (el.getBoundingClientRect().top <= line) cur = el.id;
      setCurrent(cur);
      setStarted(!!els[0] && els[0].getBoundingClientRect().top < 0);
      // The footer band has its own palette; the rail would sit unreadable on top of it.
      setHidden(!!footer && footer.getBoundingClientRect().top < innerHeight - 40);
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, [toc]);

  // Torch has 32 sections, so the rail can be taller than the screen: it scrolls on its own, and follows the
  // current heading by setting its own scrollTop, never the page's.
  const aside = useRef<HTMLElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const follow = (box: HTMLElement | null) => {
    const a = box?.querySelector<HTMLElement>("[aria-current]");
    if (!box || !a) return;
    if (a.offsetTop < box.scrollTop || a.offsetTop + a.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = a.offsetTop - box.clientHeight / 3;
  };
  useEffect(() => follow(aside.current), [current]);

  // Each heading's section: an h2 owns itself and the h3s after it.
  let section: string | undefined;
  const rows = toc.map((h) => {
    if (h.depth === 2) section = h.id;
    return { ...h, section };
  });
  const open = rows.find((r) => r.id === current)?.section;

  const shown = rows.filter((h) => h.depth === 2 || h.section === open);

  return (
    <>
      {nav && started && createPortal(
        <button type="button" popoverTarget="contents" className="block w-full border-t border-hairline text-left text-[13px] xl:hidden">
          <span className="mx-auto flex h-10 max-w-[620px] items-center gap-3 px-4">
            <span className="text-muted">contents</span>
            <span className="truncate text-ink">{rows.find((r) => r.id === current)?.text}</span>
          </span>
        </button>,
        nav,
      )}
      {/* A popover: Escape and a tap outside close it, and the browser handles both. */}
      <nav
        ref={sheet}
        id="contents"
        popover="auto"
        aria-label="Jump to a section"
        onToggle={(e) => e.newState === "open" && follow(sheet.current)}
        className="fixed inset-auto top-[92px] left-1/2 max-h-[60dvh] w-[min(588px,calc(100vw-32px))] -translate-x-1/2 overflow-y-auto overscroll-contain rounded-[var(--radius)] bg-paper p-2 text-[15px] leading-snug shadow-[var(--shadow-card)]"
      >
        <ol>
          {shown.map((h) => (
            <li key={h.id}>
              <a
                href={`#${h.id}`}
                aria-current={current === h.id ? "location" : undefined}
                onClick={() => sheet.current?.hidePopover()}
                className={`block rounded-[8px] py-2.5 pr-3 ${h.depth === 3 ? "pl-7" : "pl-3"} ${current === h.id ? "bg-surface-2 text-ink" : "text-body"}`}
              >
                {h.text}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <aside
        ref={aside}
        className={`fixed top-32 hidden max-h-[calc(100vh-10rem)] w-[190px] overflow-y-auto [scrollbar-width:thin] transition-opacity duration-300 xl:block ${hidden ? "pointer-events-none opacity-0" : ""}`}
        style={{ left: "calc(50% - 310px - 230px)" }}
        aria-label="Contents"
        inert={hidden}
      >
        <p className="meta">contents</p>
        <ol className="mt-3 space-y-1.5 border-l border-hairline text-[13px] leading-snug">
          {shown.map((h) => (
              <li key={h.id}>
                <a
                  href={`#${h.id}`}
                  aria-current={current === h.id ? "location" : undefined}
                  className={`-ml-px block border-l transition-colors ${h.depth === 3 ? "pl-6" : "pl-3"} ${
                    current === h.id ? "border-accent text-ink" : h.id === open ? "border-transparent text-ink" : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  {h.text}
                </a>
              </li>
            ))}
        </ol>
      </aside>
    </>
  );
}
