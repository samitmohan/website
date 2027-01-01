---
layout: post
title: "Inference Engineering"
date: 2026-05-02 00:00:00 +0530
categories: [tech]
tokens: "~15k"
math: true
description: "Skimmed through the inference engineering book over a long flight, my notes"

tags: [llm]
---

<style>
:root { --inf-text: var(--ink); --inf-muted: var(--muted); --inf-border: var(--hairline); }
.diag { margin: 1.8rem 0; text-align: center; }
.diag svg { max-width: 720px; width: 100%; }
.diag text { font-family: var(--font-mono); }
.diag-caption { font-size: 14px; color: var(--muted); margin-top: 6px; }
</style>

I skimmed through [*Inference Engineering*](https://www.baseten.co/inference-engineering/) by Philip Kiely (Baseten Books, 2026) over a long flight. These are my notes..

---

## 1. what inference actually is

So you finished training, and you have a 16 GB blob of **weights** sitting on disk (8 billion learned numbers, 2 bytes each). Now a user types a prompt and you need to:

- load the weights into GPU memory
- run the prompt through the model to get a probability distribution over the next [token](/blog/how-chatgpt-works#tokenization)
- pick one token, append it, repeat until done

The last step is the painful one. Each output token = another full pass through the model. A 100-token reply = 100 forward passes, one after another, because token N+1 depends on token N and you can't parallelize that..

### the iron triangle

You trade off three things:

- **Latency** is how fast one user sees output
- **Throughput** is how many users per second one GPU serves
- **Cost** is $/million tokens

A **batch** is a group of user requests that go through the model together, in the same forward pass. At `batch=1`, an H100 (NVIDIA's data-center GPU) pushes ~200 tok/s from an 8B model. At `batch=128` it pushes ~25,000 tok/s on the same GPU at the same hourly rate, so the cost per token drops ~125x. [Section 3](#3-prefill-vs-decode) shows why it's that cheap. But past a point, more batching = each user waits longer.

So serving comes down to packing as many concurrent requests onto each GPU as you can, without pushing latency past your SLO (service level objective). An example SLO is "P99 TTFT under 500ms", which means 99% of requests get their first token within 500ms. [Section 4](#4-the-metrics-that-matter) defines TTFT (time to first token) and the other metrics. Everything below either packs more requests onto a GPU or makes each one faster.

---

## 2. GPU 101 - the hardware vocab

Some hardware vocab first, since every optimization below comes down to moving data between different kinds of memory.

### VRAM and HBM - same thing, two names

Your CPU has RAM. The GPU has its own separate memory called **VRAM**, and on AI GPUs that VRAM uses a technology called **HBM** (High Bandwidth Memory). In this post "HBM" and "VRAM" mean the same thing, the GPU's main memory pool.

- H100 has **80 GB** of HBM
- Separate from CPU RAM. Data copies over PCIe, the CPU-to-GPU bus (slow)
- HBM bandwidth: ~3 TB/sec on H100. This number limits decode, the one-token-at-a-time loop from section 1 (more in [section 3](#3-prefill-vs-decode)).

### SRAM - the GPU's tiny on-chip cache

The GPU chip also has tiny pools of much faster memory called **SRAM** (shared memory / L1 cache). Each compute unit, a streaming multiprocessor (**SM**), gets ~256 KB of it, and an H100 has 132 SMs.

- Faster than HBM. The FlashAttention paper estimates ~19 TB/s of SRAM bandwidth on an A100, the GPU before the H100.
- ~2400x smaller in total (132 SMs x 256 KB = ~33 MB vs 80 GB)
- FlashAttention ([section 6](#6-flashattention)) does as much work as possible in SRAM before it touches HBM.

Think of a kitchen. The compute units are a cook who chops fast. SRAM is the cutting board, tiny but right under the knife. HBM is the fridge in the next room, it holds everything but every trip to it takes time. CPU RAM is the shop down the road.

<div class="diag">
<svg viewBox="0 0 720 272" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="GPU memory hierarchy, fastest and smallest first: SRAM on the chip, 256 KB per SM at about 19 TB/s on an A100, the cutting board; L2 cache, about 50 MB in total; HBM, the GPU's main memory, 80 GB at about 3 TB/s, which holds the model weights and the KV cache, the fridge; CPU RAM over PCIe at about 64 GB/s, too slow for inference, the shop">
  <text x="360" y="22" text-anchor="middle" font-family="monospace" font-size="16" font-weight="700" fill="var(--inf-text)">GPU memory hierarchy - speed vs size</text>
  <rect x="280" y="40" width="160" height="44" rx="4" fill="var(--fig-output)" opacity="0.5" stroke="var(--fig-output)" stroke-width="2"/>
  <text x="360" y="59" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--inf-text)" font-weight="700">SRAM (on-chip)</text>
  <text x="360" y="76" text-anchor="middle" font-family="monospace" font-size="12" font-style="italic" fill="var(--inf-text)">cutting board</text>
  <text x="475" y="57" font-family="monospace" font-size="12" fill="var(--fig-output-ink)">256 KB / SM</text>
  <text x="475" y="75" font-family="monospace" font-size="12" fill="var(--fig-output-ink)">~19 TB/s (A100)</text>
  <text x="200" y="57" text-anchor="end" font-family="monospace" font-size="12" fill="var(--inf-muted)">tiny</text>
  <text x="200" y="75" text-anchor="end" font-family="monospace" font-size="12" fill="var(--fig-output-ink)" font-weight="700">FASTEST</text>
  <rect x="240" y="94" width="240" height="40" rx="4" fill="var(--inf-muted)" opacity="0.3" stroke="var(--inf-muted)" stroke-width="2"/>
  <text x="360" y="119" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--inf-text)" font-weight="700">L2 cache</text>
  <text x="495" y="119" font-family="monospace" font-size="12" fill="var(--inf-muted)">~50 MB total</text>
  <rect x="100" y="144" width="520" height="58" rx="4" fill="var(--fig-grad)" opacity="0.3" stroke="var(--fig-grad)" stroke-width="2"/>
  <text x="360" y="165" text-anchor="middle" font-family="monospace" font-size="14" fill="var(--inf-text)" font-weight="700">HBM (= VRAM) - the GPU's main memory</text>
  <text x="360" y="180" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">model weights live here. KV cache lives here.</text>
  <text x="360" y="195" text-anchor="middle" font-family="monospace" font-size="12" font-style="italic" fill="var(--inf-text)">fridge</text>
  <text x="635" y="165" font-family="monospace" font-size="12" fill="var(--inf-muted)">80 GB</text>
  <text x="635" y="183" font-family="monospace" font-size="12" fill="var(--inf-muted)">~3 TB/s</text>
  <text x="80" y="165" text-anchor="end" font-family="monospace" font-size="12" fill="var(--inf-muted)">huge</text>
  <text x="80" y="183" text-anchor="end" font-family="monospace" font-size="12" fill="var(--fig-grad-ink)" font-weight="700">SLOW</text>
  <rect x="40" y="212" width="640" height="48" rx="4" fill="none" stroke="var(--inf-muted)" stroke-width="2" stroke-dasharray="6,4"/>
  <text x="360" y="233" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">CPU RAM - over PCIe (~64 GB/s, way too slow for inference)</text>
  <text x="360" y="250" text-anchor="middle" font-family="monospace" font-size="12" font-style="italic" fill="var(--inf-text)">shop</text>
</svg>
<div class="diag-caption">Data flows up this hierarchy. In inference, HBM bandwidth limits speed more than compute does. The KV cache stores past tokens' attention data; <a href="#5-the-kv-cache">section 5</a> explains it.</div>
</div>

### memory bandwidth - the number that matters

Memory bandwidth = how fast data moves between memory and compute. On an H100:

- Compute: ~1000 TFLOPS (trillion 16-bit floating-point operations per second)
- HBM bandwidth: ~3 TB/sec

That ratio is ~300 ops per byte. In kitchen terms, the cook can chop 300 times in the time it takes to bring one ingredient from the fridge. If a recipe needs only 10 chops per ingredient, the cook stands around doing nothing for the other 290.. that's decode, and that's what *memory-bound* means.

### tensor cores

Tensor cores are the units that do small matrix multiplications fast. They're busy during prefill (prompt processing, compute-bound) and sit idle during decode (memory-bound). [Section 3](#3-prefill-vs-decode) covers both phases.

---

## 3. prefill vs decode

Generation has two phases, and each one has a different bottleneck.

<div class="diag">
<svg viewBox="0 0 800 230" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Prefill multiplies the whole prompt by the weights at once: compute-bound, tensor cores saturated, it sets TTFT and builds the KV cache. Decode multiplies one token by the whole model, one token at a time in a loop: memory-bound, the GPU waits on HBM, and it sets TPOT">
  <defs>
    <marker id="inf-arrow" viewBox="0 0 10 7" refX="10" refY="3.5" markerWidth="8" markerHeight="6" orient="auto"><polygon points="0 0, 10 3.5, 0 7" fill="var(--inf-muted)"/></marker>
  </defs>
  <rect x="20" y="20" width="340" height="190" rx="10" fill="var(--fig-input)" opacity="0.12" stroke="var(--fig-input)" stroke-width="2.5"/>
  <text x="195" y="50" text-anchor="middle" font-family="monospace" font-size="20" font-weight="700" fill="var(--fig-input-ink)">PREFILL</text>
  <text x="195" y="75" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--inf-muted)">process whole prompt at once</text>
  <rect x="80" y="95" width="80" height="45" rx="4" fill="var(--fig-input)" opacity="0.3"/>
  <text x="120" y="122" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--inf-text)">prompt</text>
  <text x="180" y="122" text-anchor="middle" font-family="monospace" font-size="18" fill="var(--inf-text)">x</text>
  <rect x="200" y="95" width="80" height="45" rx="4" fill="var(--fig-weight)" opacity="0.3"/>
  <text x="240" y="122" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--inf-text)">weights</text>
  <text x="195" y="165" text-anchor="middle" font-family="monospace" font-size="14" fill="var(--fig-input-ink)" font-weight="700">COMPUTE-BOUND</text>
  <text x="195" y="185" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--inf-muted)">tensor cores saturated</text>
  <text x="195" y="200" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--inf-muted)">drives TTFT</text>
  <line x1="370" y1="115" x2="425" y2="115" stroke="var(--fig-grad)" stroke-width="2" marker-end="url(#inf-arrow)"/>
  <text x="398" y="100" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--fig-grad-ink)" font-weight="700">KV cache</text>
  <text x="398" y="137" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--inf-muted)">built</text>
  <text x="398" y="152" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--inf-muted)">here</text>
  <rect x="440" y="20" width="340" height="190" rx="10" fill="var(--fig-output)" opacity="0.12" stroke="var(--fig-output)" stroke-width="2.5"/>
  <text x="610" y="50" text-anchor="middle" font-family="monospace" font-size="20" font-weight="700" fill="var(--fig-output-ink)">DECODE</text>
  <text x="610" y="75" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--inf-muted)">one token at a time, in a loop</text>
  <rect x="496" y="100" width="32" height="35" rx="3" fill="var(--fig-output)" opacity="0.3"/>
  <text x="512" y="122" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--inf-text)">tok</text>
  <text x="544" y="122" text-anchor="middle" font-family="monospace" font-size="18" fill="var(--inf-text)">x</text>
  <rect x="560" y="95" width="100" height="45" rx="4" fill="var(--fig-weight)" opacity="0.3"/>
  <text x="610" y="122" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--inf-text)">whole model</text>
  <text x="610" y="165" text-anchor="middle" font-family="monospace" font-size="14" fill="var(--fig-output-ink)" font-weight="700">MEMORY-BOUND</text>
  <text x="610" y="185" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--inf-muted)">GPU idle, waiting on HBM</text>
  <text x="610" y="200" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--inf-muted)">drives TPOT</text>
</svg>
<div class="diag-caption">Prefill: matrix-matrix multiply (compute-bound). Decode: vector-matrix multiply (memory-bound). TTFT and TPOT (time per output token) are defined below. The KV cache is in <a href="#5-the-kv-cache">section 5</a>.</div>
</div>

### prefill

Say your prompt has 500 tokens. The model processes all 500 at once, as one big matrix (prompt embeddings) times another big matrix (weights). The tensor cores stay busy and every multiply-add unit does useful work.

So prefill is **compute-bound** and FLOPS set the speed. Prefill time sets **TTFT** (time to first token). Long prompt = long prefill = user waits.

### decode

Now you're generating, and you have one token. You multiply its hidden state (a tiny vector of numbers that stands for the token inside the model) by the entire 16 GB of model weights to predict the next token.

The math is easy, it's just a vector-matrix multiply. The problem is memory.. the GPU reads all 16 GB from HBM for that one tiny computation, then reads it all again for the next token, and again for the one after that.

Think of the model as a 16 GB lookup table that every new token reads end to end. This is also why batching is so cheap. Put 128 users in the same step and the GPU still reads the 16 GB once, then uses each weight 128 times instead of once. The read is the slow part, so 128 users cost about as much as one (that's the ~125x from section 1).

<div class="diag">
<svg viewBox="0 0 720 225" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="One decode step reads 16 GB of weights in the same time at batch 1 and at batch 128. Batch 1 gets 1 token out of the read, batch 128 gets 128 tokens">
  <defs>
    <pattern id="inf-tok" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="var(--fig-output)"/></pattern>
  </defs>
  <text x="360" y="20" text-anchor="middle" font-family="monospace" font-size="15" font-weight="700" fill="var(--inf-text)">one decode step</text>
  <text x="95" y="65" text-anchor="end" font-family="monospace" font-size="12" fill="var(--inf-text)" font-weight="700">batch=1</text>
  <rect x="110" y="45" width="400" height="30" rx="3" fill="var(--fig-weight)" opacity="0.3" stroke="var(--fig-weight)" stroke-width="1.5"/>
  <text x="310" y="65" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-text)">read 16 GB of weights</text>
  <line x1="515" y1="60" x2="538" y2="60" stroke="var(--inf-muted)" stroke-width="1.5" marker-end="url(#inf-arrow)"/>
  <rect x="545" y="55" width="10" height="10" fill="var(--fig-output)"/>
  <text x="570" y="65" font-family="monospace" font-size="12" fill="var(--inf-muted)">1 token</text>
  <text x="95" y="160" text-anchor="end" font-family="monospace" font-size="12" fill="var(--inf-text)" font-weight="700">batch=128</text>
  <rect x="110" y="140" width="400" height="30" rx="3" fill="var(--fig-weight)" opacity="0.3" stroke="var(--fig-weight)" stroke-width="1.5"/>
  <text x="310" y="160" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-text)">read 16 GB of weights</text>
  <line x1="515" y1="155" x2="538" y2="155" stroke="var(--inf-muted)" stroke-width="1.5" marker-end="url(#inf-arrow)"/>
  <rect x="545" y="107" width="48" height="96" fill="url(#inf-tok)"/>
  <text x="605" y="160" font-family="monospace" font-size="12" fill="var(--inf-muted)">128 tokens</text>
  <line x1="110" y1="200" x2="505" y2="200" stroke="var(--inf-muted)" stroke-width="1.5" marker-end="url(#inf-arrow)"/>
  <text x="310" y="218" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">time</text>
</svg>
<div class="diag-caption">Same read, same time, 128x the tokens.</div>
</div>

> **Toy batch:** Slide the batch size. Each decode step reads the 16 GB of weights once, so throughput climbs until the math catches up.

Why memory-bound? Remember the ~300 ops-per-byte ratio from section 2. Decode does way fewer than 300 ops per byte it reads, so the GPU sits idle and waits for memory.

So decode is **memory-bandwidth-bound**. More compute doesn't help, only reading less from memory does. Decode time sets **TPOT** (time per output token).

Batching stays cheap as long as the read is the slow part. Grow the batch until decode does more than ~300 ops per byte read and compute becomes the slow part, then each step takes longer and each user waits longer.

So prefill and decode need different fixes. More FLOPS help prefill but not decode. Less memory traffic and bigger batches help decode but not prefill. That's why production systems treat them as two separate problems.

---

## 4. the metrics that matter

Four numbers to track for every deployment.

**TTFT (Time To First Token).** The time from when a request arrives to when the user sees the first character. Prefill + queuing drive it. Anything > 1s feels laggy, so for chat you target < 500ms P99.

**TPOT (Time Per Output Token).** The gap between two tokens in a row during decode (some tools call it ITL, inter-token latency). HBM bandwidth + batch size drive it. < 50ms feels smooth (~20 tok/s), and agent loops can live with < 100ms.

**Goodput.** Requests/second that meet your SLO. Raw throughput is misleading, 1000 req/s means nothing if half of them miss the latency target.

**MFU (Model FLOPS Utilization).** The fraction of peak FLOPS you use. Training hits 40-60% and inference hits 10-30%, which is normal because decode is memory-bound.

And don't trust averages.. one slow request in ten makes an app feel broken. Track P50, P95 and P99, never the mean. In a chat app with a million daily active users (DAU), the slowest 1% of requests means at least 10,000 unhappy users.

---

## 5. the KV cache

The KV cache is the main data structure in LLM inference.

### why it exists

Quick attention recap first. [Transformers](/blog/how-chatgpt-works#the-transformer) use [attention](/blog/how-chatgpt-works#how-attention-works). For every token, the model computes three vectors: a Query (Q, what this token is looking for), a Key (K, what it contains) and a Value (V, what it passes on). A new token compares its query with the key of every earlier token, and the best matches pass on their values. A layer runs several of these side by side, and each one is a **head**. You don't need the math here, just one fact..

To generate token N, attention looks at the K and V of every previous token (1 through N-1).

Without a cache, you'd recompute K and V for every previous token at every step. Generating the 100th token = redoing the work for tokens 1-99, so you waste 99% of that compute.

The fix is simple. Once you compute K and V for a token they never change, so compute them once and cache them in HBM. That cache (one entry per token, per layer, per attention head) is the **KV cache**. It's just memoization.

### why it dominates memory

The problem is that the cache grows with every token. Each token leaves one K vector and one V vector, d numbers each, in every KV head of every layer, for every user in the batch. Count those numbers and multiply by the size of one number:

$$
\text{KV size} = 2 \times B \times L \times H_{kv} \times d \times N \times \text{bytes}
$$

B = batch, L = layers, $H_{kv}$ = KV heads (the heads that store K and V, often fewer than all heads, see [below](#mha--mqa--gqa--mla)), d = numbers per vector, N = tokens so far, bytes = size of one number. The **2** is for storing both K and V.

Plug in Llama 70B (L=80, $H_{kv}$=8, d=128) at FP16 (16-bit floats, 2 bytes each), one user, 32K context (N = 32,768 tokens):

$$
2 \times 1 \times 80 \times 8 \times 128 \times 32768 \times 2 = \textbf{10.7 GB}
$$

That's for one user.. bump it to batch=32 and you get **344 GB**, while Llama 70B itself is only 140 GB.

<div class="diag">
<svg viewBox="0 0 720 235" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Llama 70B at FP16 against one H100's 80 GB, to scale: the weights take 140 GB and need 2 GPUs, the KV cache at batch 1 and 32K context takes 10.7 GB, and the KV cache at batch 32 and 32K context takes 344 GB, more than the model itself">
  <text x="360" y="22" text-anchor="middle" font-family="monospace" font-size="15" font-weight="700" fill="var(--inf-text)">Llama 70B at FP16 vs one H100 (80GB), to scale</text>
  <text x="20" y="52" font-family="monospace" font-size="12" fill="var(--inf-muted)">model weights (140GB needs 2 GPUs)</text>
  <rect x="20" y="60" width="236" height="24" fill="var(--fig-weight)" opacity="0.5" stroke="var(--fig-weight)" stroke-width="1.5" rx="3"/>
  <text x="266" y="77" font-family="monospace" font-size="12" fill="var(--inf-text)">140 GB (constant)</text>
  <text x="20" y="110" font-family="monospace" font-size="12" fill="var(--inf-muted)">KV cache, batch=1, 32K context</text>
  <rect x="20" y="118" width="18" height="24" fill="var(--fig-grad)" opacity="0.6" stroke="var(--fig-grad)" stroke-width="1.5" rx="3"/>
  <text x="46" y="135" font-family="monospace" font-size="12" fill="var(--inf-muted)">10.7 GB</text>
  <text x="20" y="168" font-family="monospace" font-size="12" fill="var(--inf-muted)">KV cache, batch=32, 32K context</text>
  <rect x="20" y="176" width="580" height="24" fill="var(--fig-grad)" opacity="0.6" stroke="var(--fig-grad)" stroke-width="1.5" rx="3"/>
  <text x="310" y="193" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-text)" font-weight="700">344 GB - bigger than the model itself</text>
  <line x1="155" y1="56" x2="155" y2="88" stroke="var(--inf-text)" stroke-width="1.5" stroke-dasharray="4,3"/>
  <line x1="155" y1="114" x2="155" y2="146" stroke="var(--inf-text)" stroke-width="1.5" stroke-dasharray="4,3"/>
  <line x1="155" y1="172" x2="155" y2="204" stroke="var(--inf-text)" stroke-width="1.5" stroke-dasharray="4,3"/>
  <text x="155" y="222" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-text)">one H100 (80 GB)</text>
</svg>
<div class="diag-caption">At batch=32 and 32K context, the KV cache outgrows the weights. The bars are to scale, and the dashed line marks one H100's 80 GB.</div>
</div>

So the **KV cache is the memory bottleneck**, and every technique that fits more requests on a GPU comes down to making it smaller.


> **Toy kv-cache:** Pick a model, then slide the context length and batch size: the cache grows with both.
### how to fight it

There are three levers, most common first:

- **PagedAttention** removes wasted reservation ([section 7.1](#71---pagedattention-os-virtual-memory-for-the-kv-cache))
- **Prefix caching** reuses the cache across requests with shared prefixes ([section 7.4](#74---prefix-caching))
- **KV cache quantization** stores K, V in 8-bit INT8/FP8 instead of FP16 ([section 8](#8-quantization)). Halves memory. < 0.5% quality loss.

In vLLM, the serving engine from [section 7](#7-vllms-superpowers), KV quantization is just one flag:

```python
# turn on KV quantization in vLLM
llm = LLM(
    model="meta-llama/Meta-Llama-3-70B",
    kv_cache_dtype="fp8",    # half the KV memory
    gpu_memory_utilization=0.90,
)
```

### MHA / MQA / GQA / MLA

These are four ways for a layer's heads to share K and V. You don't get to choose this one, the model architect already did.. but it explains why two models of about the same size can have KV caches 10x apart:

| Variant | What it shares | Used by |
|---------|---------------|---------|
| **MHA** (multi-head attention) | Nothing. Each head has its own K, V (original transformer) | GPT-2 |
| **MQA** (multi-query attention) | All heads share one K, V pair. Aggressive savings. | PaLM |
| **GQA** (grouped-query attention) | Heads share K, V in groups of 4-8. Sweet spot. | Llama 2 70B, Llama 3, Mistral, Qwen |
| **MLA** ([multi-head latent attention](/blog/paper#multi-head-latent-attention)) | Squeezes each token's K and V into one short vector, and expands it back when attention needs it. 93% smaller KV cache than DeepSeek 67B. | DeepSeek V2/V3 |

<div class="diag">
<svg viewBox="0 0 760 165" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Eight query heads and the K/V pairs they read. MHA: each head has its own pair, 8 K/V pairs cached. GQA: two groups of four heads, 2 K/V pairs cached. MQA: all eight heads share one, 1 K/V pair cached">
  <text x="130" y="22" text-anchor="middle" font-family="monospace" font-size="14" font-weight="700" fill="var(--inf-text)">MHA</text>
  <path d="M32 55L32 110M60 55L60 110M88 55L88 110M116 55L116 110M144 55L144 110M172 55L172 110M200 55L200 110M228 55L228 110" fill="none" stroke="var(--inf-muted)" stroke-width="1.2"/>
  <rect x="21" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="49" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="77" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="105" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="133" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="161" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="189" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="217" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="21" y="110" width="22" height="24" rx="3" fill="var(--fig-grad)" opacity="0.5" stroke="var(--fig-grad)" stroke-width="1.2"/>
  <rect x="49" y="110" width="22" height="24" rx="3" fill="var(--fig-grad)" opacity="0.5" stroke="var(--fig-grad)" stroke-width="1.2"/>
  <rect x="77" y="110" width="22" height="24" rx="3" fill="var(--fig-grad)" opacity="0.5" stroke="var(--fig-grad)" stroke-width="1.2"/>
  <rect x="105" y="110" width="22" height="24" rx="3" fill="var(--fig-grad)" opacity="0.5" stroke="var(--fig-grad)" stroke-width="1.2"/>
  <rect x="133" y="110" width="22" height="24" rx="3" fill="var(--fig-grad)" opacity="0.5" stroke="var(--fig-grad)" stroke-width="1.2"/>
  <rect x="161" y="110" width="22" height="24" rx="3" fill="var(--fig-grad)" opacity="0.5" stroke="var(--fig-grad)" stroke-width="1.2"/>
  <rect x="189" y="110" width="22" height="24" rx="3" fill="var(--fig-grad)" opacity="0.5" stroke="var(--fig-grad)" stroke-width="1.2"/>
  <rect x="217" y="110" width="22" height="24" rx="3" fill="var(--fig-grad)" opacity="0.5" stroke="var(--fig-grad)" stroke-width="1.2"/>
  <text x="130" y="154" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">8 K/V pairs cached</text>
  <text x="380" y="22" text-anchor="middle" font-family="monospace" font-size="14" font-weight="700" fill="var(--inf-text)">GQA</text>
  <path d="M282 55L324 110M310 55L324 110M338 55L324 110M366 55L324 110M394 55L436 110M422 55L436 110M450 55L436 110M478 55L436 110" fill="none" stroke="var(--inf-muted)" stroke-width="1.2"/>
  <rect x="271" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="299" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="327" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="355" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="383" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="411" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="439" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="467" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="299" y="110" width="50" height="24" rx="3" fill="var(--fig-grad)" opacity="0.5" stroke="var(--fig-grad)" stroke-width="1.2"/>
  <rect x="411" y="110" width="50" height="24" rx="3" fill="var(--fig-grad)" opacity="0.5" stroke="var(--fig-grad)" stroke-width="1.2"/>
  <text x="380" y="154" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">2 K/V pairs cached</text>
  <text x="630" y="22" text-anchor="middle" font-family="monospace" font-size="14" font-weight="700" fill="var(--inf-text)">MQA</text>
  <path d="M532 55L630 110M560 55L630 110M588 55L630 110M616 55L630 110M644 55L630 110M672 55L630 110M700 55L630 110M728 55L630 110" fill="none" stroke="var(--inf-muted)" stroke-width="1.2"/>
  <rect x="521" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="549" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="577" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="605" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="633" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="661" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="689" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="717" y="35" width="22" height="20" rx="3" fill="var(--fig-input)" opacity="0.4" stroke="var(--fig-input)" stroke-width="1.2"/>
  <rect x="600" y="110" width="60" height="24" rx="3" fill="var(--fig-grad)" opacity="0.5" stroke="var(--fig-grad)" stroke-width="1.2"/>
  <text x="630" y="154" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">1 K/V pair cached</text>
</svg>
<div class="diag-caption">Top row: the 8 query heads of one layer. Bottom row: the K and V each head reads. The KV cache stores only the bottom row.</div>
</div>

---

## 6. FlashAttention

You'll never write this yourself, but long-context inference only works because of it.

### the problem

Standard attention scores every query against every key, **S = Q x K^T**, which gives an N x N matrix per attention head. In FP16 that's 32 MB at N=4K and **32 GB** at N=128K, bigger than most GPUs.

The naive algorithm writes the full matrix to HBM, reads it back, applies softmax (which turns each row of scores into weights that add up to 1), writes it again, reads it again, then multiplies by V. That's four HBM trips (two writes, two reads) for a matrix the next step reads once and throws away.

<div class="diag">
<svg viewBox="0 0 760 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Standard attention against FlashAttention. Standard attention keeps the full N x N matrix in HBM, which is slow, and its memory grows with N x N. FlashAttention works on tiled blocks in SRAM, one block at a time">
  <text x="170" y="20" text-anchor="middle" font-family="monospace" font-size="15" font-weight="700" fill="var(--fig-grad-ink)">standard attention</text>
  <rect x="70" y="35" width="200" height="180" rx="6" fill="var(--fig-grad)" opacity="0.1" stroke="var(--fig-grad)" stroke-width="2"/>
  <line x1="70" y1="80" x2="270" y2="80" stroke="var(--fig-grad)" opacity="0.2"/>
  <line x1="70" y1="125" x2="270" y2="125" stroke="var(--fig-grad)" opacity="0.2"/>
  <line x1="70" y1="170" x2="270" y2="170" stroke="var(--fig-grad)" opacity="0.2"/>
  <line x1="120" y1="35" x2="120" y2="215" stroke="var(--fig-grad)" opacity="0.2"/>
  <line x1="170" y1="35" x2="170" y2="215" stroke="var(--fig-grad)" opacity="0.2"/>
  <line x1="220" y1="35" x2="220" y2="215" stroke="var(--fig-grad)" opacity="0.2"/>
  <text x="170" y="118" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--fig-grad-ink)">full N x N matrix</text>
  <text x="170" y="136" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--fig-grad-ink)">in HBM (slow)</text>
  <text x="170" y="154" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--fig-grad-ink)">memory grows with N x N</text>
  <text x="380" y="125" text-anchor="middle" font-family="monospace" font-size="24" fill="var(--inf-muted)" font-weight="700">vs</text>
  <text x="580" y="20" text-anchor="middle" font-family="monospace" font-size="15" font-weight="700" fill="var(--fig-output-ink)">FlashAttention</text>
  <rect x="480" y="35" width="200" height="180" rx="6" fill="none" stroke="var(--inf-muted)" stroke-width="1" stroke-dasharray="5,4"/>
  <rect x="490" y="45" width="40" height="38" rx="3" fill="var(--fig-output)" opacity="0.7"/>
  <rect x="535" y="45" width="40" height="38" rx="3" fill="var(--fig-output)" opacity="0.3"/>
  <rect x="580" y="45" width="40" height="38" rx="3" fill="var(--fig-output)" opacity="0.15"/>
  <rect x="625" y="45" width="40" height="38" rx="3" fill="var(--fig-output)" opacity="0.1"/>
  <rect x="490" y="90" width="40" height="38" rx="3" fill="var(--fig-output)" opacity="0.3"/>
  <rect x="535" y="90" width="40" height="38" rx="3" fill="var(--fig-output)" opacity="0.7"/>
  <rect x="580" y="90" width="40" height="38" rx="3" fill="var(--fig-output)" opacity="0.3"/>
  <rect x="625" y="90" width="40" height="38" rx="3" fill="var(--fig-output)" opacity="0.1"/>
  <rect x="490" y="135" width="40" height="38" rx="3" fill="var(--fig-output)" opacity="0.15"/>
  <rect x="535" y="135" width="40" height="38" rx="3" fill="var(--fig-output)" opacity="0.3"/>
  <rect x="580" y="135" width="40" height="38" rx="3" fill="var(--fig-output)" opacity="0.7"/>
  <rect x="625" y="135" width="40" height="38" rx="3" fill="var(--fig-output)" opacity="0.3"/>
  <rect x="490" y="180" width="40" height="22" rx="3" fill="var(--fig-output)" opacity="0.1"/>
  <rect x="535" y="180" width="40" height="22" rx="3" fill="var(--fig-output)" opacity="0.15"/>
  <rect x="580" y="180" width="40" height="22" rx="3" fill="var(--fig-output)" opacity="0.3"/>
  <rect x="625" y="180" width="40" height="22" rx="3" fill="var(--fig-output)" opacity="0.7"/>
  <text x="580" y="238" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-text)">tiled blocks in SRAM</text>
</svg>
<div class="diag-caption">Left: standard attention materializes N x N in HBM. Right: FlashAttention tiles it in SRAM, block by block.</div>
</div>

### the fix (Dao et al., 2022)

Don't build the full matrix at all. In kitchen terms, do all the chopping on the cutting board (SRAM) and never put the half-chopped matrix back in the fridge (HBM). How?

- **Tile** Q, K, V into blocks that fit in SRAM
- For each Q block, iterate over K, V blocks. Compute attention scores in SRAM, never writing the intermediate matrix to HBM
- **Online softmax.** Softmax needs the biggest score in the row and the sum over the row, which looks like it needs every score first. Online softmax keeps a running max and a running sum instead, and rescales the sum whenever a bigger score shows up. The result is exact

Now the extra memory grows with N instead of N x N -> double the context and it doubles, instead of growing 4x. You get the same exact output with way fewer fridge trips. At N=128K, standard attention needs 32 GB for one head's score matrix and runs out of memory (OOM), while FlashAttention never stores that matrix in the first place.

vLLM and SGLang (serving engines, [section 7](#7-vllms-superpowers)) and PyTorch's `scaled_dot_product_attention` all turn it on by default, so there's nothing to configure.

---

## 7. vLLM's superpowers

What's vLLM? It's the most popular open-source LLM serving engine, basically nginx for language models. You point it at a model and get a high-throughput inference server. SGLang and TGI (Hugging Face's Text Generation Inference) are the alternatives, and all three bundle the four optimizations below.

Together these four give 5-10x the throughput of a naive Hugging Face `.generate()` loop. You can configure all of them, and at scale you'll end up tuning them.

### 7.1 - PagedAttention (OS virtual memory for the KV cache)

The naive way to allocate the KV cache is to reserve the max possible context length for every request. Model supports 128K context? Then you reserve gigabytes, even if the user just sends "hi"..

Think of notebooks. The naive way hands every request a notebook with room for 128K tokens before it writes a single word. PagedAttention hands out one small page (16 tokens) at a time as the request writes, and keeps a table of contents that says where each page sits. If you've taken an operating systems (OS) class you already know this story.. it's virtual memory.

<div class="diag">
<svg viewBox="0 0 760 180" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="PagedAttention block table. Request 1 uses blocks B0, B3, B7, B9 and request 2 uses B0, B3, B5, B8, so B0 and B3 are shared with copy-on-write. In physical VRAM the blocks sit scattered, not contiguous, with free blocks between them and near-zero waste">
  <text x="150" y="18" text-anchor="middle" font-family="monospace" font-size="14" font-weight="700" fill="var(--inf-text)">logical (block table)</text>
  <rect x="20" y="30" width="260" height="35" rx="5" fill="none" stroke="var(--fig-input)" stroke-width="1.5"/>
  <text x="35" y="52" font-family="monospace" font-size="12" fill="var(--fig-input-ink)">Req 1: B0 -> B3 -> B7 -> B9</text>
  <rect x="20" y="72" width="260" height="35" rx="5" fill="none" stroke="var(--fig-input)" stroke-width="1.5"/>
  <text x="35" y="94" font-family="monospace" font-size="12" fill="var(--fig-input-ink)">Req 2: B0 -> B3 -> B5 -> B8</text>
  <text x="150" y="130" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--fig-focus-ink)">B0, B3 shared (copy-on-write)</text>
  <line x1="295" y1="65" x2="365" y2="65" stroke="var(--inf-muted)" stroke-width="1.5" marker-end="url(#inf-arrow)"/>
  <text x="560" y="18" text-anchor="middle" font-family="monospace" font-size="14" font-weight="700" fill="var(--inf-text)">physical VRAM</text>
  <rect x="380" y="35" width="50" height="35" rx="4" fill="var(--fig-focus)" opacity="0.5" stroke="var(--fig-focus)"/><text x="405" y="57" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-text)">B0</text>
  <rect x="438" y="35" width="50" height="35" rx="4" fill="var(--fig-input)" opacity="0.3" stroke="var(--fig-input)"/><text x="463" y="57" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-text)">B1</text>
  <rect x="496" y="35" width="50" height="35" rx="4" fill="var(--inf-border)" opacity="0.5" stroke="var(--inf-muted)"/><text x="521" y="57" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">free</text>
  <rect x="554" y="35" width="50" height="35" rx="4" fill="var(--fig-focus)" opacity="0.5" stroke="var(--fig-focus)"/><text x="579" y="57" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-text)">B3</text>
  <rect x="612" y="35" width="50" height="35" rx="4" fill="var(--fig-input)" opacity="0.3" stroke="var(--fig-input)"/><text x="637" y="57" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-text)">B5</text>
  <rect x="670" y="35" width="50" height="35" rx="4" fill="var(--inf-border)" opacity="0.5" stroke="var(--inf-muted)"/><text x="695" y="57" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">free</text>
  <rect x="380" y="78" width="50" height="35" rx="4" fill="var(--fig-input)" opacity="0.3" stroke="var(--fig-input)"/><text x="405" y="100" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-text)">B8</text>
  <rect x="438" y="78" width="50" height="35" rx="4" fill="var(--fig-input)" opacity="0.3" stroke="var(--fig-input)"/><text x="463" y="100" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-text)">B7</text>
  <rect x="496" y="78" width="50" height="35" rx="4" fill="var(--fig-input)" opacity="0.3" stroke="var(--fig-input)"/><text x="521" y="100" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-text)">B9</text>
  <rect x="554" y="78" width="50" height="35" rx="4" fill="var(--inf-border)" opacity="0.5" stroke="var(--inf-muted)"/><text x="579" y="100" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">free</text>
  <text x="560" y="140" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">scattered, not contiguous - near-zero waste</text>
</svg>
<div class="diag-caption">PagedAttention: a block table maps logical positions to scattered physical blocks. Shared prefixes use copy-on-write.</div>
</div>

- Split VRAM into fixed-size **blocks** (16 tokens each by default)
- Allocate on demand as the sequence grows
- Block table maps logical positions to scattered physical blocks (like OS page tables)
- With **copy-on-write**, two requests that share a system prompt share the same physical blocks. vLLM forks a block only when they diverge.

vLLM started as the PagedAttention paper ([Kwon et al., 2023](https://arxiv.org/abs/2309.06180)), and PagedAttention is on by default. The paper measures 2-4x the throughput of FasterTransformer and Orca at the same latency.

### 7.2 - continuous batching

Static batching collects N requests, pads them to the same length, processes them as one batch and returns them together. The short responses sit idle waiting for the longest one, which wastes a ton of GPU time.

<div class="diag">
<svg viewBox="0 0 720 270" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Static batching: four requests of different lengths, and the short ones sit idle as grey padding until the slowest one finishes. Continuous batching: new requests slot in when old ones finish, for 2-5x throughput">
  <text x="20" y="18" font-family="monospace" font-size="14" fill="var(--fig-grad-ink)" font-weight="700">static batching (bad)</text>
  <rect x="20" y="28" width="280" height="20" rx="3" fill="var(--fig-input)" opacity="0.6"/>
  <rect x="300" y="28" width="60" height="20" rx="3" fill="var(--inf-border)" opacity="0.4"/>
  <rect x="20" y="54" width="180" height="20" rx="3" fill="var(--fig-input)" opacity="0.6"/>
  <rect x="200" y="54" width="160" height="20" rx="3" fill="var(--inf-border)" opacity="0.4"/>
  <rect x="20" y="80" width="350" height="20" rx="3" fill="var(--fig-input)" opacity="0.6"/>
  <rect x="20" y="106" width="120" height="20" rx="3" fill="var(--fig-input)" opacity="0.6"/>
  <rect x="140" y="106" width="220" height="20" rx="3" fill="var(--inf-border)" opacity="0.4"/>
  <text x="420" y="55" font-family="monospace" font-size="12" fill="var(--inf-muted)">grey = idle (padding)</text>
  <text x="420" y="75" font-family="monospace" font-size="12" fill="var(--inf-muted)">all wait for slowest</text>
  <text x="20" y="160" font-family="monospace" font-size="14" fill="var(--fig-output-ink)" font-weight="700">continuous batching (good)</text>
  <rect x="20" y="170" width="280" height="20" rx="3" fill="var(--fig-input)" opacity="0.6"/>
  <rect x="300" y="170" width="100" height="20" rx="3" fill="var(--fig-focus)" opacity="0.7"/>
  <rect x="20" y="196" width="180" height="20" rx="3" fill="var(--fig-input)" opacity="0.6"/>
  <rect x="200" y="196" width="200" height="20" rx="3" fill="var(--fig-focus)" opacity="0.7"/>
  <rect x="20" y="222" width="350" height="20" rx="3" fill="var(--fig-input)" opacity="0.6"/>
  <rect x="20" y="248" width="120" height="20" rx="3" fill="var(--fig-input)" opacity="0.6"/>
  <rect x="140" y="248" width="130" height="20" rx="3" fill="var(--fig-focus)" opacity="0.7"/>
  <rect x="270" y="248" width="100" height="20" rx="3" fill="var(--fig-focus)" opacity="0.5"/>
  <text x="420" y="200" font-family="monospace" font-size="12" fill="var(--inf-muted)">new requests slot in</text>
  <text x="420" y="220" font-family="monospace" font-size="12" fill="var(--inf-muted)">when old ones finish</text>
  <text x="420" y="244" font-family="monospace" font-size="13" fill="var(--fig-output-ink)" font-weight="700">2-5x throughput</text>
</svg>
<div class="diag-caption">Static batching wastes GPU cycles on padding. Continuous batching keeps the batch full.</div>
</div>

**Continuous batching** checks at every decode step if any request finished. If one did, the scheduler evicts it and slots in a new request from the queue.

In software engineering (SWE) terms, static batching is a thread-per-request server that waits for the slowest connection, and continuous batching is an event loop that admits new work as soon as a slot opens.

Watch it run below. Eleven requests arrive over time and the scheduler admits up to 6 at once into the KV cache. Prefill takes one step, decode takes many.

<link rel="stylesheet" href="/widgets/vllm-batching.css">
<div id="vllm-batching"></div>
<script src="/widgets/vllm-batching.js" defer></script>

### 7.3 - chunked prefill

Continuous batching still has one gap. A long prompt enters the queue, and its 500ms prefill stalls every request in the batch that's decoding, so latency spikes for everyone.

**Chunked prefill** breaks long prefills into chunks (e.g. 512 tokens) and squeezes decode steps in between them. The long prefill still finishes, but nobody else's TPOT spikes.

The SWE analogy here is preemptive scheduling, where no single process starves the others.

### 7.4 - prefix caching

Most production traffic shares prefixes: same system prompt, same few-shot examples, same [RAG](/blog/rag) (retrieval-augmented generation) context. Without caching, every request recomputes KV for the shared prefix, so you redo thousands of tokens of work for nothing.

**Automatic prefix caching** stores KV blocks keyed by their token content. It's the block sharing from [7.1](#71---pagedattention-os-virtual-memory-for-the-kv-cache), done for you. vLLM finds the matching blocks by their tokens, so a new request with a matching prefix reuses the cached blocks and skips that part of prefill. TTFT for the shared part drops to near-zero.

```python
# all four optimizations in vLLM
from vllm import LLM, SamplingParams

llm = LLM(
    model="Qwen/Qwen3-8B-AWQ",
    quantization="awq",            # section 8 - 4-bit weights
    # vLLM V1 turns the next two on by default; they are explicit here
    enable_prefix_caching=True,    # 7.4 - reuse shared prefixes
    enable_chunked_prefill=True,   # 7.3 - long prompts stop stalling decode
    max_model_len=4096,
    gpu_memory_utilization=0.90,
    # PagedAttention (7.1) and continuous batching (7.2) are always on
)
```

---

## 8. quantization

### why it works

Weights default to FP16/BF16 (two 16-bit float formats), so 16 bits per number. A 70B model = 70 billion x 2 bytes = **140 GB**.

Quantization = store those numbers in fewer bits. INT4 = 4 bits = 35 GB for the same model, so 4x less memory and 4x less bandwidth used during decode.

And decode is memory-bound -> read 4x less from HBM -> generation runs up to 4x faster.

How do you measure quality? **Perplexity** measures how "surprised" the model is by held-out text (text it never saw in training), and lower is better.

Won't quality crash? Not down to 4 bits, because weights have redundancy. 8-bit raises perplexity by < 1%, and 4-bit raises it ~5%, which users don't notice. Below 4-bit it depends on model size. In the [GPTQ paper](https://arxiv.org/abs/2210.17323) (Table 3), 3-bit takes OPT-175B from 8.34 to 8.68 perplexity, but OPT-125M from 27.65 to 53.85. Plain rounding at 3 bits breaks both.

### how it works

The simplest version is **symmetric (absmax) quantization**. You have a **tensor** (a block of numbers, like one weight matrix) of FP16 weights and you want INT8 (8-bit integers).

Picture a ruler that runs from minus the largest weight to plus the largest weight. For INT8 it has 255 evenly spaced marks, numbered -127 to 127. Each weight snaps to its nearest mark, and you store the mark's number (1 byte) instead of the weight (2 bytes). Same thing in math:

1. Find the largest absolute value in the tensor: $$\alpha = \max(|W|)$$
2. Compute a scale factor: $$s = \frac{\alpha}{2^{b-1} - 1}$$ where b = target bits (8 for INT8, so you're mapping to [-127, 127])
3. Quantize: $$q = \text{round}(W / s)$$
4. At inference, dequantize: $$\hat{W} = q \times s$$

The scale s is just the gap between two marks. Rounding adds some error, but it's tiny per weight and averages out across billions of parameters.

### the outlier problem

Weights are the fixed numbers in the model file, like the 16 GB from section 1. **Activations** are the numbers that flow through the model for the current prompt, like the hidden state in section 3. Each slot in that vector is a **dimension**.

Symmetric quantization works well for vision models (ResNet quantizes to INT8 with near-zero quality loss). Transformers are harder. Why?

The problem is that ~0.1% of activation dimensions produce values 10-100x larger than the rest. When you compute the scale factor, those outliers stretch the integer range, and every non-outlier value gets squeezed into a tiny band and loses precision, so one extreme value ruins thousands of normal ones.

For example -> your activations range from [-1, 1] except one dimension that hits 50. That one value stretches the ruler to run from -50 to 50, so the marks now sit 50/127 apart, and your [-1, 1] values land on 7 marks (-3 to 3) instead of 255. Most of your information is gone..

<div class="diag">
<svg viewBox="0 0 720 245" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two INT8 rulers. With no outlier, the ruler runs from -1 to 1 with 255 marks, and the values spread over it. With one outlier at 50, the ruler runs from -50 to 50 with the same 255 marks, and a zoom shows every value in -1 to 1 landing on the 7 marks from -3 to 3">
  <text x="60" y="20" text-anchor="start" font-family="monospace" font-size="12" fill="var(--inf-text)" font-weight="700">no outlier: the ruler runs -1 to 1, 255 marks</text>
  <line x1="60" y1="48" x2="660" y2="48" stroke="var(--inf-muted)" stroke-width="10" stroke-dasharray="1 1.362" opacity="0.6"/>
  <circle cx="90" cy="48" r="5" fill="var(--fig-input)"/>
  <circle cx="174" cy="48" r="5" fill="var(--fig-input)"/>
  <circle cx="237" cy="48" r="5" fill="var(--fig-input)"/>
  <circle cx="309" cy="48" r="5" fill="var(--fig-input)"/>
  <circle cx="384" cy="48" r="5" fill="var(--fig-input)"/>
  <circle cx="459" cy="48" r="5" fill="var(--fig-input)"/>
  <circle cx="531" cy="48" r="5" fill="var(--fig-input)"/>
  <circle cx="618" cy="48" r="5" fill="var(--fig-input)"/>
  <text x="60" y="72" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">-1</text>
  <text x="360" y="72" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">0</text>
  <text x="660" y="72" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">1</text>
  <text x="60" y="105" text-anchor="start" font-family="monospace" font-size="12" fill="var(--inf-text)" font-weight="700">one outlier at 50: the ruler runs -50 to 50, same 255 marks</text>
  <line x1="60" y1="133" x2="660" y2="133" stroke="var(--inf-muted)" stroke-width="10" stroke-dasharray="1 1.362" opacity="0.6"/>
  <circle cx="354.6" cy="133" r="2.5" fill="var(--fig-input)"/>
  <circle cx="356.3" cy="133" r="2.5" fill="var(--fig-input)"/>
  <circle cx="357.5" cy="133" r="2.5" fill="var(--fig-input)"/>
  <circle cx="359.0" cy="133" r="2.5" fill="var(--fig-input)"/>
  <circle cx="360.5" cy="133" r="2.5" fill="var(--fig-input)"/>
  <circle cx="362.0" cy="133" r="2.5" fill="var(--fig-input)"/>
  <circle cx="363.4" cy="133" r="2.5" fill="var(--fig-input)"/>
  <circle cx="365.2" cy="133" r="2.5" fill="var(--fig-input)"/>
  <circle cx="660" cy="133" r="6" fill="var(--fig-grad)"/>
  <text x="60" y="157" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">-50</text>
  <text x="360" y="157" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">0</text>
  <text x="660" y="157" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--fig-grad-ink)" font-weight="700">50</text>
  <path d="M354 140L240 180M366 140L480 180" fill="none" stroke="var(--inf-muted)" stroke-width="1" stroke-dasharray="3,3"/>
  <rect x="240" y="180" width="240" height="56" rx="4" fill="none" stroke="var(--inf-muted)" stroke-width="1"/>
  <path d="M270 188L270 214M300 188L300 214M330 188L330 214M360 188L360 214M390 188L390 214M420 188L420 214M450 188L450 214" stroke="var(--fig-focus)" stroke-width="2.5"/>
  <text x="270" y="230" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">-3</text>
  <text x="300" y="230" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">-2</text>
  <text x="330" y="230" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">-1</text>
  <text x="360" y="230" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">0</text>
  <text x="390" y="230" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">1</text>
  <text x="420" y="230" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">2</text>
  <text x="450" y="230" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">3</text>
  <circle cx="300" cy="206" r="4" fill="var(--fig-input)"/>
  <circle cx="300" cy="196" r="4" fill="var(--fig-input)"/>
  <circle cx="330" cy="206" r="4" fill="var(--fig-input)"/>
  <circle cx="360" cy="206" r="4" fill="var(--fig-input)"/>
  <circle cx="360" cy="196" r="4" fill="var(--fig-input)"/>
  <circle cx="390" cy="206" r="4" fill="var(--fig-input)"/>
  <circle cx="390" cy="196" r="4" fill="var(--fig-input)"/>
  <circle cx="420" cy="206" r="4" fill="var(--fig-input)"/>
  <text x="490" y="200" text-anchor="start" font-family="monospace" font-size="12" fill="var(--inf-muted)">zoom: [-1, 1] lands</text>
  <text x="490" y="216" text-anchor="start" font-family="monospace" font-size="12" fill="var(--inf-muted)">on marks -3 to 3</text>
</svg>
<div class="diag-caption">Top: with no outlier, the values spread over the 255 marks. Bottom: one value at 50 stretches the ruler, and everything in [-1, 1] snaps onto the 7 marks from -3 to 3. Values that were different now share a mark.</div>
</div>

That's why naive per-tensor INT8 fails for large language models, and why the techniques below exist.

### techniques you'll see on HuggingFace

All of these are post-training quantization (PTQ), you train in FP16 and quantize after.

**GPTQ** rounds one column of weights at a time. After each column, it nudges the columns it hasn't rounded yet to cancel the error it just made. To know which weights matter most, it runs real inputs X through the layer and looks at $X^TX$ (the Hessian). A weight that meets big inputs moves the output more when it gets rounded. It gets to 4-bit with minimal perplexity loss.

**AWQ** (Activation-Aware Weight Quantization) looks at which activations run large. A weight that keeps getting multiplied by a big activation matters more, because its rounding error gets multiplied up too. AWQ protects the ~1% of weights like that. It scales them up before rounding (and their activations down by the same amount), so they lose less. Every weight still ends up in 4 bits. It's often slightly better than GPTQ at 4-bit.

**SmoothQuant** solves the outlier problem for W8A8 (both weights AND activations in INT8). Activations are hard to round because of their outliers. Weights are easy. SmoothQuant divides each activation dimension by a number and multiplies the matching weights by the same number, so the layer's output stays the same. The outliers shrink, and the weights get a bit bigger, which they can take.

So which one do you pick? For 4-bit weight-only, AWQ or GPTQ (AWQ is the current default). For W8A8 (weights and activations), SmoothQuant or FP8. And for zero effort on Hopper GPUs (the H100 generation), just use FP8.

### number formats you'll meet

| Format | Bits | When to use |
|--------|------|-------------|
| FP32 | 32 | Master copy of the weights in training. Don't use for inference. |
| BF16 | 16 | Inference default. Baseline. |
| FP8 | 8 | Hopper+ GPUs. Near-lossless. Zero effort. |
| INT8 (W8A8) | 8 | Weights AND activations in 8-bit. Faster prefill too. |
| INT4 (AWQ/GPTQ) | 4 | Biggest decode speedup. ~5% higher perplexity. |
| INT2/INT3 | <=3 | Big models survive 3-bit with GPTQ. Small ones lose a lot. |

```python
# FP8 if you have a Hopper GPU
llm = LLM(
    model="meta-llama/Meta-Llama-3-70B",
    quantization="fp8",            # on-the-fly, no separate model
    kv_cache_dtype="fp8",         # bonus: KV in FP8 too
)
```

---

## 9. when one GPU isn't enough

Llama 70B at FP16 = 140 GB and an H100 = 80 GB, so it doesn't fit. Even at 4-bit (35 GB), a production KV cache pushes you past 80 GB.. so you need multiple GPUs.

### tensor parallelism (TP) - the one you'll use

Split each weight matrix across N GPUs, so each GPU holds 1/N of every weight. At inference time each GPU computes its slice, then they swap partial results with an **AllReduce** (every GPU sends in its partial and ends up with the sum).

<div class="diag">
<svg viewBox="0 0 720 170" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Tensor parallelism with TP=4: the full M x N weight matrix splits row-wise across GPU 0 to GPU 3, and an AllReduce on every layer combines their results. It needs NVLink between the GPUs inside one server">
  <text x="360" y="20" text-anchor="middle" font-family="monospace" font-size="15" font-weight="700" fill="var(--inf-text)">Tensor Parallelism, TP=4</text>
  <text x="100" y="50" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">full weight matrix W</text>
  <rect x="40" y="58" width="120" height="70" fill="var(--fig-weight)" opacity="0.4" stroke="var(--fig-weight)" stroke-width="2" rx="4"/>
  <text x="100" y="98" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-text)">[M x N]</text>
  <line x1="175" y1="93" x2="225" y2="93" stroke="var(--inf-muted)" stroke-width="2" marker-end="url(#inf-arrow)"/>
  <text x="357" y="50" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">split across 4 GPUs (row-wise)</text>
  <rect x="240" y="58" width="235" height="16" fill="var(--fig-weight)" opacity="0.4" stroke="var(--fig-weight)" stroke-width="2" rx="3"/>
  <text x="357" y="70" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-text)">GPU 0</text>
  <rect x="240" y="76" width="235" height="16" fill="var(--fig-weight)" opacity="0.4" stroke="var(--fig-weight)" stroke-width="2" rx="3"/>
  <text x="357" y="88" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-text)">GPU 1</text>
  <rect x="240" y="94" width="235" height="16" fill="var(--fig-weight)" opacity="0.4" stroke="var(--fig-weight)" stroke-width="2" rx="3"/>
  <text x="357" y="106" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-text)">GPU 2</text>
  <rect x="240" y="112" width="235" height="16" fill="var(--fig-weight)" opacity="0.4" stroke="var(--fig-weight)" stroke-width="2" rx="3"/>
  <text x="357" y="124" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-text)">GPU 3</text>
  <line x1="490" y1="93" x2="540" y2="93" stroke="var(--fig-grad)" stroke-width="2" marker-end="url(#inf-arrow)"/>
  <text x="630" y="88" text-anchor="middle" font-family="monospace" font-size="16" fill="var(--fig-grad-ink)" font-weight="700">AllReduce</text>
  <text x="630" y="108" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">(every layer)</text>
  <text x="360" y="155" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">needs NVLink between GPUs (inside one server box)</text>
</svg>
<div class="diag-caption">TP splits a weight matrix row-wise, so each GPU computes a partial sum of the output. An AllReduce adds the partial sums on every layer.</div>
</div>

- AllReduce happens on every layer. Lots of communication.
- Needs **NVLink** (~900 GB/s, GPU-to-GPU within one box). InfiniBand across nodes is too slow (~50 GB/s).
- In an 8-GPU H100 server (HGX or DGX), NVLink connects all 8 GPUs, so `TP=8` is the max inside that box.

The rule of thumb is to use the smallest TP that fits your model and KV cache. `TP=2` tends to cost less per token than `TP=4` for the same model, since it's half the GPUs and less AllReduce traffic per GPU. `TP=4` tends to give a lower TPOT, because each GPU reads a quarter of the weights per step instead of half.

```python
# vLLM with tensor parallelism
llm = LLM(
    model="meta-llama/Meta-Llama-3-70B",
    tensor_parallel_size=4,    # split across 4 GPUs in the same node
    gpu_memory_utilization=0.90,
)
```

---

## 10. serving the model

Okay, vLLM is configured.. now your app needs to talk to it.

### the one-line server

vLLM ships an OpenAI-compatible HTTP server:

```bash
$ vllm serve Qwen/Qwen3-8B-AWQ \
    --quantization awq \
    --enable-prefix-caching \
    --enable-chunked-prefill \
    --max-model-len 4096 \
    --port 8000

# now you have an OpenAI-compatible endpoint at localhost:8000
```

"OpenAI-compatible" = any client library that talks to the OpenAI API talks to your vLLM server unchanged. Switch `base_url` and you're done.

### streaming

Wait for the full response = user stares at a spinner for 5+ seconds. Stream tokens via **SSE** (Server-Sent Events) instead. The server keeps the connection open and pushes tokens as the model generates them, so text shows up word-by-word like ChatGPT. In the OpenAI SDK it's just `stream=True`.

<div class="diag">
<svg viewBox="0 0 760 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="How a request flows through vLLM: your app sends an HTTP POST with the openai SDK to the queue and its scheduler, the GPU batch runs it with continuous batching, and tokens flow back to your app as an SSE stream. The first token sets TTFT, and each next token arrives one TPOT later">
  <text x="380" y="20" text-anchor="middle" font-family="monospace" font-size="15" font-weight="700" fill="var(--inf-text)">how a request flows through vLLM</text>
  <rect x="20" y="70" width="100" height="55" rx="8" fill="var(--fig-input)" opacity="0.2" stroke="var(--fig-input)" stroke-width="1.5"/>
  <text x="70" y="93" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--inf-text)" font-weight="700">your app</text>
  <text x="70" y="112" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">openai SDK</text>
  <line x1="125" y1="97" x2="180" y2="97" stroke="var(--inf-muted)" stroke-width="1.5" marker-end="url(#inf-arrow)"/>
  <text x="153" y="76" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">HTTP</text>
  <text x="153" y="89" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">POST</text>
  <rect x="185" y="70" width="100" height="55" rx="8" fill="var(--inf-muted)" opacity="0.2" stroke="var(--inf-muted)" stroke-width="1.5"/>
  <text x="235" y="93" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--inf-text)" font-weight="700">queue</text>
  <text x="235" y="112" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">scheduler</text>
  <line x1="290" y1="97" x2="345" y2="97" stroke="var(--inf-muted)" stroke-width="1.5" marker-end="url(#inf-arrow)"/>
  <rect x="350" y="55" width="180" height="85" rx="8" fill="var(--fig-weight)" opacity="0.15" stroke="var(--fig-weight)" stroke-width="1.5"/>
  <text x="440" y="73" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--fig-weight-ink)" font-weight="700">GPU batch</text>
  <rect x="365" y="82" width="150" height="12" rx="3" fill="var(--fig-input)" opacity="0.5"/>
  <rect x="365" y="98" width="150" height="12" rx="3" fill="var(--fig-input)" opacity="0.5"/>
  <rect x="365" y="114" width="150" height="12" rx="3" fill="var(--fig-input)" opacity="0.5"/>
  <text x="440" y="138" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--fig-weight-ink)">continuous batching</text>
  <line x1="535" y1="97" x2="590" y2="97" stroke="var(--fig-output)" stroke-width="1.5" stroke-dasharray="4,3" marker-end="url(#inf-arrow)"/>
  <text x="563" y="76" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--fig-output-ink)">SSE</text>
  <text x="563" y="89" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--fig-output-ink)">stream</text>
  <rect x="595" y="70" width="120" height="55" rx="8" fill="var(--fig-output)" opacity="0.2" stroke="var(--fig-output)" stroke-width="1.5"/>
  <text x="655" y="93" text-anchor="middle" font-family="monospace" font-size="13" fill="var(--inf-text)" font-weight="700">your app</text>
  <text x="655" y="112" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">tokens flow in</text>
  <text x="380" y="175" text-anchor="middle" font-family="monospace" font-size="12" fill="var(--inf-muted)">first token = TTFT. each next token = TPOT later.</text>
</svg>
<div class="diag-caption">A request's path through vLLM. The first token sets TTFT, and each token after it arrives one TPOT later.</div>
</div>

### tuning

Two knobs:

- `--max-num-seqs`: max concurrent requests in batch. Higher = more throughput + more KV memory + longer TPOT. Start at 64.
- `--max-num-batched-tokens`: total tokens per scheduler step. Caps prefill-decode packing.

### scaling out

One vLLM process saturates one GPU (or TP group). More traffic = more replicas behind a load balancer. Use **least-pending-requests** routing instead of round-robin, because LLM request durations vary a lot.

---

## 11. the deployment playbook

Your latency is bad, throughput is bad and the bill is bad.. where do you start? Go in this order:

0. **Profile first.** The bottleneck might be tokenization, queuing or the network instead of the model. Run `torch.profiler` or Nsight Systems before you touch anything.
1. **Switch to vLLM/SGLang.** If you're on raw `.generate()`, start here ([section 7](#7-vllms-superpowers)).
2. **Quantize.** AWQ 4-bit or FP8 ([section 8](#8-quantization)).
3. **Prefix caching and chunked prefill.** Free wins for shared system prompts. vLLM V1 turns both on by default, so check that your config does not turn them off.
4. **Right-size the GPU count.** Smallest TP that fits. `TP=2` beats `TP=4` on cost per token.
5. **KV cache quantization.** `kv_cache_dtype="fp8"` doubles the effective batch size.
6. **Speculative decoding.** A small draft model guesses several tokens, and the big model checks them in one forward pass ([how it works](/blog/how-chatgpt-works#speculative-decoding)). 2-3x for predictable outputs. Skip it for creative generation.
7. **Disaggregate prefill and decode.** Separate GPU pools per phase. Worth it at 100+ GPUs.

---
