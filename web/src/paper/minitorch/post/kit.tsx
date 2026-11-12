// What every section of the post shares: the results, equations, and (from frame.tsx) figure and table frames,
// citations, and number formatting. No number is typed into the prose by hand; each one comes from bench/results or
// runs/ through useResults(). Here the results are minitorch's scripts/export_paper.py output, read at build time, so
// the sections render on the server and only the figures' own data reaches the browser.
import katex from "katex";
import { median } from "./frame";
import type { Replays, Run } from "../api";
import data from "../data/results.json";
import replays from "../data/replays.json";
import type { AttnRow, Overhead, Parity } from "../figures/BenchCharts";
import type { Optimum, ScalingRun } from "../figures/IsoFlop";
import type { MetricRow } from "../lib";

export type Backends = {
  ops: { agree: number; total: number };
  training: { steps: number; max_gap: number };
  decode: { max_logit_gap: number };
  mnist?: { steps: number; max_gap: number };
  bfloat16?: { nodes: number; promoted: number; relative_logit_gap: number };
  kernels?: { within_tolerance: number; total: number; tolerance: number };
};
export type QwenParity = {
  prompt_tokens: number;
  largest_logit: number;
  logits: { device: string; dtype: string; max_gap: number; relative_gap: number; argmax_agree: number }[];
  greedy_tokens: number;
  greedy_match: boolean;
  params: number;
  config: Record<string, number | boolean>;
};
export type Gpt2Parity = {
  prompt_tokens: number; largest_logit: number; params: number; greedy_tokens: number;
  logits: { device: string; max_gap: number; relative_gap: number; argmax_agree: number; greedy_match: boolean }[];
};
export type Speculative = {
  rows: { method: string; k: number; tokens_per_s: number; speedup: number; acceptance?: number; first_diff_from_target?: (number | null)[] }[];
};
export type Serve = { block_size: number; scenarios: { scenario: string; requests: number; num_blocks: number; max_batch: number; steps: number; preemptions: number; identical: boolean }[] };
export type Gsm8k = { name: string; n: number; correct: number; accuracy: number; tokens_per_s: number; new_tokens: number; hit_token_limit: number; dtype: string };
export type Quant = {
  rows: { precision: string; weight_mb: number; perplexity: Record<string, number>; decode_tokens_per_s: number; decode_ms_per_token: number; decode_ms_per_token_mlx_kernel?: number; ceiling_tokens_per_s?: number }[];
  bandwidth_gb_s?: number;
  tokens_per_text?: number;
  kernels?: { matrix: string; impl: string; us: number; gb_s: number }[];
};

export type Sd = {
  prompt: string; steps: number; guidance: number; size: number;
  minitorch_metal_s_per_step: number; diffusers_mps_s_per_step: number;
  max_pixel_gap: number; mean_pixel_gap: number; pixels_off_by_more_than_1_of_255: number;
  unet_profile: { wall_ms: number; rows: { op: string; calls: number; ms: number }[] };
};

export type Fa2 = { device: string; dtype: string; rows: { shape: string; impl: string; forward_ms: number; forward_backward_ms: number }[] };

export type MixedPrecision = { device: string; steps: number; last_50_loss_gap: number; rows: { precision: string; step_ms: number; losses: number[]; skipped_steps: number }[] };

export type Checkpointing = { device: string; examples: number; tokens: number; rows: { checkpointing: boolean; micro: number; peak_gb?: number; seconds_per_batch?: number; out_of_memory?: boolean }[] };

export type Paired = { n: number; fixed: number; broke: number; p_value: number };

export type Ablation = { run: string; change: string; lr: number; warmup: number; steps: number; final_val_loss: number | null; best_val_loss: number | null; diverged_at_step: number | null; tokens_per_s: number };

export type Scaling = { runs: ScalingRun[]; optima: Optimum[]; exponent: number; cs336_budget: number; cs336_params_predicted: number; cs336_tokens_predicted: number };

export type Rag = { questions: number; paragraphs: number; k: number; recall_at_1: number; closed_exact: number; closed_f1: number; closed_contains: number;
  rag_exact: number; rag_f1: number; rag_contains: number; index_seconds: number; query_embed_ms: number; closed_answer_s: number; rag_answer_s: number } & Record<string, number>;
export type Agent = { n: number; correct: number; accuracy: number; tool_calls: number; problems_using_tool: number; model_calls: number;
  model_seconds: number; tool_seconds: number; prompt_tokens: number; reply_tokens: number; seconds: number };

export type Lazy = {
  config: Record<string, number>; primitives: number; steps: number;
  rows: { device: string; mode: string; ms_per_step?: number; loss_gap_eager_lazy?: number; loss_gap_eager_eager?: number;
    ops_recorded_per_step?: number; ops_run_per_step?: number }[];
};

export type Lines = { groups: { name: string; files: number; lines: number }[]; package: number; repository: number };

export type Profile = { device: string; batch: number; context: number; step_ms: number; profiled_ms: number; rows: { op: string; calls: number; ms: number }[] };

export type Rollout = {
  rows: { rows: number; prompt_tokens: number; prefill_ms: number; decode_ms_per_step: number; tokens_per_s: number }[];
  step_ms_64_rows: { model: number; logits_to_host: number; sample_on_host: number; sample_on_device: number };
};
export type GrpoRow = {
  step: number; reward: number; groups_with_signal: number; reply_tokens: number; hit_limit: number;
  grad_norm: number; rollout_s: number; update_s: number; rollout_tokens_per_s: number; time: number;
};

export type Results = {
  bench: Record<string, unknown>;
  runs: Run[];
  ts: MetricRow[];  // the TinyStories run's metrics
  lora: MetricRow[];  // the LoRA run's metrics
  grpo: GrpoRow[];  // the GRPO run's metrics
  grpoNoStop: GrpoRow[];  // the first GRPO run, whose reward ignored stopping
  sample?: string | null;  // its last sample
};

const { bench: b, runs, ts, lora, grpo, grpoNoStop, sample, tsStats } = data as unknown as Results & {
  tsStats: { tokS: number; tflops: number; mfu?: number };  // medians over every step; ts keeps only the drawn ones
};

/** Typed views of the result files, plus the numbers derived from them that the prose quotes. Not a hook: it reads
 * build-time data, so it is computed once. */
export const useResults = () => RESULTS;
const RESULTS = (() => {
  const get = <T,>(k: string) => b[k] as T | undefined;
  const attn = get<{ rows: AttnRow[] }>("flash_attention")?.rows;
  const ovM = get<Overhead>("backend_overhead_cpu_metal");
  const ovC = get<Overhead>("backend_overhead_cuda");
  const bkM = get<Backends>("backends_metal");
  const bkC = get<Backends>("backends_cuda");
  const qwen = get<QwenParity>("qwen3_parity");
  const tsRun = runs.find((r) => r.name === "tinystories");
  const cfg = tsRun?.config as Record<string, number> | undefined;
  const evals = ts.filter((r) => r.val_loss !== undefined);
  const ms = (shape: string, impl: string, dtype = "float32") => attn?.find((r) => r.shape === shape && r.impl === impl && r.dtype === dtype)?.ms;
  const op = (o: Overhead | undefined, device: string, path: string, n = 1000) => o?.elementwise.find((r) => r.device === device && r.path === path && r.n === n)?.us_per_op;
  const steps = [...(ovM?.train_step ?? []), ...(ovC?.train_step ?? [])];
  const step = (impl: string, device: string) => steps.find((r) => r.impl.startsWith(impl) && r.device === device);
  const ratio = (a?: number, c?: number) => (a !== undefined && c !== undefined ? a / c : undefined);
  const tsParams = cfg && cfg.vocab_size * cfg.d_model * 2 + cfg.layers * (4 * cfg.d_model ** 2 + 3 * cfg.d_model * cfg.d_ff + 2 * cfg.d_model) + cfg.d_model;
  return {
    p64: get<Parity>("m1_parity_f64"), p32: get<Parity>("m1_parity"), bpe: get<Record<string, number | boolean>>("bpe"),
    ovM, ovC, attn, bkM, bkC, qwen, serve: get<Serve>("serve_cpu"), cfg, ts, lora, grpo, grpoNoStop, evals, sample, runs,
    gsmBase: get<Gsm8k>("gsm8k_base"), gsmLora: get<Gsm8k>("gsm8k_lora_gsm8k"), gsmLora64: get<Gsm8k>("gsm8k_lora_gsm8k_f64"), gsmGrpo: get<Gsm8k>("gsm8k_grpo_gsm8k"), gsmNoStop: get<Gsm8k>("gsm8k_grpo_no_stop"),
    rollout: get<Rollout>("rollout_cuda"), gpt2: get<Gpt2Parity>("gpt2_parity"),
    spec: get<Speculative>("speculative_metal"),
    quant: get<Quant>("quant"),
    profM: get<Profile>("profile_metal"), profC: get<Profile>("profile_cuda"),
    fa2: get<Fa2>("flash_attention_cuda"),
    lines: get<Lines>("lines"), lazy: get<Lazy>("lazy"),
    rag: get<Rag>("rag"), agent: get<Agent>("gsm8k_agent"), vsAgent: get<Paired>("gsm8k_base_vs_gsm8k_agent"),
    agentStep: get<Agent>("gsm8k_agent_step_by_step"), vsAgentStep: get<Paired>("gsm8k_base_vs_gsm8k_agent_step_by_step"),
    scaling: get<Scaling>("scaling"),
    abl: get<{ runs: Ablation[] }>("ablations")?.runs,
    vsGrpo: get<Paired>("gsm8k_base_vs_gsm8k_grpo_gsm8k"), vsLora: get<Paired>("gsm8k_base_vs_gsm8k_lora_gsm8k"),
    ckC: get<Checkpointing>("checkpointing_cuda"), ckM: get<Checkpointing>("checkpointing_metal"),
    mpC: get<MixedPrecision>("mixed_precision_cuda"), mpM: get<MixedPrecision>("mixed_precision_metal"),
    sd: get<Sd>("stable_diffusion"), sdParity: get<Record<string, number>>("sd_parity"),
    kernelWin: ratio(ms("CS336 training", "mx.fast.sdpa (oracle)"), ms("CS336 training", "v3 simdgroup matmul")),
    kernelLoss: ratio(ms("Qwen3 prefill 2k", "v3 simdgroup matmul"), ms("Qwen3 prefill 2k", "mx.fast.sdpa (oracle)")),
    decodeRatio: ratio(ms("decode, 2k cache", "v1 thread per row"), ms("decode, 2k cache", "mx.fast.sdpa (oracle)")),
    finalVal: evals.at(-1)?.val_loss,
    firstVal: evals[0]?.val_loss,
    minutes: ts.length ? ts[ts.length - 1].time / 60 : undefined,
    tokS: tsStats.tokS,
    mfu: tsStats.mfu,
    tflops: tsStats.tflops,
    runDone: cfg !== undefined && ts.length > 0 && ts[ts.length - 1].step === cfg.steps,
    tsParams,
    tsTokens: cfg ? cfg.steps * cfg.batch * cfg.context : undefined,
    opNumpy: op(ovM, "cpu", "minitorch"), opMlx: op(ovM, "metal", "minitorch"), opCupy: op(ovC, "cuda", "minitorch"),
    syncMlx: op(ovM, "metal", "sync every op"), syncCupy: op(ovC, "cuda", "sync every op"),
    bigNumpy: op(ovM, "cpu", "minitorch", 1e7), bigMlx: op(ovM, "metal", "minitorch", 1e7), bigCupy: op(ovC, "cuda", "minitorch", 1e7),
    mlxShare: ratio(step("minitorch", "metal")?.tokens_per_s, step("plain MLX", "metal")?.tokens_per_s),
    cudaVsCpu: ratio(step("minitorch", "cuda")?.tokens_per_s, step("minitorch", "cpu")?.tokens_per_s),
    peakMatmul: (device: string, dtype = "float32") => {
      const t = [...(ovM?.matmul ?? []), ...(ovC?.matmul ?? [])].filter((r) => r.device === device && r.dtype === dtype).map((r) => r.tflops);
      return t.length ? Math.max(...t) : undefined;  // no result file yet: "…", not 0 TFLOP/s
    },
    worstTrainGap: bkM && bkC ? Math.max(bkM.training.max_gap, bkC.training.max_gap) : bkM?.training.max_gap,
    qwenCpu: qwen?.logits.find((l) => l.device === "cpu"),
    qwenBf16: qwen?.logits.find((l) => l.dtype === "bfloat16"),
  };
})();

/** Each live figure's recorded requests and responses (minitorch's scripts/record_replays.py). */
export const REPLAYS = replays as unknown as Replays;

export function TeX({ children, block = false }: { children: string; block?: boolean }) {
  const html = katex.renderToString(children, { displayMode: block, throwOnError: false });
  return block ? <div className="eq" dangerouslySetInnerHTML={{ __html: html }} /> : <span dangerouslySetInnerHTML={{ __html: html }} />;
}

export * from "./frame";
