const LEN = [7, 2, 9, 3, 6, 4, 5];  // decode steps each request needs, in arrival order
const COLOR = ["fwd", "metal", "cuda", "grad", "bad", "ramp1", "ok"];
const SLOTS = 4;
const X0 = 28;
const STEP = 24;
const PITCH = 26;

type Bar = { slot: number; start: number; len: number; req?: number };  // no req: the slot sits idle

/** Static: the batch starts together and waits for its longest request; then the next batch starts. */
function staticPlan(): { bars: Bar[]; end: number } {
  const bars: Bar[] = [];
  let t = 0;
  for (let i = 0; i < LEN.length; i += SLOTS) {
    const batch = LEN.slice(i, i + SLOTS);
    const end = t + Math.max(...batch);
    for (let slot = 0; slot < SLOTS; slot++) {
      const len = batch[slot] ?? 0;
      if (len) bars.push({ slot, start: t, len, req: i + slot });
      if (t + len < end) bars.push({ slot, start: t + len, len: end - t - len });
    }
    t = end;
  }
  return { bars, end: t };
}

/** Continuous: each request takes the first slot to come free. */
function continuousPlan(): { bars: Bar[]; end: number } {
  const free = Array(SLOTS).fill(0);
  const bars = LEN.map((len, req) => {
    const slot = free.indexOf(Math.min(...free));
    const bar = { slot, start: free[slot], len, req };
    free[slot] += len;
    return bar;
  });
  return { bars, end: Math.max(...free) };
}

function Panel({ title, y, plan }: { title: string; y: number; plan: { bars: Bar[]; end: number } }) {
  const longestIdle = plan.bars.filter((b) => b.req === undefined).sort((a, b) => b.len - a.len)[0];
  const endX = X0 + plan.end * STEP;
  return (
    <g transform={`translate(0 ${y})`}>
      <text x={X0} y={0} fontSize={15} fontWeight={600}>{title}</text>
      <line x1={endX} x2={endX} y1={6} y2={14 + SLOTS * PITCH} strokeDasharray="3 3" style={{ stroke: "var(--muted)" }} />
      <text x={endX} y={0} textAnchor="middle" style={{ fill: "var(--muted)" }}>all done</text>
      <text transform={`translate(16 ${10 + (SLOTS * PITCH) / 2}) rotate(-90)`} textAnchor="middle" style={{ fill: "var(--muted)" }}>batch slots</text>
      {plan.bars.map((b) => {
        const x = X0 + b.start * STEP + 1;
        const top = 10 + b.slot * PITCH;
        const w = b.len * STEP - 2;
        if (b.req === undefined) {
          return (
            <g key={`idle${b.slot}-${b.start}`}>
              <rect x={x} y={top} width={w} height={20} rx={6} strokeDasharray="3 3" style={{ fill: "none", stroke: "var(--muted)" }} />
              {b === longestIdle && <text x={x + w / 2} y={top + 15} textAnchor="middle" style={{ fill: "var(--muted)" }}>idle</text>}
            </g>
          );
        }
        return (
          <g key={b.req}>
            <rect x={x} y={top} width={w} height={20} rx={6} style={{ fill: `var(--c-${COLOR[b.req]})` }} />
            <text x={x + w / 2} y={top + 15} textAnchor="middle" fontWeight={600} style={{ fill: "var(--bg)" }}>{String.fromCharCode(65 + b.req)}</text>
          </g>
        );
      })}
    </g>
  );
}

/** The same seven requests on four batch slots, scheduled statically and continuously along the decode steps. */
export function Batching() {
  const axis = 300;
  return (
    <svg viewBox="0 0 420 330" width="100%" role="img" style={{ display: "block", maxWidth: 520, margin: "0 auto", fill: "var(--ink)" }}
      aria-label="Seven requests of different lengths on four batch slots: static batching leaves slots idle until each batch's longest request finishes, continuous batching starts the next request as soon as a slot frees and finishes sooner.">
      <defs>
        <marker id="bt-arrow" viewBox="0 0 10 10" refX={9} refY={5} markerWidth={7} markerHeight={7} orient="auto">
          <path d="M0 0 L10 5 L0 10 z" style={{ fill: "var(--ink)" }} />
        </marker>
      </defs>
      <g fontSize={15}>
        <Panel title="static batching" y={20} plan={staticPlan()} />
        <Panel title="continuous batching" y={162} plan={continuousPlan()} />
        <line x1={X0} x2={X0 + 16 * STEP + 2} y1={axis} y2={axis} markerEnd="url(#bt-arrow)" style={{ stroke: "var(--ink)" }} />
        <text x={X0 + 8 * STEP} y={axis + 20} textAnchor="middle">decode steps</text>
      </g>
    </svg>
  );
}
