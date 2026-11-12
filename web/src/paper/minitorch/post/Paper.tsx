import type { Heading } from "@/lib/markdown";
import { Appendix } from "./Appendix";
import { Autograd, Intro } from "./Foundations";
import { Head, Teaser, Tldr } from "./Head";
import { Model, Tokens, Training } from "./Language";
import { Grpo, Lora, Quantization, Qwen } from "./RealModel";
import { Attention, Gpu, Serving } from "./Systems";
import { Tools } from "./Using";
import "../paper.css";

/** The contents rail's entries: each section's id and title, as its <Section> sets them (scripts/paper.mjs checks). */
export const TOC: Heading[] = [
  { id: "intro", text: "1. Introduction" },
  { id: "autograd", text: "2. Autograd: how a network learns" },
  { id: "tokens", text: "3. Turning text into numbers" },
  { id: "model", text: "4. A language model" },
  { id: "training", text: "5. Can it train a language model?" },
  { id: "gpu", text: "6. Is a GPU faster?" },
  { id: "attention", text: "7. Can a hand-written kernel beat the library's?" },
  { id: "qwen", text: "8. Can it run someone else's model?" },
  { id: "serving", text: "9. Can it serve two people at once?" },
  { id: "quant", text: "10. Can decoding go faster?" },
  { id: "lora", text: "11. Does fine-tuning make it better at math?" },
  { id: "grpo", text: "12. Does learning from its own answers help?" },
  { id: "tools", text: "13. Can it answer from documents and use a tool?" },
  { id: "appendix", text: "Appendix" },
];

/** The whole paper, rendered on the server from the exported results, inside the site's .prose; the figures inside
 * hydrate on their own. */
export function Paper() {
  return (
    <article className="paper">
      <Head />
      <Tldr />
      <Teaser />
      <Intro />
      <Autograd />
      <Tokens />
      <Model />
      <Training />
      <Gpu />
      <Attention />
      <Qwen />
      <Serving />
      <Quantization />
      <Lora />
      <Grpo />
      <Tools />
      <Appendix />
    </article>
  );
}
