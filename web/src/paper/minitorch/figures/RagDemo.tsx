"use client";

import { useState } from "react";
import type { Replays } from "../api";
import { useTimers } from "./useTimers";

/** Retrieval, recorded from minitorch's /api/rag: the question is embedded, the three nearest paragraphs come back, and
 * the model answers from them. The replay keeps each stage's measured time. */
export function RagDemo({ presets }: { presets: Replays["rag"] }) {
  const [pick, setPick] = useState(0);
  const [stage, setStage] = useState<"idle" | "searching" | "answering" | "done">("idle");
  const [shown, setShown] = useState(0);
  const timers = useTimers();
  const result = presets[shown];

  const run = () => {
    const r = presets[pick];
    timers.clear();
    setShown(pick);
    setStage("searching");
    const found = r.embed_ms + r.search_ms;
    timers.at(found, () => setStage("answering"));
    timers.at(found + r.answer_s * 1000, () => setStage("done"));
  };

  const busy = stage === "searching" || stage === "answering";
  return (
    <section aria-label="Retrieval demo" className="demo">
      <form onSubmit={(e) => {
        e.preventDefault();
        run();
      }} className="row">
        <label className="grow">
          Question
          <select value={pick} onChange={(e) => setPick(Number(e.target.value))}>
            {presets.map((x, i) => <option key={i} value={i}>{x.question}</option>)}
          </select>
        </label>
        <button type="submit" disabled={busy}>{stage === "searching" ? "Searching…" : stage === "answering" ? "Answering…" : "Search and answer"}</button>
      </form>
      {(stage === "answering" || stage === "done") && (
        <>
          <p className="answer"><b>Answer:</b> {stage === "done" ? result.answer : "…"}</p>
          {result.passages.map((p, i) => (
            <details key={p.title + i} open={i === 0} className="passage">
              <summary>[{i + 1}] {p.title} <small>similarity {p.score.toFixed(3)}</small></summary>
              <p>{p.text}</p>
            </details>
          ))}
          {stage === "done" && (
            <p className="muted">
              Embedding the question took {result.embed_ms} ms, the search over every paragraph {result.search_ms} ms, and the
              answer {result.answer_s} s.
            </p>
          )}
        </>
      )}
    </section>
  );
}
