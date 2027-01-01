const N = 8;
const T = 28;
const GX = 34;
const GY = 34;
const ROW = 5;  // the query tile being worked on
const NOW = 2;  // the key tile being worked on

const half = { flex: "1 1 260px", minWidth: 0, maxWidth: 340 };

function Block({ x, y, w, label, dashed = false }: { x: number; y: number; w: number; label: string; dashed?: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={28} rx={4} strokeDasharray={dashed ? "4 3" : undefined}
        style={{ fill: dashed ? "none" : "var(--paper)", stroke: dashed ? "var(--muted)" : "var(--ink)" }} />
      <text x={x + w / 2} y={y + 19} textAnchor="middle" style={{ fill: dashed ? "var(--muted)" : "var(--ink)" }}>{label}</text>
    </g>
  );
}

/** FlashAttention's tiling: one query tile sweeps the key tiles up to the diagonal, keeping its running max, sum and
 * output on chip, so the full score matrix never reaches GPU main memory. */
export function FlashTiles() {
  const tiles = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      let style: React.CSSProperties = { fill: "var(--surface-2)", stroke: "var(--hairline)" };
      if (j > i) style = { fill: "var(--c-gray)", fillOpacity: 0.55 };
      if (i === ROW && j < NOW) style = { fill: "var(--c-fwd)", fillOpacity: 0.35 };
      if (i === ROW && j === NOW) style = { fill: "var(--c-fwd)" };
      tiles.push(<rect key={`${i}-${j}`} x={GX + j * T + 1} y={GY + i * T + 1} width={T - 2} height={T - 2} rx={2} style={style} />);
    }
  }
  const rowY = GY + ROW * T + T / 2;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 16, justifyContent: "center", alignItems: "center" }}>
      <svg viewBox="0 0 270 270" style={half} role="img" fontSize={14}
        aria-label="The causal attention score matrix as a grid of query tiles by key tiles, the future half masked, with one query tile row sweeping its key tiles left to right up to the diagonal.">
        <defs>
          <marker id="ft-arrow" viewBox="0 0 10 10" refX={9} refY={5} markerWidth={6} markerHeight={6} orient="auto">
            <path d="M0 0 L10 5 L0 10 z" style={{ fill: "var(--ink)" }} />
          </marker>
        </defs>
        <text x={GX + (N * T) / 2} y={22} textAnchor="middle" style={{ fill: "var(--ink)" }}>keys</text>
        <text transform={`translate(22 ${GY + (N * T) / 2}) rotate(-90)`} textAnchor="middle" style={{ fill: "var(--ink)" }}>queries</text>
        {tiles}
        <text x={GX + 5.5 * T} y={GY + 2 * T + 5} textAnchor="middle" style={{ fill: "var(--ink)" }}>masked</text>
        <rect x={GX - 1} y={GY + ROW * T - 1} width={(ROW + 1) * T + 2} height={T + 2} rx={3} style={{ fill: "none", stroke: "var(--c-fwd)", strokeWidth: 2 }} />
        <text x={GX + NOW * T + T / 2} y={rowY + 4} textAnchor="middle" fontSize={11} fontWeight={600} style={{ fill: "var(--bg)" }}>now</text>
        <path d={`M${GX + (NOW + 1) * T + 2} ${rowY} H${GX + (ROW + 1) * T - 3}`} markerEnd="url(#ft-arrow)" style={{ stroke: "var(--ink)", strokeWidth: 1.5 }} />
      </svg>
      <svg viewBox="0 0 280 280" style={half} role="img" fontSize={14}
        aria-label="On-chip memory holds the current Q, K and V tiles and the running max, sum and output; GPU main memory holds Q, K, V and the output O, and the scores S are never written there.">
        <defs>
          <marker id="ft-arrow2" viewBox="0 0 10 10" refX={9} refY={5} markerWidth={6} markerHeight={6} orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" style={{ fill: "var(--ink)" }} />
          </marker>
        </defs>
        <rect x={2} y={2} width={276} height={114} rx={6} style={{ fill: "var(--surface)", stroke: "var(--muted)" }} />
        <text x={12} y={24} fontWeight={600} style={{ fill: "var(--ink)" }}>on-chip memory (small, fast)</text>
        <Block x={12} y={36} w={80} label="Q tile" />
        <Block x={100} y={36} w={80} label="K tile" />
        <Block x={188} y={36} w={80} label="V tile" />
        <Block x={12} y={76} w={256} label="running max m, sum l, output o" />
        <path d="M140 122 V156" markerStart="url(#ft-arrow2)" markerEnd="url(#ft-arrow2)" style={{ stroke: "var(--ink)", strokeWidth: 1.5 }} />
        <rect x={2} y={162} width={276} height={114} rx={6} style={{ fill: "var(--surface)", stroke: "var(--muted)" }} />
        <text x={12} y={184} fontWeight={600} style={{ fill: "var(--ink)" }}>GPU main memory (large, slow)</text>
        <Block x={12} y={196} w={52} label="Q" />
        <Block x={72} y={196} w={52} label="K" />
        <Block x={132} y={196} w={52} label="V" />
        <Block x={192} y={196} w={76} label="output O" />
        <Block x={12} y={236} w={256} label="scores S: never written" dashed />
      </svg>
    </div>
  );
}
