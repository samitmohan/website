/** The toys a post can draw with `> **Toy key:** caption`. Plain data, so the server page can check a key. */
export const POST_TOY_NAMES = ["softmax", "attention", "conv", "dropout", "tokenizer", "kv-cache", "positional", "nms", "batch"] as const;
export type PostToyName = (typeof POST_TOY_NAMES)[number];
