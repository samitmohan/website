// Figure and table frames, citations, and number formatting: no data and no KaTeX, so client figures can import
// them without pulling either into the browser bundle. kit.tsx re-exports all of it for the sections.
import type { ReactNode } from "react";

export const REFS = [
  { k: "micrograd", text: "A. Karpathy. micrograd: a tiny scalar-valued autograd engine. 2020.", url: "https://github.com/karpathy/micrograd" },
  { k: "tinygrad", text: "G. Hotz et al. tinygrad. 2020.", url: "https://github.com/tinygrad/tinygrad" },
  { k: "backprop", text: "D. Rumelhart, G. Hinton, R. Williams. Learning representations by back-propagating errors. Nature, 1986.", url: "https://www.nature.com/articles/323533a0" },
  { k: "bpe", text: "R. Sennrich, B. Haddow, A. Birch. Neural Machine Translation of Rare Words with Subword Units. ACL 2016.", url: "https://arxiv.org/abs/1508.07909" },
  { k: "gpt2", text: "A. Radford et al. Language Models are Unsupervised Multitask Learners. 2019.", url: "https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf" },
  { k: "transformer", text: "A. Vaswani et al. Attention Is All You Need. NeurIPS 2017.", url: "https://arxiv.org/abs/1706.03762" },
  { k: "tinystories", text: "R. Eldan, Y. Li. TinyStories: How Small Can Language Models Be and Still Speak Coherent English? 2023.", url: "https://arxiv.org/abs/2305.07759" },
  { k: "cs336", text: "Stanford CS336: Language Modeling from Scratch. 2025.", url: "https://stanford-cs336.github.io/" },
  { k: "rmsnorm", text: "B. Zhang, R. Sennrich. Root Mean Square Layer Normalization. NeurIPS 2019.", url: "https://arxiv.org/abs/1910.07467" },
  { k: "rope", text: "J. Su et al. RoFormer: Enhanced Transformer with Rotary Position Embedding. 2021.", url: "https://arxiv.org/abs/2104.09864" },
  { k: "swiglu", text: "N. Shazeer. GLU Variants Improve Transformer. 2020.", url: "https://arxiv.org/abs/2002.05202" },
  { k: "gqa", text: "J. Ainslie et al. GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints. EMNLP 2023.", url: "https://arxiv.org/abs/2305.13245" },
  { k: "adam", text: "D. Kingma, J. Ba. Adam: A Method for Stochastic Optimization. ICLR 2015.", url: "https://arxiv.org/abs/1412.6980" },
  { k: "adamw", text: "I. Loshchilov, F. Hutter. Decoupled Weight Decay Regularization. ICLR 2019.", url: "https://arxiv.org/abs/1711.05101" },
  { k: "online", text: "M. Milakov, N. Gimelshein. Online normalizer calculation for softmax. 2018.", url: "https://arxiv.org/abs/1805.02867" },
  { k: "flash", text: "T. Dao et al. FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness. NeurIPS 2022.", url: "https://arxiv.org/abs/2205.14135" },
  { k: "flash2", text: "T. Dao. FlashAttention-2: Faster Attention with Better Parallelism and Work Partitioning. 2023.", url: "https://arxiv.org/abs/2307.08691" },
  { k: "paged", text: "W. Kwon et al. Efficient Memory Management for Large Language Model Serving with PagedAttention. SOSP 2023.", url: "https://arxiv.org/abs/2309.06180" },
  { k: "orca", text: "G.-I. Yu et al. Orca: A Distributed Serving System for Transformer-Based Generative Models. OSDI 2022.", url: "https://www.usenix.org/conference/osdi22/presentation/yu" },
  { k: "qwen3", text: "Qwen Team. Qwen3 Technical Report. 2025.", url: "https://arxiv.org/abs/2505.09388" },
  { k: "specdec", text: "Y. Leviathan, M. Kalman, Y. Matias. Fast Inference from Transformers via Speculative Decoding. ICML 2023.", url: "https://arxiv.org/abs/2211.17192" },
  { k: "specsample", text: "C. Chen et al. Accelerating Large Language Model Decoding with Speculative Sampling. 2023.", url: "https://arxiv.org/abs/2302.01318" },
  { k: "lora", text: "E. Hu et al. LoRA: Low-Rank Adaptation of Large Language Models. ICLR 2022.", url: "https://arxiv.org/abs/2106.09685" },
  { k: "gsm8k", text: "K. Cobbe et al. Training Verifiers to Solve Math Word Problems. 2021.", url: "https://arxiv.org/abs/2110.14168" },
  { k: "reinforce", text: "R. Williams. Simple Statistical Gradient-Following Algorithms for Connectionist Reinforcement Learning. Machine Learning, 1992.", url: "https://link.springer.com/article/10.1007/BF00992696" },
  { k: "grpo", text: "Z. Shao et al. DeepSeekMath: Pushing the Limits of Mathematical Reasoning in Open Language Models. 2024.", url: "https://arxiv.org/abs/2402.03300" },
  { k: "drgrpo", text: "Z. Liu et al. Understanding R1-Zero-Like Training: A Critical Perspective. 2025.", url: "https://arxiv.org/abs/2503.20783" },
  { k: "lorawr", text: "J. Schulman and Thinking Machines Lab. LoRA Without Regret. 2025.", url: "https://thinkingmachines.ai/blog/lora/" },
  { k: "ddpm", text: "J. Ho, A. Jain, P. Abbeel. Denoising Diffusion Probabilistic Models. NeurIPS 2020.", url: "https://arxiv.org/abs/2006.11239" },
  { k: "ddim", text: "J. Song, C. Meng, S. Ermon. Denoising Diffusion Implicit Models. ICLR 2021.", url: "https://arxiv.org/abs/2010.02502" },
  { k: "ldm", text: "R. Rombach et al. High-Resolution Image Synthesis with Latent Diffusion Models. CVPR 2022.", url: "https://arxiv.org/abs/2112.10752" },
  { k: "clip", text: "A. Radford et al. Learning Transferable Visual Models From Natural Language Supervision. ICML 2021.", url: "https://arxiv.org/abs/2103.00020" },
  { k: "cfg", text: "J. Ho, T. Salimans. Classifier-Free Diffusion Guidance. 2022.", url: "https://arxiv.org/abs/2207.12598" },
  { k: "triton", text: "P. Tillet, H. T. Kung, D. Cox. Triton: An Intermediate Language and Compiler for Tiled Neural Network Computations. MAPL 2019.", url: "https://github.com/triton-lang/triton" },
  { k: "mixed", text: "P. Micikevicius et al. Mixed Precision Training. ICLR 2018.", url: "https://arxiv.org/abs/1710.03740" },
  { k: "checkpoint", text: "T. Chen, B. Xu, C. Zhang, C. Guestrin. Training Deep Nets with Sublinear Memory Cost. 2016.", url: "https://arxiv.org/abs/1604.06174" },
  { k: "nope", text: "A. Haviv, O. Ram, O. Press, P. Izsak, O. Levy. Transformer Language Models without Positional Encodings Still Learn Positional Information. Findings of EMNLP 2022.", url: "https://arxiv.org/abs/2203.16634" },
  { k: "chinchilla", text: "J. Hoffmann et al. Training Compute-Optimal Large Language Models. NeurIPS 2022.", url: "https://arxiv.org/abs/2203.15556" },
  { k: "rag", text: "P. Lewis et al. Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks. NeurIPS 2020.", url: "https://arxiv.org/abs/2005.11401" },
  { k: "squad", text: "P. Rajpurkar, J. Zhang, K. Lopyrev, P. Liang. SQuAD: 100,000+ Questions for Machine Comprehension of Text. EMNLP 2016.", url: "https://arxiv.org/abs/1606.05250" },
  { k: "qwen3emb", text: "Y. Zhang et al. Qwen3 Embedding: Advancing Text Embedding and Reranking Through Foundation Models. 2025.", url: "https://arxiv.org/abs/2506.05176" },
  { k: "react", text: "S. Yao et al. ReAct: Synergizing Reasoning and Acting in Language Models. ICLR 2023.", url: "https://arxiv.org/abs/2210.03629" },
  { k: "mlx", text: "A. Hannun, J. Digani, A. Katharopoulos, R. Collobert. MLX: Efficient and flexible machine learning on Apple silicon. 2023.", url: "https://github.com/ml-explore/mlx" },
  { k: "cupy", text: "R. Okuta et al. CuPy: A NumPy-Compatible Library for NVIDIA GPU Calculations. LearningSys 2017.", url: "https://github.com/cupy/cupy" },
] as const;

export function Cite({ k }: { k: (typeof REFS)[number]["k"] }) {
  const i = REFS.findIndex((r) => r.k === k);
  return <a className="cite" href={`#ref-${i + 1}`} title={REFS[i].text}>[{i + 1}]</a>;
}

/** A result file in minitorch's bench/results, the data behind a measurement the post states in one line. */
export function Res({ f }: { f: string }) {
  return <a href={`https://github.com/samitmohan/minitorch/blob/master/bench/results/${f}`}><code>{f}</code></a>;
}

/** A numbered figure (caption below) or table (caption above). `wide` lets it outgrow the text column. */
export function Fig({ id, n, caption, children, table = false, wide = false }: {
  id?: string; n: number | string; caption: ReactNode; children: ReactNode; table?: boolean; wide?: boolean;
}) {
  return (
    <figure id={id ?? `${table ? "table" : "figure"}-${n}`} className={wide ? "wide" : undefined}>
      {table && <figcaption className="above"><b>Table {n}:</b> {caption}</figcaption>}
      {children}
      {!table && <figcaption><b>Figure {n}:</b> {caption}</figcaption>}
    </figure>
  );
}

/** A plain-language aside: a definition or a worked example a newcomer may want. */
export function Aside({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="aside">
      <b>{title}</b>
      {children}
    </aside>
  );
}

export const median = (xs: number[]) => [...xs].sort((a, c) => a - c)[Math.floor(xs.length / 2)];
export const mean = (xs: number[]) => xs.reduce((a, x) => a + x, 0) / xs.length;
export const sci = (v: number | undefined, d = 1) => (v === undefined || !Number.isFinite(v) ? "…" : v.toExponential(d).replace("e-", "e−").replace("e+", "e"));
export const num = (v: number | undefined, d = 4) => {
  if (v === undefined || Number.isNaN(v)) return "…";
  if (Math.abs(v) >= 1e4) return Math.round(v).toLocaleString("en-US");
  if (v !== 0 && Math.abs(v) < 1e-3) return sci(v);
  return Number(v.toPrecision(d)).toString();
};
export const int = (v: number | undefined) => (v === undefined || !Number.isFinite(v) ? "…" : Math.round(v).toLocaleString("en-US"));
export const pct = (v: number | undefined, d = 1) => (v === undefined || !Number.isFinite(v) ? "…" : `${(100 * v).toFixed(d)}%`);
/** A p-value in paper notation, without rounding a tiny one to 0. */
export const pval = (p: number) => (p < 1e-4 ? "p < 0.0001" : `p = ${Number(p.toPrecision(2))}`);
/** A p-value as a share of the time, without rounding a tiny one to 0%. */
export const chance = (p: number) => (p < 1e-4 ? "less than 0.01%" : pct(p, p < 0.1 ? 1 : 0));

/** A numbered top-level section. The id sits on the heading, as on the site's markdown posts, so a link to it clears the
 * fixed nav and the j and k keys step through sections; Paper.tsx's TOC lists the same ids and titles. */
export function Section({ id, n, title, children }: { id: string; n?: number; title: string; children: ReactNode }) {
  return (
    <section className="post-section" aria-labelledby={id}>
      <h2 id={id}>{n !== undefined && <span>{n}</span>}{title}</h2>
      {children}
    </section>
  );
}
