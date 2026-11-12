"use client";

import { useState } from "react";
import type { Replays } from "../api";
import { useTimers } from "./useTimers";

/** The recorded run of every gradient check, replayed one result at a time at the pace the server produced them. */
export function GradChecks({ run }: { run: Replays["gradcheck"] }) {
  const [shown, setShown] = useState(0);
  const [busy, setBusy] = useState(false);
  const timers = useTimers();
  const total = run.results.length;

  const replay = () => {
    timers.clear();
    setShown(0);
    setBusy(true);
    const each = (run.seconds * 1000) / total;
    run.results.forEach((_, i) => timers.at(each * (i + 1), () => setShown(i + 1)));
    timers.at(each * total, () => setBusy(false));
  };

  const results = run.results.slice(0, shown);
  const passed = results.filter((r) => r.ok).length;
  return (
    <section aria-label="Gradient checks">
      <div className="row">
        <button onClick={replay} disabled={busy}>{busy ? "Checking…" : "Run gradient checks"}</button>
        {shown > 0 && <span>{passed} of {results.length} match{shown === total && <>, in {run.seconds.toFixed(2)} s</>}</span>}
      </div>
      {shown > 0 && (
        <ul className="checks">
          {results.map((r) => (
            <li key={r.name} className={r.ok ? "ok" : "fail"} title={r.error}>
              {r.ok ? "✓" : "✗"} {r.name}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
