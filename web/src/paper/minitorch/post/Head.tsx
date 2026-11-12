import { ParitySpark, ValSpark } from "../figures/Sparks";
import { formatNumber } from "../lib";
import { Fig, int, num, pct, pval, sci, useResults } from "./kit";

/** The paper's byline. The site's post header above it gives the title, date and reading time. */
export function Head() {
  const r = useResults();
  return (
    <p className="meta">
      hardware: {r.ovM?.machine ?? "…"} laptop, {r.ovC?.gpu ?? "…"} ·{" "}
      <span className="whitespace-nowrap">code: <a href="https://github.com/samitmohan/minitorch">github.com/samitmohan/minitorch</a></span>
    </p>
  );
}

export function Tldr() {
  const r = useResults();
  return (
    <div className="tldr">
      <p>
        minitorch is a deep learning framework written from scratch in {int(r.lines?.package)} lines of Python, built in the
        order a study plan would take: reverse-mode automatic differentiation, a transformer trained from nothing, GPU backends
        and attention kernels, a real pretrained model, a server, fine-tuning, and on top of it all the two applications
        most language-model systems exist for, retrieval-augmented generation and a tool-using agent. Each layer is checked
        against a reference. The gradients match PyTorch's to {sci(r.p64?.rows[0].abs_diff)}; a{" "}
        {r.tsParams ? `${(r.tsParams / 1e6).toFixed(1)}M` : "…"}-parameter model trains on TinyStories to a validation loss of{" "}
        {num(r.finalVal)} in {num(r.minutes, 2)} minutes on one {r.ovC?.gpu?.replace("NVIDIA GeForce ", "") ?? "…"}; and Qwen3-0.6B's
        logits match Hugging Face's to {sci(r.qwenCpu?.max_gap)}. Through minitorch's own server, retrieval puts the paragraph
        a SQuAD question was written from among its top three {r.rag ? pct(r.rag.recall_at_3, 1) : "…"} of the time, and{" "}
        {r.rag ? pct(r.rag.rag_contains, 0) : "…"} of answers then contain the reference.
        {r.gsmBase && r.gsmLora && r.gsmGrpo && r.agent && r.vsLora && r.vsGrpo && r.vsAgent && (
          <> Three attempts to make the model better at grade-school math failed: LoRA fine-tuning lost{" "}
            {r.gsmBase.correct - r.gsmLora.correct} of {r.gsmBase.n} problems ({pval(r.vsLora.p_value)}), GRPO changed nothing
            measurable ({pval(r.vsGrpo.p_value)}), and a calculator tool lost {r.gsmBase.correct - r.agent.correct} ({pval(r.vsAgent.p_value)}).</>
        )}
      </p>
    </div>
  );
}

export function Teaser() {
  const r = useResults();
  const bars = (r.attn ?? []).filter((x) => x.shape === "CS336 training" && x.dtype === "float32");
  const slowest = Math.max(1e-9, ...bars.map((x) => x.ms));
  // Apple's kernel in pink, my fastest in blue, the earlier attempts in gray
  const barColor = (impl: string) => {
    if (impl.startsWith("mx.")) return "var(--c-grad)";
    if (impl.startsWith("v3")) return "var(--c-fwd)";
    return "var(--c-gray)";
  };
  return (
    <Fig n={1} caption={<>Three results, each read from the project's result files. Left: minitorch (thin blue) and PyTorch (wide pink) train the same model and their losses overlap step for step. Middle: the story model's validation loss over {int(r.cfg?.steps)} training steps. Right: time to compute attention at the training shape, shorter is faster: my kernel in blue, Apple's in pink, earlier attempts in gray.</>}>
      <div className="teaser">
        <div>
          <div className="spark">
            {r.p64 && <ParitySpark rows={r.p64.rows} />}
          </div>
          <b>{sci(r.p64?.rows[0].abs_diff)}</b>
          <span>gap to PyTorch's loss at step 1</span>
        </div>
        <div>
          <div className="spark">
            {r.evals.length > 0 && <ValSpark rows={r.evals.map(({ step, val_loss }) => ({ step, val_loss }))} />}
          </div>
          <b>{num(r.finalVal)}</b>
          <span>validation loss on TinyStories</span>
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
          <span>faster than Apple's attention kernel</span>
        </div>
      </div>
    </Fig>
  );
}
