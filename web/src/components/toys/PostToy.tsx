"use client";

import { WhenNear } from "@/components/WhenNear";
import type { PostToyName } from "./names";
import { AttentionToy, BatchToy, ConvToy, DropoutToy, KvCacheToy, NmsToy, PositionalToy, SoftmaxToy, TokenizerToy } from "./Toys";

/** The home page's toys, placed inside the posts that explain them: a line `> **Toy key:** caption` in a post. */
const POST_TOYS: Record<PostToyName, () => React.JSX.Element> = {
  softmax: SoftmaxToy,
  attention: AttentionToy,
  conv: ConvToy,
  dropout: DropoutToy,
  tokenizer: TokenizerToy,
  "kv-cache": KvCacheToy,
  positional: PositionalToy,
  nms: NmsToy,
  batch: BatchToy,
};

export function PostToy({ name }: { name: PostToyName }) {
  const Toy = POST_TOYS[name];
  return (
    <WhenNear className="grid min-h-[300px] w-full max-w-[380px] place-items-center">
      <Toy />
    </WhenNear>
  );
}
