"use client";

import { Graph as Dag, layout } from "@dagrejs/dagre";
import { Background, Handle, Position, ReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useMemo, useState } from "react";
import type { Graph, GraphNode, Replays } from "../api";
import { formatNumber } from "../lib";
import { usePalette } from "./palette";
import { useTimers } from "./useTimers";

const NODE_W = 150;
const NODE_H = 70;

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

/** Expressions recorded from minitorch's /api/graph. Picking one shows its forward pass; backward then fills in the
 * gradients from the output back to the inputs, in the order the engine computes them. */
export function AutogradGraph({ presets }: { presets: Replays["graph"] }) {
  const [pick, setPick] = useState(0);
  const [done, setDone] = useState<Set<number> | null>(null);  // null: every gradient shows, as the server returned them
  const timers = useTimers();
  const c = usePalette();
  const { graph } = presets[pick];

  const backward = (g: Graph) => {
    timers.clear();
    setDone(new Set());
    backwardOrder(g).forEach((id, i) => timers.at(STEP_MS * (i + 1), () => setDone((d) => new Set(d).add(id))));
  };

  const flow = useMemo(() => toFlow(graph, done), [graph, done]);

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
        <ReactFlow key={pick} nodes={flow.nodes} edges={flow.edges} nodeTypes={nodeTypes} fitView nodesConnectable={false}>
          {c && <Background gap={16} color={c.rule} />}
        </ReactFlow>
      </div>
    </section>
  );
}

type OpData = GraphNode & { isRoot: boolean; pending: boolean };

function OpNode({ data }: NodeProps<Node<OpData>>) {
  const show = (v: GraphNode["value"]) => {
    if (v === null) return "…";
    if (Array.isArray(v)) return `[${v.map((x) => formatNumber(x, 3)).join(", ")}]`;
    return formatNumber(v);
  };
  return (
    <div className={`op-node${data.leaf ? " leaf" : ""}${data.isRoot ? " root" : ""}`}>
      <Handle type="target" position={Position.Left} />
      <strong>{data.label}</strong>
      <div className="v">{show(data.value)}</div>
      {data.requires_grad && <div className="g">∂ {data.pending ? "…" : show(data.grad)}</div>}
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
const nodeTypes = { op: OpNode };

function toFlow(g: Graph, done: Set<number> | null): { nodes: Node<OpData>[]; edges: Edge[] } {
  const dag = new Dag();
  dag.setGraph({ rankdir: "LR", nodesep: 24, ranksep: 64 });
  dag.setDefaultEdgeLabel(() => ({}));
  g.nodes.forEach((n) => dag.setNode(String(n.id), { width: NODE_W, height: NODE_H }));
  g.edges.forEach((e) => dag.setEdge(String(e.source), String(e.target)));
  layout(dag);
  return {
    nodes: g.nodes.map((n) => {
      const { x, y } = dag.node(String(n.id));
      return { id: String(n.id), type: "op", position: { x: x - NODE_W / 2, y: y - NODE_H / 2 }, data: { ...n, isRoot: n.id === g.root, pending: done !== null && !done.has(n.id) } };
    }),
    edges: g.edges.map((e, i) => ({ id: `${e.source}-${e.target}-${i}`, source: String(e.source), target: String(e.target), style: { stroke: "var(--ink)" } })),
  };
}

