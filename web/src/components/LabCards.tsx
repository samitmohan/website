"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { LabGlyph } from "./LabGlyph";
import { RunScripts } from "./RunScripts";
import { useClosing } from "./useClosing";
import { useDialog } from "./useDialog";
import { WhenNear } from "./WhenNear";
import { AttentionToy, NmsToy, SoftmaxToy } from "./toys/Toys";

// post: the section that explains the toy (node scripts/anchors.mjs checks the ids).
const TOYS = [
  { name: "softmax temperature", el: <SoftmaxToy />, post: "how-chatgpt-works#temperature" },
  { name: "attention", el: <AttentionToy />, post: "how-chatgpt-works#how-attention-works" },
  { name: "iou + nms", el: <NmsToy />, post: "yolo#nms-algorithm" },
];

export type PostWidget = { id: string; name: string; blurb: string; post: string; html: string };

const card = "relative grid aspect-[7/6] w-full md:aspect-[420/460] place-items-center overflow-hidden rounded-[var(--radius)] bg-surface";
// Phones swipe one whole card at a time; from md up all four sit in a 2x2 grid.
const slot = "relative w-full shrink-0 snap-start";

/**
 * The four best toys, live, kept inside the text column; the rest live in their posts. The
 * widgets from posts are too big for a card, so their cards open the full
 * widget in a sheet.
 */
export function LabCards({ widgets }: { widgets: PostWidget[] }) {
  const [open, setOpen] = useState<PostWidget | null>(null);
  const row = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  // One view at a time: the row is exactly one card wide, plus the 12px gap to the next.
  const page = (dir: number) => row.current?.scrollBy({ left: dir * (row.current.clientWidth + 12), behavior: "smooth" });
  const [closing, close] = useClosing(() => setOpen(null));
  const dialog = useDialog(Boolean(open), close);

  return (
    <>
      <div
        ref={row}
        className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 md:grid md:grid-cols-2 md:gap-y-8"
        onScroll={(e) => {
          const el = e.currentTarget;
          setAtStart(el.scrollLeft <= 4);
          setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
        }}
        data-scroll-contain
      >
        {TOYS.map((t, i) => (
          <figure key={t.name} className={slot}>
            <WhenNear className={card}>{t.el}</WhenNear>
            <figcaption className="mt-2 flex items-baseline justify-between gap-2 px-1 text-[13px] text-ink">
              <span>
                <span className="meta mr-1">fig. {i + 1}</span>{" "}
                {t.name}
              </span>
              <Link prefetch={false} href={`/blog/${t.post}`} aria-label={`${t.name}: from the post`} className="meta -my-1 inline-block py-1 hover:text-accent">
                from the post
              </Link>
            </figcaption>
          </figure>
        ))}
        {widgets.map((w, i) => (
          <figure key={w.id} className={slot}>
            <button type="button" onClick={() => setOpen(w)} aria-label={`${w.name}: ${w.blurb.replace(/\.$/, "")}, open it`} className={`${card} group text-left`}>
              <LabGlyph id={w.id} />
              <span className="absolute inset-x-6 bottom-6">
                <span className="block text-[13px]">{w.blurb}</span>
                <span className="meta mt-2 inline-block rounded-full bg-paper px-2.5 py-1 text-ink transition-colors group-hover:text-accent">open it</span>
              </span>
            </button>
            <figcaption className="mt-2 px-1 text-[13px] text-ink">
              <span className="meta mr-1">fig. {TOYS.length + i + 1}</span>{" "}
              {w.name}
            </figcaption>
          </figure>
        ))}
      </div>

      <div className="mt-3 flex justify-end gap-1.5 md:hidden">
        {/* aria-disabled, not disabled: a disabled button drops keyboard focus at the end of the row. */}
        <button type="button" className="pill size-9 !p-0 aria-disabled:opacity-40" onClick={() => page(-1)} aria-label="Previous widget" aria-disabled={atStart}>
          ←
        </button>
        <button type="button" className="pill size-9 !p-0 aria-disabled:opacity-40" onClick={() => page(1)} aria-label="Next widget" aria-disabled={atEnd}>
          →
        </button>
      </div>

      {open && (
        <div
          className={`fixed inset-0 z-[70] flex ${closing ? "animate-[fade-out_.15s_both]" : "animate-[fade-in_.25s_both]"} items-end justify-center bg-black/30 sm:items-center sm:p-6`}
          onClick={close}
          data-scroll-contain
        >
          <div
            ref={dialog}
            role="dialog"
            aria-modal="true"
            aria-label={open.name}
            className="max-h-[92dvh] w-full max-w-[720px] animate-[sheet-in_.5s_cubic-bezier(.16,1,.3,1)_both] overflow-y-auto rounded-t-[var(--radius)] border border-hairline bg-bg p-6 sm:rounded-[var(--radius)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-[17px]">{open.name}</h3>
                <Link prefetch={false} href={`/blog/${open.post}`} className="meta hover:text-accent">
                  from the post
                </Link>
              </div>
              <button type="button" className="pill" onClick={close} data-autofocus>
                close
              </button>
            </div>
            <RunScripts html={open.html} className="prose mt-5" />
          </div>
        </div>
      )}
    </>
  );
}
