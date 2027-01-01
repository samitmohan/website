"use client";

import { useState } from "react";
import type { Replays } from "../api";

/** Texts recorded from stackgrad's /api/bpe: the tokens, and each pre-token's merges from bytes up. */
export function BpeTrace({ presets }: { presets: Replays["bpe"] }) {
  const [pick, setPick] = useState(0);
  const [picked, setPicked] = useState(Math.min(3, presets[0].trace.length - 1));
  const bpe = presets[pick];
  const text = bpe.text;

  const steps = bpe.trace[picked]?.steps ?? [];
  return (
    <section aria-label="BPE tokenizer">
      <div className="row">
        <label style={{ flex: 1 }}>
          Text
          <select value={pick} onChange={(e) => {
            const i = Number(e.target.value);
            setPick(i);
            setPicked(Math.min(3, presets[i].trace.length - 1));
          }}>
            {presets.map((x, i) => <option key={i} value={i}>{x.text}</option>)}
          </select>
        </label>
      </div>
      {bpe && (
        <>
          <p className="muted">
            {bpe.ids.length} tokens from {new TextEncoder().encode(text).length} bytes with the {bpe.tokenizer} vocabulary.
          </p>
          <div className="tokens code">
            {bpe.tokens.map((t, i) => (
              <span className="tok" key={i}>
                {t.replace(/ /g, "␣").replace(/\n/g, "↵")}
                <small>{bpe.ids[i]}</small>
              </span>
            ))}
          </div>
          <h3>Merges for one pre-token</h3>
          <div className="pretokens code" role="group" aria-label="Pre-tokens">
            {bpe.trace.map((t, i) => (
              <button key={i} aria-pressed={i === picked} onClick={() => setPicked(i)}>
                {t.pretoken.replace(/ /g, "␣").replace(/\n/g, "↵")}
              </button>
            ))}
          </div>
          <div className="ladder">
            <ol className="code">
              {steps.map((parts, i) => (
                <li key={i}>
                  <span className="tokens">
                    {parts.map((p, j) => (
                      <span className="tok" key={j}>{p.replace(/ /g, "␣").replace(/\n/g, "↵")}</span>
                    ))}
                  </span>
                </li>
              ))}
            </ol>
            <p className="muted">
              {steps.length - 1} merge{steps.length === 2 ? "" : "s"}, from bytes to final tokens.
            </p>
          </div>
        </>
      )}
    </section>
  );
}
