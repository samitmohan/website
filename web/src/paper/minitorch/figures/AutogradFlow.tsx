"use client";

import { Graph as Dag, layout } from "@dagrejs/dagre";
import { Background, Handle, Position, ReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useMemo } from "react";
import type { Graph, GraphNode } from "../api";
import { formatNumber } from "../lib";

const NODE_W = 150;
const NODE_H = 70;

/** The drawn graph of AutogradGraph. Its own module, loaded with next/dynamic, so @xyflow and dagre stay out of the
 * post's shared chunk until the figure nears the screen. */
export function AutogradFlow({ graph, done, rule }: { graph: Graph; done: Set<number> | null; rule?: string }) {
  const flow = useMemo(() => toFlow(graph, done), [graph, done]);
  return (
    <ReactFlow nodes={flow.nodes} edges={flow.edges} nodeTypes={nodeTypes} fitView nodesConnectable={false}>
      {rule && <Background gap={16} color={rule} />}
    </ReactFlow>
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
