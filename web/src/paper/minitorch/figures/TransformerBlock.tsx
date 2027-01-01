const X = 190;  // the residual stream
const BX = 320;  // the branches

/** One decoder layer: the residual stream runs up, and attention and the feed-forward each add their output back into it. */
export function TransformerBlock() {
  const box = (y: number, label: string, x = BX, w = 160) => (
    <g>
      <rect x={x - w / 2} y={y} width={w} height={30} rx={6} style={{ fill: "var(--paper)", stroke: "var(--ink)" }} />
      <text x={x} y={y + 20}>{label}</text>
    </g>
  );
  const branch = (out: number, add: number, labels: [string, string]) => (
    <g>
      <path d={`M${X} ${out} H${BX} V${add} H${X + 13}`} markerEnd="url(#tb-arrow)" style={{ fill: "none", stroke: "var(--ink)" }} />
      <circle cx={X} cy={out} r={3} />
      {box(out - 50, labels[0])}
      {box(out - 98, labels[1])}
      <circle cx={X} cy={add} r={10} style={{ fill: "var(--bg)", stroke: "var(--ink)" }} />
      <path d={`M${X - 6} ${add} H${X + 6} M${X} ${add - 6} V${add + 6}`} style={{ stroke: "var(--ink)", strokeWidth: 1.5 }} />
    </g>
  );
  return (
    <svg viewBox="0 0 420 460" width="100%" role="img" style={{ display: "block", maxWidth: 500, margin: "0 auto", fill: "var(--ink)" }}
      aria-label="A decoder layer as a residual stream running up from the token embedding to the final norm and logits, with an RMSNorm and attention branch and an RMSNorm and SwiGLU feed-forward branch each adding back into it, repeated for every layer.">
      <defs>
        <marker id="tb-arrow" viewBox="0 0 10 10" refX={9} refY={5} markerWidth={7} markerHeight={7} orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" style={{ fill: "var(--ink)" }} />
        </marker>
      </defs>
      <g textAnchor="middle" fontSize={15}>
        <path d={`M${X} 416 V48`} markerEnd="url(#tb-arrow)" style={{ stroke: "var(--ink)", strokeWidth: 1.5 }} />
        {box(12, "norm → logits", X, 150)}
        {branch(380, 262, ["RMSNorm", "attention"])}
        {branch(214, 96, ["RMSNorm", "SwiGLU feed-forward"])}
        {box(416, "token embedding", X, 150)}
        <path d="M156 82 H148 V394 H156" style={{ fill: "none", stroke: "var(--muted)" }} />
        <g textAnchor="end" fontSize={15} style={{ fill: "var(--muted)" }}>
          <text x={140} y={234}>× 4 layers</text>
          <text x={140} y={252}>(28 in Qwen3)</text>
        </g>
      </g>
    </svg>
  );
}
