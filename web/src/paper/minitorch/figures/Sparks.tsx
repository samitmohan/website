"use client";

import { Line, LineChart, ResponsiveContainer, YAxis } from "recharts";
import { usePalette } from "./palette";

/** Figure 1, left: stackgrad's and PyTorch's loss over the same steps. */
export function ParitySpark({ rows }: { rows: { step: number; stackgrad: number; torch: number }[] }) {
  const c = usePalette();
  if (!c) return null;
  return (
    <ResponsiveContainer>
      <LineChart data={rows} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
        <Line dataKey="torch" stroke={c.grad} strokeWidth={5} strokeOpacity={0.35} dot={false} isAnimationActive={false} />
        <Line dataKey="stackgrad" stroke={c.fwd} strokeWidth={1.5} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Figure 1, middle: the story model's validation loss. */
export function ValSpark({ rows }: { rows: { step: number; val_loss?: number }[] }) {
  const c = usePalette();
  if (!c) return null;
  return (
    <ResponsiveContainer>
      <LineChart data={rows} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
        <YAxis hide scale="log" domain={["auto", "auto"]} />
        <Line dataKey="val_loss" stroke={c.grad} strokeWidth={2} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
