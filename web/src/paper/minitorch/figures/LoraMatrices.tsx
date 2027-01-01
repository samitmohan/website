const S = 100;  // the square's side: 1024 rows
const T = 3;  // a strip's thickness: 16/1024 of the side is under 2 units, too thin to see

/** LoRA's update to scale: a frozen 1024 × 1024 W plus a trained 1024 × 16 A times a 16 × 1024 B. */
export function LoraMatrices() {
  return (
    <svg viewBox="0 0 434 184" width="100%" role="img" style={{ display: "block", maxWidth: 520, margin: "0 auto", fill: "var(--ink)" }}
      aria-label="A frozen 1024 by 1024 matrix W plus a thin 1024 by 16 matrix A times a 16 by 1024 matrix B, whose product is again 1024 by 1024.">
      <g textAnchor="middle" fontSize={15}>
        <rect x={14} y={30} width={S} height={S} style={{ fill: "var(--c-gray)" }} />
        <text x={64} y={80} fontSize={22} fontWeight={600}>W</text>
        <text x={64} y={104}>1024 × 1024</text>
        <text x={130} y={88} fontSize={22}>+</text>

        <rect x={146} y={30} width={T} height={S} style={{ fill: "var(--c-grad)" }} />
        <text transform="translate(166 80) rotate(-90)"><tspan fontWeight={600}>A</tspan> 1024 × 16</text>
        <text x={182} y={87} fontSize={20}>×</text>
        <rect x={196} y={80 - T / 2} width={S} height={T} style={{ fill: "var(--c-grad)" }} />
        <text x={246} y={68}><tspan fontWeight={600}>B</tspan> 16 × 1024</text>

        <text x={312} y={88} fontSize={22}>=</text>
        <rect x={328} y={30} width={S} height={S} strokeDasharray="5 4" strokeWidth={1.5} style={{ fill: "none", stroke: "var(--c-grad)" }} />
        <text x={378} y={80} fontSize={20} fontWeight={600}>AB</text>
        <text x={378} y={104}>1024 × 1024</text>

        <text x={64} y={156} style={{ fill: "var(--muted)" }}>frozen</text>
        <text x={64} y={176}>1,048,576 numbers</text>
        <text x={221} y={156} style={{ fill: "var(--c-grad)" }}>trained</text>
        <text x={221} y={176}>32,768 numbers</text>
      </g>
    </svg>
  );
}
