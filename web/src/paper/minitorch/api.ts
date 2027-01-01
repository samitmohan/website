// What stackgrad's server returns. On this site no figure calls a server: each one replays responses that stackgrad's
// scripts/record_replays.py recorded from it, which the sections pass in from data/replays.json.

export type Run = {
  name: string;
  config: Record<string, number | string | null>;
  steps: number;
  last: Record<string, number> | null;
  has_checkpoint: boolean;
};
export type GraphNode = {
  id: number;
  label: string;
  op: string;
  shape: number[];
  value: number | number[] | null;
  grad: number | number[] | null;
  leaf: boolean;
  requires_grad: boolean;
};
export type Graph = { nodes: GraphNode[]; edges: { source: number; target: number }[]; root: number };
export type Bpe = { tokenizer: string; ids: number[]; tokens: string[]; trace: { pretoken: string; steps: string[][] }[] };
export type GradCheck = { name: string; ok: boolean; error?: string };
export type AttentionPatterns = { tokens: string[]; layers: number[][][][] };  // layers[layer][head][query][key]
export type RagResult = {
  passages: { title: string; text: string; score: number }[];
  answer: string;
  embed_ms: number;
  search_ms: number;
  answer_s: number;
};
export type AgentStep =
  | { kind: "model"; text: string; prompt_tokens: number; reply_tokens: number; seconds: number }
  | { kind: "tool"; expression: string; result: string; seconds: number };
export type AgentResult = { reply: string; answer: number | null; trace: AgentStep[] };

/** One recorded request and its response per entry; `seconds` is the time the response took. */
export type Replays = {
  graph: { expr: string; variables: Record<string, number | number[]>; graph: Graph }[];
  gradcheck: { results: GradCheck[]; seconds: number };
  bpe: ({ text: string } & Bpe)[];
  generate: { prompt: string; temperature: number; top_p: number; max_tokens: number; text: string; new_tokens: number; seconds: number }[];
  chat: { message: string; chunks: [number, string][]; completion_tokens: number; seconds: number }[];  // [seconds since sending, text added]
  rag: ({ question: string } & RagResult)[];
  agent: ({ question: string; seconds: number } & AgentResult)[];
};
