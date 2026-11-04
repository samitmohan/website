# Study Plan

---

## Phase 1: Build the transformer until it's boring 

- [CS336 Spring 2025](https://cs336.stanford.edu/spring2025/) with assignments.
    - Once done, deep dive into each topic and implement, use claude to study
- [Life of a Token](https://www.aleksagordic.com/blog/transformer) 
- [Notes on essential LLM](https://alisawuffles.notion.site/alisa-s-book-of-llms)
- Karpathy Zero to Hero and build nanoGPT and "Let's reproduce GPT-2" and nanoChat
- [Looped Transformer](https://magazine.sebastianraschka.com/p/gpt-6-astra-looped-transformers-and)

Blog: Finish CS336 with notes/assignments. Looped Transformer and why it's special.

minitorch M1: core, BPE tokenizer, modern GPT. Do CS336 A1 inside minitorch.

---

## Phase 2: Optimisation

- [Memory (drepper, cpumemory)](https://akkadia.org/drepper/cpumemory.pdf)
- [Thinking in JAX](https://docs.jax.dev/en/latest/notebooks/thinking_in_jax.html) 
- [How to Scale Your Model](https://jax-ml.github.io/scaling-book/) - exercises by hand.
- Alredge, [CUDA for Deep Learning](https://www.manning.com/books/cuda-for-deep-learning)
- [FlashAttention](https://arxiv.org/abs/2205.14135) 
- [FlashAttention 1-4](https://arxiv.org/pdf/2603.05451)
- [ThunderKittens](https://arxiv.org/pdf/2410.20399)
- [GPipe](https://arxiv.org/abs/1811.06965) 
- [Scaling Laws for Neural Language Models](https://arxiv.org/abs/2001.08361)
- [Chinchilla](https://arxiv.org/abs/2203.15556)
- [InstructGPT](https://arxiv.org/abs/2203.02155)
- [DPO](https://arxiv.org/abs/2305.18290)
- [Constitutional AI](https://arxiv.org/abs/2212.08073)
- [Build DeepSeek](https://www.youtube.com/playlist?list=PLPTV0NXA_ZSiOpKKlHCyOq9lnp-dLvlms) + [DeepSeek-V2](https://arxiv.org/abs/2405.04434) - MLA and MoE, back-fills the MoE lecture
- [tinyserve](https://www.youtube.com/watch?v=qIVzHM2FfFY)

Blog: Build a Metal attention kernel, understanding optimisation in LLMs

minitorch M2: MLX backend, FlashAttention kernel in Metal. Start the tinyserve port on PyTorch MPS here (KV cache manager, scheduler).

---

## Phase 3: Fine-tuning

- [Fine Tuning LLMs](https://magazine.sebastianraschka.com/p/finetuning-large-language-models)
- [Fine tuning on a single GPU](https://sebastianraschka.com/blog/2023/llm-grad-accumulation.html)
- [PEFT and adapters](https://sebastianraschka.com/blog/2023/llm-finetuning-llama-adapter.html)
- [LoRA](https://sebastianraschka.com/blog/2023/llm-finetuning-lora.html)
- [Fine tuning pretrained transformers](https://magazine.sebastianraschka.com/p/using-and-finetuning-pretrained-transformers)

Papers: [LoRA](https://arxiv.org/abs/2106.09685), [QLoRA](https://arxiv.org/abs/2305.14314).
- Unsloth + HuggingFace docs.

minitorch M3: Qwen3-0.6B weights, LoRA, int8/int4 quantization. Finish the tinyserve torch port.

Project and Blog: Case study to imitate: [qed-nano](https://huggingface.co/spaces/lm-provers/qed-nano-blogpost), Finish LLM Fine Tuning Interview Handbook

---

## Phase 4: Inference

Inference mechanics: KV cache, paged attention, continuous batching, speculative decoding.
- [How GPT is trained and served](https://www.youtube.com/watch?v=xmkSf5IS-zw&list=PLJf-Umv9fV2O3RyomJhiri_dRcrtgifvC&index=34)
- [100 days of inference](https://github.com/elizabetht/100-days-of-inference)
- [Engineering behind LLM Inference](https://www.youtube.com/playlist?app=desktop&list=PLqO45Dg1pMhlDBZTMqVL2GU-14xYip2y2)
- [LLM inference questions](https://drive.google.com/file/d/1mfTzOnwn8yx4eKObjPvpd-B_toGkQ_tu/view)
- [Chip Designing from Bottom Up](https://www.youtube.com/watch?v=oIk3R-sMX5o&list=PLJf-Umv9fV2O3RyomJhiri_dRcrtgifvC&index=35)

Blog: How is GPT trained and served, everything I learnt about Inference Engineering

minitorch M4: the engine runs on minitorch. Paged-attention kernel, mx.compile decode, quantized serving, speculative decoding as a stretch.

Chip Huyen, AI Engineering.

Ops:
- [LLMOps questions](https://aman.ai/primers/ai/LLMOps/)
- [LLMOps playlist](https://www.youtube.com/playlist?list=PLQxDHpeGU14CG-wDgZDqFdjsWhWqtDGdi)
- FastAPI for AI Engineers
- [Threading](https://realpython.com/intro-to-python-threading/)
- [Backend from first principles](https://www.youtube.com/playlist?list=PLui3EUkuMTPgZcV0QhQrOcwMPcBCcd_Q1)
- [Primer on system design](https://medium.com/@shivambhadani_/system-design-for-beginners-everything-you-need-in-one-article-c74eb702540b)
- [Distributed training in PyTorch](https://www.youtube.com/watch?v=XoGvCBRnwLs)
- [SQL Revision](https://www.youtube.com/watch?v=rf57kE3HJD0&list=PLJf-Umv9fV2O3RyomJhiri_dRcrtgifvC&index=31)
- Docker & Kubernetes master: [Docker guide](https://freedium-mirror.cfd/https://medium.com/devlink-tips/the-only-docker-guide-youll-ever-need-beginner-to-expert-35eeedeac4e8)

Blog: Understanding systems and LLMOps

---

## Phase 5: RAG and agents 

RAG:
- [Emerging patterns in GenAI](https://martinfowler.com/articles/gen-ai-patterns/#PuttingTogetherARealisticRag)
- [Prod RAG](https://arpitbhayani.me/blogs/rag-production)
- [RAG design and eval guide](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/rag/rag-solution-design-and-evaluation-guide)
- [RAG CampusX course](https://learnwith.campusx.in/s/courses/69d8037290a183fe36833265/take)
- [LLM Evals](https://www.youtube.com/playlist?list=PLEneLIDJFpcA) 

Blog: Lessons from building RAGs 

Frameworks, one week, hard timebox:
- [LangChain/LangGraph cheatsheet](https://sumanmichael.github.io/langgraph-cheatsheet/) 

Agents, build one before reading about frameworks:
- [Illustrated Guide to Agents by Jay Alammar]
- [How to build an agent](https://ghuntley.com/agent/) - 300 lines. Build it first
- [How agents work under the hood](https://www.youtube.com/watch?v=87T8xE-_yeo)
- [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)
- [Multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)
- [Tau source](https://github.com/huggingface/tau) plus [architecture doc](https://twotimespi.dev/internals/architecture/)
- [Practical guide to building agents](https://cdn.openai.com/business-guides-and-resources/a-practical-guide-to-building-agents.pdf)
- [Agentic AI Interview](https://learn.manifoldailearning.com/services/agentic-interview)

Blog: Agentic AI Frameworks and lessons

Projects: PI agent, minitorch M5 (RAG and agent served by my own engine, end-to-end latency vs mlx-lm), end-to-end RAG for company
---

## Computer Vision

Stable Diffusion implement
[ViT](https://arxiv.org/abs/2010.11929),
[CLIP](https://arxiv.org/abs/2103.00020), [VAE](https://arxiv.org/abs/1312.6114),
[DDPM](https://arxiv.org/abs/2006.11239), [SAM](https://arxiv.org/abs/2304.02643),
[Whisper](https://arxiv.org/abs/2212.04356). Put the
[CNN recap](https://www.youtube.com/playlist?list=PLVZqlMpoM6kaJX_2lLKjEhWI0NlqHfqzp) right before ViT. Implement UNet. 
[Youtube Playlist](https://www.youtube.com/playlist?list=PLJf-Umv9fV2O3RyomJhiri_dRcrtgifvC)
[RL](https://walkinglabs.github.io/hands-on-modern-rl/en/chapter01_cartpole/principles)
VLM Book
[Github Repo for CV](https://github.com/priyammaz/PyTorch-Adventures/tree/main/PyTorch%20for%20Computer%20Vision)
[Speculative Decoding](https://neurips2026-speculative-decoding.vercel.app/)

Blog: Computer Vision 101

minitorch M6 (optional, last): Stable Diffusion.

**Interviews** -
[ML Interview Topics](https://silviasapora.github.io/blog/ml-interviews.html),
[Interview Page](https://samitmohan.in/interviews) 
[How to land a frontier job](https://vladfeinberg.com/2026/05/10/how-to-land-a-job-at-a-frontier-lab.html),
Illya's 30 Paper List
TensorTonic
---

## Blogs

minitorch blog posts, two or three per milestone. The project goal: show I can write
every fundamental of an LLM stack myself and wire it into one end-to-end system. Write
each post when its milestone ships, while the bugs are still fresh. Every post rests on
a number I measured or a bug I hit. Skip generic explainers ("what is attention",
"what is LoRA"), since better versions already exist.

Write these three first: FlashAttention in Metal, a vLLM on a MacBook, and the decode
ceiling. They show the make-it-fast-and-measure-it skill.

**M1: core, tokenizer, GPT** (Phase 1)
- [ ] *Twenty primitives: every gradient in a neural network fits in one file.* Collapsing 35 closures down to about 20 ops: which ops were sugar, and the three non-obvious gradients (`max` needs an argmax mask, `pad`/`shrink` are each other's gradient, `expand` backward is a sum).
- [ ] *Matching PyTorch's loss curve to the decimal.* What broke when the 7M GPT diverged from torch: init, norm epsilon, op order. How the torch parity tests caught it.

**M2: Metal kernels + start serving** (Phase 2)
- [ ] *FlashAttention in Metal, from a naive kernel to within X of `mx.fast`.* The flagship post. Each version, its measured time, and why. Map CUDA vocabulary to Metal (warp = SIMD group, shared memory = threadgroup memory).
- [ ] *Why my GPU backend was slower than NumPy.* Sync points, tiny ops, launch overhead, with the benchmark rows.

**M3: real weights, LoRA, quantization** (Phase 3)
- [ ] *Loading Qwen3 by hand: safetensors is 8 bytes and a JSON header.* The parser, HF name mapping, and the transposed-weight or RoPE bug that cost an evening.
- [ ] *Your decode speed is a division problem.* tok/s ceiling = bandwidth / weight bytes, at bf16, int8, and int4. Measured tok/s on the M4 next to each ceiling, and why the gap exists.
- [ ] *LoRA from scratch: 1.6% of the weights, measured.* The eval delta, plus the bf16/int8/int4 perplexity table.

**M4: the engine runs on minitorch** (Phase 4)
- [ ] *Building a vLLM in 2,000 lines on a MacBook.* Paged KV, the scheduler, continuous batching, with req/s for HF, mlx-lm, mine on torch, and mine on minitorch.
- [ ] *Prefix caching, explained with two block tables.* Reuse the plan diagram, with the measured req/s delta with it on and off.
- [ ] *Why paging needs its own attention kernel.* The gather copy that kills naive paging, measured, then the paged-attention kernel that removes it.

**M5: end-to-end apps** (Phase 5)
- [ ] *My agent runs on an inference engine I wrote.* End-to-end latency on my server against mlx-lm, and where the time goes: retrieval, prefill, decode.

**M6: Stable Diffusion, optional** (Computer Vision)
- [ ] *Bugs you can see: debugging conv2d with Stable Diffusion.* Wrong-image screenshots next to the correct one.

**Capstone**
- [ ] *An LLM stack from scratch on Apple silicon: tokenizer to server. What I'd do differently.* Link every post from the minitorch README.
