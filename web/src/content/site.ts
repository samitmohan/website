/** The posts the home page leads with, in this order. */
export const FEATURED = ["math", "paper", "microgpt", "attention-residuals"];

export const HANDLE = "samitmohan";

/**
 * Page metadata `alternates`. Next replaces the whole object per page, so every
 * page that sets a canonical must also restate the RSS link, or it drops out.
 */
export const alternates = (canonical: string) => ({ canonical, types: { "application/rss+xml": "/blog/rss.xml" } });
export const EMAIL = "samitmohan@gmail.com";

/** The live widgets in public/widgets, and the posts they were built for. */
export const LAB = [
  { id: "microgpt-stepper", name: "microGPT stepper", blurb: "Step a tiny GPT one token at a time.", post: "microgpt" },
  { id: "vllm-batching", name: "continuous batching", blurb: "Watch vLLM pack requests into a batch.", post: "inference" },
  { id: "lru-fib", name: "lru_cache vs fib", blurb: "The recursion tree, with and without the cache.", post: "pythontricks" },
];
