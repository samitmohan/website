"use client";

import { useMemo, useRef, useState } from "react";

/*
 * Small live ML toys, each sized to sit in the middle of a lab card.
 * Every one is self-contained: no data files, no network, no canvas libs.
 */

const btn = "rounded-full bg-paper px-2.5 py-1 font-mono text-[11px] text-ink shadow-[0_1px_2px_rgba(0,0,0,.12)] transition-colors hover:text-accent";

/* ------------------------------------------------------------ softmax */

const LOGITS = [2.1, 1.3, 0.4, -0.2, -1.1];
const WORDS = ["cat", "dog", "fox", "owl", "eel"];

/** Softmax over five logits; the slider is the temperature. */
export function SoftmaxToy() {
  const [t, setT] = useState(1);
  const probs = useMemo(() => {
    const e = LOGITS.map((l) => Math.exp(l / t));
    const z = e.reduce((a, b) => a + b, 0);
    return e.map((x) => x / z);
  }, [t]);
  return (
    <div className="w-[220px]">
      <div className="flex h-28 items-end gap-2">
        {probs.map((p, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-1">
            <span className="font-mono text-[11px] text-muted">{(p * 100).toFixed(0)}%</span>
            <div className="w-full rounded-t-md bg-ink transition-[height] duration-200" style={{ height: `${Math.max(2, p * 96)}px`, opacity: 0.35 + p * 0.65 }} />
            <span className="font-mono text-[11px] text-ink">{WORDS[i]}</span>
          </div>
        ))}
      </div>
      <label className="mt-4 flex items-center gap-2 font-mono text-[11px] text-muted">
        T
        <input type="range" min={0.1} max={4} step={0.05} value={t} onChange={(e) => setT(+e.target.value)} className="h-6 flex-1 accent-[var(--accent)]" />
        <span className="w-8 text-right text-ink">{t.toFixed(2)}</span>
      </label>
    </div>
  );
}

/* ------------------------------------------------------------ attention */

const SENT = ["the", "fox", "jumped", "over", "the", "lazy", "dog"];
// The token each query leans on most: jumped -> fox, over -> jumped, lazy -> the, dog -> lazy.
const FOCUS = [0, 1, 1, 2, 0, 4, 5];
// A hand-set attention pattern: each row sums to 1 over the tokens it can see (causal).
const ATTN = SENT.map((_, q) => {
  const raw = SENT.map((_, k) => (k > q ? 0 : 1 + (k === q ? 1.5 : 0) + ((q * 7 + k * 3) % 5) / 2 + (k === FOCUS[q] ? 2.5 : 0)));
  const z = raw.reduce((a, b) => a + b, 0);
  return raw.map((r) => r / z);
});

// One token cell. 36px with slightly tight 11px mono keeps "jumped" and "over" 4px apart.
const PITCH = 36;
const ROW = SENT.length * PITCH;

/** Hover a token to see what it attends to; causal, so only to the left. */
export function AttentionToy() {
  const [q, setQ] = useState(SENT.length - 1);
  return (
    <div style={{ width: ROW }}>
      <svg viewBox={`0 0 ${ROW} 70`} className="w-full overflow-visible">
        {ATTN[q].map((w, k) => {
          if (w === 0) return null;
          const x1 = PITCH / 2 + q * PITCH, x2 = PITCH / 2 + k * PITCH, h = 10 + Math.abs(x1 - x2) * 0.45;
          return (
            <path
              key={k}
              d={k === q ? `M${x1 - 6} 66 C ${x1 - 10} 40, ${x1 + 10} 40, ${x1 + 6} 66` : `M${x1} 66 C ${x1} ${66 - h}, ${x2} ${66 - h}, ${x2} 66`}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={0.6 + w * 7}
              strokeLinecap="round"
              opacity={0.25 + w * 1.2}
            />
          );
        })}
      </svg>
      <div className="flex justify-between">
        {SENT.map((w, i) => (
          <button
            key={i}
            type="button"
            onPointerEnter={() => setQ(i)}
            onFocus={() => setQ(i)}
            style={{ width: PITCH }}
            className={`rounded py-1 text-center font-mono text-[11px] tracking-[-0.04em] transition-colors ${i === q ? "bg-ink text-bg" : "text-ink hover:bg-surface-2"}`}
          >
            {w}
          </button>
        ))}
      </div>
      <p className="mt-3 text-center font-mono text-[11px] text-muted">
        &ldquo;{SENT[q]}&rdquo; looks most at &ldquo;{SENT[ATTN[q].indexOf(Math.max(...ATTN[q]))]}&rdquo;
      </p>
    </div>
  );
}

/* ------------------------------------------------------------ convolution */

// A 10x10 drawing of a little house, 1 = ink.
const IMG = [
  "0000110000",
  "0001111000",
  "0011111100",
  "0111111110",
  "1111111111",
  "0110000110",
  "0110110110",
  "0110110110",
  "0110110110",
  "0111111110",
].map((r) => [...r].map(Number));

const KERNELS: Record<string, number[][]> = {
  identity: [[0, 0, 0], [0, 1, 0], [0, 0, 0]],
  edges: [[-1, -1, -1], [-1, 8, -1], [-1, -1, -1]],
  blur: [[1 / 9, 1 / 9, 1 / 9], [1 / 9, 1 / 9, 1 / 9], [1 / 9, 1 / 9, 1 / 9]],
  sobel: [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]],
};

/** A 3x3 kernel slid over a 10x10 image, zero padded. */
export function ConvToy() {
  const [k, setK] = useState("edges");
  const out = useMemo(() => {
    const K = KERNELS[k];
    return IMG.map((row, y) =>
      row.map((_, x) => {
        let s = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += (IMG[y + dy]?.[x + dx] ?? 0) * K[dy + 1][dx + 1];
        return s;
      }),
    );
  }, [k]);
  const max = Math.max(1, ...out.flat().map(Math.abs));
  const grid = (m: number[][], signed: boolean) => (
    <div className="grid grid-cols-10 gap-px">
      {m.flat().map((v, i) => (
        <span
          key={i}
          className="size-2.5 rounded-[1px]"
          style={{ background: signed && v < 0 ? "var(--accent)" : "var(--ink)", opacity: signed ? Math.abs(v) / max : v ? 1 : 0.08 }}
        />
      ))}
    </div>
  );
  return (
    <div className="flex w-[250px] flex-col items-center gap-4">
      <div className="flex items-center gap-2">
        {grid(IMG, false)}
        <span className="font-mono text-[11px] text-muted">*</span>
        <div className="grid shrink-0 grid-cols-3 gap-px font-mono text-[11px] leading-none text-ink">
          {KERNELS[k].flat().map((v, i) => (
            <span key={i} className="grid size-[18px] place-items-center rounded-[2px] bg-paper">
              {Number.isInteger(v) ? v : "⅑"}
            </span>
          ))}
        </div>
        <span className="font-mono text-[11px] text-muted">=</span>
        {grid(out, true)}
      </div>
      <div className="flex flex-wrap justify-center gap-1.5">
        {Object.keys(KERNELS).map((name) => (
          <button key={name} type="button" className={`${btn} ${name === k ? "!bg-ink !text-bg" : ""}`} onClick={() => setK(name)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ dropout */

/** A 3-layer MLP; each press resamples the mask at rate p, and kept units are scaled by 1/(1-p). */
export function DropoutToy() {
  const [p, setP] = useState(0.4);
  const [seed, setSeed] = useState(1);
  const layers = [4, 6, 6, 2];
  const alive = useMemo(() => {
    let s = seed * 2654435761;
    const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
    return layers.map((n, li) => Array.from({ length: n }, () => li === 0 || li === layers.length - 1 || rnd() >= p));
  }, [p, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const X = (li: number) => 20 + li * 66;
  const Y = (n: number, i: number) => 60 + (i - (n - 1) / 2) * 20;
  return (
    <div className="flex w-[240px] flex-col items-center gap-2">
      <svg viewBox="0 0 240 125" className="w-full">
        {layers.slice(1).map((n, li) =>
          Array.from({ length: n }, (_, j) =>
            Array.from({ length: layers[li] }, (_, i) =>
              alive[li][i] && alive[li + 1][j] ? (
                <line key={`${li}-${i}-${j}`} x1={X(li)} y1={Y(layers[li], i)} x2={X(li + 1)} y2={Y(n, j)} stroke="var(--ink)" strokeWidth="0.6" opacity="0.35" />
              ) : null,
            ),
          ),
        )}
        {layers.map((n, li) =>
          Array.from({ length: n }, (_, i) => (
            <circle
              key={`${li}-${i}`}
              cx={X(li)}
              cy={Y(n, i)}
              r={alive[li][i] ? 5.5 : 4}
              fill={alive[li][i] ? "var(--ink)" : "none"}
              stroke={alive[li][i] ? "none" : "var(--accent)"}
              strokeDasharray={alive[li][i] ? undefined : "2 2"}
              style={{ transition: "r .2s" }}
            />
          )),
        )}
      </svg>
      <div className="flex w-full items-center gap-2 font-mono text-[11px] text-muted">
        <label className="flex flex-1 items-center gap-2">
          p
          <input type="range" min={0} max={0.9} step={0.05} value={p} onChange={(e) => setP(+e.target.value)} className="h-6 flex-1 accent-[var(--accent)]" aria-label="dropout rate" />
        </label>
        <span className="w-8 text-ink">{p.toFixed(2)}</span>
        <button type="button" className={btn} onClick={() => setSeed((s) => s + 1)}>
          resample
        </button>
      </div>
      <p className="font-mono text-[11px] text-muted">kept units scale by ×{(1 / (1 - p)).toFixed(2)}</p>
    </div>
  );
}

/* ------------------------------------------------------------ tokenizer */

// A tiny vocabulary of merges, longest match first, roughly how BPE output looks on English.
const VOCAB = ["ing", "tion", "the", "er", "ed", "an", "in", "on", "re", "at", "es", "en", "ly", "un", "able", "token", "model", "learn", "ize", "s"];
const COLORS = ["#f5c6c0", "#c9dcf2", "#d4ecc9", "#f2e2b8", "#e2d0f0", "#c8ece6"];

function tokenize(text: string): string[] {
  const out: string[] = [];
  for (const word of text.match(/\s?[A-Za-z]+|\s?\d+|\s?[^\sA-Za-z\d]+|\s+/g) ?? []) {
    const lead = word.startsWith(" ") ? " " : "";
    let rest = word.slice(lead.length).toLowerCase();
    const pieces: string[] = [];
    while (rest) {
      const hit = VOCAB.filter((v) => rest.startsWith(v)).sort((a, b) => b.length - a.length)[0];
      const take = hit ?? rest.slice(0, Math.min(rest.length, 3));
      pieces.push(take);
      rest = rest.slice(take.length);
    }
    pieces[0] = lead + pieces[0];
    out.push(...pieces);
  }
  return out;
}

/** Type anything; it splits into subword pieces the way a BPE tokenizer roughly would. */
export function TokenizerToy() {
  const [text, setText] = useState("unlearnable tokenization");
  const toks = tokenize(text);
  return (
    <div className="w-[250px]">
      <input
        value={text}
        maxLength={60}
        onChange={(e) => setText(e.target.value)}
        className="w-full rounded-lg bg-paper px-3 py-2 font-mono text-[12px] text-ink shadow-[0_1px_2px_rgba(0,0,0,.12)] outline-none focus:ring-1 focus:ring-[var(--accent)]"
        aria-label="Text to tokenize"
      />
      <div className="mt-3 flex min-h-12 flex-wrap gap-y-1 font-mono text-[12px] leading-5">
        {toks.map((t, i) => (
          <span key={i} className="rounded-[3px] px-[1px] whitespace-pre text-[#1b1b1b]" style={{ background: COLORS[i % COLORS.length] }}>
            {t}
          </span>
        ))}
      </div>
      <p className="mt-2 font-mono text-[11px] text-muted">
        {toks.length} tokens · {text.length} chars
      </p>
    </div>
  );
}

/* ------------------------------------------------------------ kv cache */

const MODELS = {
  "llama-3 8b": { layers: 32, kvHeads: 8, headDim: 128 },
  "llama-3 70b": { layers: 80, kvHeads: 8, headDim: 128 },
  "mistral 7b": { layers: 32, kvHeads: 8, headDim: 128 },
};

/**
 * KV cache bytes = 2 (K and V) x layers x kv_heads x head_dim x tokens x bytes per value.
 * Grouped-query attention is why kv_heads is 8 and not the full head count.
 */
export function KvCacheToy() {
  const [model, setModel] = useState<keyof typeof MODELS>("llama-3 8b");
  const [ctx, setCtx] = useState(8192);
  const [batch, setBatch] = useState(8);
  const [fp8, setFp8] = useState(false);
  const m = MODELS[model];
  const bytes = 2 * m.layers * m.kvHeads * m.headDim * ctx * batch * (fp8 ? 1 : 2);
  const gib = bytes / 2 ** 30;
  const pct = Math.min(100, (gib / 80) * 100); // against one 80 GB H100
  return (
    <div className="w-[250px] font-mono text-[11px] text-muted">
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(MODELS) as (keyof typeof MODELS)[]).map((k) => (
          <button key={k} type="button" className={`${btn} ${k === model ? "!bg-ink !text-bg" : ""}`} onClick={() => setModel(k)}>
            {k}
          </button>
        ))}
      </div>
      <label className="mt-3 flex items-center gap-2">
        ctx
        <input type="range" min={10} max={17} step={1} value={Math.log2(ctx)} onChange={(e) => setCtx(2 ** +e.target.value)} className="h-6 flex-1 accent-[var(--accent)]" />
        <span className="w-12 text-right text-ink">{ctx >= 1024 ? `${ctx / 1024}k` : ctx}</span>
      </label>
      <label className="mt-1 flex items-center gap-2">
        batch
        <input type="range" min={1} max={64} step={1} value={batch} onChange={(e) => setBatch(+e.target.value)} className="h-6 flex-1 accent-[var(--accent)]" />
        <span className="w-12 text-right text-ink">{batch}</span>
      </label>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-paper">
        <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${pct}%`, background: gib > 80 ? "var(--accent)" : "var(--ink)" }} />
      </div>
      <div className="mt-2 flex items-baseline justify-between">
        <span className="text-[20px] text-ink">{gib < 10 ? gib.toFixed(2) : gib.toFixed(0)} GiB</span>
        <button type="button" className={btn} onClick={() => setFp8((v) => !v)}>
          {fp8 ? "fp8" : "fp16"}
        </button>
      </div>
      <p className="mt-1">{gib > 80 ? "does not fit on one 80 GB H100" : `${pct.toFixed(0)}% of one 80 GB H100`}</p>
    </div>
  );
}

/* ------------------------------------------------------------ positional encoding */

/** PE(pos, 2i) = sin(pos / 10000^(2i/d)), PE(pos, 2i+1) = cos(...). Hover a row to read its vector. */
export function PositionalToy() {
  const D = 32, P = 24;
  const [pos, setPos] = useState(5);
  const pe = (p: number, i: number) => {
    const w = 1 / 10000 ** ((2 * Math.floor(i / 2)) / D);
    return i % 2 ? Math.cos(p * w) : Math.sin(p * w);
  };
  return (
    <div className="w-[250px]">
      <div className="grid gap-px" style={{ gridTemplateColumns: `repeat(${D}, 1fr)` }} onPointerLeave={() => setPos(5)}>
        {Array.from({ length: P * D }, (_, k) => {
          const p = Math.floor(k / D), i = k % D, v = pe(p, i);
          return (
            <span
              key={k}
              onPointerEnter={() => setPos(p)}
              className="aspect-square"
              style={{
                background: v < 0 ? "var(--accent)" : "var(--ink)",
                opacity: Math.abs(v) * (p === pos ? 1 : 0.55),
                outline: p === pos && i === 0 ? "1px solid var(--ink)" : undefined,
              }}
            />
          );
        })}
      </div>
      <p className="mt-3 font-mono text-[11px] text-muted">
        position <span className="text-ink">{pos}</span> · low dims spin fast, high dims barely move
      </p>
    </div>
  );
}

/* ------------------------------------------------------------ iou + nms */

type Box = { x: number; y: number; w: number; h: number; s: number };

function iou(a: Box, b: Box) {
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const inter = ix * iy;
  return inter / (a.w * a.h + b.w * b.h - inter);
}

/** Five detections on two objects. Drag the 0.81 box to change its overlap; greedy NMS keeps the best box and
 *  drops any box that overlaps a kept one by more than the threshold, as in the YOLO post. */
export function NmsToy() {
  const [dx, setDx] = useState(14);
  const [t, setT] = useState(0.5);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x0: number; d0: number } | null>(null);
  const boxes: Box[] = [
    { x: 24, y: 26, w: 92, h: 84, s: 0.92 },
    { x: 24 + dx, y: 32, w: 92, h: 84, s: 0.81 },
    { x: 14, y: 42, w: 86, h: 76, s: 0.64 },
    { x: 148, y: 34, w: 64, h: 78, s: 0.88 },
    { x: 140, y: 28, w: 76, h: 92, s: 0.47 },
  ];
  const order = boxes.map((_, i) => i).sort((a, b) => boxes[b].s - boxes[a].s);
  const kept: number[] = [];
  for (const i of order) if (kept.every((k) => iou(boxes[i], boxes[k]) <= t)) kept.push(i);
  const clamp = (v: number) => Math.max(-20, Math.min(110, v));
  const move = (e: React.PointerEvent) => {
    if (!drag.current || !svg.current) return;
    const scale = 240 / svg.current.getBoundingClientRect().width;
    setDx(clamp(drag.current.d0 + (e.clientX - drag.current.x0) * scale));
  };
  return (
    <div className="flex w-full flex-col items-center gap-3 px-4">
      <svg ref={svg} viewBox="0 0 240 140" className="w-full touch-none" onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerLeave={() => (drag.current = null)}>
        {boxes.map((b, i) => {
          const on = kept.includes(i);
          return (
            <g key={i} opacity={on ? 1 : 0.45}>
              <rect
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                fill={i === 1 ? "color-mix(in srgb, var(--accent) 8%, transparent)" : "none"}
                stroke={on ? "var(--accent)" : "var(--muted)"}
                strokeWidth={on ? 2 : 1.2}
                strokeDasharray={on ? undefined : "3 3"}
                {...(i === 1 && {
                  tabIndex: 0,
                  role: "slider",
                  "aria-label": "Box with score 0.81, move it left or right",
                  "aria-valuenow": Math.round(dx),
                  "aria-valuemin": -20,
                  "aria-valuemax": 110,
                  style: { cursor: "ew-resize" },
                  onPointerDown: (e: React.PointerEvent) => {
                    (e.target as Element).setPointerCapture(e.pointerId);
                    drag.current = { x0: e.clientX, d0: dx };
                  },
                  onKeyDown: (e: React.KeyboardEvent) => {
                    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                      e.preventDefault();
                      setDx((d) => clamp(d + (e.key === "ArrowLeft" ? -4 : 4)));
                    }
                  },
                })}
              />
              <text x={b.x + 3} y={b.y + 10} fontSize={9} fill={on ? "var(--ink)" : "var(--muted)"} style={{ fontFamily: "var(--font-mono)" }}>
                {b.s.toFixed(2)}
              </text>
            </g>
          );
        })}
      </svg>
      <label className="flex w-full items-center gap-2 font-mono text-[11px] text-muted">
        nms t
        <input type="range" min={0.1} max={0.9} step={0.05} value={t} onChange={(e) => setT(+e.target.value)} className="h-6 flex-1 accent-[var(--accent)]" aria-label="NMS IoU threshold" />
        <span className="w-8 text-ink">{t.toFixed(2)}</span>
      </label>
      <p className="font-mono text-[11px] text-muted">
        IoU(0.92, 0.81) = <span className="text-ink">{iou(boxes[0], boxes[1]).toFixed(2)}</span> · kept {kept.length} of 5
      </p>
    </div>
  );
}

/* ------------------------------------------------------------ batch size vs throughput */

// The inference post's numbers: an 8B model is 16 GB of 16-bit weights; an H100 reads HBM at ~3 TB/s and does
// ~1000 TFLOPS. One decode step costs the longer of reading the weights once and the math for the whole batch.
const WEIGHTS = 16e9, HBM = 3e12, FLOPS = 1e15, PARAMS = 8e9;

/** Decode throughput as the batch grows: flat cost per step while memory-bound, then the math takes over. */
export function BatchToy() {
  const [k, setK] = useState(0);
  const b = 2 ** k;
  const mem = (WEIGHTS / HBM) * 1e3;
  const math = ((b * 2 * PARAMS) / FLOPS) * 1e3;
  const step = Math.max(mem, math);
  const tps = b / (step / 1e3);
  const most = ((512 * 2 * PARAMS) / FLOPS) * 1e3;
  const shown = tps < 1000 ? Math.round(tps) : Math.round(tps / 100) * 100;
  const bar = (label: string, ms: number, on: boolean) => (
    <div className="w-full">
      <div className="flex justify-between font-mono text-[11px] text-muted">
        <span>{label}</span>
        <span className={on ? "text-ink" : ""}>{ms.toFixed(1)} ms</span>
      </div>
      <div className="mt-1 h-2 w-full rounded-full bg-[color:var(--hairline)]">
        <div className="h-2 rounded-full transition-[width] duration-300" style={{ width: `${(ms / most) * 100}%`, background: on ? "var(--accent)" : "var(--muted)" }} />
      </div>
    </div>
  );
  return (
    <div className="flex w-full flex-col items-center gap-3 px-5">
      <p className="text-[28px] leading-none font-bold text-ink tabular-nums">{shown.toLocaleString("en-US")}</p>
      <p className="-mt-1 font-mono text-[11px] text-muted">tokens/s · {math > mem ? "compute-bound" : "memory-bound"}</p>
      {bar("read 16 GB of weights", mem, mem >= math)}
      {bar(`math for ${b} ${b === 1 ? "chat" : "chats"}`, math, math > mem)}
      <label className="flex w-full items-center gap-2 font-mono text-[11px] text-muted">
        batch
        <input type="range" min={0} max={9} step={1} value={k} onChange={(e) => setK(+e.target.value)} className="h-6 flex-1 accent-[var(--accent)]" aria-label="batch size" aria-valuetext={`${b}`} />
        <span className="w-8 text-ink">{b}</span>
      </label>
      <p className="font-mono text-[11px] text-muted">8B model on an H100, weights only</p>
    </div>
  );
}
