"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const ITEMS = [
  { href: "/", label: "home" },
  { href: "/blog", label: "blog" },
  { href: "/projects", label: "projects" },
  { href: "/things", label: "things" },
  { href: "/about", label: "about" },
];

function active(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/** Pill nav: a soft grey pill, the current page an ink-filled chip. */
export function Nav() {
  const pathname = usePathname();
  const [hover, setHover] = useState(false);
  const [tucked, setTucked] = useState(false);

  // Out of the way while reading down the page, back the moment you scroll up.
  useEffect(() => {
    let last = scrollY;
    const onScroll = () => {
      const y = scrollY;
      if (Math.abs(y - last) < 6) return;
      setTucked(y > last && y > 80);
      last = y;
    };
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 top-5 z-50 flex justify-center px-4 transition-transform duration-300 ease-[cubic-bezier(0,0,.2,1)]"
      style={{ transform: tucked && !hover ? "translateY(-160%)" : undefined }}
      onFocusCapture={() => setTucked(false)}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      data-no-theme
    >
      <ul className="nav-pill flex rounded-full bg-[color-mix(in_srgb,var(--accent)_12%,var(--bg))] p-1">
        {ITEMS.map((it) => {
          const on = active(pathname, it.href);
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                prefetch={false}
                aria-current={on ? "page" : undefined}
                className={`nav-item block rounded-full px-3 py-1.5 text-center text-[13px] transition-colors sm:px-4 ${
                  on ? "bg-accent text-bg" : "text-body hover:text-ink"
                }`}
              >
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
