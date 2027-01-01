// The figures' data: stackgrad's scripts/export_paper.py output, read at build time, so the post renders on the server
// and only each figure's own rows reach the browser.
import type { Replays, Run } from "./api";
import data from "./data/results.json";
import replays from "./data/replays.json";
import type { AttnRow, Overhead, Parity } from "./figures/BenchCharts";
import type { Optimum, ScalingRun } from "./figures/IsoFlop";
import type { MetricRow } from "./lib";

export type GrpoRow = {
  step: number; reward: number; groups_with_signal: number; reply_tokens: number; hit_limit: number;
  grad_norm: number; rollout_s: number; update_s: number; rollout_tokens_per_s: number; time: number;
};

const { bench: b, runs, ts, lora, grpo, grpoNoStop } = data as unknown as {
  bench: Record<string, unknown>; runs: Run[]; ts: MetricRow[]; lora: MetricRow[]; grpo: GrpoRow[]; grpoNoStop: GrpoRow[];
};
const get = <T,>(k: string) => b[k] as T | undefined;
const attn = get<{ rows: AttnRow[] }>("flash_attention")?.rows;
const ms = (impl: string) => attn?.find((r) => r.shape === "CS336 training" && r.impl === impl && r.dtype === "float32")?.ms;
const evals = ts.filter((r) => r.val_loss !== undefined);
const mlx = ms("mx.fast.sdpa (oracle)"), v3 = ms("v3 simdgroup matmul");

export const RESULTS = {
  attn, ts, lora, grpo, grpoNoStop, evals,
  p64: get<Parity>("m1_parity_f64"), p32: get<Parity>("m1_parity"),
  ovM: get<Overhead>("backend_overhead_cpu_metal"), ovC: get<Overhead>("backend_overhead_cuda"),
  scaling: get<{ runs: ScalingRun[]; optima: Optimum[] }>("scaling"),
  sd: get<{ prompt: string }>("stable_diffusion"),
  steps: (runs.find((r) => r.name === "tinystories")?.config as Record<string, number> | undefined)?.steps,
  finalVal: evals.at(-1)?.val_loss,
  kernelWin: mlx !== undefined && v3 !== undefined ? mlx / v3 : undefined,
};

/** Each live figure's recorded requests and responses (stackgrad's scripts/record_replays.py). */
export const REPLAYS = replays as unknown as Replays;

export const sci = (v: number | undefined, d = 1) => (v === undefined || !Number.isFinite(v) ? "…" : v.toExponential(d).replace("e-", "e−").replace("e+", "e"));
export const num = (v: number | undefined, d = 4) => {
  if (v === undefined || Number.isNaN(v)) return "…";
  if (Math.abs(v) >= 1e4) return Math.round(v).toLocaleString("en-US");
  if (v !== 0 && Math.abs(v) < 1e-3) return sci(v);
  return Number(v.toPrecision(d)).toString();
};
export const int = (v: number | undefined) => (v === undefined || !Number.isFinite(v) ? "…" : Math.round(v).toLocaleString("en-US"));
