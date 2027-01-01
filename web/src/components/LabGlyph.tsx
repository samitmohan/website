/**
 * A static preview of each post widget, drawn in the same language as the live toys:
 * mono labels, ink at varying weight, and the accent for the thing that matters.
 */
export function LabGlyph({ id }: { id: string }) {
  const frame = "absolute inset-x-6 top-8 h-[52%] w-[calc(100%-3rem)] text-ink transition-transform duration-500 group-hover:scale-[1.03]";
  const mono = { fontFamily: "var(--font-mono, ui-monospace, monospace)" };

  if (id === "microgpt-stepper") {
    // Context tokens, then the next-token distribution with the sampled token in accent.
    const ctx = ["the", "cat", "sat"];
    const next = [
      { t: "on", h: 70, hit: true },
      { t: "down", h: 34 },
      { t: "by", h: 22 },
      { t: ".", h: 12 },
    ];
    return (
      <svg viewBox="0 0 220 130" className={frame} style={mono} aria-hidden>
        {ctx.map((t, i) => (
          <g key={t}>
            <rect x={8 + i * 50} y={6} width={44} height={22} rx={6} fill="currentColor" fillOpacity={0.12} />
            <text x={30 + i * 50} y={21} fontSize={11} textAnchor="middle" fill="currentColor">{t}</text>
          </g>
        ))}
        <text x={168} y={21} fontSize={12} fill="currentColor" fillOpacity={0.5}>→ ?</text>
        {next.map((b, i) => (
          <g key={b.t}>
            <rect x={14 + i * 52} y={112 - b.h} width={40} height={b.h} rx={4} fill={b.hit ? "var(--accent)" : "currentColor"} fillOpacity={b.hit ? 1 : 0.18 + b.h / 160} />
            <text x={34 + i * 52} y={126} fontSize={11} textAnchor="middle" fill="currentColor">{b.t}</text>
          </g>
        ))}
      </svg>
    );
  }

  return null;
}
