import type { ReactNode } from "react";
import { AgentDemo } from "./figures/AgentDemo";
import { AttentionHeads } from "./figures/AttentionHeads";
import { AutogradGraph } from "./figures/AutogradGraph";
import { Matmul, OpCost, StepBars } from "./figures/BenchCharts";
import { Batching } from "./figures/Batching";
import { BpeTrace } from "./figures/BpeTrace";
import { Chat } from "./figures/Chat";
import { FlashTiles } from "./figures/FlashTiles";
import { Generate } from "./figures/Generate";
import { GradChecks } from "./figures/GradChecks";
import { IsoFlop } from "./figures/IsoFlop";
import { Lazy } from "./figures/Lazy";
import { LoraMatrices } from "./figures/LoraMatrices";
import { ParityFigure } from "./figures/ParityFigure";
import { QuantRuler } from "./figures/QuantRuler";
import { RagDemo } from "./figures/RagDemo";
import { RopeClock } from "./figures/RopeClock";
import { RunCurve } from "./figures/RunCurve";
import { ParitySpark, ValSpark } from "./figures/Sparks";
import { TransformerBlock } from "./figures/TransformerBlock";
import { formatNumber } from "./lib";
import { int, num, REPLAYS, RESULTS as r, sci, type GrpoRow } from "./results";

const drawn = (rows: GrpoRow[], field: "hit_limit" | "reward") => rows.map((x) => ({ step: x.step, [field]: x[field] }));

function Teaser() {
  const bars = (r.attn ?? []).filter((x) => x.shape === "CS336 training" && x.dtype === "float32");
  const slowest = Math.max(1e-9, ...bars.map((x) => x.ms));
  // MLX's sdpa in pink (unfused at head width 32), my fastest in blue, the earlier attempts in gray
  const barColor = (impl: string) => {
    if (impl.startsWith("mx.")) return "var(--c-grad)";
    if (impl.startsWith("v3")) return "var(--c-fwd)";
    return "var(--c-gray)";
  };
  return (
    <div className="teaser">
      <div>
        <div className="spark">{r.p64 && <ParitySpark rows={r.p64.rows} />}</div>
        <b>{sci(r.p64?.rows[0].abs_diff)}</b>
        <span>gap to PyTorch's loss at step 1</span>
      </div>
      <div>
        <div className="spark">{r.evals.length > 0 && <ValSpark rows={r.evals.map(({ step, val_loss }) => ({ step, val_loss }))} />}</div>
        <b>{num(r.finalVal)}</b>
        <span>validation loss on TinyStories after {int(r.steps)} steps</span>
      </div>
      <div>
        <div className="spark bars-mini" role="img" aria-label={`Attention time at the training shape: ${bars.map((x) => `${x.impl} ${formatNumber(x.ms, 3)} ms`).join(", ")}`}>
          {bars.map((x) => (
            <div key={x.impl} title={`${x.impl}: ${formatNumber(x.ms, 3)} ms`}>
              <span style={{ width: `${(100 * x.ms) / slowest}%`, background: barColor(x.impl) }} />
            </div>
          ))}
        </div>
        <b>{num(r.kernelWin, 2)}x</b>
        <span>faster than MLX's unfused attention</span>
      </div>
    </div>
  );
}

const UNGATED: Record<string, ReactNode> = {
  results: <Teaser />,
  autograd: <AutogradGraph presets={REPLAYS.graph} />,
  gradchecks: <GradChecks run={REPLAYS.gradcheck} />,
  parity: <ParityFigure p64={r.p64} p32={r.p32} />,
  tokenizer: <BpeTrace presets={REPLAYS.bpe} />,
  heads: <AttentionHeads src="/paper/minitorch/attention.json" />,
  rope: <RopeClock />,
  block: <TransformerBlock />,
  run: <RunCurve rows={r.ts} />,
  generate: <Generate presets={REPLAYS.generate} />,
  opcost: <OpCost rows={[...(r.ovM?.elementwise ?? []), ...(r.ovC?.elementwise ?? [])]} />,
  matmul: <Matmul rows={[...(r.ovM?.matmul ?? []), ...(r.ovC?.matmul ?? [])]} />,
  step: <StepBars rows={[...(r.ovM?.train_step ?? []), ...(r.ovC?.train_step ?? [])]} />,
  tiles: <FlashTiles />,
  batching: <Batching />,
  chat: <Chat presets={REPLAYS.chat} />,
  ruler: <QuantRuler />,
  lora: <LoraMatrices />,
  "lora-loss": <RunCurve rows={r.lora} smooth={50} />,
  "grpo-limit": (
    <RunCurve rows={drawn(r.grpo, "hit_limit")} field="hit_limit" label="reward requires stopping" log={false} smooth={10}
      compare={{ rows: drawn(r.grpoNoStop, "hit_limit"), label: "reward ignores stopping" }} />
  ),
  "grpo-reward": <RunCurve rows={drawn(r.grpo, "reward")} field="reward" label="reward" log={false} smooth={20} />,
  rag: <RagDemo presets={REPLAYS.rag} />,
  agent: <AgentDemo presets={REPLAYS.agent} />,
  isoflop: r.scaling && <IsoFlop runs={r.scaling.runs} optima={r.scaling.optima} />,
  sd: (
    <div className="image-pair">
      <div><img src="/paper/minitorch/stable_diffusion_stackgrad.webp" width={512} height={512} loading="lazy" alt={`Stable Diffusion's image for "${r.sd?.prompt}", drawn by stackgrad`} /><span>stackgrad</span></div>
      <div><img src="/paper/minitorch/stable_diffusion_diffusers.webp" width={512} height={512} loading="lazy" alt="The same image drawn by diffusers on PyTorch" /><span>diffusers on PyTorch</span></div>
    </div>
  ),
};

/** What a `> **Figure key:** caption` line in the post's markdown draws. */
export const FIGURES: Record<string, ReactNode> = Object.fromEntries(
  Object.entries(UNGATED).map(([key, figure]) => [key, <Lazy key={key}>{figure}</Lazy>]),
);
