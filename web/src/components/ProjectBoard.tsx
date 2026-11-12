"use client";

import { AnimatePresence, motion, useMotionValue, animate } from "motion/react";
import Link from "next/link";
import { Fragment, useEffect, useRef, useState, type Ref } from "react";
import { useDialog } from "./useDialog";

export type BoardProject = {
  slug: string;
  name: string;
  stack: string;
  blurb: string;
  repoUrl: string;
  liveUrl?: string;
  figure: string; // inlined SVG markup, or "" for a name-only card
  posts: { slug: string; title: string }[];
  what: string;
  how: string;
  numbers: string[];
};

// Board coordinates. The canvas is larger than the viewport and pans by drag.
// Cards sit four to a row with a little jitter; each card's notes hang below it.
const CARD = 300;
const COLS = 3;
const ROW_H = 640;
const W = 90 + COLS * 450;
const spot = (i: number) => {
  const col = i % COLS, row = Math.floor(i / COLS);
  return { x: 90 + col * 450 + ((i * 53) % 40) - 20, y: 70 + row * ROW_H + ((i * 37) % 60), r: [-3, 2.2, -1.6, 1.4, 2.6, -2.2, 1.2, -1.2][i % 8] };
};
const noteSpot = (i: number, j: number) => {
  const s = spot(i);
  return { x: s.x - 30 + j * 200, y: s.y + 360 + j * 46 };
};
const NOTE_W = 170;
const NOTE_H = 96;
const TILT = [-4, 3, -2, 5, -3];
// The smallest "fit" zoom: 24px card titles render at 20px, 17px note titles at 14.5px.
const FIT_MIN = 0.85;

export function ProjectBoard({ projects }: { projects: BoardProject[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const project = projects.find((p) => p.slug === open);
  const dialog = useDialog<HTMLElement>(Boolean(project), () => setOpen(null));

  useEffect(() => {
    document.documentElement.toggleAttribute("data-write-up-open", Boolean(open));
    return () => document.documentElement.removeAttribute("data-write-up-open");
  }, [open]);

  return (
    <>
      <Board projects={projects} onOpen={setOpen} />
      <List projects={projects} onOpen={setOpen} />
      <AnimatePresence>{project && <WriteUp p={project} onClose={() => setOpen(null)} dialogRef={dialog} />}</AnimatePresence>
    </>
  );
}

function Board({ projects, onOpen }: { projects: BoardProject[]; onOpen: (s: string) => void }) {
  const frame = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scale = useMotionValue(1);
  const [zoom, setZoom] = useState(1);
  const dragged = useRef(false);

  // Fit the whole board into the frame on load and whenever "fit" is pressed.
  const fit = () => {
    const f = frame.current;
    if (!f) return;
    const H = 70 + Math.ceil(projects.length / COLS) * ROW_H + 60;
    // Never below FIT_MIN, so card titles stay readable; a board that then
    // overflows the frame shows its top-left corner and pans for the rest.
    const s = Math.max(FIT_MIN, Math.min(f.clientWidth / W, f.clientHeight / H) * 0.96);
    setZoom(s);
    animate(scale, s, { type: "spring", bounce: 0, duration: 0.6 });
    animate(x, Math.max(0, (f.clientWidth - W * s) / 2), { type: "spring", bounce: 0, duration: 0.6 });
    animate(y, Math.max(0, (f.clientHeight - H * s) / 2), { type: "spring", bounce: 0, duration: 0.6 });
  };
  useEffect(fit, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Zoom about a point in the frame (the centre for the buttons, the pointer for pinch and ctrl+wheel).
  const zoomAt = (next: number, cx: number, cy: number, smooth = true) => {
    const cur = scale.get();
    next = Math.min(1.6, Math.max(0.3, next));
    const nx = cx - ((cx - x.get()) * next) / cur, ny = cy - ((cy - y.get()) * next) / cur;
    if (smooth) {
      animate(x, nx, { duration: 0.35 });
      animate(y, ny, { duration: 0.35 });
      animate(scale, next, { duration: 0.35 });
    } else {
      x.set(nx);
      y.set(ny);
      scale.set(next);
    }
    setZoom(next);
  };
  const zoomBy = (k: number) => {
    const f = frame.current!;
    zoomAt(zoom * k, f.clientWidth / 2, f.clientHeight / 2);
  };

  // Pan by pointer, one to one with the hand. (Motion's drag multiplied the
  // movement because the board itself is scaled.) A press only becomes a drag
  // after 4px, so clicks on cards and notes still land.
  const press = useRef<{ px: number; py: number; x0: number; y0: number; id: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    press.current = { px: e.clientX, py: e.clientY, x0: x.get(), y0: y.get(), id: e.pointerId };
    dragged.current = false;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const p = press.current;
    if (!p) return;
    const dx = e.clientX - p.px, dy = e.clientY - p.py;
    if (!dragged.current && Math.hypot(dx, dy) < 4) return;
    if (!dragged.current) {
      dragged.current = true;
      frame.current?.setPointerCapture(p.id);
    }
    x.set(p.x0 + dx);
    y.set(p.y0 + dy);
  };
  const onPointerUp = () => {
    press.current = null;
    // Let the click that follows a drag see `dragged`, then reset.
    setTimeout(() => (dragged.current = false), 0);
  };
  useEffect(() => {
    const f = frame.current;
    if (!f) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return; // plain scrolling keeps scrolling the page
      e.preventDefault();
      const r = f.getBoundingClientRect();
      zoomAt(scale.get() * Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top, false);
    };
    f.addEventListener("wheel", onWheel, { passive: false });
    return () => f.removeEventListener("wheel", onWheel);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const H = 70 + Math.ceil(projects.length / COLS) * ROW_H + 60;
  const threads: { from: [number, number]; to: [number, number] }[] = [];
  projects.forEach((p, i) =>
    p.posts.forEach((_, j) => {
      const s = spot(i), n = noteSpot(i, j);
      threads.push({ from: [s.x + CARD / 2, s.y + 14], to: [n.x + NOTE_W / 2, n.y + 10] });
    }),
  );

  return (
    <div
      ref={frame}
      className="relative hidden h-[min(72vh,680px)] cursor-grab touch-none overflow-hidden rounded-[var(--radius)] bg-surface select-none active:cursor-grabbing lg:block"
      style={{ backgroundImage: "radial-gradient(var(--hairline) 1px, transparent 1px)", backgroundSize: "22px 22px" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      data-scroll-contain
    >
      <motion.div className="absolute top-0 left-0 origin-top-left" style={{ width: W, height: H, x, y, scale }}>
        <svg className="pointer-events-none absolute inset-0" width={W} height={H} aria-hidden>
          {threads.map((t, k) => {
            const [x1, y1] = t.from, [x2, y2] = t.to;
            const sag = 60 + Math.abs(x2 - x1) * 0.15;
            return (
              <path
                key={k}
                d={`M${x1} ${y1} C ${x1} ${y1 + sag}, ${x2} ${y2 - sag / 2}, ${x2} ${y2}`}
                stroke="var(--accent)"
                strokeWidth="1.5"
                fill="none"
                opacity="0.8"
              />
            );
          })}
        </svg>

        {projects.map((p, i) => {
          const s = spot(i);
          return (
            <Fragment key={p.slug}>
            {/* Buttons cannot hold headings; this one lets heading navigation find each project. */}
            <h2 className="sr-only">{p.name}</h2>
            <motion.button
              type="button"
              layoutId={`card-${p.slug}`}
              onClick={() => !dragged.current && onOpen(p.slug)}
              className="project-face group absolute bg-paper p-3 text-left shadow-[var(--shadow-card)]"
              style={{ left: s.x, top: s.y, width: CARD, rotate: s.r }}
              whileHover={{ rotate: 0, scale: 1.03 }}
              transition={{ type: "spring", stiffness: 300, damping: 24 }}
            >
              <Pin />
              <CardArt p={p} />
              <div className="mt-3 flex items-baseline justify-between gap-2 px-1">
                <span className="font-serif text-[24px] leading-none text-ink">{p.name}</span>
                <span className="meta">{p.stack}</span>
              </div>
            </motion.button>
            </Fragment>
          );
        })}

        {projects.flatMap((p, i) =>
          p.posts.map((post, j) => {
            const n = noteSpot(i, j);
            return (
              <Link prefetch={false}
                key={`${p.slug}-${post.slug}`}
                href={`/blog/${post.slug}`}
                onClick={(e) => dragged.current && e.preventDefault()}
                className="absolute flex flex-col justify-between bg-[#fff3a8] p-3 text-[#1b1b1b] shadow-[0_6px_16px_-8px_rgba(0,0,0,.4)] transition-transform hover:scale-105"
                style={{ left: n.x, top: n.y, width: NOTE_W, minHeight: NOTE_H, rotate: `${TILT[(i + j) % TILT.length]}deg` }}
              >
                <span className="absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rounded-full bg-accent shadow" />
                <span className="font-serif text-[17px] leading-tight">{post.title}</span>
                <span className="mt-2 font-mono text-[12px] opacity-70">read the post →</span>
              </Link>
            );
          }),
        )}
      </motion.div>

      <div className="absolute right-4 bottom-4 flex gap-1.5">
        <button type="button" className="pill !bg-[color-mix(in_srgb,var(--accent)_14%,var(--bg))] hover:!bg-[color-mix(in_srgb,var(--accent)_24%,var(--bg))]" onClick={() => zoomBy(1 / 1.25)} aria-label="Zoom out">−</button>
        <button type="button" className="pill !bg-[color-mix(in_srgb,var(--accent)_14%,var(--bg))] hover:!bg-[color-mix(in_srgb,var(--accent)_24%,var(--bg))]" onClick={fit}>fit</button>
        <button type="button" className="pill !bg-[color-mix(in_srgb,var(--accent)_14%,var(--bg))] hover:!bg-[color-mix(in_srgb,var(--accent)_24%,var(--bg))]" onClick={() => zoomBy(1.25)} aria-label="Zoom in">+</button>
      </div>
      <p className="meta pointer-events-none absolute bottom-5 left-5">drag to look around</p>
    </div>
  );
}

function List({ projects, onOpen }: { projects: BoardProject[]; onOpen: (s: string) => void }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:hidden">
      {projects.map((p, i) => (
        <Fragment key={p.slug}>
        <h2 className="sr-only">{p.name}</h2>
        <motion.button
          type="button"
          layoutId={`card-m-${p.slug}`}
          onClick={() => onOpen(p.slug)}
          className="project-face relative bg-paper p-3 text-left shadow-[var(--shadow-card)]"
          style={{ rotate: `${spot(i).r / 2}deg` }}
        >
          <Pin />
          <CardArt p={p} />
          <div className="mt-3 flex items-baseline justify-between gap-2 px-1">
            <span className="font-serif text-[24px] leading-none text-ink">{p.name}</span>
            <span className="meta">{p.stack}</span>
          </div>
        </motion.button>
        </Fragment>
      ))}
    </div>
  );
}

function WriteUp({ p, onClose, dialogRef }: { p: BoardProject; onClose: () => void; dialogRef: Ref<HTMLElement> }) {
  return (
    <motion.div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/30 p-0 sm:items-center sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      data-scroll-contain
    >
      <motion.article
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={p.name}
        className="max-h-[92dvh] w-full max-w-[620px] overflow-y-auto rounded-t-[var(--radius)] border border-hairline bg-bg p-6 sm:rounded-[var(--radius)] sm:p-8"
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 30, opacity: 0 }}
        transition={{ type: "spring", bounce: 0, duration: 0.5 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="meta">{p.stack}</p>
            <h2 className="mt-1 font-serif text-[40px] leading-none font-normal">{p.name}</h2>
          </div>
          <button type="button" className="pill" onClick={onClose} data-autofocus>
            close
          </button>
        </div>
        <div className="mt-6 overflow-hidden rounded-[var(--radius)] bg-surface p-4">
          <CardArt p={p} />
        </div>
        <p className="mt-6 text-[16px] leading-relaxed text-ink">{p.what}</p>
        <p className="mt-3 text-[15px] leading-relaxed">{p.how}</p>
        {p.numbers.length > 0 && (
          <>
            <h3 className="meta mt-6">numbers</h3>
            <ul className="mt-2">
              {p.numbers.map((n) => (
                <li key={n} className="border-b border-hairline py-2 font-mono text-[12px] text-ink">
                  {n}
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="mt-6 flex flex-wrap gap-2">
          <a className="pill" href={p.repoUrl}>source</a>
          {p.liveUrl && <a className="pill" href={p.liveUrl}>live</a>}
        </div>
        {p.posts.length > 0 && (
          <>
            <h3 className="meta mt-8">written about in</h3>
            <ul className="mt-2">
              {p.posts.map((post) => (
                <li key={post.slug}>
                  <Link prefetch={false} href={`/blog/${post.slug}`} className="block border-b border-hairline py-3 text-ink hover:text-accent">
                    {post.title}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </motion.article>
    </motion.div>
  );
}

function Pin() {
  return <span className="absolute -top-2 left-1/2 z-10 size-4 -translate-x-1/2 rounded-full bg-accent shadow-[0_2px_3px_rgba(0,0,0,.4)]" />;
}

/** The card's drawing, or the project's name set large when it has none. */
function CardArt({ p }: { p: BoardProject }) {
  if (p.figure) {
    return <div className="aspect-[16/10] overflow-hidden text-ink [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: p.figure }} />;
  }
  return (
    <div className="flex aspect-[16/10] flex-col items-center justify-center gap-3 overflow-hidden bg-surface p-4 text-center">
      <span className="font-serif text-[34px] leading-none text-ink">{p.name}</span>
      <span className="meta line-clamp-2 max-w-[26ch]">{p.blurb}</span>
    </div>
  );
}
