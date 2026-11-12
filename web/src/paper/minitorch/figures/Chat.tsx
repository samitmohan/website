"use client";

import { useState } from "react";
import type { Replays } from "../api";
import { useTimers } from "./useTimers";

type Turn = { role: "user" | "assistant"; content: string; stats?: string };

/** Replies Qwen3-0.6B streamed from minitorch's serving engine, over its OpenAI-compatible endpoint, replayed chunk by
 * chunk at the times they arrived. Each message was its own conversation, so sending one starts over. */
export function Chat({ presets }: { presets: Replays["chat"] }) {
  const [pick, setPick] = useState(0);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const timers = useTimers();

  const send = () => {
    const c = presets[pick];
    const user: Turn = { role: "user", content: c.message };
    timers.clear();
    setBusy(true);
    setTurns([user, { role: "assistant", content: "" }]);
    let text = "";
    c.chunks.forEach(([t, delta]) => {
      text += delta;
      const content = text;
      timers.at(t * 1000, () => setTurns([user, { role: "assistant", content }]));
    });
    const first = c.chunks[0][0];
    const stats = `first token after ${first.toFixed(2)} s, then ${(c.completion_tokens / (c.seconds - first)).toFixed(1)} tokens/s`;
    timers.at(c.seconds * 1000, () => {
      setTurns([user, { role: "assistant", content: text, stats }]);
      setBusy(false);
    });
  };

  return (
    <div className="chat" aria-label="Chat with Qwen3">
      <div className="turns" aria-live="polite">
        {turns.length === 0 && <p className="muted">Pick a message and send it.</p>}
        {turns.map((t, i) => (
          <div key={i} className={`turn ${t.role}`}>
            <p>{t.content || (busy && i === turns.length - 1 ? "…" : "")}</p>
            {t.stats && <small>{t.stats}</small>}
          </div>
        ))}
      </div>
      <form className="row" onSubmit={(e) => {
        e.preventDefault();
        send();
      }}>
        <label style={{ flex: 1 }}>
          Message
          <select value={pick} onChange={(e) => setPick(Number(e.target.value))}>
            {presets.map((c, i) => <option key={i} value={i}>{c.message}</option>)}
          </select>
        </label>
        <button type="submit" disabled={busy}>{busy ? "Answering…" : "Send"}</button>
        {turns.length > 0 && <button type="button" className="quiet" disabled={busy} onClick={() => setTurns([])}>Clear</button>}
      </form>
    </div>
  );
}
