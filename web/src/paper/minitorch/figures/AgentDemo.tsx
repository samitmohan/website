"use client";

import { useState } from "react";
import type { Replays } from "../api";
import { useTimers } from "./useTimers";

/** The calculator's argument, from the JSON the model wrote; the raw text when it is not valid JSON. */
function expression(call: string) {
  try {
    return String(JSON.parse(call).arguments.expression);
  } catch {
    return call;
  }
}

/** The agent, recorded from minitorch's /api/agent: each model reply and each calculator call, in order, each one
 * appearing after the time it took. */
export function AgentDemo({ presets }: { presets: Replays["agent"] }) {
  const [pick, setPick] = useState(0);
  const [shown, setShown] = useState(0);
  const [steps, setSteps] = useState(-1);  // trace steps on show; -1 before the first run
  const timers = useTimers();
  const result = presets[shown];
  const busy = steps >= 0 && steps <= result.trace.length - 1;

  const run = () => {
    timers.clear();
    setShown(pick);
    setSteps(0);
    let t = 0;
    presets[pick].trace.forEach((step, i) => {
      t += step.seconds * 1000;
      timers.at(t, () => setSteps(i + 1));
    });
  };

  return (
    <section aria-label="Agent demo" className="demo">
      <form onSubmit={(e) => {
        e.preventDefault();
        run();
      }} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <label>
          Problem
          <select value={pick} onChange={(e) => setPick(Number(e.target.value))}>
            {presets.map((x, i) => <option key={i} value={i}>{x.question}</option>)}
          </select>
        </label>
        <div className="row">
          <button type="submit" disabled={busy}>{busy ? "Solving…" : "Solve with the calculator"}</button>
        </div>
      </form>
      {steps >= 0 && (
        <ol className="trace">
          {result.trace.slice(0, steps).map((step, i) => (
            <li key={i}>
              {step.kind === "model" ? (
                <>
                  <small>model, {step.reply_tokens} token{step.reply_tokens === 1 ? "" : "s"} in {step.seconds.toFixed(2)} s</small>
                  <pre>{step.text}</pre>
                </>
              ) : (
                <><small>calculator</small> <code>{expression(step.expression)}</code> = <code>{step.result}</code></>
              )}
            </li>
          ))}
          {busy && <li className="muted">…</li>}
          {!busy && <li><b>Final answer: {result.answer ?? "none"}</b></li>}
        </ol>
      )}
    </section>
  );
}
