const N = 64;
const MARKS = 16;
const X0 = 20;
const L = 380;
const R = 3.5;
const BASE = 96;  // the lowest row of dots
const RULER = 148;

// a seeded generator, so every render draws the same group; a sum of four uniforms is roughly bell-shaped
let seed = 7;
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}
const weights = Array.from({ length: N }, () => rand() + rand() + rand() + rand()).sort((a, b) => a - b);
const lo = weights[0];
const hi = weights[N - 1];

// stack dots that would overlap, so the group's shape reads as a dot histogram
const placed: { x: number; y: number; mark: number }[] = [];
for (const w of weights) {
  const t = (w - lo) / (hi - lo);
  const x = X0 + t * L;
  let level = 0;
  while (placed.some((d) => d.y === BASE - level * (2 * R + 1) && Math.abs(d.x - x) < 2 * R + 0.5)) level++;
  placed.push({ x, y: BASE - level * (2 * R + 1), mark: Math.round(t * (MARKS - 1)) });
}
const markX = (i: number) => X0 + (i * L) / (MARKS - 1);

/** 4-bit group quantization as a ruler: each of a group's 64 weights snaps to the nearest of 16 evenly spaced marks
 * between the group's smallest and largest weight. */
export function QuantRuler() {
  const mid = MARKS / 2 - 1;
  return (
    <svg viewBox="0 0 420 304" width="100%" role="img" style={{ display: "block", maxWidth: 520, margin: "0 auto", fill: "var(--ink)" }}
      aria-label="Sixty-four weights of one group drawn as dots above a ruler with sixteen evenly spaced marks from the smallest weight to the largest, each dot joined to its nearest mark.">
      <g fontSize={15}>
        <text x={X0} y={20} style={{ fill: "var(--muted)" }}>64 weights in one group</text>
        {placed.map((d, i) => (
          <line key={i} x1={d.x} y1={d.y} x2={markX(d.mark)} y2={RULER - 7} style={{ stroke: "var(--c-fwd)", strokeOpacity: 0.4 }} />
        ))}
        {placed.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={R} style={{ fill: "var(--c-fwd)" }} />)}

        <line x1={X0} x2={X0 + L} y1={RULER} y2={RULER} style={{ stroke: "var(--ink)", strokeWidth: 1.5 }} />
        {Array.from({ length: MARKS }, (_, i) => (
          <line key={i} x1={markX(i)} x2={markX(i)} y1={RULER - 7} y2={RULER + 7} style={{ stroke: "var(--ink)", strokeWidth: 1.5 }} />
        ))}

        <text x={X0} y={174}>smallest weight</text>
        <text x={X0} y={192} style={{ fill: "var(--muted)" }}>(stored once per group)</text>
        <text x={X0 + L} y={174} textAnchor="end">largest</text>

        <path d={`M${markX(mid)} ${RULER + 10} V220 M${markX(mid + 1)} ${RULER + 10} V220`} strokeDasharray="2 2" style={{ stroke: "var(--muted)" }} />
        <path d={`M${markX(mid)} 216 H${markX(mid + 1)}`} style={{ stroke: "var(--ink)" }} />
        <text x={X0 + L / 2} y={236} textAnchor="middle">spacing = (largest − smallest) / 15</text>

        <g textAnchor="middle">
          <text x={X0 + L / 2} y={272}>16 marks: each weight stores the number</text>
          <text x={X0 + L / 2} y={290}>of its nearest mark (4 bits)</text>
        </g>
      </g>
    </svg>
  );
}
