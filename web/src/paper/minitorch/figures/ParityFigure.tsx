"use client";

import { useState } from "react";
import { Fig, sci } from "../post/frame";
import { ParityChart, type Parity } from "./BenchCharts";

/** Figure 4 with its precision switch: the caption's numbers follow the curve on show. */
export function ParityFigure({ p64, p32 }: { p64?: Parity; p32?: Parity }) {
  const [dtype, setDtype] = useState<"float64" | "float32">("float64");
  const parity = dtype === "float64" ? p64 : p32;
  if (!parity) return null;
  return (
    <Fig n={4} caption={<>Training loss of the same model in minitorch (thin blue line) and PyTorch (wide pink line), in {dtype}. They overlap. At step 1 they differ by {sci(parity.rows[0].abs_diff)}; the largest difference over {parity.steps} steps is {sci(parity.max_abs_loss_diff)}.</>}>
      <div className="runs" role="group" aria-label="Precision">
        {(["float64", "float32"] as const).map((d) => (
          <button key={d} aria-pressed={d === dtype} onClick={() => setDtype(d)}>{d}</button>
        ))}
      </div>
      <ParityChart p={parity} />
    </Fig>
  );
}
