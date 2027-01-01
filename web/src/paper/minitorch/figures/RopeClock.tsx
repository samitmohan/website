"use client";

import { Fragment, useState } from "react";

const MAX = 24;
const SHIFT = 5;
const R = 40;
const FACES = [
  { name: "a fast pair", theta: 1, rate: "θ = 1 radian per position" },
  { name: "a slow pair", theta: 0.15, rate: "θ = 0.15 radian per position" },
];

// angle 0 points up and angles grow clockwise, like a clock
const tip = (a: number, r = R) => `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
const signed = (s: string) => s.replace("-", "−");

/** Two RoPE frequency pairs as clocks: the query's and the key's hands turn with their positions, and the score depends
 * only on the angle between them, so shifting both positions changes nothing. */
export function RopeClock() {
  const [p, setP] = useState(7);
  const [k, setK] = useState(3);
  return (
    <div>
      {/* one grid column per face, so both clocks share a row however their text wraps */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 240px))", gridTemplateRows: "repeat(4, auto)", gridAutoFlow: "column",
        justifyContent: "center", columnGap: 16, textAlign: "center" }}>
        {FACES.map(({ name, theta, rate }) => {
          const turn = (p - k) * theta;
          const gap = Math.atan2(Math.sin(turn), Math.cos(turn));  // the angle between the hands, folded into (−π, π]
          return (
            <Fragment key={name}>
              <b style={{ color: "var(--ink)" }}>{name}</b>
              <div className="muted" style={{ fontSize: 14 }}>{rate}</div>
              <svg viewBox="-50 -50 100 100" width="100%" role="img" style={{ display: "block", maxWidth: 200, margin: "8px auto" }}
                aria-label={`${name}: the query hand turned for position ${p}, the key hand for position ${k}.`}>
                <circle r={R + 6} style={{ fill: "var(--surface)", stroke: "var(--hairline)" }} />
                <path d={`M0 -${R + 6} V-${R + 2}`} style={{ stroke: "var(--muted)" }} />
                <path d={`M0 0 L${tip(k * theta, R * 0.7)} A${R * 0.7} ${R * 0.7} 0 0 ${gap > 0 ? 1 : 0} ${tip(k * theta + gap, R * 0.7)} Z`}
                  style={{ fill: "var(--accent-soft)" }} />
                <path d={`M0 0 L${tip(p * theta)}`} strokeLinecap="round" style={{ stroke: "var(--c-fwd)", strokeWidth: 3 }} />
                <path d={`M0 0 L${tip(k * theta, R * 0.7)}`} strokeLinecap="round" style={{ stroke: "var(--c-grad)", strokeWidth: 3 }} />
                <circle r={2.5} style={{ fill: "var(--ink)" }} />
              </svg>
              <div>score ∝ cos((p − k)θ) = <b style={{ color: "var(--ink)" }}>{signed(Math.cos(turn).toFixed(2))}</b></div>
            </Fragment>
          );
        })}
      </div>
      <div className="legend" style={{ justifyContent: "center", marginTop: 12 }}>
        <span className="v">long hand: the query</span>
        <span className="g">short hand: the key</span>
      </div>
      <p style={{ textAlign: "center", margin: "8px 0" }}>gap p − k = <b style={{ color: "var(--ink)" }}>{signed(String(p - k))}</b></p>
      <div className="row">
        <label style={{ flex: "1 1 140px" }}>
          query position p = {p}
          <input type="range" className="accent-[var(--accent)]" min={0} max={MAX} value={p} onChange={(e) => setP(Number(e.target.value))} />
        </label>
        <label style={{ flex: "1 1 140px" }}>
          key position k = {k}
          <input type="range" className="accent-[var(--accent)]" min={0} max={MAX} value={k} onChange={(e) => setK(Number(e.target.value))} />
        </label>
        <button disabled={p + SHIFT > MAX || k + SHIFT > MAX} onClick={() => {
          setP(p + SHIFT);
          setK(k + SHIFT);
        }}>shift both by +5</button>
      </div>
    </div>
  );
}
