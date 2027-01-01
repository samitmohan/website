"use client";

import { useState } from "react";
import { ParityChart, type Parity } from "./BenchCharts";

/** The parity chart with its precision switch. */
export function ParityFigure({ p64, p32 }: { p64?: Parity; p32?: Parity }) {
  const [dtype, setDtype] = useState<"float64" | "float32">("float64");
  const parity = dtype === "float64" ? p64 : p32;
  if (!parity) return null;
  return (
    <>
      <div className="runs" role="group" aria-label="Precision">
        {(["float64", "float32"] as const).map((d) => (
          <button key={d} aria-pressed={d === dtype} onClick={() => setDtype(d)}>{d}</button>
        ))}
      </div>
      <ParityChart p={parity} />
    </>
  );
}
