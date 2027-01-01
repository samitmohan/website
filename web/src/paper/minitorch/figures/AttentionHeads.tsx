"use client";

import { useContext, useEffect, useMemo, useRef, useState } from "react";
import type { AttentionPatterns } from "../api";
import { Near } from "./Lazy";
import { usePalette } from "./palette";

/** stackgrad's export stores each head's causal rows in thousandths (the server rounds to 3 decimals); this restores
 * the square matrices the figure draws, with the masked weights above the diagonal at 0. */
const expand = (p: AttentionPatterns): AttentionPatterns => ({
  tokens: p.tokens,
  layers: p.layers.map((heads) => heads.map((rows) => rows.map((row) => p.tokens.map((_, j) => (row[j] ?? 0) / 1000)))),
});

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** One hue: weight 0 is the page, weight 1 is the theme's blue; a square root lifts the faint patterns. */
const shader = (bg: string, fwd: string) => {
  const [from, to] = [rgb(bg), rgb(fwd)];
  return (w: number) => `rgb(${from.map((a, k) => Math.round(a + (to[k] - a) * Math.sqrt(w))).join(", ")})`;
};
type Shade = ReturnType<typeof shader>;

function Thumb({ m, shade, selected, onPick, label }: { m: number[][]; shade: Shade; selected: boolean; onPick: () => void; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const n = m.length;
    const cell = 36 / n;
    m.forEach((row, i) => row.forEach((w, j) => {
      ctx.fillStyle = shade(w);
      ctx.fillRect(j * cell, i * cell, Math.ceil(cell), Math.ceil(cell));
    }));
  }, [m, shade]);
  return (
    <button className={`thumb${selected ? " picked" : ""}`} onClick={onPick} aria-label={label} aria-pressed={selected}>
      <canvas ref={ref} width={36} height={36} />
    </button>
  );
}

/** Every attention head of the story model on recorded sentences: rows are layers, columns are heads. The patterns
 * come from stackgrad's /api/attention, fetched when the figure nears the screen. */
export function AttentionHeads({ src }: { src: string }) {
  const [texts, setTexts] = useState<AttentionPatterns[] | null>(null);
  const [which, setWhich] = useState(0);
  const [pick, setPick] = useState<[number, number]>([2, 10]);  // layer 3, head 11: the post describes it
  const [error, setError] = useState<string | null>(null);
  const near = useContext(Near);
  useEffect(() => {
    if (near) fetch(src).then((r) => r.json()).then((d: AttentionPatterns[]) => setTexts(d.map(expand)), (e) => setError(String(e)));
  }, [src, near]);
  const data = texts?.[which] ?? null;
  const c = usePalette();
  const shade = useMemo(() => (c ? shader(c.bg, c.fwd) : null), [c]);

  const m = data?.layers[pick[0]]?.[pick[1]];
  const n = data?.tokens.length ?? 0;
  const cell = Math.min(18, Math.floor(520 / Math.max(n, 1)));
  const label = (t: string) => t.replace(/\n/g, "↵").trim() || "␣";
  return (
    <div className="attention-heads" aria-label="Attention heads">
      <div className="row">
        <label style={{ flex: 1 }}>
          Text
          <select value={which} onChange={(e) => setWhich(Number(e.target.value))} disabled={!texts}>
            {(texts ?? []).map((t, i) => <option key={i} value={i}>{t.tokens.join("")}</option>)}
          </select>
        </label>
      </div>
      {error && <p className="error">{error}</p>}
      {data && shade && c && (
        <>
          <div className="head-grid" style={{ gridTemplateColumns: `auto repeat(${data.layers[0].length}, 38px)` }}>
            {data.layers.map((heads, l) => [
              <span key={`l${l}`} className="layer-label">layer {l + 1}</span>,
              ...heads.map((h, hi) => (
                <Thumb key={`${l}-${hi}`} m={h} shade={shade} selected={pick[0] === l && pick[1] === hi} onPick={() => setPick([l, hi])}
                  label={`layer ${l + 1}, head ${hi + 1}`} />
              )),
            ])}
          </div>
          {m && (
            <div className="head-detail">
              <b>Layer {pick[0] + 1}, head {pick[1] + 1}.</b> Each row is a token looking back; each column is a token being looked
              at. Bluer means more weight.
              <svg width={cell * n + 110} height={cell * n + 110} role="img" aria-label="Selected head's attention weights">
                {data.tokens.map((t, j) => (
                  <text key={`c${j}`} transform={`translate(${100 + j * cell + cell * 0.7}, 96) rotate(-60)`} fontSize={11} fill={c.ink}>{label(t)}</text>
                ))}
                {data.tokens.map((t, i) => (
                  <text key={`r${i}`} x={96} y={100 + i * cell + cell * 0.75} fontSize={11} textAnchor="end" fill={c.ink}>{label(t)}</text>
                ))}
                {m.map((row, i) => row.map((w, j) => j <= i && (
                  <rect key={`${i}-${j}`} x={100 + j * cell} y={100 + i * cell} width={cell - 1} height={cell - 1} fill={shade(w)}>
                    <title>{`${label(data.tokens[i])} → ${label(data.tokens[j])}: ${w.toFixed(3)}`}</title>
                  </rect>
                )))}
              </svg>
            </div>
          )}
        </>
      )}
    </div>
  );
}
