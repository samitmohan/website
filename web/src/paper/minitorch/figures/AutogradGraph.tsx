"use client";

import dynamic from "next/dynamic";
import { useContext, useState } from "react";
import type { Graph, Replays } from "../api";
import { Near } from "./Lazy";
import { usePalette } from "./palette";
import { useTimers } from "./useTimers";

const AutogradFlow = dynamic(() => import("./AutogradFlow").then((m) => m.AutogradFlow), { ssr: false });

const STEP_MS = 350;  // between gradients in the replay of backward()

/** The variables as the server received them: "x = 2, w = -0.5". */
const showVariables = (v: Record<string, number | number[]>) =>
  Object.entries(v).map(([k, x]) => `${k} = ${Array.isArray(x) ? `[${x.join(", ")}]` : x}`).join(", ");

/** Nodes in the order backward() finishes their gradients: a node is done once every node that used it is done. */
function backwardOrder(g: Graph): number[] {
  const users = new Map(g.nodes.map((n) => [n.id, 0]));
  g.edges.forEach((e) => users.set(e.source, users.get(e.source)! + 1));
  const order: number[] = [];
  const ready = [g.root];
  while (ready.length) {
    const id = ready.shift()!;
    order.push(id);
    for (const e of g.edges) {
      if (e.target !== id) continue;
      users.set(e.source, users.get(e.source)! - 1);
      if (users.get(e.source) === 0) ready.push(e.source);
    }
  }
  return order;
}

/** Expressions recorded from stackgrad's /api/graph. Picking one shows its forward pass; backward then fills in the
 * gradients from the output back to the inputs, in the order the engine computes them. */
export function AutogradGraph({ presets }: { presets: Replays["graph"] }) {
  const [pick, setPick] = useState(0);
  const [done, setDone] = useState<Set<number> | null>(null);  // null: every gradient shows, as the server returned them
  const timers = useTimers();
  const c = usePalette();
  const near = useContext(Near);
  const { graph } = presets[pick];

  const backward = (g: Graph) => {
    timers.clear();
    setDone(new Set());
    backwardOrder(g).forEach((id, i) => timers.at(STEP_MS * (i + 1), () => setDone((d) => new Set(d).add(id))));
  };

  return (
    <section aria-label="Autograd graph">
      <div className="row">
        <div className="field">
          Expression
          <span className="pretokens code" role="group" aria-label="Expression">
            {presets.map((x, i) => (
              <button key={x.expr} aria-pressed={i === pick} onClick={() => {
                setPick(i);
                backward(x.graph);
              }}>{x.expr}</button>
            ))}
          </span>
        </div>
      </div>
      <div className="row">
        <p className="code">{showVariables(presets[pick].variables)}</p>
        <button onClick={() => backward(graph)}>Run backward</button>
        <div className="legend" aria-hidden>
          <span className="v">value</span>
          <span className="g">gradient</span>
        </div>
      </div>
      <div className="dag">
        {near && <AutogradFlow key={pick} graph={graph} done={done} rule={c?.rule} />}
      </div>
    </section>
  );
}
