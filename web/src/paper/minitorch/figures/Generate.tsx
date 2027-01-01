"use client";

import { useState } from "react";
import type { Replays } from "../api";
import { useTimers } from "./useTimers";

const FRAME_MS = 16;

/** Stories recorded from stackgrad's /api/generate, one per prompt and temperature. The text appears over the time the
 * request took. */
export function Generate({ presets }: { presets: Replays["generate"] }) {
  const prompts = [...new Set(presets.map((x) => x.prompt))];
  const temperatures = [...new Set(presets.map((x) => x.temperature))];
  const [prompt, setPrompt] = useState(prompts[0]);
  const [temperature, setTemperature] = useState(temperatures[1] ?? temperatures[0]);
  const [out, setOut] = useState<{ run: Replays["generate"][number]; chars: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const timers = useTimers();

  const generate = () => {
    const run = presets.find((x) => x.prompt === prompt && x.temperature === temperature)!;
    timers.clear();
    setBusy(true);
    const frames = Math.max(1, Math.round((run.seconds * 1000) / FRAME_MS));
    for (let f = 0; f <= frames; f++) {
      timers.at(f * FRAME_MS, () => setOut({ run, chars: Math.round((run.text.length * f) / frames) }));
    }
    timers.at(frames * FRAME_MS, () => setBusy(false));
  };

  const run = presets[0];
  return (
    <section aria-label="Generate">
      <form onSubmit={(e) => {
        e.preventDefault();
        generate();
      }} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <label>
          Prompt
          <select value={prompt} onChange={(e) => setPrompt(e.target.value)}>
            {prompts.map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
        <div className="row">
          <div className="field">
            Temperature
            <span className="pretokens" role="group" aria-label="Temperature">
              {temperatures.map((t) => (
                <button key={t} type="button" aria-pressed={t === temperature} onClick={() => setTemperature(t)}>{t.toFixed(2)}</button>
              ))}
            </span>
          </div>
          <p className="muted">Top-p {run.top_p.toFixed(2)}, at most {run.max_tokens} new tokens</p>
          <button type="submit" disabled={busy}>{busy ? "Generating…" : "Generate"}</button>
        </div>
      </form>
      {out && (
        <>
          <div className="output">
            <span className="prompt">{out.run.prompt}</span>
            {out.run.text.slice(0, out.chars)}
          </div>
          {!busy && (
            <p className="muted">
              {out.run.new_tokens} tokens in {out.run.seconds.toFixed(2)} s ({(out.run.new_tokens / out.run.seconds).toFixed(1)} tok/s, NumPy on CPU, KV cache on).
            </p>
          )}
        </>
      )}
    </section>
  );
}
